const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const ctx=vm.createContext({window:{},localStorage:{getItem:()=>null,setItem(){}},console});
vm.runInContext(read('random-events/farm-setup.js'),ctx);ctx.FSGFarmSetup=ctx.window.FSGFarmSetup;
vm.runInContext(read('random-events/haulage.js'),ctx);vm.runInContext(read('random-events/contractor.js'),ctx);
const setup=ctx.FSGFarmSetup,c=ctx.window.FSGContractor,h=ctx.window.FSGHaulage;
const state=(opts={})=>({...setup.normalize({cropsOwned:[],animalsOwned:[],...opts}),active:[],calendar:{month:6,year:0},tracking:true,monthSeen:{}});
const cultivation=h.definitions.find(e=>e.id==='local-haulage-bulk');
const neighbours=[{name:'Oakridge',type:'arable',produce:['Wheat'],requires:[]},{name:'Willow Brook',type:'chickens',produce:[],requires:['Wheat']}];
const deliveryState=(options={})=>state({neighbourMode:'realistic',neighbours,...options});

const weights=(...on)=>Object.fromEntries(setup.eventFrequencyGroups.map(([key,,value])=>[key,on.includes(key)?value:0]));
test('old contractor saves migrate without changing records, sliders can turn every group off',()=>{
 const s=deliveryState({contractWorkMode:'contractor',contractServices:['bulk','supply']});
 const w=setup.eventWeights(s,s);assert.equal(w['0'],0);assert.equal(w.haulage,65);assert.equal(w.supply,75);
 assert.equal(setup.selectedFromWeights(weights()).length,0);assert.equal(setup.eventWeights({selected:[0]}).supply,0);
 const progress={eventWeights:weights('haulage'),active:[{id:'old'}]};const r=setup.restartProgress(progress,0,1);assert.equal(r.eventWeights.haulage,65);assert.equal(r.restartBackup.progress.active[0].id,'old');
});
test('relative group weights, no bias from number of templates, zero switches off',()=>{
 const weather={id:'wet',c:0},haul={...cultivation};const s={eventWeights:{...weights('0','haulage'),'0':20,haulage:80}};
 let a=0,b=0;for(let i=0;i<1000;i++){let draw=0;const e=setup.weightedEvent([weather,...Array.from({length:50},(_,j)=>({...haul,id:'haul-'+j}))],s,[],()=>draw++===0?i/1000:0);if(e.c===0)a++;else b++;}
 assert.equal(a,200);assert.equal(b,800);assert.equal(setup.weightedEvent([weather],{eventWeights:weights()}),null);
});
test('repeat protection prefers fresh events, falls back when all are recent',()=>{
 const p=[{id:'a',c:0},{id:'b',c:0}],s={tracking:true,calendar:{year:1,month:0},monthSeen:{'0-11':['a']}};
 assert.equal(setup.recentEventPool(p,s)[0].id,'b');assert.equal(setup.recentEventPool([p[0]],s).length,1);
});
test('sheep and goats cannot receive straw or silage even with all goods ticked; mixed dairy can',()=>{
 const n={name:'Willow',type:'sheep',requires:setup.neighbourGoods,produce:[]};
 assert.equal(setup.neighbourCanReceive(n,'Straw'),false);assert.equal(setup.neighbourCanReceive(n,'Silage'),false);assert.equal(setup.neighbourCanReceive(n,'Hay'),true);
 assert.equal(setup.neighbourCanReceive({...n,specialisms:['sheep','dairy']},'Straw'),true);
 const s=deliveryState({neighbours:[{...neighbours[0],produce:['Straw','Hay']},n]});
 const bale=h.definitions.find(e=>e.id==='local-haulage-bales');assert.deepEqual(h.routes(bale,s).map(x=>x.goods).join(','),'Hay');
 assert.ok(setup.normalizeNeighbours([n])[0].requires.includes('Straw'));
});
test('slider UI replaces contractor finder, settlement text and saved setup preserved',()=>{
 const js=read('my-farm/farm-settings.js'),html=read('random-events/index.html');
 assert.match(js,/Restore default frequencies/);assert.match(js,/eventWeights: weightsFromInputs/);assert.doesNotMatch(js,/addSetupTab\('contractWork'/);assert.doesNotMatch(html,/id="contractWorkBoard"/);
 const s=deliveryState({contractServices:['bulk']});assert.match(h.prepare(cultivation,s,x=>x[0]).template,/Payment: £\{amount\}/);assert.doesNotMatch(h.prepare(cultivation,s,x=>x[0]).template,/keep only|Payment Farm|facility/);
});


test('event switches retain previous frequency, migrate zero settings, restart and restore safely',()=>{
 const initial={eventWeights:{...weights('haulage'),'haulage':85},selected:[6],active:[{id:'old'}]};
 const off=setup.updatePlaySettings(initial,{eventWeights:weights(),eventFrequencyLevels:{haulage:85},selected:[]});
 assert.equal(off.eventWeights.haulage,0);assert.equal(off.eventFrequencyLevels.haulage,85);
 assert.equal(setup.eventFrequencyLevels(JSON.parse(JSON.stringify(off))).haulage,85);
 assert.equal(setup.weightedEvent([cultivation],off),null);assert.equal(off.active[0].id,'old');
 const restarted=setup.restartProgress(off,0,2);assert.equal(restarted.eventFrequencyLevels.haulage,85);assert.equal(restarted.eventWeights.haulage,0);
 const restored=setup.restoreProgress(restarted);assert.equal(restored.eventFrequencyLevels.haulage,85);
 const on=setup.updatePlaySettings(restored,{eventWeights:{...weights(),'haulage':85},selected:[6]});assert.equal(on.eventWeights.haulage,85);
 assert.equal(setup.eventFrequencyLevels({eventWeights:weights()}).haulage,65);
});
