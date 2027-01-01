/* Private-only scheduling and broader catalogue adapter. No public save writes. */
window.FSGMessageExperience=(()=>{
'use strict';
const E=window.FSGMessages,P=window.FSGMessagesPhase,R=window.FSGMessageRules,S=window.FSGFarmSetup,D=window.FSGMessageDialogue;
const defs=()=>Object.values(window.FSG_EVENT_CATEGORIES||{}).flat(),take=(a,rng)=>a[Math.min(a.length-1,Math.floor(rng()*a.length))],lower=x=>String(x).replace(/^./,c=>c.toLowerCase()),money=x=>'£'+Number(x).toLocaleString('en-GB');
const oldPool=R.pool,oldInstantiate=R.instantiate,oldOpening=D.opening,oldReminder=D.reminder;
const role={0:'general',1:'arable',2:'machinery',3:'livestock',4:'manager',5:'manager',6:'manager',7:'machinery',8:'manager',9:'manager'};
const prefs=s=>s.delivery??={mode:'monthly',frequency:'normal',playing:false,queue:[],nextAt:null};
const ownText=x=>String(x).replace(/\byour\b/gi,m=>m==='Your'?'Our':'our').replace(/\byours\b/gi,'ours');
const noRepeat=(s,key,items,rng=Math.random)=>{s.wordingHistory??={};let used=s.wordingHistory[key]||[];let a=items.map((_,i)=>i).filter(i=>!used.includes(i));if(!a.length){a=items.map((_,i)=>i).filter(i=>i!==used.at(-1));used=[];}const i=take(a,rng);s.wordingHistory[key]=[...used,i];return items[i];};
const greetings=['','Hi {name}. ','','','Just a quick one, {name}. ','','{name}, ','','Thought I’d let you know. ','','Hello {name}. ','','A quick update. ','','Bit of news for you. ','','Morning. ','','By the way, ',''];
function greet(s,rng=Math.random){return noRepeat(s,'greeting',greetings,rng).replaceAll('{name}',s.playerName||'').replace(/ ,|Hi \.|Hello \./g,'').replace(/^, /,'');}
const enders={
 thanks:['Thanks.','Cheers.','Much appreciated.','That’s a help.','Ta for that.','Lovely, thanks.','Good of you.','Grand.','Thanks for letting me know.','Righto.'],
 accept:['I’ll keep an eye out for you.','See you when you get here.','Give me a shout when it’s done.','Let me know how you get on.','I’ll leave it with you.'],
 complete:['That’s one less thing to worry about.','Glad that’s sorted.','That’s all sorted then.','I’ll make a note of it.','Good to have that off the list.'],
 decline:['I’ll see what I can do elsewhere.','I understand you’ve plenty on.','Leave it with me.','I’ll try another time.','Thanks for getting back to me.'],
 negotiate:['I’m afraid that’s the best I can do.','There’s no room in the budget for more.','I can’t stretch any further this time.','That’s all I’ve allowed for it.','I’ll have to stick to that figure.'],
 chase:['Any chance you can fit it in this month?','Can you let me know either way?','Are you still able to help?','Do you reckon you’ll manage it this month?','Let me know what you think.']
};
function combinations(a,b){return a.flatMap(x=>b.map(y=>x+' '+y));}
const replyBanks={accept:combinations(enders.thanks,enders.accept),complete:combinations(enders.thanks,enders.complete),decline:combinations(['Fair enough.','Not to worry.','No problem.','Righto.','Understood.','That’s fine.','Never mind.','Okay then.','Thanks anyway.','Ah well.'],enders.decline),negotiate:combinations(['Sorry.','I’ve had another look.','I’ve checked the figures.','To be honest,','I wish I could offer more.','I’ve worked it out.','It’s a tight one.','I’ve looked at the budget.','I’ve done the sums.','I’d help if I could.'],enders.negotiate),chase:combinations(['I’m still waiting on that job.','We haven’t sorted it yet.','It’s still on my list.','I’ve held off making other arrangements.','We’re still a bit stuck.','I haven’t forgotten our arrangement.','I’ve kept it open for now.','I could still do with a hand.','Not had a chance to sort this elsewhere.','I’ve left things as they are for now.'],enders.chase)};
function vary(s,t,text){if(t.kind==='record')return text;
 const price=text.match(/^I could (?:make it|stretch to) (£[\d,]+) extra\.$/);if(price)return noRepeat(s,'counteroffer',['I could do '+price[1]+' extra.','How about '+price[1]+' on top?','I can go up to '+price[1]+'.','Would '+price[1]+' extra make it worthwhile?','I’ve spoken to the others. '+price[1]+' extra is the best I can do.']);
 let k=null;if(/^(?:Thanks, I’ll look out for you|Thanks, let me know when you’ve sorted it|All right\. Let me know when it’s sorted)/.test(text))k='accept';
 else if(/^(?:Much appreciated, thanks for sorting that|Much appreciated\. Thanks for sorting that|Thanks, I’ve made a note of that|Thanks, I’ve marked that job complete)/.test(text))k='complete';
 else if(/^(?:No worries, I’ll sort something else|No problem, thanks for letting me know|No problem\. I’ll try elsewhere)/.test(text))k='decline';
 else if(/^Sorry, that’s as much as I can offer\./.test(text))k='negotiate';
 return k?noRepeat(s,'reply-'+k,replyBanks[k]):text;
}
function opening(s,t){const e=t.event;if(!e)return null;let body;
 if(t.kind==='phase'){
 body=oldOpening(s,t).replace(/^Morning[^.]*\. /,'').replace(/ If you keep it into a second overdue month,.*$/,'').replace(/I have some ([A-Z])/,(m,c)=>'I have some '+c.toLowerCase());return greet(s)+body;
 }
 if(!e.expanded){
 body=oldOpening(s,t)?.replace(/^Morning[^.]*\. /,'');if(!body)return null;
 if(!e.neighbour){body=ownText(body);if(e.fieldNumber){body=body.replace(/ That’s field [^.]+\.$/,'').replace(/\bour (?:smallest|largest)(?: growing)?(?: \w+)? field\b/i,'field '+e.fieldNumber);}
 const starts=['We need to ','We’ll have to ','I reckon we need to ','Best thing is to ','We ought to ','We’re going to have to ','What we need to do is ','I think we should ','It’ll be best to ','We must '];body=body.replace(/We’ll need to /,()=>noRepeat(s,'work-intro',starts));}
 return greet(s)+body;
 }
 let action=e.action,story=e.opening||'';
 if(!e.neighbour)action=ownText(action);
 if(e.fieldNumber)action=action.replace(/\b(?:our|your) (?:smallest|largest)(?: growing)?(?: \w+)? field\b/i,'field '+e.fieldNumber);
 if(e.equipmentName)story='There’s a problem with our '+e.equipmentName+'.';
 // Source scenario, then exact rule in plain language. Never suppress a quantity or payment.
 if(!e.neighbour)story=ownText(story);
 if(e.info&&/no action required/i.test(action))return greet(s)+story+' Nothing we need to do about it.';
 if(e.neighbour){const asks=['Could you bring ','Any chance you could bring ','Would you be able to deliver ','I could do with you bringing ','Can you get '];action=action.replace(/^Deliver /,()=>noRepeat(s,'deliver-intro',asks)).replace(/ and receive a (£[\d,]+) delivery bonus\.?/i,'. I’ll give you $1 extra.').replace(/\. Delivery bonus (£[\d,]+)\.?/i,'. I’ll give you $1 extra.');}
 else if(/^Pay /i.test(action))action='We need to '+lower(action);
 else if(/^Donate |^Contribute /i.test(action))action='We need to '+lower(action);
 else if(/^Suspend |^Avoid |^Keep machinery off |^Postpone /i.test(action))action='We’ll need to '+lower(action);
 else if(/^Cultivate |^Plough |^Apply /i.test(action))action='We need to '+lower(action);
 else if(/^Record |^Receive /i.test(action))action='We can '+lower(action);
 // Avoid third-person named neighbour narration when sender is that neighbour.
 if(e.neighbour)story='';
 return (greet(s)+(story?story.trim()+' ':'')+action).trim();
}
D.opening=opening;
D.reminder=(s,t,type,values={},rng=Math.random)=>{const bank=D.banks[type];if(!bank)return oldReminder(s,t,type,values,rng);const extras=['',' Let me know how you’re getting on.',' Give me a shout when you can.',' Keep me posted, please.',' Thanks.'];const items=bank.flatMap(x=>extras.map(y=>x+y));const template=noRepeat(s,'reminder-'+type,items,rng);return template.replace(/\{(item|Item|point)\}/g,(_,v)=>v==='Item'?String(values.item||'the job').replace(/^./,x=>x.toUpperCase()):values[v]||'the job');};
function deferReason(e){
 if(e.followUp||e.weatherAddition||e.brandOffers||e.recallSize)return 'specialised weather/dealer follow-up';
 if(e.requiresMultipleAnimalTypes||e.animalCountRange)return 'multi-pen or variable animal count';
 if(e.c===2)return 'handled by existing machinery adapter';
 if(e.neighbourProduce||e.id==='book-04-098'||e.id==='book-04-100')return 'facility-dependent collection';
 const a=e.instruction||(e.c===3?e.template:e.template?.split(/\n\n(?:ACTION REQUIRED|OPPORTUNITY|OPTIONAL OPPORTUNITY|GOOD NEWS): /i).at(-1))||'';
 if(!a||/\{(?!field\}|width\}|money\}|amount\}|duration\}|destination\})[^}]+\}/.test(a))return 'unresolved game-specific parameter';
 if(e.id!=='book-07-233'&&(e.optionalOffer||/OPPORTUNITY:/i.test(e.template||'')||e.cropStage==='stored')){
  if(e.c!==6&&e.c!==9)return 'optional purchase, credit, compensation or trial lifecycle';
 }
 if(/\b(?:or pay|if any pen|receive \d+|cashback|supplier credit|reimbursement|compensation|bonus)\b/i.test(a)&&e.c!==6)return 'conditional payment or mixed reward';
 if(e.c===6&&/haulage bonus/i.test(a))return 'merchant purchase reimbursement lifecycle';
 return '';
}
function eligible(e,s){
 if(deferReason(e))return false;
 if(e.seasonMonths&&!e.seasonMonths.includes(s.calendar.month)||!R.cropEventEligible(e,s)||!S.neighbourEventEligible(e,s))return false;
 if(e.c===3&&!s.animalsOwned.length||e.animals&&!e.animals.some(a=>s.animalsOwned.includes(a==='Cows'?'Cattle':a))||e.requiresAnimals&&s.animalsOwned.length<e.requiresAnimals||e.requiresStrawCompatibleAnimals&&!s.animalsOwned.some(a=>['Cattle','Pigs','Horses'].includes(a)))return false;
 if(e.requiresMachinery&&!s.phase.equipment.some(m=>m.type===e.requiresMachinery))return false;
 if(e.c===6&&!S.suitableNeighbours(e,s).some(n=>P.profile(s,n).sell))return false;
 if(e.c===9&&/grass field/i.test(e.template)&&!s.cropsOwned.includes('Grass'))return false;
 if(e.c===9&&/tractor/i.test(e.template)&&!s.phase.equipment.some(m=>m.type==='Tractor'))return false;
 if(e.c===8&&/tractor|powered machines/i.test(e.template)&&!s.phase.equipment.some(m=>m.type==='Tractor'))return false;
 return !s.tasks.some(j=>j.sourceEventId===e.id&&P.active(j))&&!s.threads.some(t=>t.sourceEventId===e.id&&E.abs(s)-t.messages[0].month<4);
}
function duration(e,pick){if(e.fixedDays)return e.fixedDays+' '+(e.fixedDays===1?'day':'days');if(e.duration==='months'){const lo=e.minMonths||1,hi=e.maxMonths||lo,n=pick(Array.from({length:hi-lo+1},(_,i)=>lo+i));return n+' '+(n===1?'month':'months');}return 'until next month';}
function inst(e,s,pick){
 const base=oldPool(s).some(x=>x.id===e.id);if(e.c===2||base){const event=oldInstantiate(e,s,pick);if(event)return event;}
 if(!eligible(e,s))return null;
 const n=e.c===6?pick(S.suitableNeighbours(e,s).filter(n=>P.profile(s,n).sell)):null;
 const v=S.neighbourEventVariant(e,s,a=>a[0]?.deliveryPoint && n?n:pick(a));let raw=v.template||'',split=raw.split(/\n\n(?:ACTION REQUIRED|OPPORTUNITY|OPTIONAL OPPORTUNITY|GOOD NEWS): /i);
 let action=e.instruction||(e.c===3?raw:split[1]);if(!action)return null;
 const amount=e.amounts?pick(e.amounts):0,field=pick(['smallest','largest']),width=e.widths?pick(e.widths):0,d=e.duration?duration(e,pick):'';
 action=action.replaceAll('{field}',field).replaceAll('{width}',String(width)).replaceAll('{money}',money(amount)).replaceAll('{amount}',amount.toLocaleString('en-GB')).replaceAll('{duration}',d).replace(/for until /gi,'until ');
 if(/\{[^}]+\}/.test(action))return null;
 const optional=e.c===6||e.c===9&&/OPPORTUNITY:/i.test(raw),info=e.eventType==='info'||/GOOD NEWS:/i.test(raw);
 const cost=!optional&&!info&&/^(?:Pay|Donate|Contribute) /i.test(action)?Number(action.match(/£([\d,]+)/)?.[1].replace(/,/g,'')||0):0;
 // If a monetary result is conditional, keep that original obligation as a manual completion rather than fabricate an expense.
 const credit=info?Number(action.match(/£([\d,]+)/)?.[1].replace(/,/g,'')||0):0;
 const event={expanded:true,sourceEventId:e.id,topic:e.t,opening:e.story||split[0],action,role:role[e.c],neighbour:n,bonus:n&&amount?amount:0,costs:cost?[cost]:[],credit,info,compulsory:!optional&&(!info||credit>0),restriction:!cost&&!!e.duration&&/^(?:Suspend|Avoid|Keep machinery off|Postpone|No |Work without|Leave |Use only)/i.test(action),duration:d,afterHarvest:/after (?:its |the )?next harvest/i.test(action)};
 if(e.c===3){const species=pick(e.animals?.filter(a=>s.animalsOwned.includes(a))||s.animalsOwned);if(!species)return null;event.opening=(e.story||'There’s a livestock matter to sort out.')+' We’re talking about our '+species.toLowerCase()+'.';}
 if(e.c===1||e.c===0){const selector=action.match(/\b(smallest|largest)\b/)?.[1],fields=s.phase.fields.filter(f=>e.c===0||(!e.crops||e.crops.includes(f.crop))&&R.cropStageMatches(f.crop,e.cropStage,s.calendar.month));if(selector&&fields.length){const f=fields.reduce((a,b)=>selector==='largest'?(a.size>=b.size?a:b):(a.size<=b.size?a:b));event.fieldNumber=f.number;event.fieldCrop=f.crop;}}
 return event;
}
R.pool=s=>{P.init(s);const old=oldPool(s),seen=new Set(old.map(e=>e.id));return [...old,...defs().filter(e=>!seen.has(e.id)&&eligible(e,s))];};R.instantiate=inst;
// Opening/normal/busy cadence: a bounded number each month; urgent own incidents never delayed.
const weights=[10,18,20,12,8,5,8,4,5,10];
function draw(s,rng=Math.random,first=false){
 const roll=rng();if(roll>=.90){const n=take(s.neighbours,rng)||{name:'Your farm',farmer:s.farmhandName||'Farmhand'},chats=['Quiet in the yard for once. Hope you’re getting on all right.','I’ve been tidying up a few jobs in the yard. How are you getting on?','Seems there’s always something needing attention on the farm. Hope all is well.','I’ve got a few jobs in hand this month. Nothing urgent to report.','Just catching up with a few jobs. Hope things are going well your end.'];E.thread(s,n,'A quick catch-up',noRepeat(s,'chatter',chats,rng),'record',{stage:'closed',role:'general'});return true;}if(roll<.07&&E.newSupply(s))return true;if(roll<.15&&P.chooseOpportunity(s,rng))return true;
 const pool=R.pool(s).filter(e=>!s.threads.some(t=>t.sourceEventId===e.id&&t.messages[0].month===E.abs(s)));
 const groups=Array.from({length:10},(_,i)=>pool.filter(e=>e.c===i));
 const recent=s.threads.slice(-8).reduce((a,t)=>{if(t.category!==undefined)a[t.category]=(a[t.category]||0)+1;return a;},{});
 let candidates=groups.map((g,i)=>({g,i,w:g.length?weights[i]/(1+(recent[i]||0)*.6):0})).filter(x=>x.w);
 while(candidates.length){let r=rng()*candidates.reduce((a,x)=>a+x.w,0),i=candidates.findIndex(x=>(r-=x.w)<0);const group=candidates.splice(i<0?candidates.length-1:i,1)[0];let eligible=group.g;
 while(eligible.length){const e=take(eligible,rng);eligible=eligible.filter(x=>x!==e);const event=R.instantiate(e,s,a=>take(a,rng));if(!event)continue;const n=event.neighbour||{name:'Your farm',farmer:s.farmhandName||'Farmhand',deliveryPoint:'Your farm'};const t=E.thread(s,n,event.topic,event.opening,'shared',{sourceEventId:event.sourceEventId,event,role:event.role,category:e.c,stage:event.info&&!event.credit?'closed':'reply'});if(event.compulsory){P.registerIncident(s,t);const j=s.tasks.find(x=>x.id===t.id);if(j&&event.credit)j.credit=event.credit;}if(event.info&&!event.credit)t.stage='closed';if(!s.seen.includes(e.id))s.seen.push(e.id);return true;}}
 return false;
}
function interval(s,rng=Math.random){const bounds={low:[240,660],normal:[90,360],high:[45,180]}[prefs(s).frequency]||[90,360];return (bounds[0]+Math.floor(rng()*(bounds[1]-bounds[0]+1)))*1000;}
function cadence(s,first=false,rng=Math.random,now=Date.now()){
 const p=prefs(s),r=rng(),number=first?1:r<.15?0:r<.30?1:r<.75?2+Math.floor(rng()*3):4+Math.floor(rng()*3);
 if(p.mode==='random'){p.queue=Array.from({length:number},()=>true);p.nextAt=p.queue.length?now+interval(s,rng):null;if(p.queue.length){p.queue.shift();draw(s,rng,true);if(!p.queue.length)p.nextAt=null;}return;}
 for(let i=0;i<number;i++)draw(s,rng,first);
}
function tick(s,now=Date.now(),rng=Math.random){const p=prefs(s);if(p.mode!=='random'||!p.playing||!p.queue.length||p.nextAt===null||now<p.nextAt)return false;p.queue.shift();draw(s,rng);p.nextAt=p.queue.length?now+interval(s,rng):null;return true;}
function settings(s,mode,frequency,playing,now=Date.now()){const p=prefs(s);p.frequency=['low','normal','high'].includes(frequency)?frequency:'normal';if(mode==='monthly'&&p.mode==='random'){const n=p.queue.length;p.queue=[];p.nextAt=null;for(let i=0;i<n;i++)draw(s);}p.mode=mode==='random'?'random':'monthly';p.playing=p.mode==='random'&&!!playing;if(p.playing&&p.queue.length)p.nextAt=now+interval(s);return s;}
function retry(s,job,t,rng){if(job.extended||!t.event?.neighbour||job.collection||job.phaseKind)return false;const p=P.contact(s,t).personality,patient=['Friendly','Generous','Easy-going'].includes(p)||E.relationship(s,t.name)>1,firm=['Grumpy','Straight-talking','Business-minded'].includes(p);if(rng()>=(patient?.9:firm?.35:.7))return false;job.extended=true;job.month=E.abs(s);E.message(s,t,'neighbour',noRepeat(s,'chase-delivery',replyBanks.chase,rng));return true;}
return {prefs,settings,tick,cadence,draw,vary,retry,replyBanks,deferReason,eligible};
})();
