const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const c=vm.createContext({window:{},localStorage:{getItem:()=>null,setItem(){}}});
for(const f of ['farm-setup.js',...fs.readdirSync(path.join(root,'random-events/events')).map(x=>'events/'+x),'supply-agreements.js','haulage.js'])vm.runInContext(read('random-events/'+f),c);
Object.assign(c,c.window);
const {FSGHaulage:H,FSGFarmSetup:S,FSGSupplyAgreements:A,FSG_EVENT_CATEGORIES:cats}=c.window;
const j=x=>JSON.parse(JSON.stringify(x)),first=a=>a[0];
const farm=(name,produce,requires,dispatch=[],receive=[],hire=[])=>({name,type:'mixed',deliveryPoint:name+' yard',location:'19',produce,requires,haulage:{dispatch,receive,hire}});
const source=farm('Oakridge Farm',['Wheat','Straw','Seed'],['Barley'],['bulk','bales','pallets'],['bulk'],['Trailer']);
const depot=farm('Merchant Depot',['Barley'],['Wheat','Straw','Seed'],['bulk'],['bulk','bales','pallets']);
const s={neighbourMode:'realistic',neighbours:[source,depot],cropsOwned:['Barley'],selected:[6],tracking:true,calendar:{month:6,year:0}};
test('old farms and save round-trip preserve stock and choices',()=>{
 const old={name:'Old Farm',type:'dairy',produce:['Milk'],requires:[]};
 assert.equal(S.normalizeNeighbours([old])[0].haulage,undefined);
 const a=S.normalize(s);assert.deepEqual(j(a.neighbours[0].haulage),source.haulage);
 S.save(a); // storage mock intentionally empty; compare JSON round-trip
 assert.deepEqual(j(S.normalize(j(a))),j(a));
 assert.equal(H.routes(H.definitions[0],{...s,neighbours:[old,depot]}).length,0);
});
test('bulk, pallet and bale routes pair actual compatible goods and two different farms',()=>{
 for(const [i,g] of ['Wheat','Seed','Straw'].entries()){
  const e=H.definitions[i],routes=H.routes(e,s);assert.ok(routes.length);
  const r=routes[0];assert.equal(r.goods,g);assert.notEqual(r.n.name,r.d.name);
  const v=H.prepare(e,s,first);assert.match(v.template,/Oakridge Farm.*Merchant Depot/s);assert.match(v.template,/Payment: £\{amount\}/);assert.doesNotMatch(v.template,/keep only|Hand over|facility/);assert.equal(v.tradeOffer,true);
  assert.equal(H.eligible(e,{...s,neighbourMode:'casual'}),false);
  assert.equal(H.eligible(e,{...s,neighbours:[source]}),false);
  assert.equal(H.eligible(e,{...s,neighbours:[source,{...depot,requires:[],produce:[]}]}),false);
 }
});
test('swap must match own crop and another crop, equipment hire must be declared',()=>{
 const swap=H.definitions.find(e=>e.haulageKind==='swap'),loan=H.definitions.find(e=>e.haulageKind==='hire');assert.equal(H.routes(swap,s).length,1);assert.equal(H.routes(swap,{...s,cropsOwned:[]}).length,0);
 assert.match(H.prepare(swap,s,first).template,/5,000 litres of barley.*equal market value of wheat/s);
 assert.match(H.prepare(loan,s,first).template,/£150.*return it in good order/s);
 assert.equal(H.routes(loan,{...s,neighbours:[depot]}).length,0);
});
test('all existing category-6 events remain individually usable with exact quantity and rewards, no free valuable crops',()=>{
 assert.equal(cats[6].length,36);
 for(const e of cats[6]){
  const v=H.prepare(S.neighbourEventVariant(e,{neighbourMode:'casual'},first),{...s,neighbourMode:'casual'},first);
  assert.equal(v.id,e.id);assert.equal(v.p,e.id==='neighbour-2026-harvest-help'?'crop-delivery':e.p);assert.equal(v.eventType,e.eventType);
  assert.deepEqual(j(v.amounts??null),e.id==='neighbour-2026-harvest-help'?[550]:j(e.amounts??null));
  assert.match(v.template,/OPPORTUNITY:/);assert.doesNotMatch(v.template,/weekend|this week|\{(?:destination|farmer)\}/);assert.equal(v.tradeOffer,true);
  if(/free (?:load|slurry|manure)/i.test(v.template))assert.match(e.id,/slurry|manure/);
  if(/surplus-straw|hay-surplus|grain-surplus/.test(e.id))assert.match(v.template,/pay the purchase price once/i);
 }
 assert.equal(H.eligible(cats[6].find(e=>e.id==='neighbour-2026-hay-surplus'),{calendar:{month:0}}),false);
});
test('all other categories preserve original gameplay instructions and reward arrays',()=>{
 let count=0;for(const [key,events] of Object.entries(cats))if(key!=='6')for(const e of events){
  const v=H.prepare(e,s,first);assert.equal(v.id,e.id);assert.equal(v.p,e.p);
  assert.equal((v.template||'').split('\n\n').slice(1).join('\n\n'),(e.template||'').split('\n\n').slice(1).join('\n\n'));
  count++;
 }
 assert.equal(count,290);
});
test('decline happens once, preserves contract terms, accepted and completed records cannot be declined',()=>{
 const event={tradeOffer:true,id:'test',actionRequired:true,description:'Exact original terms',completed:false};
 assert.equal(H.decline(event,s.calendar),true);assert.equal(H.decline(event,s.calendar),false);
 assert.equal(event.actionRequired,false);assert.equal(event.declined,true);assert.equal(event.description,'Exact original terms');
 assert.equal(H.decline({tradeOffer:true,completed:true},s.calendar),false);
 assert.equal(H.decline({tradeOffer:false,completed:false},s.calendar),false);
});
test('supply agreements retain original quantities, bonus records and duration rules',()=>{
 const farmState={...s,neighbours:[depot],supplyAgreements:{records:[],offer:null,lastOfferMonth:null,highWater:null}};
 const o=A.offer(farmState,S,()=>0);assert.ok(o);assert.ok(o.months>=3&&o.months<=6);assert.ok(A.accept(farmState,o.id));assert.ok(A.deliver(farmState,o.id,o.month));assert.ok(A.recordPayment(farmState,o.id,o.month));assert.equal(A.recordPayment(farmState,o.id,o.month),false);
 assert.equal(A.recordPayment(JSON.parse(JSON.stringify(farmState)),o.id,o.month),false);
});

