const {test}=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm'), path=require('node:path');
const get=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const c=vm.createContext({window:{},localStorage:{getItem:()=>null,setItem(){}}});
vm.runInContext(get('random-events/farm-setup.js'),c);
vm.runInContext(get('random-events/events/community.js'),c);
const api=c.window.FSGFarmSetup, events=c.window.FSG_EVENT_CATEGORIES[9], plain=x=>JSON.parse(JSON.stringify(x));
const named={neighbourMode:'realistic',neighbours:[{name:'Oakridge Farm',farmer:'Arthur Giles',type:'mixed',location:'19',deliveryPoint:'North yard'}]};
const ids=Array.from({length:24},(_,i)=>'book-09-'+(264+i)).concat('neighbour-2026-community');
test('all community events retained, action and metadata work in each mode',()=>{
 assert.deepEqual(plain(events.map(e=>e.id)),ids);
 for(const e of events){
  assert.equal(e.c,9); assert.ok(e.p); assert.match(e.template,/\n\n(?:ACTION REQUIRED|OPPORTUNITY): /);
  for(const mode of [{neighbourMode:'casual'}, {neighbourMode:'realistic',neighbours:[]},named]){
   assert.ok(api.neighbourEventEligible(e,mode),e.id);
   const v=api.neighbourEventVariant(e,mode,a=>a[0]);
   assert.equal(v.template.split('\n\n')[1],e.template.split('\n\n')[1]);
   assert.doesNotMatch(v.template,/\{(?:farmer|farm|destination|point)\}|North yard/);
   for(const k of ['id','p','duration','eventType','seasonMonths','animals','neighbourArtwork'])assert.deepEqual(v[k],e[k]);
   if(mode===named&&e.communityStory){assert.match(v.template,/Arthur Giles at Oakridge Farm/);assert.equal(v.neighbour.name,'Oakridge Farm');}
   else {assert.doesNotMatch(v.template,/Oakridge Farm/);assert.equal(v.neighbour,undefined);}
  }
 }
});
test('donations distinguish sales from expenses and correct destinations',()=>{
 const action=id=>events.find(e=>e.id===id).template.split('\n\n')[1];
 assert.match(action('book-09-276'),/Sell 5,000 litres of stored grain.*donate the sale proceeds/);
 assert.match(action('neighbour-2026-community'),/OPPORTUNITY: If you wish.*donate the sale proceeds/);
 assert.match(action('book-09-278'),/livestock market.*donate the sale proceeds/);
 for(const id of ['book-09-272','book-09-273','book-09-274'])assert.match(action(id),/livestock market.*keep the sale proceeds/i);
 for(const [id,amount] of [['book-09-266','£500'],['book-09-270','£500'],['book-09-279','£200']])assert.ok(action(id).includes(amount));
 assert.match(action('book-09-277'),/Donate.*logs.*Unload at a suitable off-road gathering point/);
 for(const e of events){assert.doesNotMatch(e.template,/Payment Farm/);assert.ok(e.template.length<260,e.id);}
 assert.deepEqual(plain(events[0].seasonMonths),[7]);
 assert.deepEqual(plain(events.find(e=>e.id==='book-09-277').seasonMonths),[10]);
 assert.equal(api.conciseEventText('Pay £1,000 from your farm to the Payment Farm as a donation. If you play without a Payment Farm, record the amount as a roleplay expense instead.'),'Donate £1,000 to the appeal.');
});
test('generator renders named community organiser without a misleading delivery point or location, preserving other event cards',()=>{
 class Node{constructor(tag){this.tag=tag;this.children=[];}append(...v){this.children.push(...v)}replaceChildren(){this.children=[]}}
 const footer=new Node('details'),src=get('random-events/generator.js');
 const s=vm.createContext({$:()=>footer,document:{createElement:t=>new Node(t)},state:named,FSGFarmSetup:api});
 vm.runInContext(src.slice(src.indexOf('function renderEventNeighbour('),src.indexOf('function showEvent(')),s);
 const e=api.neighbourEventVariant(events[12],named,a=>a[0]);
 const labels=()=>footer.children[0].children[1].children.map(n=>n.textContent);
 for(const mobile of [true,false]){
  s.renderEventNeighbour({...e,category:9},mobile);
  assert.deepEqual(labels(),['Oakridge Farm','Organiser: Arthur Giles']);assert.equal(footer.hidden,false);
  assert.match(footer.children[0].children[0].src,mobile?/mobile\//:/desktop\//);
 }
 s.renderEventNeighbour({...e,category:6},false);assert.deepEqual(labels(),['Oakridge Farm','Farmer: Arthur Giles','Farm location: 19','Delivery point: North yard']);
 s.renderEventNeighbour({category:9},false);assert.equal(footer.hidden,true);assert.equal(footer.children.length,0);
});
test('release cache loads revised event data and generator in full app and demo',()=>{
 const full=get('random-events/index.html'),demo=get('random-events/demo.html'),sw=get('random-events/service-worker.js'),startup=get('random-events/farm-events-start.js');
 for(const p of [full,demo,sw])assert.ok(p.includes('community.js?v=community-rewrite-2'));
 for(const p of [full,sw])assert.ok(p.includes('farm-setup.js?v=event-switch-1')&&p.includes('farm-events-start.js?v=event-switch-1'));
 for(const p of [startup,sw])assert.ok(p.includes('generator.js?v=event-switch-1'));
});
