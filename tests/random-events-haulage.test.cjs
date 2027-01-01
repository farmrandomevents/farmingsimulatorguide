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
test('old farms, opt-in facilities and save round-trip preserve stock and choices',()=>{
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
  const v=H.prepare(e,s,first);assert.match(v.template,/Oakridge Farm.*Merchant Depot/s);assert.match(v.template,/Hand over all sale proceeds/);assert.match(v.template,/keep only the £\{amount\} haulage fee/);assert.match(v.template,/free contract-stock facility/);assert.equal(v.tradeOffer,true);
  assert.equal(H.eligible(e,{...s,neighbourMode:'casual'}),false);
  assert.equal(H.eligible(e,{...s,neighbours:[source]}),false);
  assert.equal(H.eligible(e,{...s,neighbours:[source,{...depot,requires:[],produce:[]}]}),false);
 }
});
test('swap must match own crop and another crop, equipment hire must be declared',()=>{
 const swap=H.definitions[3],loan=H.definitions[4];assert.equal(H.routes(swap,s).length,1);assert.equal(H.routes(swap,{...s,cropsOwned:[]}).length,0);
 assert.match(H.prepare(swap,s,first).template,/5,000 litres of barley.*equal market value of wheat/s);
 assert.match(H.prepare(loan,s,first).template,/£150.*return it in good order/s);
 assert.equal(H.routes(loan,{...s,neighbours:[depot]}).length,0);
});
test('all existing category-6 events remain individually usable with exact quantity and rewards, no free valuable crops',()=>{
 assert.equal(cats[6].length,36);
 for(const e of cats[6]){
  const v=H.prepare(S.neighbourEventVariant(e,{neighbourMode:'casual'},first),s,first);
  assert.equal(v.id,e.id);assert.equal(v.p,e.p);assert.equal(v.eventType,e.eventType);
  assert.deepEqual(j(v.amounts??null),j(e.amounts??null));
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
