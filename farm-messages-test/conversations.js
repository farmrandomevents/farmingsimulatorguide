/* Private conversation adapter: authoritative jobs, agreement and payment state remain in their existing engines. */
window.FSGConversations=(()=>{
'use strict';
const E=window.FSGMessages,P=window.FSGMessagesPhase,A=window.FSGSupplyAgreements,D=window.FSGMessageDialogue;
const month=s=>E.abs(s),money=n=>'£'+Number(n).toLocaleString('en-GB'),key=n=>'farm:'+String(n).toLowerCase();
const profiles=['Practical','Friendly','Cautious','Straight-talking','Talkative','Business-minded','Grumpy','Generous','Easy-going'];
const own=t=>t.name==='Your farm';
function memory(s,name){s.social??={mode:'standard',neighbours:{}};s.social.neighbours??={};return s.social.neighbours[key(name)]??={refusals:0,entries:[]};}
function remember(s,name,type,id,topic,when=month(s)){if(!name||name==='Your farm')return false;const m=memory(s,name);if(m.entries.some(x=>x.id===id))return false;m.entries.push({id,type,topic:String(topic||'the job').slice(0,100),month:when});m.entries=m.entries.slice(-60);if(type==='completed')m.refusals=0;return true;}
function personality(s,t){return P.contact(s,t).personality||'Practical';}
function refusal(s,t,rng=Math.random){if(own(t)||!remember(s,t.name,'declined',t.id+':declined',t.topic))return;let m=memory(s,t.name);m.refusals++;const p=personality(s,t),threshold=['Grumpy','Straight-talking'].includes(p)?2:['Friendly','Generous','Easy-going'].includes(p)?4:3;const chance=['Grumpy','Straight-talking'].includes(p)?.85:['Friendly','Generous','Easy-going'].includes(p)?.3:.6;if(m.refusals>=threshold&&rng()<chance){E.relationship(s,t.name,-1);E.message(s,t,'neighbour',p==='Grumpy'?'Right, I’ll ask someone else next time.':'Sounds as though you’ve got plenty on. I’ll try elsewhere for a bit.');t.archived=true;t.unread=false;}}
function shortRestriction(job){if(!job.compulsory||!job.restriction||job.equipmentId||job.costs?.length)return false;const m=(job.duration||job.goods||'').match(/(\d+) months?/i);return Number(m?.[1]||1);}
function closeElapsed(s,job){const duration=shortRestriction(job);if(duration&&P.active(job)&&month(s)>=job.month+duration){job.status='expired';return true;}return false;}
function workLabel(job){const g=job.goods||'';if(/plough/i.test(g))return 'I’ve finished ploughing.';if(/cultivate/i.test(g))return 'I’ve cultivated the affected headland.';if(/spray/i.test(g))return 'I’ve finished spraying.';if(/plant/i.test(g))return 'I’ve finished planting.';if(job.restriction)return 'I’ve kept clear for the stated time.';return 'I’ve finished the work.';}
function taskTopic(t,job){return /plough/i.test(job.goods)?'the ploughing':/cultivate/i.test(job.goods)?'the affected headland':t.topic.toLowerCase();}
function init(s){if(!s)return s;P.init(s);s.social??={mode:'standard',neighbours:{}};for(const n of s.neighbours)memory(s,n.name);
 // Reconstruct a conversation for legacy tasks without one, preserving original identifiers.
 for(const job of s.tasks){if(!s.threads.some(t=>t.id===job.threadId)){const n=s.neighbours.find(n=>n.name===job.farm)||{name:job.farm||'Your farm',farmer:s.farmhandName};const t=E.thread(s,n,'Earlier job',job.goods,'record',{stage:'closed'});job.threadId=t.id;}}
 for(const a of A.book(s).records){if(!s.threads.some(t=>t.offerId===a.id)){const n=s.neighbours.find(n=>n.name===a.farm)||{name:a.farm,farmer:a.farmer};E.thread(s,n,'Regular supply agreement','Our agreement is for '+a.quantity+' each month at '+a.point+', with '+money(a.bonus)+' extra per delivery and '+money(a.completion)+' on completion.','supply',{offerId:a.id,stage:'closed'});}}
 if(!s.social.backfilled)for(const a of A.book(s).records)for(const d of a.deliveries)if(d.status==='delivered'||d.status==='missed')remember(s,a.farm,d.status==='delivered'?'completed':'missed',a.id+':'+(d.status==='delivered'?'delivery':'missed')+':'+d.month,'regular supply delivery',d.month);
 for(const t of s.threads){if(own(t)&&t.kind==='story'&&['flood','pest'].includes(t.storyId)&&t.stage==='reply'){const old=E.stories.find(x=>x.id===t.storyId)?.replies[0][2];if(old){t.stage='closed';s.tasks.push({id:t.id,threadId:t.id,month:t.messages[0].month,farm:t.name,status:'due',compulsory:true,costs:[],...old});}}const job=s.tasks.find(x=>x.threadId===t.id);if(job&&own(t)&&job.sourceEventId&&job.status==='due'&&!job.compulsory){job.compulsory=true;job.costs=job.cost?[job.cost]:[];t.stage='closed';}if(!s.social.backfilled&&job?.status==='delivered'&&!own(t))remember(s,t.name,'completed',job.id+':completed',t.topic,job.month);if(!s.social.backfilled&&job?.status==='missed'&&!own(t))remember(s,t.name,'missed',job.id+':missed',t.topic,job.month);if(job)closeElapsed(s,job);
 if(t.conversationVersion!==2){
  const draft=D?.opening(s,t)||(own(t)&&t.kind==='story'&&['flood','pest'].includes(t.storyId)&&job?'We’ll need to leave one affected field alone until next month. Please keep machinery off it.':null);if(draft&&t.messages[0]?.from==='neighbour')t.messages[0].text=draft;
  // Remove only the system-generated immediate duplicate from the previous version.
  const first=t.messages[0]?.month;t.messages=t.messages.filter((m,i)=>i===0||m.from!=='neighbour'||m.month!==first||!/^Just a reminder,/.test(m.text));
  if(!own(t)&&t.kind!=='record'&&t.messages[0]?.month===month(s)&&t.stage!=='closed'){const m=memory(s,t.name),past=[...m.entries].reverse().find(x=>x.month<month(s)&&x.type==='completed');if(past&&month(s)-past.month<=12&&!t.messages[0].text.startsWith('Thanks again'))t.messages[0].text='Thanks again for helping with '+past.topic.toLowerCase()+'. '+t.messages[0].text;}
  if(job?.status==='borrowed'&&job.loan&&job.borrowedAt===undefined){job.borrowedAt=month(s);job.hireRate=D?.hireRate(job.loan)||250;job.hireCharges??=[];E.message(s,t,'neighbour','Please bring our '+job.loan.toLowerCase()+' back this month. If it is still out in the second overdue month, the hire charge will be '+money(job.hireRate)+', then '+money(job.hireRate*2)+' each month after that.');}
 }
 t.conversationVersion=2;
 }
 s.social.backfilled=true;return s;}
const item=(label,run,amount=false)=>({label,run,amount});
function actions(s,t){
 const base=E.options(s,t).map((label,i)=>item(label,(d,th)=>{const op=E.options(d,th);const decline=i===op.length-1&&(th.kind==='phase'||th.kind==='shared'&&th.event.neighbour||th.kind==='supply'||th.kind==='story'&&['gate','show','bales','grain','favour'].includes(th.storyId));const ok=E.reply(d,th.id,i);if(ok&&decline)refusal(d,th);if(ok&&own(th)===false&&d.tasks.some(x=>x.threadId===th.id&&x.status==='due'))remember(d,th.name,'accepted',th.id+':accepted',th.topic);return ok;}));
 if(base.length)return base;
 const out=[],job=s.tasks.find(x=>x.threadId===t.id);
 const add=(label,fn,amount=false)=>out.push(item(label,(d,th,v)=>{if(!fn(d,th,v))return false;return true;},amount));
 if(job){const id=job.id;
 if(job.compulsory&&P.active(job)){
 if(job.credit&&job.status==='due')add('I’ve received '+money(job.credit)+'.',d=>P.finishIncident(d,id));
 else if(job.status==='due'&&job.costs?.length&&job.expensePaid===undefined)for(const cost of job.costs)add("I’ve paid "+money(cost)+".",(d)=>P.payIncident(d,id,cost));
 else add(job.equipmentName&&job.restriction?"The repair is finished and the downtime is over.":workLabel(job),d=>P.finishIncident(d,id));
 }else if(P.active(job)){if(job.phaseKind&&job.steps?.length){const i=job.steps.findIndex(x=>!x.done);if(i>=0)add(/^Return /i.test(job.steps[i].label)?'I’ve brought your '+job.loan.toLowerCase()+' back.':/^Collect /i.test(job.steps[i].label)?'I’ve collected '+job.steps[i].label.slice(8)+'.':'I’ve delivered the load and returned the sale proceeds.',d=>P.step(d,id,i));}else add(job.restriction?"I’ve observed the restriction.":"I’ve finished the job.",d=>E.completeTask(d,id));
 if(job.phaseKind==='contract')add("There’s no contract available.",d=>P.release(d,id));
 if(job.loan&&job.status==='due')add("I won’t be able to collect after all.",(d,th)=>{const j=d.tasks.find(x=>x.id===id);if(j.status!=='due')return false;j.status='cancelled';E.relationship(d,j.farm,-1);remember(d,j.farm,'missed',j.id+':cancelled',th.topic);E.message(d,th,'neighbour','Thanks for letting me know. I’ll make other arrangements.');return true;});
 }
 for(const c of job.hireCharges||[])if(!c.paid)add('I’ve paid '+money(c.amount)+' hire for '+date(c.month)+'.',d=>P.payHire(d,id,c.month));
 if(job.status==='delivered'&&job.bonus&&!job.paid)add('I’ve received the '+money(job.bonus)+' bonus.',d=>E.payTask(d,id));
 if(job.status==='delivered'&&job.free&&!job.freeSilo&&job.reimbursed===undefined)add('Confirm actual collection cost and reimbursement.',(d,th,v)=>E.reimburse(d,id,v),true);
 }
 const a=t.offerId&&A.book(s).records.find(x=>x.id===t.offerId);
 if(a){const due=a.deliveries.find(x=>x.month===month(s)&&x.status==='due');if(due)add("I’ve delivered this month’s "+a.quantity+".",(d,th)=>{if(!A.deliver(d,a.id,due.month))return false;E.message(d,th,'neighbour','Thanks for the delivery. Your extra '+money(a.bonus)+' is due.');remember(d,th.name,'completed',a.id+':delivery:'+due.month,th.topic);return true;});
 for(const delivery of a.deliveries.filter(x=>x.status==='delivered'&&!x.paid))add('I’ve received the '+money(a.bonus)+' bonus for '+date(delivery.month)+'.',d=>A.recordPayment(d,a.id,delivery.month));
 if(A.qualifies(a)&&!a.completionPaid)add('I’ve received the '+money(a.completion)+' completion bonus.',d=>A.recordPayment(d,a.id,'completion'));}
 return out;
}
function date(n){return ['January','February','March','April','May','June','July','August','September','October','November','December'][n%12]+' · Year '+(Math.floor(n/12)+1);}
function apply(s,id,i,amount){init(s);const t=s.threads.find(t=>t.id===id),opt=t&&actions(s,t)[i];if(!opt||opt.amount&&(!Number.isFinite(amount)||amount<0))return false;const before=s.tasks.find(x=>x.threadId===id)?.status,base=E.options(s,t).length;
 // Preserve natural reply order: outgoing appears before the acknowledgement. Failed changes are discarded by save.
 if(!base){const text=opt.amount?'I paid '+money(amount)+' for collection and have recovered that amount.':opt.label;E.message(s,t,'me',text);}
 if(!opt.run(s,t,amount))return false;
 const job=s.tasks.find(x=>x.threadId===id);if(job?.status==='delivered'&&before!=='delivered')remember(s,t.name,'completed',id+':completed',t.topic);
 if(!base&&t.messages.at(-1)?.from==='me')E.message(s,t,'neighbour','Thanks, I’ve made a note of that.');
 t.unread=false;init(s);return true;}
function advance(s,rng=Math.random){init(s);const before=month(s),old=new Map(s.tasks.map(t=>[t.id,{status:t.status,late:t.late}]));E.advance(s,rng);
 for(const job of s.tasks){const t=s.threads.find(x=>x.id===job.threadId);if(!t||!old.has(job.id))continue;
 if(closeElapsed(s,job))continue;
 if(job.compulsory&&P.active(job)&&job.month<month(s)&&job.lastReminderMonth!==month(s)){
 const item=job.equipmentName||(job.costs?.length?'the '+t.topic.toLowerCase()+' payment':taskTopic(t,job));const text=D?.reminder(s,t,job.equipmentName?'repair':'work',{item},rng);if(text)E.message(s,t,'neighbour',text);job.lastReminderMonth=month(s);}
 if(job.status==='missed'&&old.get(job.id)?.status!=='missed'||job.late&&!old.get(job.id)?.late)remember(s,t.name,'missed',job.id+':missed',t.topic);}
 for(const a of A.book(s).records){const d=a.deliveries.find(x=>x.month===before&&x.status==='missed');if(d)remember(s,a.farm,'missed',a.id+':missed:'+before,'regular supply delivery');}
 return init(s);}

return {init,actions,apply,advance,memory,remember,refusal,profiles};
})();