test('public feed routes obey each specialism, even if all goods are selected; saved lists remain intact',()=>{
 const goods=S.neighbourGoods;
 const expected={dairy:['Hay','Grass','Silage','TMR','Straw'],sheep:['Hay','Grass'],goats:['Hay','Grass'],chickens:['Wheat','Barley','Sorghum'],horses:['Oats','Sorghum','Hay','Straw'],pigs:['Maize','Sorghum','Wheat','Barley','Soybeans','Canola','Sunflowers','Potatoes','Sugar Beet','Pig feed','Straw'],arable:[]};
 const feed=[...new Set(Object.values(expected).flat())];
 for(const [type,wanted] of Object.entries(expected)){
   const n={name:type,type,requires:[...goods],produce:[]};
   const state={...s,eventWeights:{haulage:65,supply:75},neighbours:[{name:'Source',type:'arable',produce:goods,requires:[]},n]};
   const results=H.definitions.filter(e=>['bulk','bales','pallets'].includes(e.haulageKind)&&!e.supplyDelivery).flatMap(e=>H.routes(e,state)).map(r=>r.goods).filter(g=>feed.includes(g));
   assert.deepEqual([...results].sort(),[...wanted].sort(),type);
   for(const g of feed)assert.equal(S.suitableNeighbours({c:6,neighbourNeed:g},state).some(x=>x.name===type),wanted.includes(g),type+' '+g);
   assert.deepEqual(j(S.normalizeNeighbours([n])[0].requires),j(goods));
 }
 const n={name:'Mixed',specialisms:['arable','sheep','pigs'],requires:goods};
 for(const g of ['Hay','Grass','Maize','Sorghum','Straw'])assert.ok(S.neighbourCanReceive(n,g));
 assert.equal(S.neighbourCanReceive(n,'Silage'),false);
 assert.ok(S.neighbourCanReceive({...n,specialisms:['other']},'Silage'));
 assert.equal(S.neighbourCanReceive({...n,requires:[]},'Hay'),false);
});

