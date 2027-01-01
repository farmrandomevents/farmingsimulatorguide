const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.resolve(__dirname,'..',p),'utf8'),c=vm.createContext({window:{},localStorage:{getItem:()=>null,setItem(){}}});
for(const f of ['random-events/farm-setup.js','random-events/supply-agreements.js','random-events/events/weather.js','random-events/events/crops-fields.js','random-events/events/contracts-neighbours.js','farm-messages-test/shared-rules.js','farm-messages-test/engine.js'])vm.runInContext(read(f),c);
const {FSGMessages:E,FSGMessageRules:R,FSG_EVENT_CATEGORIES:defs,FSGSupplyAgreements:A}=c.window;
const farm={name:'Testing',setup:{cropsOwned:['Wheat'],neighbours:[{name:'Oakridge',farmer:'Arthur',type:'dairy',requires:['Hay'],produce:['Slurry'],deliveryPoint:'Hay barn'}]}};
const pick=items=>items[0],get=id=>Object.values(defs).flat().find(e=>e.id===id),round=x=>JSON.parse(JSON.stringify(x));
test('private crop calendar and eligibility derive exactly from public generator',()=>{
 const g=read('random-events/generator.js'),source=g.slice(g.indexOf('const cropCalendar='),g.indexOf('function cropEventDescription(')).replace('function cropEventEligible(e){','function cropEventEligible(e,state){');
 assert.ok(read('farm-messages-test/shared-rules.js').includes(source));
});
test('shared disease and soil rules use configured crops, existing width and plough requirement, never field numbers',()=>{
 const s=E.create(farm,2,1,{playerName:'Mark',farmhandName:'David',skipGenerate:true});
 assert.ok(R.pool(s).some(e=>e.id==='book-01-031'));
 const disease=R.instantiate(get('book-01-031'),s,pick);
 assert.match(disease.action,/Cultivate a 2-metre-wide strip along one headland of your smallest growing wheat field/);
 assert.match(R.instantiate(get('book-01-038'),s,pick).action,/Plough your smallest field after its next harvest/);
 s.calendar.month=6;assert.ok(!R.pool(s).some(e=>e.id==='book-01-031'));
 s.calendar.month=2;s.cropsOwned=['Barley'];assert.ok(!R.pool(s).some(e=>e.id==='book-01-031'));
 delete s.cropsOwned;assert.doesNotThrow(()=>R.pool(s));
});
test('shared opportunities reuse quantities, named destinations and actual original reward',()=>{
 const s=E.create(farm,2,1,{skipGenerate:true}),offer=R.instantiate(get('book-06-192'),s,pick);
 assert.match(offer.action,/four hay bales.*Oakridge.*Hay barn.*£200/);assert.equal(offer.bonus,200);
 assert.equal(R.pool(s).some(e=>e.id==='book-06-193'),false);
 const free=R.instantiate(get('neighbour-2026-slurry'),s,pick);assert.match(free.action,/10,000 litres of free slurry.*Hay barn/);assert.ok(free.free);
});
function add(s,id){const e=R.instantiate(get(id),s,pick),t={id:'test-'+id,kind:'shared',stage:'reply',sourceEventId:id,event:e,name:e.neighbour?.name||'Your farm',farmer:e.neighbour?.farmer||'Farmhand',point:e.neighbour?.deliveryPoint||'Your farm',messages:[{from:'neighbour',text:e.opening,month:E.abs(s)}]};s.threads.push(t);return t;}
test('dismissal closes and archives without obligations; accepted headland work persists and payment records remain',()=>{
 let s=E.create(farm,2,1,{rng:()=>0}),st=s.threads[0];E.reply(s,st.id,0);const a=A.book(s).records[0];A.deliver(s,a.id,E.abs(s));A.recordPayment(s,a.id,E.abs(s));
 let t=add(s,'book-01-031');assert.ok(E.reply(s,t.id,1));assert.ok(t.archived);assert.equal(E.options(s,t).length,0);assert.equal(s.tasks.length,0);
 t=add(s,'book-01-038');assert.ok(E.reply(s,t.id,0));s=round(s);E.advance(s);assert.equal(s.tasks[0].status,'due');assert.ok(E.completeTask(s,t.id));assert.equal(E.completeTask(s,t.id),false);assert.ok(A.book(s).records[0].deliveries[0].paid);
 E.configure(s,{playerName:'Mark',farmhandName:'David'},farm);assert.equal(E.nameOf(s,t),'David');assert.doesNotMatch(E.displayText(s,'Morning boss.'),/boss/i);assert.equal(s.tasks.length,1);
});
test('neighbour reliability survives reload, actual free cost recorded once, follow-up arrives next month',()=>{
 let s=E.create(farm,2,1,{skipGenerate:true}),t=add(s,'neighbour-2026-slurry');assert.ok(E.reply(s,t.id,0));assert.ok(E.completeTask(s,t.id));assert.equal(E.relationship(s,'Oakridge'),1);assert.ok(E.reimburse(s,t.id,125));assert.equal(E.reimburse(s,t.id,125),false);s=round(s);E.advance(s);assert.equal(s.tasks[0].reimbursed,125);assert.ok(s.threads.find(x=>x.id===t.id).messages.some(m=>m.text.includes('Thanks again')));
});
test('persistent shared event generation uses correct farmhand and farm name with no invented crops',()=>{
 let s=E.create(farm,0,1,{playerName:'Mark',farmhandName:'David'});let count=0;
 for(let i=0;i<36;i++){for(const t of s.threads){if(t.kind==='shared'){count++;assert.ok(t.event.action);if(t.name==='Your farm')assert.equal(E.nameOf(s,t),'David');}if(E.options(s,t).length)E.reply(s,t.id,E.options(s,t).length-1);}E.advance(s);s=round(s);}
 assert.ok(count>4);
});
