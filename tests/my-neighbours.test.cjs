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
 const sandbox=vm.createContext({FSGFarmSetup:api,state:s,randomFrom:a=>a[0],machineryModelVariant:e=>e,tractorEventVariant:e=>e,isPendingOffer:()=>false,durationFor:()=>null,naturalDurationSentence:x=>x,Date});
 vm.runInContext(instantiate,sandbox);
 const v=sandbox.instantiate(event(209));
 assert.match(v.description,/Oakridge Farm/);assert.match(v.description,/Receive a £400 haulage bonus/);assert.equal(v.eventId,event(209).id);assert.equal(v.completed,false);
 assert.match(source,/events\.filter\(e=>FSGFarmSetup\.neighbourEventEligible\(e,state\)/);
});
test('settings tab and saved setup wiring present, service worker versions consistent',()=>{
 const src=get('my-farm/farm-settings.js'),html=get('my-farm/index.html'),worker=get('random-events/service-worker.js'),start=get('random-events/farm-events-start.js');
 assert.match(html,/id="my-neighbours"/);assert.match(src,/addSetupTab\('neighbours', 'My Neighbours', neighbourPanel\)/);assert.match(src,/loadNeighbours\(savedSetup\)/);assert.match(src,/neighbourMode: neighbourMode.value, neighbours/);assert.match(src,/farms.saveSettings\(window.FSGAccount, farm, updated, name, nextProgress\)/);assert.match(start,/generator.js\?v=my-neighbours-2/);assert.match(worker,/generator.js\?v=my-neighbours-2/);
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
 const profile=api.normalizeNeighbours([{...dairy,picture:'sheep',desktopPhoto:image,mobilePhoto:'javascript:alert(1)'}])[0];
 assert.equal(api.neighbourPicture(profile,false),image);
 assert.match(api.neighbourPicture(profile,true),/mobile\/sheep.webp$/);
 assert.match(api.neighbourPicture(dairy,false),/desktop\/dairy.webp$/);
 assert.equal(api.normalizeNeighbours([profile])[0].desktopPhoto,image);
 assert.equal(api.normalizeNeighbours([pigs])[0].desktopPhoto,undefined);
 for(const [key] of api.neighbourPictures)for(const mobile of [false,true]){
  const file=api.neighbourPicture({type:key},mobile).replace('../','');assert.ok(fs.existsSync(path.resolve(__dirname,'..',file)),file);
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
