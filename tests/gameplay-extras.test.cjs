const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const ctx=vm.createContext({window:{},localStorage:{getItem:()=>null,setItem(){}}});
for(const file of ['farm-setup.js','haulage.js',...fs.readdirSync(path.join(root,'random-events/events')).map(x=>'events/'+x)])vm.runInContext(read('random-events/'+file),ctx);
Object.assign(ctx,ctx.window);
const {FSGFarmSetup:S,FSGHaulage:H}=ctx.window;
const j=x=>JSON.parse(JSON.stringify(x)),first=a=>a[0];
test('characters opt in, editable names, multiple responsibilities, species eligibility and no stranger',()=>{
 const old=S.normalize({cropsOwned:['Wheat']});assert.equal(old.charactersEnabled,false);assert.equal(old.characters.length,3);
 assert.equal(S.characterFor({category:0},old,first),undefined);
 const st=S.normalize({charactersEnabled:true,characters:[{name:'  Jo  ',portrait:30,roles:['Livestock: Sheep','Crops & fields']},{name:'Alex',portrait:12,roles:['Livestock: Pigs']},{name:'Sam',portrait:4,roles:['Mechanic','Accountant']},{name:'Invalid',portrait:999,roles:['Mechanic']}]});
 assert.deepEqual(j(st.characters.map(c=>c.name)),['Jo','Alex','Sam']);
 assert.equal(S.characterFor({category:3,animalSpecies:'Sheep'},st,first).name,'Jo');
 assert.equal(S.characterFor({category:3,animalSpecies:'Pigs'},st,first).name,'Alex');
 assert.equal(S.characterFor({category:3,animalSpecies:'Cattle'},st,first),undefined);
 assert.equal(S.characterFor({category:2},st,first).name,'Sam');
 assert.equal(S.characterFor({category:5},st,first).name,'Sam');
 assert.equal(S.characterFor({category:0,neighbour:{name:'Neighbour'}},st,first),undefined);
 assert.deepEqual(j(S.normalize(j(st))),j(st));
});
test('facilities remain optional and disabled settings round-trip; dealer never receives',()=>{
 const farm=(name,produce,requires)=>({name,type:'other',produce,requires});
 const st=S.normalize({neighbourMode:'realistic',neighbours:[farm('Farm A',['Wheat'],['Seed']),farm('Farm B',['Wheat'],['Wheat','Seed'])],facilities:{merchant:{enabled:true,name:'Merchant',produce:['Wheat','Seed'],requires:['Wheat','Seed']},dealership:{enabled:true,name:'Dealer',produce:['Seed'],requires:['Wheat']}}});
 assert.deepEqual(j(st.facilities.dealership.requires),[]);
 const rs=H.definitions.filter(x=>x.haulageKind==='pallets'||x.haulageKind==='bulk').filter(x=>!x.supplyDelivery).flatMap(e=>H.routes(e,st));
 assert.ok(rs.some(r=>r.n.name==='Merchant'&&r.d.name==='Farm A'));
 assert.ok(rs.some(r=>r.n.name==='Farm A'&&r.d.name==='Merchant'));
 assert.ok(rs.some(r=>r.n.name==='Dealer'&&r.d.name==='Merchant'));
 assert.ok(rs.some(r=>r.n.name==='Dealer'&&r.d.name==='Farm B'));
 assert.ok(rs.some(r=>r.n.name==='Farm A'&&r.d.name==='Farm B'));
 assert.ok(rs.every(r=>r.d.name!=='Dealer'&&r.n.name!==r.d.name));
 const off=S.normalize({...st,facilities:{...st.facilities,dealership:{...st.facilities.dealership,enabled:false}}});
 assert.deepEqual(j(off.facilities.dealership.produce),['Seed']);assert.ok(H.definitions.flatMap(e=>H.routes(e,off)).every(r=>r.n?.name!=='Dealer'));
});
test('free surplus collections retain quantities, no repetitive instructions',()=>{
 for(const [id,qty] of [['neighbour-2026-manure','8,000'],['neighbour-2026-slurry','10,000']]){
  const event=ctx.window.FSG_EVENT_CATEGORIES[6].find(e=>e.id===id);
  const card=H.prepare(S.neighbourEventVariant(event,{neighbourMode:'casual'},first),{},first);
  assert.equal(card.freeCollection,true);assert.match(card.template,new RegExp(qty+' litres'));assert.match(card.template,/free of charge/);assert.doesNotMatch(card.template,/Payment Farm|reimburse/);
 }
});
test('30 unique portrait assets are available and cached',()=>{
 const crypto=require('node:crypto'),hashes=new Set();
 for(let i=1;i<=30;i++){const b=fs.readFileSync(path.join(root,'random-events/images/characters/person-'+i+'.webp'));assert.equal(b.toString('ascii',8,12),'WEBP');assert.ok(b.length>1000);hashes.add(crypto.createHash('sha256').update(b).digest('hex'))}
 assert.equal(hashes.size,30);assert.match(read('random-events/service-worker.js'),/length:30/);
});
test('restart control lives in calendar and cloud progress does not carry mutable setup',()=>{
 const html=read('my-farm/index.html');const calendar=html.slice(html.indexOf('id="farm-calendar-settings"'),html.indexOf('id="farm-event-settings"'));assert.match(calendar,/id="game-options"/);assert.doesNotMatch(html.slice(html.indexOf('id="farm-settings-navigation"'),html.indexOf('</nav>',html.indexOf('id="farm-settings-navigation"'))),/game-options/);
 assert.match(read('random-events/generator.js'),/charactersEnabled, characters, facilities, \.\.\.progress/);
});
