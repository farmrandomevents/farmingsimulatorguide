const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const get = p => fs.readFileSync(path.resolve(__dirname,'..',p),'utf8');
function context() {
  const storage = new Map();
  const c = vm.createContext({window:{},localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)}});
  vm.runInContext(get('random-events/farm-setup.js'),c);
  vm.runInContext(get('random-events/events/contracts-neighbours.js'),c);
  return {api:c.window.FSGFarmSetup,events:c.window.FSG_EVENT_CATEGORIES[6],c};
}
const {api,events,c} = context();
const farm = (name,type,deliveryPoint=name+' delivery',farmer='') => ({name,type,deliveryPoint,farmer,location:'Field 10'});
const dairy = farm('Oakridge Farm','dairy');
const arable = farm('Willow Brook Farm','arable');
const pigs = farm('Meadow View Farm','pigs');
const realistic = api.normalize({neighbourMode:'realistic',neighbours:[dairy,arable,pigs]});
const event = id=>events.find(e=>e.id==='book-06-'+id);
const asJSON = x => JSON.parse(JSON.stringify(x));
test('legacy saves are casual and retain crops, animals, tractors and custom events',()=>{
 const custom={id:'custom-aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',category:6,title:'Test',description:'test',action:'test',enabled:true};
 const save=api.normalize({cropsOwned:['Wheat'],animalsOwned:['Sheep'],tractorsOwned:[{brand:'Fendt',size:'Large'}],customEvents:[custom],eventPool:'custom'});
 assert.equal(save.neighbourMode,'casual');assert.equal(save.neighbours.length,0);assert.equal(save.cropsOwned[0],'Wheat');assert.equal(save.animalsOwned[0],'Sheep');assert.equal(save.tractorsOwned[0].brand,'Fendt');assert.equal(save.customEvents.length,1);assert.equal(save.eventPool,'custom');
});
test('validation removes empty, duplicate, invalid-type and excessive entries',()=>{
 const clean=api.normalizeNeighbours([dairy,{...dairy,name:'oakridge farm'},farm('Bad','bad'),farm('Missing','mixed',''),...Array.from({length:60},(_,i)=>farm('Test '+i,'mixed'))]);
 assert.equal(clean.length,50);assert.equal(clean[0].name,dairy.name);assert.equal(clean.filter(n=>n.name.toLowerCase()==='oakridge farm').length,1);
});
test('local storage round trip retains chosen neighbour mode and list',()=>{
 api.save(realistic);assert.deepEqual(asJSON(api.load()),asJSON(realistic));api.save({...realistic,neighbourMode:'casual'});assert.equal(api.load().neighbours.length,3);assert.equal(api.load().neighbourMode,'casual');
});
test('two normalised saved farms are independent and original data is not mutated',()=>{
 const a=api.normalize(realistic);const b=api.normalize({neighbours:[farm('Other Farm','mixed')]});a.neighbours[0].name='Changed';
 assert.equal(realistic.neighbours[0].name,'Oakridge Farm');assert.equal(b.neighbours[0].name,'Other Farm');
});
test('named dairy feed, arable seed, pig feed and field supply matching',()=>{
 assert.deepEqual(asJSON(api.suitableNeighbours(event(192),realistic)).map(n=>n.name),[dairy.name]);
 assert.deepEqual(asJSON(api.suitableNeighbours(event(208),realistic)).map(n=>n.name),[arable.name]);
 assert.deepEqual(asJSON(api.suitableNeighbours(event(212),realistic)).map(n=>n.name),[pigs.name]);
 assert.deepEqual(asJSON(api.suitableNeighbours(event(209),realistic)).map(n=>n.name),[dairy.name,arable.name]);
});
test('no suitable named farm suppresses only neighbour contracts; casual retains them',()=>{
 const source={neighbourMode:'realistic',neighbours:[pigs]};
 assert.equal(api.neighbourEventEligible(event(192),source),false);
 assert.equal(api.neighbourEventEligible(event(209),source),false);
 assert.equal(api.neighbourEventEligible(event(200),source),true);
 assert.equal(api.neighbourEventEligible(event(192),{...source,neighbourMode:'casual'}),true);
 assert.equal(api.neighbourEventEligible({c:0,id:'weather-2026-25'},source),true);
});
test('all 24 built-in contracts retain IDs, artwork, action type and amounts',()=>{
 for(const e of events.filter(e=>e.id.startsWith('book-06-'))){
   for(const source of [{neighbourMode:'casual'},realistic]){
     if(!api.neighbourEventEligible(e,source))continue;
     const v=api.neighbourEventVariant(e,source,a=>a[0]);
     assert.equal(v.id,e.id);assert.equal(v.p,e.p);assert.equal(v.eventType,e.eventType);assert.deepEqual(v.amounts,e.amounts);
     assert.match(v.template,/OPPORTUNITY:/);assert.match(v.template,/\{amount\}/);
   }
 }
});
test('merchant events stay concise in both modes and retain the haulage bonus',()=>{
 for(const e of events.filter(x=>x.p==='merchant-haulage'&&x.id.startsWith('book-06-'))){
  for(const source of [{neighbourMode:'casual'},realistic]){
   if(!api.neighbourEventEligible(e,source))continue;
   const v=api.neighbourEventVariant(e,source,a=>a[0]);assert.match(v.template,/Receive a £\{amount\} haulage bonus/);assert.doesNotMatch(v.template,/do not also add|purchase-cost shortfall|normal in-game sale proceeds/);
  }
 }
});
test('named destinations and farmer names are included, real merchant/mill destinations retained',()=>{
 const n=farm('Oakridge Farm','dairy','Yard $& delivery','Alex');const source=api.normalize({neighbourMode:'realistic',neighbours:[n]});
 const v=api.neighbourEventVariant(event(192),source,a=>a[0]);
 assert.match(v.template,/Alex at Oakridge Farm/);assert.ok(v.template.includes('Yard $& delivery'));assert.match(v.template,/Field 10/);assert.doesNotMatch(v.template,/normal in-game sale proceeds/);assert.match(v.template,/delivery bonus/);
 assert.match(api.neighbourEventVariant(event(200),realistic).template,/mill/);
 assert.doesNotMatch(api.neighbourEventVariant(event(200),realistic).template,/Oakridge|Willow|Meadow/);
});
test('casual mode does not use saved neighbour names; user custom events unchanged',()=>{
 const v=api.neighbourEventVariant(event(209),{...realistic,neighbourMode:'casual'});
 assert.doesNotMatch(v.template,/Oakridge|Willow|Meadow/);
 const custom={c:6,id:'custom-test',custom:{title:'custom'}};assert.equal(api.neighbourEventVariant(custom,realistic),custom);
});
test('play settings and event history preserved on unrelated setup changes',()=>{
 const progress={tracking:true,calendar:{year:0,month:2,day:1,daysPerMonth:3},current:{id:'saved',description:'Original'},active:[{id:'saved',completed:false}],periodEvents:[{id:'saved'}],frequency:'manual',minEvents:1,maxEvents:1,areaUnit:'acres',currency:'GBP'};
 const changed=api.updatePlaySettings(progress,{currency:'EUR'});assert.deepEqual(asJSON(changed.active),progress.active);assert.deepEqual(asJSON(changed.current),progress.current);assert.deepEqual(asJSON(changed.periodEvents),progress.periodEvents);assert.equal(changed.currency,'EUR');
});
test('real generator filters eligibility and instantiates variants before persisting new events',()=>{
 const source=get('random-events/generator.js');
 const instantiate=source.slice(source.indexOf('function instantiate(e){'),source.indexOf('// FS25 standard seasonal-growth calendar'));
 const s={...realistic,sequence:0,calendar:{month:2,year:0,day:1}};
 const sandbox=vm.createContext({FSGSupplyAgreements:{eventId:"regular-supply-agreement"},FSGFarmSetup:api,state:s,randomFrom:a=>a[0],machineryModelVariant:e=>e,tractorEventVariant:e=>e,isPendingOffer:()=>false,durationFor:()=>null,naturalDurationSentence:x=>x,Date});
 vm.runInContext(instantiate,sandbox);
 const v=sandbox.instantiate(event(209));
 assert.match(v.description,/Oakridge Farm/);assert.match(v.description,/Receive a £400 haulage bonus/);assert.equal(v.eventId,event(209).id);assert.equal(v.completed,false);assert.equal(v.neighbour.name,dairy.name);assert.equal(v.neighbour.deliveryPoint,dairy.deliveryPoint);
 assert.match(source,/events\.filter\(e=>FSGFarmSetup\.neighbourEventEligible\(e,state\)/);
});
test('settings tab and saved setup wiring present, service worker versions consistent',()=>{
 const src=get('my-farm/farm-settings.js'),html=get('my-farm/index.html'),worker=get('random-events/service-worker.js'),start=get('random-events/farm-events-start.js');
 assert.match(html,/id="my-neighbours"/);assert.match(src,/addSetupTab\('neighbours', 'My Neighbours', neighbourPanel\)/);assert.match(src,/loadNeighbours\(savedSetup\)/);assert.match(src,/neighbourMode: neighbourMode.value, neighbours/);assert.match(src,/farms.saveSettings\(window.FSGAccount, farm, updated, name, nextProgress\)/);assert.match(start,/generator.js\?v=event-switch-1/);assert.match(worker,/generator.js\?v=event-switch-1/);
});
test('editable goods defaults migrate old saves without overriding intentionally empty choices',()=>{
 const a=api.normalizeNeighbours([dairy,{...pigs,produce:[],requires:['Hay']}]);
 assert.ok(a[0].requires.includes('Silage'));assert.ok(a[0].produce.includes('Milk'));
 assert.deepEqual(asJSON(a[1].produce),[]);assert.deepEqual(asJSON(a[1].requires),['Hay']);
 assert.equal(api.neighbourEventEligible(event(212),{neighbourMode:'realistic',neighbours:[a[1]]}),false);
 assert.equal(api.neighbourEventEligible(event(192),{neighbourMode:'realistic',neighbours:[a[1]]}),true);
 const updated=api.normalizeNeighbours([{...a[0],produce:['Wheat','Wheat','Bad'],requires:[]}])[0];assert.deepEqual(asJSON(updated.produce),['Wheat']);assert.deepEqual(asJSON(updated.requires),[]);
});
test('new buying and selling events select only farms with the right goods and respect generic mode',()=>{
 const straw=events.find(e=>e.id==='neighbour-2026-surplus-straw'),pig=events.find(e=>e.id==='neighbour-2026-pig-feed');
 const source={neighbourMode:'realistic',neighbours:[{...dairy,produce:[],requires:[]},arable,pigs]};
 assert.deepEqual(asJSON(api.suitableNeighbours(straw,source)).map(n=>n.name),[arable.name]);
 assert.deepEqual(asJSON(api.suitableNeighbours(pig,source)).map(n=>n.name),[pigs.name]);
 for(const e of events.filter(e=>e.id.startsWith('neighbour-'))){
  const generic=api.neighbourEventVariant(e,{neighbourMode:'casual'},items=>items[0]);assert.doesNotMatch(generic.template,/\{(?:farm|farmer|point|destination)\}/);assert.doesNotMatch(generic.template,/Oakridge|Willow|Meadow/);
  if(api.neighbourEventEligible(e,source)){const v=api.neighbourEventVariant(e,source,items=>items[0]);assert.doesNotMatch(v.template,/\{(?:farm|farmer|point|destination)\}/);assert.match(v.template,/Willow Brook Farm|Meadow View Farm|Oakridge Farm/);}
 }
 assert.equal(new Set(events.map(e=>e.id)).size,events.length);
});
test('community and feed-store events naturally name compatible neighbours; original actions preserved',()=>{
 for(const file of ['community','supplies-storage'])vm.runInContext(get('random-events/events/'+file+'.js'),c);
 const community=c.window.FSG_EVENT_CATEGORIES[9].find(e=>e.id==='book-09-276');
 const v=api.neighbourEventVariant(community,realistic,items=>items[0]);
 assert.match(v.template,/Oakridge Farm/);assert.equal(v.template.split('\n\n')[1],community.template.split('\n\n')[1]);
 const hay=c.window.FSG_EVENT_CATEGORIES[4].find(e=>e.id==='book-04-100');
 assert.equal(api.neighbourEventEligible(hay,{neighbourMode:'realistic',neighbours:[pigs]}),false);
 assert.match(api.neighbourEventVariant(hay,realistic,items=>items[0]).template,/Oakridge Farm/);
 assert.match(api.neighbourEventVariant(hay,{neighbourMode:'casual'}).template,/nearby farmer/);
});
test('new mobile and desktop pictures resolve independently and custom images stay in their own farm',()=>{
 const image='data:image/jpeg;base64,/9j/2Q==';
 const profile=api.normalizeNeighbours([{...dairy,picture:'white',desktopPhoto:image,mobilePhoto:'javascript:alert(1)'}])[0];
 assert.equal(api.neighbourPicture(profile,false),image);
 assert.match(api.neighbourPicture(profile,true),/mobile\/white.webp$/);
 assert.match(api.neighbourPicture(dairy,false),/desktop\/brick.webp$/);
 assert.equal(api.normalizeNeighbours([profile])[0].desktopPhoto,image);
 assert.equal(api.normalizeNeighbours([pigs])[0].desktopPhoto,undefined);
 for(const [key] of api.neighbourPictures)for(const mobile of [false,true]){
  const file=api.neighbourPicture({picture:key},mobile).replace('../','');assert.ok(fs.existsSync(path.resolve(__dirname,'..',file)),file);
 }
});
test('dedicated event art has an existing mobile counterpart and follows desktop/mobile rendering',()=>{
 const source=get('random-events/generator.js');
 for(const e of events.filter(e=>e.neighbourArtwork))assert.ok(source.includes(JSON.stringify(e.neighbourArtwork)),e.neighbourArtwork);
 assert.match(source,/definition\?\.neighbourArtwork\|\|dedicatedEventImages/);
 assert.match(source,/mobilePlay\.matches/);assert.match(source,/mobileEventImages\.has\(relative\)/);
});
test('legacy boilerplate removed for display only; general guide retains payment rules',()=>{
 const text='Deliver four bales. Keep the normal in-game sale proceeds for your own goods. Do not add the sale value manually a second time. If you purchased goods specially for the job, deduct that cost when checking whether the delivery is worthwhile.';
 assert.equal(api.conciseNeighbourText(text),'Deliver four bales.');
 const guide=get('farm-events-access.html');assert.match(guide,/Never enter the sale value twice/);assert.match(guide,/receive the stated haulage bonus on top/);assert.match(guide,/reclaim only the shortfall/);
 assert.match(get('random-events/generator.js'),/item.category===6\?FSGFarmSetup.conciseNeighbourText/);
 const older='Deliver four pallets. Keep the in-game sale proceeds; do not also add a haulage fee. If you bought these goods, recover only any purchase-cost shortfall not covered by the sale. If the delivery generates no sale payment, recover any purchase cost and take a £500 haulage fee instead.';
 assert.equal(api.conciseNeighbourText(older,true),'Deliver four pallets. Receive a £500 haulage bonus.');
 assert.match(api.conciseNeighbourText(older,false),/if the delivery is unpaid/);
});

test('eight building choices, six farm limit, default delivery point and legacy preservation',()=>{
 assert.equal(api.neighbourPictures.length,8);
 assert.equal(api.normalizeNeighbours([{name:'New Farm',type:'mixed'}])[0].deliveryPoint,'Main farmyard');
 assert.equal(api.normalizeNeighbours([{name:'New Farm',type:'mixed',deliveryPoint:'Grain store'}])[0].deliveryPoint,'Grain store');
 const six=api.normalizeNeighbours(Array.from({length:6},(_,i)=>({name:'Farm '+i,type:'mixed',picture:api.neighbourPictures[i][0]})));
 assert.equal(api.canAddNeighbour(six),false);assert.equal(api.canAddNeighbour(six.slice(0,5)),true);
 assert.equal(api.nextNeighbourPicture(six.slice(0,5)),six[5].picture);
 assert.equal(api.normalizeNeighbours([...six,{name:'Legacy seventh',type:'mixed'}]).length,7);
});
test('named events keep a lightweight farm snapshot without custom images; generic and non-neighbour events have none',()=>{
 const n={...dairy,desktopPhoto:'data:image/jpeg;base64,/9j/2Q==',picture:'golden'};
 const source={neighbourMode:'realistic',neighbours:[n]};
 const v=api.neighbourEventVariant(event(192),source,a=>a[0]);
 assert.equal(v.neighbour.name,n.name);assert.equal(v.neighbour.picture,'golden');
 assert.equal(v.neighbour.desktopPhoto,undefined);assert.equal(v.neighbour.requires,undefined);
 assert.equal(v.p,event(192).p);
 assert.equal(api.neighbourEventVariant(event(192),{...source,neighbourMode:'casual'}).neighbour,undefined);
 assert.equal(api.neighbourEventVariant(event(200),source).neighbour,undefined);
 n.name='Renamed';assert.equal(v.neighbour.name,dairy.name);
});
test('farm tile editor uses one draft, validates before save, limits new tiles and does not overwrite picture on type change',()=>{
 const src=get('my-farm/farm-settings.js');
 assert.match(src,/neighbour-tile/);assert.match(src,/setup.newNeighbourProfile/);
 assert.match(src,/setup.canAddNeighbour\(neighbourDraft\)/);
 assert.match(src,/neighbourDraft=clean;closeNeighbour\(\);saveNeighbourChanges\(\)/);
 assert.match(src,/form.requestSubmit\(\)/);
 assert.match(src,/if\(neighbourEdit\)\{showSetupSection\('neighbours'\)/);
 assert.doesNotMatch(src,/item.picture=item.type/);
});
test('event footer is a sibling of the existing image banner and does not change event art',()=>{
 const html=get('random-events/index.html'),src=get('random-events/generator.js');
 assert.match(html,/<\/section><\/section><details id="event-neighbour" hidden/);
 assert.match(src,/renderEventNeighbour\(v,phone\)/);
 assert.match(src,/img.src=FSGFarmSetup.neighbourPicture\(live\|\|n,phone\)/);
 assert.match(src,/name.textContent=n.name/);
 assert.match(src,/\['Delivery point',n.deliveryPoint/);
});
test('tile interactions create, save, reopen, edit and cancel a neighbour without duplicating or losing it',()=>{
 class Node {
  constructor(tag){this.tag=tag;this.children=[];this.listeners={};this.value='';this.textContent='';}
  append(...children){this.children.push(...children)}
  replaceChildren(){this.children=[]}
  setAttribute(){}
  addEventListener(k,v){this.listeners[k]=v}
  add(option){this.append(option)}
  focus(){}
  querySelector(tag){return this.walk().find(n=>n.tag===tag)}
  walk(){return [this,...this.children.filter(x=>x instanceof Node).flatMap(x=>x.walk())]}
 }
 const list=new Node('div'), add=new Node('button'),count=new Node('p');let submissions=0;
 const src=get('my-farm/farm-settings.js');
 const sandbox=vm.createContext({setup:api,neighbourList:list,addNeighbour:add,element:()=>count,neighbourMobile:{matches:true},document:{createElement:t=>new Node(t),createTextNode:t=>t},Option:function(t,v){this.tag='option';this.value=v;this.textContent=t;},form:{requestSubmit(){submissions++}},markDirty(){},window:{confirm:()=>true},neighbourMode:{value:'realistic'},syncNeighbourMode(){}});
 vm.runInContext('let neighbourDraft=[],neighbourEdit=null,neighbourIndex=-1,pendingNeighbourPhotos=0;'+src.slice(src.indexOf('  function openNeighbour('),src.indexOf('  function loadNeighbours('))+';renderNeighbours();',sandbox);
 const findButton=text=>list.walk().find(n=>n.tag==='button'&&n.textContent===text);
 add.onclick();const input=list.querySelector('input');input.value='Oakridge Farm';input.listeners.input();
 findButton('Save neighbour').onclick();assert.equal(submissions,1);assert.equal(list.children.length,1);assert.equal(list.children[0].className,'neighbour-tile');
 assert.equal(list.children[0].children[1].textContent,'Oakridge Farm');
 list.children[0].onclick();const fields=list.walk().filter(n=>n.tag==='input'&&n.type==='text');
 assert.equal(fields[3].value,'Main farmyard');fields[3].value='North yard';fields[3].listeners.input();
 findButton('Save neighbour').onclick();assert.equal(submissions,2);assert.equal(list.children.length,1);
 list.children[0].onclick();assert.equal(list.walk().filter(n=>n.tag==='input'&&n.type==='text')[3].value,'North yard');
 const rename=list.querySelector('input');rename.value='Discarded';rename.listeners.input();findButton('Cancel').onclick();
 assert.equal(list.children[0].children[1].textContent,'Oakridge Farm');assert.equal(submissions,2);
 add.onclick();const suggested=list.walk().find(n=>n.tag==='select'&&n.children.some(o=>o.value==='american-red'));
 assert.ok(suggested);suggested.value='american-red';suggested.onchange();
 const draft=list.walk().filter(n=>n.tag==='input'&&n.type==='text');
 assert.equal(draft[0].value,'Grange Farm');assert.equal(draft[1].value,'Hank Miller');
 draft[2].value='19';draft[2].listeners.input();
 findButton('Save neighbour').onclick();assert.equal(list.children.length,2);assert.equal(submissions,3);
 list.children[1].onclick();assert.equal(list.walk().filter(n=>n.tag==='input'&&n.type==='text')[2].value,'19');
 findButton('Cancel').onclick();
});
test('event footer renders the correct saved portrait and point, then clears on unrelated events',()=>{
 class Node {constructor(tag){this.tag=tag;this.children=[]}append(...x){this.children.push(...x)}replaceChildren(){this.children=[]}get childElementCount(){return this.children.length}}
 const footer=new Node('details'),src=get('random-events/generator.js');
 const context=vm.createContext({$:()=>footer,document:{createElement:t=>new Node(t)},state:realistic,FSGFarmSetup:api});
 vm.runInContext(src.slice(src.indexOf('function renderEventNeighbour('),src.indexOf('function showEvent(')),context);
 const event=api.neighbourEventVariant(events.find(e=>e.id==='book-06-192'),realistic,a=>a[0]);
 context.renderEventNeighbour(event,true);assert.equal(footer.hidden,false);
 assert.match(footer.children[0].children[0].src,/mobile\/brick.webp$/);
 assert.equal(footer.children[0].children[1].children[0].textContent,dairy.name);
 assert.equal(footer.children[0].children[1].children[1].textContent,'Farm location: Field 10');
 assert.equal(footer.children[0].children[1].children[2].textContent,'Delivery point: '+dairy.deliveryPoint);
 const named=api.neighbourEventVariant(events.find(e=>e.id==='book-06-192'),{neighbourMode:'realistic',neighbours:[{...dairy,location:'19',farmer:'Arthur Giles'}]},a=>a[0]);
 context.renderEventNeighbour(named,false);assert.equal(footer.open,false);
 assert.deepEqual(footer.children[0].children[1].children.map(n=>n.textContent),['Oakridge Farm','Farmer: Arthur Giles','Farm location: 19','Delivery point: '+dairy.deliveryPoint]);
 assert.match(named.template,/farm location: 19/);
 context.renderEventNeighbour({},false);assert.equal(footer.hidden,true);assert.equal(footer.children.length,0);
});

test('eight editable suggested farms match distinct pictures and preserve six-active limit',()=>{
 const profiles=asJSON(api.neighbourProfiles);
 assert.deepEqual(profiles.map(p=>[p.name,p.farmer,p.picture]),[
 ['Oakridge Farm','Arthur Giles','stone'],['Willow Brook Farm','Margaret Bennett','brick'],['Meadow View Farm','George Hayward','white'],['Church Farm','Thomas Green','modern'],['Manor Farm','Edward Carter','timber'],['Ashwood Farm','Robert Turner','golden'],['Grange Farm','Hank Miller','american-red'],['Old Mill Farm','Susan Walker','american-mill']]);
 assert.equal(api.newNeighbourProfile([]).name,'Oakridge Farm');
 assert.equal(api.newNeighbourProfile([]).location,'');assert.equal(api.newNeighbourProfile([]).deliveryPoint,'Main farmyard');
 assert.equal(api.nextNeighbourProfile([{name:'Oakridge Farm',picture:'brick'}]).name,'Meadow View Farm');
 assert.equal(api.availableNeighbourProfiles([{name:'oAKriDge Farm'}]).length,7);
 for (const p of profiles) assert.ok(api.neighbourPictures.some(([key])=>key===p.picture));
 assert.equal(api.canAddNeighbour(profiles.slice(0,6)),false);
 const edited=api.normalizeNeighbours([{...api.newNeighbourProfile([]),name:'My farm',farmer:'My farmer',location:'19',picture:'american-mill',type:'pigs',deliveryPoint:'East gate'}])[0];
 assert.equal(edited.name,'My farm');assert.equal(edited.farmer,'My farmer');assert.equal(edited.location,'19');assert.equal(edited.picture,'american-mill');assert.equal(edited.deliveryPoint,'East gate');
 assert.equal(api.neighbourProfiles[0].name,'Oakridge Farm');
});

test('multiple specialisms combine compatible goods, preserve legacy fields and round trip independently',()=>{
 const old=api.normalizeNeighbours([{...dairy,requires:[],produce:['Milk'],desktopPhoto:'data:image/jpeg;base64,/9j/2Q=='}])[0];
 assert.deepEqual(asJSON(old.specialisms),['dairy']);assert.equal(old.type,'dairy');assert.deepEqual(asJSON(old.requires),[]);
 const newFarm=api.normalizeNeighbours([{name:'Cows and Sheep',type:'dairy',specialisms:['dairy','sheep','dairy','invalid','mixed']}])[0];
 assert.deepEqual(asJSON(newFarm.specialisms),['dairy','sheep']);assert.equal(newFarm.type,'mixed');
 assert.equal(api.neighbourTypeLabel(newFarm),'Dairy / cattle + Sheep');
 assert.ok(newFarm.produce.includes('Milk')&&newFarm.produce.includes('Wool'));assert.ok(newFarm.requires.includes('TMR')&&newFarm.requires.includes('Hay'));
 assert.equal(new Set(newFarm.produce).size,newFarm.produce.length);
 const mixed=api.normalizeNeighbours([{name:'Arable and dairy',specialisms:['arable','dairy']}])[0];
 assert.equal(api.suitableNeighbours(event(192),{neighbours:[mixed]})[0].name,mixed.name);
 assert.equal(api.suitableNeighbours(event(208),{neighbours:[mixed]})[0].name,mixed.name);
 const snap=api.neighbourSnapshot(newFarm);assert.deepEqual(asJSON(snap.specialisms),['dairy','sheep']);snap.specialisms.pop();assert.equal(newFarm.specialisms.length,2);
 const stored=api.normalize({neighbours:[newFarm,old]});api.save(stored);assert.deepEqual(asJSON(api.load()),asJSON(stored));
 assert.equal(api.load().neighbours[1].desktopPhoto,old.desktopPhoto);assert.deepEqual(asJSON(api.load().neighbours[1].requires),[]);
});
test('changing specialisms updates default goods, preserves intentional custom and all/none choices',()=>{
 const before=api.normalizeNeighbours([dairy])[0];
 const changed=api.updateNeighbourSpecialisms(before,['dairy','sheep']);
 assert.ok(changed.produce.includes('Wool')&&changed.produce.includes('Milk'));
 const custom={...changed,produce:[...api.neighbourGoods],requires:[]};
 const next=api.updateNeighbourSpecialisms(custom,['dairy','sheep','arable']);
 assert.deepEqual(asJSON(next.produce),asJSON(api.neighbourGoods));assert.deepEqual(asJSON(next.requires),[]);
 assert.equal(next.picture,changed.picture);assert.deepEqual(asJSON(before.specialisms),['dairy']);
 const back=api.updateNeighbourSpecialisms(changed,['sheep']);
 assert.equal(back.type,'sheep');assert.ok(back.produce.includes('Wool'));assert.ok(!back.produce.includes('Milk'));
 const fallback=api.updateNeighbourSpecialisms(before,[]);assert.deepEqual(asJSON(fallback.specialisms),['other']);
});
test('mobile-style neighbour editor ticks multiple specialisms and select/deselect all independently, saves and reopens',()=>{
 class Node {
  constructor(tag){this.tag=tag;this.children=[];this.listeners={};this.value='';this.textContent='';}
  append(...children){this.children.push(...children)}
  replaceChildren(){this.children=[]}
  setAttribute(){}
  addEventListener(k,v){this.listeners[k]=v}
  add(option){this.append(option)}
  focus(){}
  querySelector(tag){return this.walk().find(n=>n.tag===tag)}
  walk(){return [this,...this.children.filter(x=>x instanceof Node).flatMap(x=>x.walk())]}
 }
 const list=new Node('div'),add=new Node('button'),count=new Node('p');let submissions=0;
 const src=get('my-farm/farm-settings.js');
 const sb=vm.createContext({setup:api,neighbourList:list,addNeighbour:add,element:()=>count,neighbourMobile:{matches:true},document:{createElement:t=>new Node(t),createTextNode:t=>t},Option:function(t,v){this.tag='option';this.value=v;this.textContent=t;},form:{requestSubmit(){submissions++}},markDirty(){},window:{confirm:()=>true},neighbourMode:{value:'realistic'},syncNeighbourMode(){}});
 vm.runInContext('let neighbourDraft=[],neighbourEdit=null,neighbourIndex=-1,pendingNeighbourPhotos=0;'+src.slice(src.indexOf('  function openNeighbour('),src.indexOf('  function loadNeighbours('))+';renderNeighbours();',sb);
 const findButton=(root,text)=>root.walk().find(n=>n.tag==='button'&&n.textContent===text);
 const field=text=>list.walk().find(n=>n.tag==='fieldset'&&n.children.some(c=>c.tag==='legend'&&c.textContent===text));
 const box=(root,value)=>root.walk().find(n=>n.tag==='input'&&n.type==='checkbox'&&n.value===value);
 const tick=(root,value,checked=true)=>{const e=box(root,value);e.checked=checked;e.onchange();};
 const checkAll=(root,checked)=>assert.ok(root.walk().filter(n=>n.tag==='input'&&n.type==='checkbox').every(n=>n.checked===checked));
 add.onclick();const f=field('Farm specialisms (tick all that apply)');
 tick(f,'dairy');tick(f,'sheep');assert.equal(box(f,'mixed').checked,false);assert.equal(box(f,'dairy').checked,true);assert.equal(box(f,'sheep').checked,true);
 const supply=field('Goods available for collection'),needs=field('Goods required');
 assert.ok(box(supply,'Wool').checked&&box(supply,'Milk').checked);assert.ok(box(needs,'TMR').checked);
 findButton(supply,'Select All').onclick();checkAll(supply,true);assert.equal(box(needs,'Eggs').checked,false);
 findButton(needs,'Deselect All').onclick();checkAll(needs,false);checkAll(supply,true);
 findButton(list,'Save neighbour').onclick();assert.equal(submissions,1);assert.match(list.children[0].children[2].textContent,/Dairy \/ cattle \+ Sheep/);
 list.children[0].onclick();
 assert.equal(box(field('Farm specialisms (tick all that apply)'),'dairy').checked,true);
 assert.equal(box(field('Farm specialisms (tick all that apply)'),'sheep').checked,true);
 checkAll(field('Goods available for collection'),true);checkAll(field('Goods required'),false);
 findButton(list,'Restore combined defaults').onclick();assert.ok(box(field('Goods available for collection'),'Wool').checked);assert.equal(box(field('Goods available for collection'),'Eggs').checked,false);
 assert.ok(box(field('Goods required'),'TMR').checked);
 findButton(list,'Cancel').onclick();assert.equal(submissions,1);
 list.children[0].onclick();checkAll(field('Goods available for collection'),true);checkAll(field('Goods required'),false);
});
