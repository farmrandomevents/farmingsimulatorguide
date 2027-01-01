/* Private career extension. Public Random Events and shared farm records remain read-only. */
window.FSGMessagesPhase=(()=>{
'use strict';
const S=window.FSGFarmSetup,E=window.FSGMessages,R=window.FSGMessageRules,A=window.FSGSupplyAgreements;
const clean=(v,n=80)=>String(v??'').trim().slice(0,n),key=v=>clean(v).toLowerCase(),copy=E.clone;
const roles=[['manager','Farm manager','David Miller','🧑🏼‍🌾'],['machinery','Machinery specialist','Steve Harris','👨🏻‍🔧'],['arable','Arable farmhand','Tom Wilson','👨🏼‍🌾'],['livestock','Livestock farmhand','Rachel Bennett','👩🏻‍🌾'],['general','General farmhand','Sam Carter','🧑🏽‍🌾']];
const types=['Tractor',...S.machineryNames,'Cultivator','Plough','Roller','Slurry tanker','Telehandler','Grass trailer'];
const bulk=['Wheat','Barley','Oats','Maize','Sorghum','Hay','Straw','Silage','Grass','Manure','Slurry','TMR','Pig feed','Seed','Fertiliser','Lime'];
const portraits=['🧑🏼‍🌾','👨🏻‍🔧','👨🏼‍🌾','👩🏻‍🌾','🧑🏽‍🌾','👩🏼‍🌾','👨🏾‍🌾','👨🏻‍🌾'];
const personalities=['Practical','Friendly','Cautious','Straight-talking','Talkative','Business-minded','Grumpy','Generous','Easy-going'];
function init(s,farm){
 if(!s)return s;
 s.phase??={layout:'phone',fields:[],equipment:[],staff:roles.map(([id,role,name,face])=>({id,role,name:id==='manager'&&s.farmhandName&&s.farmhandName!=='Farmhand'?s.farmhandName:name,face,personality:'Practical'})),neighbours:{},sequence:0,backup:null};
 const p=s.phase;s.cropsOwned??=[];s.animalsOwned??=[];
 if(farm){const f=S.normalize(farm.setup||{});for(const t of f.tractorsOwned){const name=t.model?.toLowerCase().startsWith(t.brand.toLowerCase())?t.model:[t.brand,t.model||t.size+' tractor'].join(' ');if(!p.equipment.some(x=>x.name===name&&x.type==='Tractor'))p.equipment.push({id:'equipment-'+(++p.sequence),type:'Tractor',name,brand:t.brand,model:t.model,hp:0,size:t.size});}
 for(const type of f.machineryOwned){const name=f.machineryModels[type]||type;if(!p.equipment.some(x=>x.name===name&&x.type===type))p.equipment.push({id:'equipment-'+(++p.sequence),type,name,hp:0});}
 }
 for(const n of s.neighbours||[])if(!p.neighbours['farm:'+key(n.name)])p.neighbours['farm:'+key(n.name)]={owner:'',manager:n.farmer||n.name,hand:'',personality:'Practical',face:'🧑🏼‍🌾',silo:false,sell:true,trailer:false,capacity:20000,contractor:false,machinery:[]};
 for(const t of s.threads||[]){if(t.kind==='shared'&&['reply','negotiated-story'].includes(t.stage)&&!t.event?.neighbour&&t.event&&!t.event.compulsory&&!t.event.expanded){t.event.compulsory=true;t.event.role=t.sourceEventId?.startsWith('book-01')?'arable':'general';t.event.costs=t.event.cost?[t.event.cost]:[];registerIncident(s,t);}}
 return s;
}
const profile=(s,n)=>init(s).phase.neighbours['farm:'+key(n.name)];
const known=(list,v)=>list.includes(v);
const active=t=>['due','waiting','borrowed','started'].includes(t.status);
function locked(s,id){return s.tasks.some(t=>t.equipmentId===id&&active(t));}
function ownEdit(s,kind,v){
 init(s);const p=s.phase;
 if(kind==='equipment'){const type=clean(v.type),brand=clean(v.brand),size=clean(v.size),model=clean(v.name),name=brand&&type==='Tractor'&&!model.toLowerCase().startsWith(brand.toLowerCase())?brand+' '+(model||size.toLowerCase()+' tractor'):model,hp=Number(v.hp)||0;if(!known(types,type)||!name||hp<0||hp>5000)return false;
 let old=p.equipment.find(x=>x.id===v.id);if(old&&locked(s,old.id))return false;
 const values={type,name,hp,...(type==='Tractor'?{brand,model,size}: {})};if(old)Object.assign(old,values);else p.equipment.push({id:'equipment-'+(++p.sequence),...values});return true;}
 if(kind==='field'){const number=clean(v.number,30),size=Number(v.size),crop=clean(v.crop);if(!number||!Number.isFinite(size)||size<=0||!known(['',...S.cropNames],crop)||p.fields.some(x=>x.number===number&&x.id!==v.id))return false;
 let old=p.fields.find(x=>x.id===v.id);if(old)Object.assign(old,{number,size,crop});else p.fields.push({id:'field-'+(++p.sequence),number,size,crop});s.cropsOwned=[...new Set([...s.cropsOwned.filter(c=>!v.previousCrop||c!==v.previousCrop),...p.fields.map(x=>x.crop).filter(Boolean)])];return true;}
 if(kind==='livestock'){s.animalsOwned=S.animalNames.filter(x=>v.animals?.includes(x));return true;}
 if(kind==='crops'){s.cropsOwned=[...new Set([...S.cropNames.filter(x=>v.crops?.includes(x)),...p.fields.map(x=>x.crop).filter(Boolean)])];return true;}
 if(kind==='staff'){const a=p.staff.find(x=>x.id===v.id);if(!a||!clean(v.name))return false;Object.assign(a,{name:clean(v.name),face:known(portraits,v.face)?v.face:a.face,personality:known(personalities,v.personality)?v.personality:'Practical'});if(a.id==='manager')s.farmhandName=a.name;return true;}
 return false;
}
function remove(s,kind,id){init(s);const p=s.phase;if(kind==='equipment'&&locked(s,id))return false;const list=kind==='equipment'?p.equipment:kind==='field'?p.fields:null;if(!list)return false;const i=list.findIndex(x=>x.id===id);if(i<0)return false;const removed=list.splice(i,1)[0];if(kind==='field'&&removed.crop&&!p.fields.some(x=>x.crop===removed.crop))s.cropsOwned=s.cropsOwned.filter(x=>x!==removed.crop);return true;}
function saveNeighbour(s,v){
 init(s);const original=s.neighbours.find(n=>key(n.name)===key(v.original)),name=clean(v.name,60);
 if(!name||s.neighbours.some(n=>key(n.name)===key(name)&&n!==original))return false;
 // Keep identifiers stable once a farm has commitments or history.
 if(original&&name!==original.name&&s.threads.some(t=>t.name===original.name))return false;
 const [n]=S.normalizeNeighbours([{name,farmer:clean(v.manager)||name,specialisms:v.specialisms,deliveryPoint:clean(v.point)||'Main farmyard',location:clean(v.location),produce:v.produce,requires:v.requires}]);
 if(!n)return false;
 const cap=Number(v.capacity);if(v.trailer&&(!Number.isFinite(cap)||cap<1000||cap>25000))return false;
 const cfg={owner:clean(v.owner),manager:clean(v.manager)||name,hand:clean(v.hand),face:known(portraits,v.face)?v.face:'🧑🏼‍🌾',personality:known(personalities,v.personality)?v.personality:'Practical',silo:!!v.silo,sell:!!v.sell,trailer:!!v.trailer,capacity:v.trailer?cap:20000,contractor:!!v.contractor,machinery:types.filter(x=>v.machinery?.includes(x))};
 if(original){const i=s.neighbours.indexOf(original);s.neighbours[i]=n;if(key(original.name)!==key(name))delete s.phase.neighbours['farm:'+key(original.name)];}else s.neighbours.push(n);
 s.phase.neighbours['farm:'+key(name)]=cfg;return true;
}
function contact(s,t){if(t.name==='Your farm'){const a=init(s).phase.staff.find(x=>x.id===(t.role||'manager'));return a||init(s).phase.staff[0];}
 const n=s.neighbours.find(x=>x.name===t.name);if(!n)return {name:t.farmer,face:'🧑🏼‍🌾',personality:'Practical'};
 const p=profile(s,n);return {name:t.role==='owner'&&p.owner?p.owner:t.role==='hand'&&p.hand?p.hand:p.manager||t.farmer,face:p.face,personality:p.personality};}
const trust=(s,n)=>{const score=E.relationship(s,n);return score>=5?'Trusted neighbour':score>=2?'Good neighbour':score<0?'Strained relationship':'Acquaintance';};
function note(s,role,subject,player,answer){const a=init(s).phase.staff.find(x=>x.id===role)||s.phase.staff[0];const t=E.thread(s,{name:'Your farm',farmer:a.name},subject,player,'record',{role:a.id,stage:'closed'});t.messages[0].from='me';E.message(s,t,'neighbour',answer);return t;}
function updateRecord(s,kind,v){if(!ownEdit(s,kind,v))return false;const role=kind==='equipment'?'machinery':kind==='field'||kind==='crops'?'arable':kind==='livestock'?'livestock':'manager';return note(s,role,'Farm records',kind==='equipment'?'Please update the machinery register: '+v.name:kind==='field'?'Please update field '+v.number+' ('+(v.crop||'fallow')+').':'Please update our '+kind+' records.','Thanks. I’ve updated the farm records.');}
const available=(s,n,kind)=>!s.tasks.some(t=>t.farm===n.name&&t.phaseKind===kind&&active(t))&&!s.threads.some(t=>t.name===n.name&&t.event?.phaseKind===kind&&t.stage!=='closed');
function opportunity(s,n,kind,requested='',rng=Math.random){
 init(s);const p=profile(s,n),score=E.relationship(s,n.name),choose=a=>a[Math.min(a.length-1,Math.floor(rng()*a.length))];
 if(!available(s,n,kind))return null;
 let action,opening,bonus=0,steps=[],goods,loan,need;
 if(kind==='contract'){if(!p.owner)return null;bonus=score>=2?750:500;action='Complete one available Farming Simulator contract for '+p.owner+'. Keep the normal game payment. Record the £'+bonus+' extra bonus once. If there is no contract, release the request without penalty.';opening=p.owner.split(' ')[0]+' may have work on the contracts board this month. Would you take one on if there’s something suitable?';}
 if(kind==='collection'||kind==='swap'){if(!p.silo||!p.trailer||!p.contractor||kind==='swap'&&!p.sell)return null;const possible=n.produce.filter(x=>bulk.includes(x)&&x!=='Slurry');goods=choose(possible);if(!goods)return null;const needs=n.requires.filter(x=>bulk.includes(x)&&x!==goods&&x!=='Slurry');need=kind==='swap'?choose(needs):null;if(kind==='swap'&&!need)return null;loan='Trailer';if(!available(s,n,'loan:Trailer')||s.tasks.some(t=>t.farm===n.name&&t.loan==='Trailer'&&active(t))||s.threads.some(t=>t.name===n.name&&t.event?.loan==='Trailer'&&t.stage!=='closed'))return null;
 const max=p.capacity.toLocaleString('en-GB');opening=kind==='swap'?'We could do with some '+need.toLowerCase()+'. Fancy a load of '+goods.toLowerCase()+' in exchange?':'There’s some '+goods.toLowerCase()+' going spare. Take a load in our trailer if you like; I’ll need the trailer back.';
 action=(need?'Deliver one trailer load of '+need.toLowerCase()+' at '+n.deliveryPoint+'; return the actual sale proceeds to Payment Farm once. ':'')+'Collect one load of '+goods.toLowerCase()+' from the free supply silo using the neighbour’s trailer (maximum '+max+' L). Return the trailer to the farm before the end of the month. No reimbursement for free goods.';
 if(need)steps.push('Deliver '+need.toLowerCase()+' and offset actual sale proceeds');steps.push('Collect '+goods.toLowerCase(),'Return trailer');}
 if(kind==='loan'){if(!p.contractor||score<0)return null;const possible=[...(p.trailer?['Trailer']:[]),...p.machinery].filter(x=>!s.tasks.some(t=>t.farm===n.name&&t.loan===x&&active(t))&&!s.threads.some(t=>t.name===n.name&&t.event?.loan===x&&t.stage!=='closed'));loan=requested?(possible.includes(requested)?requested:null):choose(possible);if(!loan)return null;opening='You can borrow our '+loan.toLowerCase()+'. Bring it back to the yard when you’re finished, please.';action='Use the '+loan.toLowerCase()+' owned by '+n.name+' with contractor permission. Return it to the farm before the end of the month.';steps=['Collect '+loan.toLowerCase(),'Return '+loan.toLowerCase()];}
 if(!action)return null;
 const event={phaseKind:kind,goods,need,capacity:p.capacity,owner:p.owner,hireRate:window.FSGMessageDialogue?.hireRate(loan),topic:{contract:'In-game contract',collection:'Spare supplies',swap:'Crop exchange',loan:'Equipment loan'}[kind],opening,action,bonus,steps,loan,neighbour:n,free:kind==='collection',freeSilo:kind==='collection'||kind==='swap'};
 return E.thread(s,n,event.topic,opening,'phase',{role:'manager',event,stage:'reply'});
}
function chooseOpportunity(s,rng=Math.random){const ns=s.neighbours.filter(n=>E.relationship(s,n.name)>=-2);if(!ns.length)return null;let options=[];for(const n of ns)for(const kind of ['contract','collection','swap','loan'])options.push([n,kind]);while(options.length){const weights=options.map(([n])=>Math.max(1,3+E.relationship(s,n.name)));let roll=rng()*weights.reduce((a,b)=>a+b,0),j=weights.findIndex(w=>(roll-=w)<0);if(j<0)j=weights.length-1;const [n,k]=options.splice(j,1)[0],t=opportunity(s,n,k,'',rng);if(t)return t;}return null;}
function outgoing(){return false;} // Opportunities arrive from neighbours, never on demand.
function phaseReply(s,t,i){const opts=options(s,t);if(!opts[i])return false;E.message(s,t,'me',opts[i]);if(i===1){t.stage='closed';t.archived=true;t.unread=false;E.message(s,t,'neighbour','No problem, thanks for letting me know.');t.archived=true;t.unread=false;return true;}
 const e=t.event;t.stage='closed';s.tasks.push({id:t.id,threadId:t.id,farm:t.name,point:t.point,month:E.abs(s),goods:e.action,bonus:e.bonus,paid:false,status:'due',phaseKind:e.phaseKind,loan:e.loan,steps:e.steps.map(label=>({label,done:false})),freeSilo:e.freeSilo});E.message(s,t,'neighbour','Thanks, let me know when you’ve sorted it.');return true;}
function options(s,t){return t.stage==='reply'?['I can do that.','Not this time.']:[];}
function step(s,id,index){const t=s.tasks.find(x=>x.id===id);if(!t||!active(t)||!t.steps?.[index]||t.steps[index].done||t.steps.slice(0,index).some(x=>!x.done))return false;t.steps[index].done=true;if(t.steps.every(x=>x.done))return finish(s,t);if(t.loan){t.status=t.phaseKind==='swap'&&index===0?'started':'borrowed';if(t.status==='borrowed'){t.borrowedAt??=E.abs(s);t.hireRate??=window.FSGMessageDialogue?.hireRate(t.loan)||250;}}return true;}
function finish(s,t){if(!active(t)||t.steps?.some(x=>!x.done))return false;t.status='delivered';E.relationship(s,t.farm,1);const thread=s.threads.find(x=>x.id===t.threadId);if(thread)E.message(s,thread,'neighbour','Much appreciated. Thanks for sorting that.');return true;}
function release(s,id){const t=s.tasks.find(x=>x.id===id);if(!t||t.phaseKind!=='contract'||t.status!=='due')return false;t.status='cancelled';const th=s.threads.find(x=>x.id===t.threadId);if(th)E.message(s,th,'neighbour','No worries if nothing was advertised. I’ll ask another time.');return true;}
function advanceTasks(s,rng=Math.random){for(const t of s.tasks){if((!t.phaseKind&&!t.collection)||!active(t)||t.month>=E.abs(s))continue;const th=s.threads.find(x=>x.id===t.threadId),now=E.abs(s),D=window.FSGMessageDialogue;
 const say=(kind,values,fallback)=>{if(th)E.message(s,th,'neighbour',D?.reminder(s,th,kind,values,rng)||fallback);};
 if(t.phaseKind==='contract'){release(s,t.id);continue;}
 if(t.status==='started'){t.month=now;say('swap',{},'Thanks for the delivery. Your side of the exchange is still waiting to be collected.');continue;}
 if(t.status==='borrowed'&&t.loan){
 // A legacy loan marked late lacks a collection date. Start from its last known month, with no retroactive bills.
 t.borrowedAt??=t.late?t.month-1:t.month;t.hireRate??=D?.hireRate(t.loan)||250;t.hireCharges??=[];
 const overdue=now-t.borrowedAt,p=profile(s,{name:t.farm})?.personality,firm=['Grumpy','Straight-talking','Business-minded'].includes(p);
 if(!t.late||firm&&overdue>=2||overdue%2===0)E.relationship(s,t.farm,-1);t.late=true;
 say('loan',{item:t.loan.toLowerCase()},'Any chance I could have our equipment back? I’ll be needing it.');
 if(overdue>=2&&!t.hireCharges.some(c=>c.month===now)){const amount=t.hireRate*(overdue===2?1:2);t.hireCharges.push({month:now,amount,paid:false});if(th)E.message(s,th,'neighbour','I’m afraid I’ll need to charge £'+amount.toLocaleString('en-GB')+' for having our '+t.loan.toLowerCase()+' this month. Please settle that through Payment Farm.');}
 t.month=now;continue;}
 const p=profile(s,{name:t.farm})?.personality,patient=E.relationship(s,t.farm)>1||['Friendly','Generous','Easy-going'].includes(p),firm=['Grumpy','Straight-talking','Business-minded'].includes(p);
 if(!t.extended&&rng()<(patient?.8:firm?.25:.45)){t.extended=true;t.month=now;say('pickup',{},'It’s still available. Are you coming over this month, or shall I make other arrangements?');}
 else{t.status='missed';E.relationship(s,t.farm,-1);if(th)E.message(s,th,'neighbour','Sorry, I’ve made other arrangements now.');}
 }}
function payHire(s,id,due){const t=s.tasks.find(x=>x.id===id),c=t?.hireCharges?.find(c=>c.month===due);if(!c||c.paid)return false;c.paid=true;return true;}
function restart(s,month,year){init(s);const backup=copy(s);delete backup.phase.backup;const next=E.create({name:s.farmName,setup:{neighbours:s.neighbours,cropsOwned:s.cropsOwned,animalsOwned:s.animalsOwned}},month,year,{playerName:s.playerName,farmhandName:s.farmhandName,skipGenerate:true});next.phase=copy(s.phase);next.phase.backup=backup;if(s.delivery)next.delivery={...copy(s.delivery),playing:false,queue:[],nextAt:null};E.generate(next,true);return next;}
function restore(s){return s.phase?.backup?copy(s.phase.backup):null;}
function untilNextMonth(state){
 const {day=1,daysPerMonth=1}=state.calendar??{};
 const total=Math.max(1,daysPerMonth-day+1);
 return {amount:total,unit:'days',label:'until next month',total};
}
function sameDayDelay(randomFrom){
 const time=randomFrom(['10 am','1 pm','2 pm','3 pm','4 pm']);
 return {amount:.5,unit:'days',label:`until ${time}`,total:1};
}
function durationFor(e,state,randomFrom){
 if(!e.duration)return null;
 if(e.fixedDays){const dpm=Math.max(1,Number(state.calendar?.daysPerMonth)||3);const n=e.fixedDays;return {amount:n,unit:'days',label:`${n} ${n===1?'day':'days'}`,total:Math.min(n,dpm)};}
 const dpm=Math.max(1,Math.min(28,Number(state.calendar?.daysPerMonth)||3));
 if(e.duration==='months'){
  const lo=Math.max(1,e.minMonths||1),hi=Math.max(lo,e.maxMonths||lo);
  const n=lo+Math.floor(Math.random()*(hi-lo+1));
  return {amount:n,unit:'months',label:`${n} ${n===1?'month':'months'}`,total:n*dpm};
 }
 // All day-based timed events draw a duration suited to the player's calendar.
 if(dpm===1){
  const roll=Math.random();
  if(roll<.35)return sameDayDelay(randomFrom);
  if(roll<.85||e.id!=='book-02-068')return untilNextMonth(state);
  return {amount:2,unit:'months',label:'2 months',total:2};
 }
 const max=dpm===2?1:dpm===3?2:dpm<=7?4:8;
 const n=1+Math.floor(Math.random()*max);
 return {amount:n,unit:'days',label:`${n} ${n===1?'day':'days'}`,total:n};
}

const oldPool=R.pool,oldInstantiate=R.instantiate;
const mechanicalIds=['book-02-047','book-02-049','book-02-050','book-02-051','book-02-052','book-02-055','book-02-056','book-02-048','book-02-053','book-02-054','book-02-057','book-02-058','book-02-059','book-02-060','book-02-065','book-02-066','book-02-067','book-02-068','book-02-069','book-02-070'];
function equipmentFor(s,e,pick){const p=init(s).phase,tractor=!e.requiresMachinery,all=p.equipment.filter(x=>x.type===(tractor?'Tractor':e.requiresMachinery));if(!all.length)return null;
 let eligible=all;const selector=e.template.match(/your (largest|smallest|oldest|newest) tractor/i)?.[1]?.toLowerCase();
 if(selector==='largest'||selector==='smallest'){const rank=x=>x.hp||({Small:100,Medium:200,Large:350}[x.size]||0);if(all.some(x=>!rank(x)))return null;const size=selector==='largest'?Math.max(...all.map(rank)):Math.min(...all.map(rank));eligible=all.filter(x=>rank(x)===size);}
 // No invented age: users can use the public generic oldest/newest wording only after registering purchase order.
 if(selector==='oldest'||selector==='newest')return null;
 const chosen=pick(eligible);return chosen&&!locked(s,chosen.id)?chosen:null;}
R.pool=function(s){init(s);const defs=Object.values(window.FSG_EVENT_CATEGORIES||{}).flat(),recent=e=>s.tasks.some(t=>t.sourceEventId===e.id&&active(t))||s.threads.some(t=>t.sourceEventId===e.id&&E.abs(s)-t.messages[0].month<4);
 const original=oldPool(s).filter(e=>e.c!==6||(!e.neighbourProduce&&S.suitableNeighbours(e,s).some(n=>profile(s,n).sell)));
 return [...original,...defs.filter(e=>!recent(e)&&(!e.seasonMonths||e.seasonMonths.includes(s.calendar.month))&&(mechanicalIds.includes(e.id)&&equipmentFor(s,e,a=>a[0])||e.id==='book-03-073'&&e.animals.some(a=>s.animalsOwned.includes(a))))];};
R.instantiate=function(e,s,pick){init(s);let event;
 if(e.c===2){const machine=equipmentFor(s,e,pick);if(!machine)return null;const duration=durationFor(e,s,pick),action=e.template.split('\n\nACTION REQUIRED: ')[1].replace('{duration}',duration?.label||'');const costs=[...new Set([...action.matchAll(/£([\d,]+)/g)].map(m=>Number(m[1].replace(/,/g,''))))];event={sourceEventId:e.id,topic:e.t,opening:e.template.split('\n\n')[0]+' ('+machine.name+').',action,bonus:0,equipmentId:machine.id,equipmentName:machine.name,costs,restriction:!!duration||/unavailable until|remainder of the day/i.test(action),duration:duration?.label||'',role:'machinery'};}
 else if(e.c===3){const amount=pick(e.amounts),animal=pick(e.animals.filter(a=>s.animalsOwned.includes(a)));event={sourceEventId:e.id,topic:e.t,opening:e.story+' ('+animal+').',action:e.template.replace('{amount}',amount.toLocaleString('en-GB')),cost:amount,bonus:0,role:'livestock'};}
 else {event=oldInstantiate(e,s,pick);if(!event)return null;event.role=e.c===1?'arable':'general';
 if(e.c===6){const candidates=S.suitableNeighbours(e,s).filter(n=>profile(s,n).sell);if(!candidates.length)return null;event=oldInstantiate(e,s,a=>a[0]?.deliveryPoint?pick(candidates):pick(a));if(!event)return null;}
 if(e.c===1||e.c===0){const fields=s.phase.fields.filter(f=>e.c===0||(!e.crops||e.crops.includes(f.crop))&&R.cropStageMatches(f.crop,e.cropStage,s.calendar.month));const selector=event.action.match(/\b(smallest|largest)\b/)?.[1];if(selector&&fields.length){const target=fields.reduce((a,b)=>selector==='largest'?(a.size>=b.size?a:b):(a.size<=b.size?a:b));event.fieldNumber=target.number;event.fieldCrop=target.crop;}
 if(e.c===1&&e.duration){const d=durationFor(e,s,pick);event.action=e.instruction.replace('{field}',selector||'largest').replace('{duration}',d.label).replace(/for until /,'until ');event.duration=d.label;}else if(e.duration==='months')event.duration=(e.minMonths||1)+' month';}
 }
 if(!event.neighbour&&e.c!==6){event.compulsory=true;event.costs??=event.cost?[event.cost]:[];}return event;
};
function registerIncident(s,t){const e=t.event;if(!e?.compulsory||s.tasks.some(x=>x.id===t.id))return false;t.stage='closed';t.role=e.role;
 s.tasks.push({id:t.id,threadId:t.id,month:E.abs(s),point:t.point,farm:'Your farm',status:'due',paid:false,goods:e.action,sourceEventId:e.sourceEventId,bonus:0,compulsory:true,costs:e.costs||[],equipmentId:e.equipmentId,equipmentName:e.equipmentName,fieldNumber:e.fieldNumber,fieldCrop:e.fieldCrop,restriction:e.restriction,duration:e.duration,afterHarvest:e.afterHarvest});return true;}
function payIncident(s,id,amount){const t=s.tasks.find(x=>x.id===id);if(!t?.compulsory||t.status!=='due'||t.expensePaid!==undefined||!t.costs.includes(amount))return false;t.expensePaid=amount;t.status=t.restriction?'waiting':'delivered';const th=s.threads.find(x=>x.id===t.threadId);if(th)E.message(s,th,'neighbour',t.restriction?'Payment noted. Keep it out of service for the stated repair period.':'Thanks, payment recorded.');return true;}
function finishIncident(s,id){const t=s.tasks.find(x=>x.id===id);if(!t?.compulsory||!active(t)||t.costs.length&&t.expensePaid===undefined)return false;t.status='delivered';const th=s.threads.find(x=>x.id===t.threadId);if(th)E.message(s,th,'neighbour','Thanks, I’ve marked that job complete.');return true;}

return {registerIncident,payIncident,finishIncident,payHire,init,roles,types,bulk,portraits,personalities,profile,ownEdit,remove,saveNeighbour,contact,trust,updateRecord,opportunity,chooseOpportunity,outgoing,phaseReply,options,step,finish,release,advanceTasks,restart,restore,locked,active};
})();
