const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const ctx=vm.createContext({window:{},localStorage:{getItem:()=>null,setItem(){}},console});
vm.runInContext(read('random-events/farm-setup.js'),ctx);ctx.FSGFarmSetup=ctx.window.FSGFarmSetup;
vm.runInContext(read('random-events/haulage.js'),ctx);vm.runInContext(read('random-events/contractor.js'),ctx);
const setup=ctx.FSGFarmSetup,c=ctx.window.FSGContractor,h=ctx.window.FSGHaulage;
const state=(opts={})=>({...setup.normalize({cropsOwned:[],animalsOwned:[],...opts}),active:[],calendar:{month:6,year:0},tracking:true,monthSeen:{}});
const cultivation=c.definitions.find(e=>e.contractService==='cultivation');
test('old saves stay farming only; explicitly empty services remain empty',()=>{
 assert.equal(setup.normalize({}).contractWorkMode,'farm');assert.equal(setup.normalize({contractServices:[]}).contractServices.length,0);
 assert.equal(c.manualOptions(state(),h).length,0);assert.equal(c.allows(cultivation,state()),false);
});
test('mixed and contractor modes respect service selections independently of own crops',()=>{
 for(const mode of ['mixed','contractor']){
 const s=state({contractWorkMode:mode,contractServices:['cultivation']});
 assert.equal(s.cropsOwned.length,0);assert.equal(s.animalsOwned.length,0);
 assert.equal(c.manualOptions(s,h).length,1);assert.equal(c.manualOptions(s,h)[0].id,cultivation.id);
 assert.equal(c.allows({c:1},s),mode==='mixed');
 }
});
test('manual work is optional, uses actual contracts and does not promise duplicate pay',()=>{
 for(const e of c.definitions){assert.equal(e.tradeOffer,true);assert.match(e.template,/normal game contract payment only/);assert.match(e.template,/If no matching job exists, decline/);}
 const s=state({contractWorkMode:'mixed',contractServices:['cultivation']});
 const card={id:'job-1',eventId:cultivation.id,completed:false};s.active=[card];
 assert.equal(c.manualOptions(s,h).length,0);
 card.completed=true;s.monthSeen={'0-6':[cultivation.id]};assert.equal(c.manualOptions(s,h).length,0);
 s.calendar.month++;assert.equal(c.manualOptions(s,h).length,1);
 s.tracking=false;s.contractWorkOffers=[{...card,completed:false,id:'job-2'}];assert.equal(c.manualOptions(s,h).length,0);
 s.contractWorkOffers[0].completed=true;assert.equal(c.manualOptions(s,h).length,1);
});
test('custom contracts work with custom-only mode and other categories are excluded',()=>{
 const s=state({contractWorkMode:'contractor',eventPool:'custom',contractServices:[],customEvents:[
 {id:'custom-aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',title:'Custom contract',description:'Work',action:'Complete',category:6,enabled:true},
 {id:'custom-bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',title:'Custom farm event',description:'Work',action:'Complete',category:1,enabled:true}]});
 assert.equal(c.manualOptions(s,h).length,1);assert.equal(c.manualOptions(s,h)[0].t,'Custom contract');
});
test('setup and public game load contractor mode; shared save settings are preserved',()=>{
 const settings=read('my-farm/farm-settings.js'),html=read('random-events/index.html'),gen=read('random-events/generator.js');
 assert.match(settings,/contractWorkMode:data.get\('contractWorkMode'\)/);assert.match(settings,/contractServices:data.getAll\('contractServices'\)/);
 assert.match(html,/id="contractWorkBoard"/);assert.match(html,/contractor\.js\?v=1/);assert.match(gen,/contractWorkMode, contractServices, \.\.\.progress/);
});
