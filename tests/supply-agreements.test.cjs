const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const c=vm.createContext({window:{},localStorage:{getItem:()=>null,setItem(){}}});
for(const file of ['farm-setup.js','supply-agreements.js','events/contracts-neighbours.js'])vm.runInContext(read('random-events/'+file),c);
const A=c.window.FSGSupplyAgreements,S=c.window.FSGFarmSetup,events=c.window.FSG_EVENT_CATEGORIES[6];
const make=(over={})=>({tracking:true,calendar:{year:0,month:10,day:1,daysPerMonth:3},selected:[6],neighbourMode:'casual',...over});
const tick=(s,year,month,day=1)=>{s.calendar={...s.calendar,year,month,day};A.sync(s);};
const offer=(s,r=()=>0)=>A.offer(s,S,r);
const round=s=>JSON.parse(JSON.stringify(s));
test('old save with no agreement property migrates without changing existing event history',()=>{
 let s=make({active:[{id:'original',completed:true}],used:['old']});const before=round(s.active);assert.ok(offer(s));assert.deepEqual(round(s.active),before);assert.deepEqual(s.used,['old']);
 assert.equal(s.supplyAgreements.records.length,0);assert.equal(offer(make({tracking:false})),null);assert.equal(offer(make({selected:[9]})),null);assert.equal(offer(make({eventPool:'custom'})),null);
});
test('named matching, realistic farm location and snapshot preserve compatibility',()=>{
 const s=make({neighbourMode:'realistic',neighbours:[{name:'Oakridge Farm',farmer:'Giles',type:'dairy',requires:['Hay'],deliveryPoint:'Hay barn',location:'19'}]});
 const a=offer(s);assert.equal(a.need,'Hay');assert.equal(a.farm,'Oakridge Farm');assert.equal(a.point,'Hay barn');assert.equal(a.location,'19');assert.equal(a.farmer,'Giles');assert.equal(offer(make({neighbourMode:'realistic',neighbours:[]})),null);
 assert.equal(A.accept(s,a.id),true);s.neighbours[0].name='Renamed';assert.equal(s.supplyAgreements.records[0].farm,'Oakridge Farm');
});
test('3–6 months, current month due, accept idempotent and maximum 2 active',()=>{
 const s=make();const a=offer(s,()=>.999);assert.equal(a.months,6);assert.ok(A.accept(s,a.id));assert.equal(A.accept(s,a.id),false);assert.equal(offer(s),null);
 tick(s,0,11);const b=offer(s);assert.equal(b.months,3);assert.ok(A.accept(s,b.id));assert.equal(A.active(A.book(s)).length,2);
 tick(s,1,0);assert.equal(offer(s),null);
});
test('each monthly delivery and payment only once, completion after exactly all delivered, reload safe',()=>{
 let s=make();let o=offer(s);assert.ok(A.accept(s,o.id));
 assert.equal(A.recordPayment(s,o.id,10),false);assert.equal(A.recordPayment(s,o.id,'completion'),false);
 assert.equal(A.deliver(s,o.id,11),false);assert.equal(A.deliver(s,o.id,10),true);assert.equal(A.deliver(s,o.id,10),false);
 assert.equal(A.recordPayment(s,o.id,10),true);assert.equal(A.recordPayment(s,o.id,10),false);
 s=round(s);assert.equal(A.recordPayment(s,o.id,10),false);
 tick(s,0,10,3);assert.equal(s.supplyAgreements.records[0].deliveries[0].status,'delivered');
 tick(s,0,11);assert.equal(A.deliver(s,o.id,11),true);tick(s,1,0);assert.equal(A.deliver(s,o.id,12),true);
 assert.equal(A.active(A.book(s)).length,0);assert.equal(A.recordPayment(s,o.id,'completion'),true);assert.equal(A.recordPayment(s,o.id,'completion'),false);
 assert.equal(A.recordPayment(s,o.id,11),true);assert.equal(A.recordPayment(s,o.id,11),false);
 s=round(s);assert.equal(A.recordPayment(s,o.id,'completion'),false);
});
test('missed months do not block progress, cannot be reopened by rewinding, completion forfeited',()=>{
 const s=make();const o=offer(s);A.accept(s,o.id);tick(s,1,0);let r=s.supplyAgreements.records[0];assert.deepEqual(round(r.deliveries.map(d=>d.status)),['missed','missed','due']);
 tick(s,0,10);assert.equal(A.deliver(s,o.id,10),false);assert.equal(offer(s),null);
 tick(s,1,0);assert.equal(A.deliver(s,o.id,12),true);assert.equal(A.recordPayment(s,o.id,'completion'),false);assert.equal(A.recordPayment(s,o.id,10),false);assert.equal(A.recordPayment(s,o.id,12),true);
});
test('decline and expired offers cannot be accepted or rerolled in the same month',()=>{
 const s=make(),o=offer(s);assert.equal(A.decline(s,o.id),true);assert.equal(offer(s),null);assert.equal(A.accept(s,o.id),false);
 tick(s,0,11);const b=offer(s);tick(s,1,0);assert.equal(A.accept(s,b.id),false);assert.ok(offer(s));
});
test('neighbour purchases use actual facility price and free supplies reimburse actual expenditure once',()=>{
 for(const id of ['surplus-straw','hay-surplus','grain-surplus']){const e=events.find(e=>e.id==='neighbour-2026-'+id);assert.match(e.template,/discounted rate/);assert.match(e.template,/\{destination\}/);assert.doesNotMatch(e.template,/\d+%/);}
 for(const id of ['slurry','manure']){const e=events.find(e=>e.id==='neighbour-2026-'+id);assert.match(e.template,/free (?:slurry|manure)/);assert.match(e.template,/litres/);assert.match(e.neighbourArtwork,new RegExp(id+'-collection'));for(const mode of ['', 'mobile/'])assert.ok(fs.statSync(path.join(__dirname,'..','random-events','images',mode,e.neighbourArtwork)).size>1000);}
});
test('full game loads module and new category data with cache, handbook explains gameplay and both versions',()=>{
 const html=read('random-events/index.html'),worker=read('random-events/service-worker.js'),gen=read('random-events/generator.js'),manual=read('farm-events-handbook.html');
 assert.doesNotMatch(html,/id="supplyAgreements"/);assert.match(html,/id="bannerDecline"/);assert.match(html,/supply-agreements\.js\?v=7/);assert.match(worker,/supply-agreements\.js\?v=7/);assert.match(gen,/FSGSupplyAgreements\.renderProgress\(state/);assert.match(gen,/pool.push\(\{id:FSGSupplyAgreements.eventId,c:6\}\)/);
 assert.match(manual,/Farming Simulator 22 or 25/);assert.match(manual,/actual discounted price/);assert.match(manual,/completion bonus/);
 assert.match(gen,/const \{customEvents, eventPool, neighbours, neighbourMode, contractWorkMode, contractServices, charactersEnabled, characters, facilities, \.\.\.progress\}=state/);
});
test('agreement UI buttons record delivery and bonus once, including after reopening',()=>{
 class Node{
  constructor(tag){this.tag=tag;this.children=[];this.textContent='';this.style={};}
  append(...items){this.children.push(...items)}
  replaceChildren(){this.children=[]}
  querySelector(selector){return this.children.find(x=>selector==='summary'?x.tag==='summary':x.className==='supply-body')}
 }
 const ctx=vm.createContext({window:{matchMedia:()=>({matches:true})},document:{createElement:tag=>new Node(tag)},confirm:()=>true,Intl,Date});
 vm.runInContext(read('random-events/supply-agreements.js'),ctx);
 const a=ctx.window.FSGSupplyAgreements,s=make(),root=new Node('div');
 let saves=0;const save=()=>{saves++;render();};const render=()=>{root.replaceChildren();a.renderProgress(s,root,save,n=>'£'+n);};
 const all=e=>[e,...e.children.flatMap(all)],find=label=>all(root).find(e=>e.tag==='button'&&e.textContent===label);
 render();assert.equal(s.supplyAgreements,undefined);const o=a.offer(s,S,()=>0);assert.ok(a.accept(s,o.id));render();assert.equal(a.visibleProgress(s).length,1);
 find('Record delivery').onclick();const pay=find('Record bonus paid');assert.ok(pay);pay.onclick();assert.equal(find('Record bonus paid'),undefined);
 const before=saves;pay.onclick();assert.equal(saves,before);
 render();assert.ok(all(root).some(e=>e.textContent.startsWith('Bonus recorded:')));assert.equal(find('Record bonus paid'),undefined);
});

test('legacy outstanding offer becomes photographic carousel card, acceptance and decline use banner buttons',()=>{
 const s=make();assert.equal(A.canOffer(s,S),true);assert.equal(s.supplyAgreements,undefined);
 const o=offer(s);s.current=A.eventCard(o,s.calendar);
 assert.equal(s.current.eventId,'regular-supply-agreement');assert.equal(s.current.category,6);
 assert.match(s.current.description,/3 months.*Monthly bonus £750; completion bonus £1,500/);
 for(const art of A.catalogue)for(const mode of ['', 'mobile/'])assert.ok(fs.statSync(path.join(__dirname,'..','random-events','images',mode,art.art)).size>1000,art.art);
 const elements={};const $=id=>elements[id]??={classList:{toggle(){}},dataset:{},hidden:false};
 let saves=0;const scope=vm.createContext({state:s,FSGSupplyAgreements:A,$,findTracked:()=>null,renderTracker(){scope.renderBannerCompletion()},persist(){saves++},renderMobileProgress(){},renderMobileChecklist(){},renderCalendarPrompt(){},ongoingOpen:false,dashboardOpen:''});
 const gen=read('random-events/generator.js');vm.runInContext(gen.slice(gen.indexOf('function renderBannerCompletion(){'),gen.indexOf('function displayDuration(')),scope);
 scope.renderBannerCompletion();assert.equal(elements.bannerComplete.hidden,false);assert.equal(elements.bannerDecline.hidden,false);
 const click=elements.bannerComplete.onclick;click();assert.equal(A.status(s,o.id),'accepted');assert.equal(A.active(A.book(s)).length,1);assert.equal(elements.bannerDecline.hidden,true);click();assert.equal(saves,1);
 tick(s,0,11);const next=offer(s);s.current=A.eventCard(next,s.calendar);scope.renderBannerCompletion();elements.bannerDecline.onclick();assert.equal(A.status(s,next.id),'closed');assert.equal(A.active(A.book(s)).length,1);
});
test('finished unpaid bonuses stay visible in progress until settled and retain history',()=>{
 const s=make(),o=offer(s);A.accept(s,o.id);
 for(let m=10;m<=12;m++){tick(s,Math.floor(m/12),m%12);assert.ok(A.deliver(s,o.id,m));}
 assert.equal(A.active(A.book(s)).length,0);assert.equal(A.visibleProgress(s).length,1);
 for(let m=10;m<=12;m++)assert.ok(A.recordPayment(s,o.id,m));
 assert.ok(A.recordPayment(s,o.id,'completion'));assert.equal(A.visibleProgress(s).length,0);assert.equal(s.supplyAgreements.records.length,1);
});
test('normal generator selects the agreement in a photographic event batch, not a required action',()=>{
 const s=make({active:[],periodEvents:[],monthSeen:{},monthGenerated:{},frequency:'manual',minEvents:1,maxEvents:1,used:[]});
 const gen=read('random-events/generator.js'),scope=vm.createContext({state:s,FSGSupplyAgreements:A,FSGFarmSetup:S,Math:Object.assign(Object.create(Math),{random:()=>.999}),$:()=>({}),eligible:()=>[],compatibleWithBatch:()=>true,markSeen:e=>{s.monthSeen['0-10']=[e.id]},recordWeatherIncident(){},instantiate:e=>A.eventCard(A.offer(s,S,()=>0),s.calendar),showEvent:v=>{s.current=v},persist(){},renderTracker(){},renderSchedule(){},syncCleanLayout(){},monthKey:()=> '0-10',ongoingOpen:false,calendarPromptType:null});
 vm.runInContext(gen.slice(gen.indexOf('function autoTrack(v){'),gen.indexOf('// Weather compatibility:')),scope);
 vm.runInContext(gen.slice(gen.indexOf('function generate(){'),gen.indexOf("$('generate').onclick")),scope);
 assert.equal(scope.generate(),true);assert.equal(s.periodEvents.length,1);assert.equal(s.current.supplyOfferId,'supply-10');assert.equal(s.current.title,'Regular Supply Agreement – Hay');assert.equal(s.supplyAgreements.introPresented,true);assert.ok(s.current.supplyArtwork);assert.equal(s.active.length,0);
 assert.equal(scope.generate(),undefined);assert.equal(s.periodEvents.length,1);
 assert.ok(A.accept(s,s.current.supplyOfferId));assert.equal(A.active(A.book(s)).length,1);assert.equal(s.active.length,0);
});

test('first introduction guaranteed at high random value, subsequent offers remain random after reload',()=>{
 let s=make({selected:[0,3,6,9]});assert.equal(A.shouldOffer(s,S,()=>.999),true);assert.equal(s.supplyAgreements,undefined);
 const o=offer(s);A.markPresented(s);assert.equal(A.eventCard(o,s.calendar).title,'Regular Supply Agreement – Hay');
 assert.equal(A.decline(s,o.id),true);assert.equal(A.shouldOffer(s,S,()=>0),false);
 s=round(s);tick(s,0,11);assert.equal(A.shouldOffer(s,S,()=>.999),false);assert.equal(A.shouldOffer(s,S,()=>.29),true);
 s.selected=[6];assert.equal(A.shouldOffer(s,S,()=>.49),true);assert.equal(A.shouldOffer(s,S,()=>.5),false);
});
test('intro respects category, no calendar, custom mode, matching neighbours, same-month and active-contract limits',()=>{
 for(const s of [make({tracking:false}),make({calendar:null}),make({selected:[9]}),make({eventPool:'custom'}),make({neighbourMode:'realistic',neighbours:[{name:'Arable Farm',type:'arable'}]})])assert.equal(A.shouldOffer(s,S,()=>0),false);
 const s=make({neighbourMode:'realistic',neighbours:[{name:'Arable Farm',type:'arable'}]});
 assert.match(A.introductionHint(s,S),/No named neighbour/);s.neighbours.push({name:'Dairy Farm',type:'dairy'});
 assert.equal(A.shouldOffer(s,S,()=>.999),true);assert.equal(A.introductionHint(s,S),'');
 const a=offer(s);assert.ok(A.accept(s,a.id));tick(s,0,11);const b=offer(s);assert.ok(A.accept(s,b.id));tick(s,1,0);
 assert.equal(A.shouldOffer(s,S,()=>0),false);
});
test('old saved records with no intro marker retain agreement and payment records',()=>{
 const s=make(),a=offer(s);A.accept(s,a.id);A.deliver(s,a.id,10);A.recordPayment(s,a.id,10);
 tick(s,0,11);const before=round(s.supplyAgreements.records);assert.equal(A.shouldOffer(s,S,()=>.999),true);
 const o=offer(s);A.markPresented(s);assert.deepEqual(round(s.supplyAgreements.records),before);assert.ok(o);
 assert.equal(A.recordPayment(s,a.id,10),false);
});

test('a multi-specialism neighbour matches a regular supply request and retains the saved specialism snapshot',()=>{
 const s=make({neighbourMode:'realistic',neighbours:[{name:'Oakridge Farm',specialisms:['dairy','sheep'],type:'mixed'}]});
 assert.equal(A.shouldOffer(s,S,()=>.999),true);
 const a=offer(s);assert.deepEqual(round(a.specialisms),['dairy','sheep']);
 assert.equal(S.neighbourTypeLabel(A.eventCard(a,s.calendar).neighbour),'Dairy / cattle + Sheep');
 assert.ok(A.accept(s,a.id));s.neighbours[0].specialisms=['arable'];
 assert.deepEqual(round(s.supplyAgreements.records[0].specialisms),['dairy','sheep']);
});

test('public agreement slider off and four-month cooldown preserve payment records and offers',()=>{
 const s=make({eventWeights:{agreement:15},selected:[6]});assert.equal(S.agreementEligible(s,A),true);
 const a=offer(s);assert.ok(A.accept(s,a.id));assert.ok(A.deliver(s,a.id,10));assert.ok(A.recordPayment(s,a.id,10));
 for(const [year,month] of [[0,11],[1,0],[1,1]]){tick(s,year,month);assert.equal(S.agreementEligible(s,A),false);}
 tick(s,1,2);assert.equal(S.agreementEligible(s,A),true);s.eventWeights.agreement=0;assert.equal(S.agreementEligible(s,A),false);assert.equal(s.supplyAgreements.records[0].deliveries[0].paid,true);
});