test('pig bulk collection and supply weight maize and sorghum four times each other available crop',()=>{
 const g=['Maize','Sorghum','Wheat','Barley','Soybeans','Canola','Sunflowers','Potatoes','Sugar Beet'];
 const pig={name:'Pig Farm',type:'pigs',produce:[],requires:g};
 const st={...s,eventWeights:{haulage:65,supply:75},neighbours:[{name:'Source',type:'arable',produce:g,requires:[]},pig]};
 for(const e of H.definitions.filter(x=>x.haulageKind==='bulk')){
   const routes=H.routes(e,st);assert.equal(routes.length,g.length);
   let captured;const card=H.prepare(e,st,a=>{captured??=a;return a[0]});
   for(const crop of g)assert.equal(captured.filter(r=>r.goods===crop).length,['Maize','Sorghum'].includes(crop)?4:1);
   assert.match(card.template,/Pig Farm/);
 }
 assert.ok(S.neighbourDefaults('pigs').requires.includes('Sorghum'));
});

test('regular public agreements use compatible goods, weight base crops, preserve existing records and leave legacy catalogue alone',()=>{
 const pig={name:'Pig Farm',type:'pigs',produce:[],requires:S.neighbourGoods};
 const st={...s,eventWeights:{agreement:15},neighbours:[pig]};
 const counts={};
 for(let i=0;i<300;i++){
   const t=j(st);let step=0;const a=A.offer(t,S,()=>step++===0?(i+.5)/300:0);
   counts[a.need]=(counts[a.need]||0)+1;
   assert.ok(S.neighbourCanReceive(pig,a.need));
 }
 for(const g of ['Maize','Sorghum'])assert.ok(counts[g]>=4*counts.Wheat-1);
 for(const g of ['Soybeans','Canola','Sunflowers','Potatoes','Sugar Beet'])assert.ok(counts[g]>0);
 assert.equal(counts.Hay,undefined);assert.equal(counts.TMR,undefined);
 const t=j(st),a=A.offer(t,S,()=>0);assert.ok(A.accept(t,a.id));assert.ok(A.deliver(t,a.id,a.month));assert.ok(A.recordPayment(t,a.id,a.month));const record=j(t.supplyAgreements.records);
 t.neighbours[0].requires=[];assert.equal(A.offer(t,S,()=>0),null);assert.deepEqual(j(t.supplyAgreements.records),record);
 const legacy={...s,neighbours:[{...pig,requires:['Sorghum']}]};assert.equal(A.offer(legacy,S,()=>0),null);
});


