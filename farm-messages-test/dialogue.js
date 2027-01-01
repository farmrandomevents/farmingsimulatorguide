/* Natural wording only; the existing event definitions and task records determine all terms. */
window.FSGMessageDialogue=(()=>{
'use strict';
const money=n=>'£'+Number(n).toLocaleString('en-GB'),lower=s=>String(s||'').replace(/^./,x=>x.toLowerCase());
const banks={
loan:['Have you finished with our {item} yet? I’ll need it back this month.','Could you get our {item} back to the yard this month?','How are you getting on with our {item}? We could do with it back.','I’ve jobs lined up and need our {item} back.','Can you let me know when the {item} will be back?','I’m a bit stuck without our {item}. Please bring it back.','We’re short of kit ourselves now. I need our {item} back.','Any chance of getting our {item} back to us this month?','I’ve had to put a job off. Please get our {item} back.','Just checking when our {item} is coming back.','I lent you the {item} to help out, but I need it back now.','Please make returning our {item} a priority this month.'],
repair:['Is there any news on the {item}? It’s still out of service.','We’re still without the {item}. Let me know when it’s repaired.','The {item} is still parked up. We need to get that sorted.','Have you managed to arrange the repairs to the {item}?','We can’t use the {item} until the repairs are sorted.','I’ve left the {item} in the yard for now.','We’re managing without the {item}, but it still needs attention.','Can you let me know when the {item} is ready to go again?','I’ve not put the {item} back to work. It’s still awaiting repair.','The {item} is still off the road. We need to finish sorting it.','I’m keeping the {item} out of use until you confirm the repair.','We’ve still got the {item} standing idle. Let me know when it’s ready.'],
work:['Have you had a chance to sort {item} yet?','We’ve still got {item} to deal with.','How are you getting on with {item}?','Can you let me know when {item} is sorted?','I’ve kept a note of {item}. It still needs doing.','We mustn’t forget about {item}.','I was looking at our jobs for this month. {Item} is still outstanding.','Have you made any progress with {item}?','We’re not quite finished with {item} yet.','I’m keeping {item} on the list until you say it’s done.','When conditions allow, we still need to sort {item}.','Just checking where we are with {item}.'],
supply:['Could you get our {item} to {point} this month?','We’re ready for this month’s {item} at {point}.','When you get a chance this month, bring our {item} to {point}.','I’ve allowed for another {item} this month. Drop it at {point}.','We’re due another delivery of {item} at {point} this month.','Can you fit our {item} in this month? Usual drop at {point}.','Our next {item} is due at {point} this month.','I’m expecting our {item} this month; bring it to {point}.','We could do with the next {item} at {point} this month.','Let me know when this month’s {item} reaches {point}.','I’ve made room at {point} for this month’s {item}.','It’s time for another {item}. We’ll be at {point} this month.'],
pickup:['It’s still available. Are you coming over this month?','I’ve kept it aside for you. Will you be over this month?','There’s still some available if you want it.','I haven’t promised it to anyone else yet. Can you collect this month?','I can hold it for this month if that helps.','Let me know if you still want it; I’ve kept it back.','We haven’t used it yet. Are you still interested?','I’ve made room in the yard, so you can still collect this month.','It hasn’t gone anywhere yet. Can you get across this month?','I’ll keep it until the end of this month.','It’s here if you still need it. Just let me know.','I’m happy to hold it a little longer, but please collect this month.'],
swap:['Your side of the exchange is still here. Can you collect this month?','Thanks for the load. I’ve still got yours waiting.','I’ve kept your share aside. Come over this month when you can.','We’ve had your delivery; you just need to collect your side.','I’ve not forgotten what I owe you. Your load is still here.','There’s room for your share in the store. Collect when you can this month.','You’ve done your bit. I’ve got your load ready.','Your goods are still waiting at the yard.','Come over this month for your side of the swap.','I’ve kept the agreed load for you.','You’re welcome to collect your side any time this month.','We still need to finish our exchange. Your load is ready.']
};
function reminder(s,t,type,values={},rng=Math.random){
 const list=banks[type];if(!list)return '';t.reminderHistory??={};let used=t.reminderHistory[type]??=[];let candidates=list.map((_,i)=>i).filter(i=>!used.includes(i));if(!candidates.length){const last=used.at(-1);used=[];candidates=list.map((_,i)=>i).filter(i=>i!==last);}
 const p=window.FSGMessagesPhase?.contact(s,t)?.personality;const firm=['Grumpy','Straight-talking','Business-minded'].includes(p);
 if(type==='loan'&&firm&&candidates.some(i=>i>=6))candidates=candidates.filter(i=>i>=6);
 const i=candidates[Math.min(candidates.length-1,Math.floor(rng()*candidates.length))];used.push(i);t.reminderHistory[type]=used;
 let text=list[i].replace(/\{(item|Item|point)\}/g,(_,v)=>v==='Item'?(String(values.item||'the job').replace(/^./,x=>x.toUpperCase())):values[v]||'the job');return text;
}
function opening(s,t){const e=t.event;if(!e)return null;const nm=s.playerName?' '+s.playerName:'',greet='Morning'+nm+'. ';
 const a=e.action||'',id=e.sourceEventId,field=e.fieldNumber?' That’s field '+e.fieldNumber+(e.fieldCrop?' ('+e.fieldCrop+')':'')+'.':'';
 if(t.kind==='phase'){
 const kind=e.phaseKind,goods=e.goods||a.match(/Collect one load of (.+?) from the free supply silo/i)?.[1],need=e.need||a.match(/Deliver one trailer load of (.+?) at /i)?.[1],cap=e.capacity||a.match(/maximum ([\d,]+) L/i)?.[1],owner=e.owner||a.match(/contract for (.+?)\./)?.[1];
 const fee=kind!=='contract'?' I’ll need it back by the end of this month. If you keep it into a second overdue month, I’ll charge '+money(e.hireRate||hireRate(e.loan))+' that month and '+money((e.hireRate||hireRate(e.loan))*2)+' each month after that.':'';
 if(kind==='contract'&&owner)return greet+'Have a look at the contracts board for '+owner+' this month. If there’s something suitable, would you take on one contract? Keep the usual game payment and I’ll give you '+money(e.bonus)+' extra when it’s done. If there’s nothing on the board, let me know.';
 if((kind==='collection'||kind==='swap')&&goods&&cap){const qty=typeof cap==='number'?cap.toLocaleString('en-GB'):cap;return greet+(need?'Could you bring me a trailer load of '+need+' to '+t.point+'? Return the actual sale proceeds to Payment Farm. In exchange, ':'I have some '+goods+' going spare. ' )+(need?'help yourself to one free load':'Help yourself to one free load')+(need?' of '+goods:'')+' from our silo using our trailer (maximum '+qty+' litres).'+fee;}
 if(kind==='loan')return greet+'You’re welcome to use our '+String(e.loan).toLowerCase()+' with your contractor permissions.'+fee;
 }
 if(e.neighbour){
 const destination=a.match(/ to (.+?)(?: and receive|\. Delivery bonus)/i)?.[1]||t.point;const b=e.bonus? ' I’ll give you '+money(e.bonus)+' extra on top of any sale proceeds.':'';
 if(id==='book-06-192')return greet+'My hay delivery’s fallen through. Could you bring four hay bales to '+destination+' this month?'+b;
 if(id==='book-06-193')return greet+'I’m short of bedding. Could you bring four straw bales to '+destination+' this month?'+b;
 if(id==='book-06-194')return greet+'I’m waiting on a delivery. Could you bring four wrapped silage bales to '+destination+' this month?'+b;
 if(id==='neighbour-2026-poultry-feed')return greet+'I’m short of feed wheat. Could you bring 5,000 litres to '+destination+' this month?'+b;
 if(id==='neighbour-2026-winter-feed')return greet+'I’m getting the winter feed in. Could you bring eight silage bales to '+destination+' this month?'+b;
 }
 const weather={
 'weather-2026-01':'That rain’s left the smallest field waterlogged.',
 'weather-2026-02':'The largest field is sodden after all that rain.',
 'weather-2026-04':'It’s tipping down.',
 'weather-2026-07':'It’s blowing a gale.',
 'weather-2026-09':'The storm’s lifted some of the roofing.',
 'weather-2026-14':'The ground’s baked hard.',
 'weather-2026-15':'There’s a late frost forecast.',
 'book-01-023':'I’ve found insect damage along a headland.',
 'book-01-031':'There’s fungal damage along a wheat headland.',
 'book-01-030':'I’ve spotted signs of disease in the cereal crop.',
 'book-01-038':'The soil’s badly compacted.',
 'book-01-039':'There’s standing water in the field.'
 };
 if(e.equipmentName){const cause={'book-02-047':'The axle has broken on ','book-02-049':'The gearbox has failed on ','book-02-050':'A hydraulic hose has burst on ','book-02-051':'There’s a serious engine fault on ','book-02-052':'There’s a puncture on ','book-02-055':'There’s a serious breakdown on ','book-02-056':'The seed distribution mechanism has failed on '}[id]||'There’s a problem with ';return greet+cause+e.equipmentName+'. '+a.replace(/^Transport it/,'We’ll need to transport it').replace(/^Take it/,'We’ll need to take it').replace(/^Pay /,'We’ll need to pay ').replace(/for until /g,'until ');}
 if(id==='book-03-073')return greet+'Some fencing needs repairing. We’ll need to '+lower(a);
 if(weather[id])return greet+weather[id]+' We’ll need to '+lower(a)+field;
 return greet+(e.neighbour?'Could you ':'We’ll need to ')+lower(a)+field;
}
function hireRate(loan){return /tractor|harvester|combine|forage harvester/i.test(loan||'')?500:/baler|seeder|plough|cultivator|sprayer|telehandler/i.test(loan||'')?350:250;}
return {opening,reminder,banks,hireRate};
})();