test('harvest help is a specific optional fee-only grain job; slurry wording is concise and no job requires the game contract board',()=>{
 const harvest=cats[6].find(e=>e.id==='neighbour-2026-harvest-help');
 const named={...s,neighbours:[{name:'Oakridge',farmer:'Arthur Giles',type:'arable',produce:['Wheat'],requires:[]}]};
 const v=H.prepare(S.neighbourEventVariant(harvest,named,first),named,first);
 assert.equal(v.t,'Harvest Help');assert.equal(v.neighbour.name,'Oakridge');assert.match(v.template,/10,000 litres of wheat.*Oakridge.*grain merchant/s);assert.deepEqual(j(v.amounts),[550]);assert.equal(v.tradeOffer,true);assert.doesNotMatch(v.template,/contract/i);
 assert.equal(H.eligible(harvest,{...named,neighbours:[{...named.neighbours[0],produce:['Grass']}]}),false);
 const slurry=cats[6].find(e=>e.id==='neighbour-2026-slurry'),dairy={...named,neighbours:[{name:'Meadow View Farm',farmer:'George Smith',type:'dairy',produce:['Slurry'],requires:[]}]};
 const sl=H.prepare(S.neighbourEventVariant(slurry,dairy,first),dairy,first);
 assert.equal(sl.t,'Surplus Slurry');assert.match(sl.template,/own fields.*10,000 litres of slurry from Meadow View Farm.*free of charge/s);
 assert.doesNotMatch(sl.template,/reimburse|Payment Farm/);assert.equal(sl.tradeOffer,true);
 for(const e of cats[6]){const casual={...s,neighbourMode:'casual'};const v=H.prepare(S.neighbourEventVariant(e,casual,first),casual,first);assert.doesNotMatch(v.template,/available contract|game contract|nearby transport contract|contract income/i);}
 const weather=cats[0].find(e=>e.id==='weather-2026-25');assert.equal(H.prepare(weather,s).tradeOffer,true);
 const gen=read('random-events/generator.js');assert.match(gen,/Deliver two hay bales to a suitable livestock farm/);assert.doesNotMatch(gen,/Complete the available contract/);
});


test('seasonal demand weights suitable goods, varies quantities with proportional fees and offers an optional dated premium',()=>{
 assert.equal(H.seasonalWeight('Seed',3),2);assert.equal(H.seasonalWeight('Seed',0),1);
 assert.equal(H.seasonalWeight('Hay',6),2);assert.equal(H.seasonalWeight('Wheat',9),2);
 const e=H.definitions.find(x=>x.id==='local-haulage-bulk'),st={...s,calendar:{month:6,year:1,day:2}};
 const base=H.prepare(e,st,first);
 let i=0;const small=H.prepare(e,st,a=>i++===1?a[1]:a[0]);assert.match(small.template,/5,000 litres/);assert.ok(small.amounts[0]<base.amounts[0]);
 i=0;const big=H.prepare(e,st,a=>i++===1?a[2]:a[0]);assert.match(big.template,/15,000 litres/);assert.ok(big.amounts[0]>base.amounts[0]);
 i=0;const urgent=H.prepare(e,st,a=>i++===2?a.at(-1):a[0]);assert.match(urgent.template,/£700 by the end of July, Day 2, Year 2 \(otherwise £\{amount\}\)/);assert.equal(urgent.amounts[0],550);
 const endings=new Set();for(let index=0;index<5;index++){let step=0;endings.add(H.prepare(e,st,a=>step++===3?a[index]:a[0]).template.split('\n\n')[0]);}assert.equal(endings.size,5);
});
test('route history prefers a new customer and crop, occasionally returns to a completed customer, never rewards declined jobs',()=>{
 const e=H.definitions.find(x=>x.id==='local-supply-bulk');
 const neighbours=[{name:'A',type:'pigs',requires:['Maize'],produce:[]},{name:'B',type:'chickens',requires:['Wheat'],produce:[]}];
 const history=[{deliveryRoute:{source:'A',customer:'A',goods:'Maize'},completed:true,created:{year:0,month:5}}];
 const state={...s,neighbours,active:history};
 assert.equal(H.prepare(e,state,first).deliveryRoute.customer,'B');
 const later={...state,calendar:{year:0,month:10}};
 let i=0;const returning=H.prepare(e,later,a=>i++===0?a.at(-1):a[0]);assert.equal(returning.deliveryRoute.customer,'A');assert.match(returning.template,/previous delivery/);
 const declined={...later,active:[{...history[0],declined:true}]};assert.doesNotMatch(H.prepare(e,declined,first).template,/previous delivery/);
 assert.equal(H.prepare(e,{...state,neighbours:[neighbours[0]]},first).deliveryRoute.customer,'A');
});
