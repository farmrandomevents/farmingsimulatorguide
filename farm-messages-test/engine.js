/* Fictional roleplay only. Separate state; the production farm is read-only. */
window.FSGMessages = (() => {
  'use strict';
  const months=['January','February','March','April','May','June','July','August','September','October','November','December'];
  // Each story has two responses and, where useful, a next-month consequence.
  // The first reply is cooperative, the second leaves the player free to decline.
  const stories=[
    {id:'dry',role:'farmhand',season:[4,5,6,7],topic:'Dry spell',start:"Morning. Looks like a dry spell ahead. The grass is already looking a bit tired. Shall we hold off any grass cutting that can wait?",
      replies:[["I'll keep an eye on it.","Righto. We’ll leave the grass alone for now."],["I'll stick to my plans.","Understood. I’ll keep an eye on it."]]},
    {id:'storm',role:'farmhand',season:[0,1,2,3,8,9,10,11],topic:'Storm damage',start:"That wind was fierce last night. Worth checking the field gates and hedges before we head out.",
      replies:[["I'll check mine.","Will do. We’ll keep clear of anything unsafe."],["Thanks for the heads-up.","No problem. I’ll keep an eye out."]]},
    {id:'bales',need:'Hay',topic:'Spare hay',start:"Morning. I'm a bit short of hay. Could you bring six bales over this month? I can give you £500 on top of what you get for selling them.",
      replies:[["Yes, I can do that.","That’s a real help. See you later this month.",{goods:'6 hay bales',bonus:500}],["Sorry, I'm tied up.","Not to worry. I'll ring the merchant."]]},
    {id:'straw',produce:'Straw',season:[6,7,8,9],topic:'A few spare bales',start:"We've finished baling and there's a bit of straw left over. Fancy six bales? You can have them at the neighbour’s buying-point rate.",
      replies:[["I'll see what my yard needs.","No rush. Give me a shout if you have room for them."],["I'll leave it this time.","Fair enough; I'll keep it under cover."]]},
    {id:'gate',topic:'Gate hinge',start:"One of the gate hinges has given up. Any chance you could spare a few minutes to help me sort it out?",
      replies:[["I'll pop over when I'm free.","Cheers, I owe you a favour.",{goods:'Visit the neighbour and help with the gate',bonus:0}],["Can't manage today.","No worries, I'll get it sorted."]]},
    {id:'rain',role:'farmhand',season:[0,1,2,3,8,9,10,11],topic:'Wet fields',start:"Looks like more rain. If any of our fields are sodden, I’d leave them alone until the ground dries.",
      replies:[["I'll avoid the soft ground.","Agreed. We can get on with jobs in the yard instead."],["I've got work I need to finish.","I know the feeling. Hope you find a dry window."]]},
    {id:'slurry',produce:'Slurry',topic:'Room in the slurry tank',start:"The slurry tank's getting full. If you've a suitable tanker, you're welcome to a free load of 10,000 litres.",
      replies:[["I might take a load.","Perfect. Take a load whenever you've got time this month."],["I've no room for it.","No problem. I'll manage."]]},
    {id:'grain',need:'Wheat',topic:'Feed grain',start:"I'm short of feed wheat. Could you bring 5,000 litres over this month? I can offer £750 extra for the run.",
      replies:[["Yes, I can do that.","Lovely, thanks. I'll look out for you.",{goods:'5,000 litres of wheat',bonus:750}],["Prices don't suit me.","Understood. The market's been all over the place."]]},
    {id:'yield',season:[6,7,8,9,10],topic:'Harvest catch-up',start:"Still a fair bit to cut here. Had a decent yield on the first field, though. Reckon I might finish before you this year! How's your season going?",
      replies:[["Not bad, keeping busy.","Glad to hear it. Let's catch up once things quieten down."],["It's been a difficult one.","Here's hoping the rest of harvest goes better."]]},
    {id:'show',season:[3,4,5,6,7,8],topic:'Village show',start:"The village show committee's looking for a tractor and trailer for a display. Would you be up for joining in?",
      replies:[["Count me in.","Brilliant. Bring a tractor and empty trailer if you can. See you there!",{goods:'Take a tractor and trailer to the showground and return them',bonus:0}],["I'll have to miss it.","No worries. See you another time."]]},
    {id:'frost',role:'farmhand',season:[0,1,2,9,10,11],topic:'Frost forecast',start:"There's frost in the forecast. Might be worth checking the bedding and feed before it turns cold.",
      replies:[["I'll make sure I'm prepared.","Righto, I’ll leave it with you."],["I should be all right.","Good. Give us a shout if you need anything."]]},
    {id:'favour',topic:'Borrowing a trailer',start:"My trailer's away for a repair. Could you do me a favour and bring a load over from the merchant?",
      replies:[["What do you need?","Nothing just yet; I'll let you know next month if the repair is delayed.",null,"Trailer's back now, thankfully. Thanks for offering a hand."],["I'm busy this month.","Fair enough, I'll arrange it another way.",null,"Managed to sort the trailer. Hope all's well."]]},
    {id:'flood',role:'farmhand',season:[0,1,2,3,9,10,11],topic:'Waterlogged ground',start:"Morning. We’ve had a lot of rain. If one of our fields is too wet to work, can we leave it for the rest of this month?",
      replies:[["Yes, leave one affected field alone.","Righto. We’ll concentrate on other jobs.",{goods:'Choose one affected field and avoid fieldwork there until next month',bonus:0,restriction:true}],["Not applicable on my farm.","Fair enough. We’ll carry on as planned."]]},
    {id:'pest',role:'farmhand',season:[3,4,5,6,7,8],topic:'Crop check',start:"I’d keep an eye on the crops. If you notice pest damage on a field, shall we leave that patch until you’ve assessed it?",
      replies:[["Yes, rest one affected field this month.","Understood. We’ll leave that field alone.",{goods:'Choose one affected field and avoid fieldwork there until next month',bonus:0,restriction:true}],["Nothing affected on my farm.","Good news. We’ll carry on as normal."]]},
    {id:'winterchat',season:[0,1,2,10,11],topic:'A quiet spell',start:"It's a bit quieter in the yard at last. I'm getting through jobs I've been putting off all year.",
      replies:[["Same here.","Makes a change not having to chase the weather!"],["Still plenty to do here.","There always is, isn't there?"]]}
  ];
  const clone=x=>JSON.parse(JSON.stringify(x));
  const abs=s=>s.calendar.year*12+s.calendar.month;
  const date=s=>months[s.calendar.month]+' · Year '+(s.calendar.year+1);
  const setup=()=>window.FSGFarmSetup, agreements=()=>window.FSGSupplyAgreements;
  function create(farm,month=2,year=1,names={}){
    const f=setup().normalize(farm?.setup||{});
    let neighbours=f.neighbours.map(n=>({...n,picture:''}));
    if(!neighbours.length&&!names.newFarm)neighbours=setup().normalizeNeighbours([
      {name:'Oakridge Farm',farmer:'Arthur Giles',type:'dairy',deliveryPoint:'Main farmyard'},
      {name:'Willow Brook Farm',farmer:'Margaret Bennett',type:'arable',deliveryPoint:'Grain store'},
      {name:'Grange Farm',farmer:'Farhan',type:'mixed',deliveryPoint:'Main farmyard'}]);
    const s={version:2,playerName:cleanName(names.playerName),farmhandName:cleanName(names.farmhandName)||'Farmhand',cropsOwned:f.cropsOwned,animalsOwned:f.animalsOwned,relationships:{},farmName:farm?.name||names.farmName||'Test Farm',neighbours,selected:[6],tracking:true,neighbourMode:'realistic',eventPool:'built-in',calendar:{year:year-1,month,day:1,daysPerMonth:1},threads:[],seen:[],tasks:[],followups:[],nextId:0};
    window.FSGMessagesPhase?.init(s,farm);if(!names.skipGenerate)generate(s,true,names.rng||Math.random);return s;
  }
  const cleanName=x=>typeof x==='string'?x.replace(/[\u0000-\u001f\u007f]/g,'').trim().slice(0,40):'';
  const nameOf=(s,t)=>window.FSGMessagesPhase?.contact(s,t)?.name||(t.name==='Your farm'?(s.farmhandName||'Farmhand'):t.farmer);
  function displayText(s,text){return String(text).replace(/,?\s*\bboss\b/gi,()=>s.playerName?' '+s.playerName:'');}
  function configure(s,names,farm){s.playerName=cleanName(names.playerName);s.farmhandName=cleanName(names.farmhandName)||'Farmhand';if(farm){const f=setup().normalize(farm.setup);s.cropsOwned=f.cropsOwned;s.animalsOwned=f.animalsOwned;s.neighbours=f.neighbours.map(n=>({...n,picture:'',desktopPhoto:undefined,mobilePhoto:undefined}));}if(window.FSGMessagesPhase){const p=window.FSGMessagesPhase.init(s).phase;if(p.staff[0])p.staff[0].name=s.farmhandName; if(farm)window.FSGMessagesPhase.init(s,farm);}return s;}
  function relationship(s,name,delta=0){if(!name||name==='Your farm')return 0;s.relationships??={};const key='farm:'+name.toLowerCase();s.relationships[key]=Math.max(-3,Math.min(6,(s.relationships[key]||0)+delta));return s.relationships[key];}
  function message(s,t,from,text){
    s.messageSequence=Math.max(s.messageSequence||0,...s.threads.map(x=>x.activity||0))+1;
    t.activity=s.messageSequence;t.messages.push({from,text:from==='neighbour'&&t.messages.length?window.FSGMessageExperience?.vary(s,t,text)||text:text,month:abs(s)});
    if(from==='neighbour'){t.unread=true;t.archived=false;}
  }
  function inbox(s,archived=false){
    return s.threads.map((t,i)=>({t,i})).filter(({t})=>Boolean(t.archived)===archived)
      .sort((a,b)=>(b.t.messages.at(-1)?.month??0)-(a.t.messages.at(-1)?.month??0)||(b.t.activity||0)-(a.t.activity||0)||b.i-a.i).map(x=>x.t);
  }
  function archive(s,id,archived=true){
    const t=s.threads.find(x=>x.id===id);if(!t||archived&&options(s,t).length)return false;
    t.archived=Boolean(archived);t.unread=false;return true;
  }
  function thread(s,n,topic,text,kind='story',extra={}){
    const t={id:'thread-'+(++s.nextId),name:n.name,farmer:n.farmer||n.name,point:n.deliveryPoint||'Main farmyard',topic,kind,messages:[],unread:true,...extra};
    s.threads.push(t);message(s,t,'neighbour',text);return t;
  }
  function proposed(s,o){
    return 'Morning. Could you bring me '+o.quantity+' each month for the next '+o.months+' months? Drop it at '+o.point+'. I can give you £'+o.bonus.toLocaleString('en-GB')+' extra per delivery, plus £'+o.completion.toLocaleString('en-GB')+' if you see the agreement through.';
  }
  function newSupply(s){
    const phase=window.FSGMessagesPhase,sharedSetup=phase?{...setup(),suitableNeighbours:(e,state)=>setup().suitableNeighbours(e,state).filter(n=>phase.profile(s,n).sell)}:setup();const o=agreements().offer(s,sharedSetup,()=>((abs(s)*13+7)%97)/97);if(!o||s.threads.some(t=>t.offerId===o.id))return false;
    const n=s.neighbours.find(n=>n.name===o.farm);if(!n)return false;
    thread(s,n,'Regular supply agreement',proposed(s,o),'supply',{offerId:o.id,stage:'offer'});return true;
  }
  function generate(s,first=false,rng=Math.random){
    if(window.FSGMessageExperience)return window.FSGMessageExperience.cadence(s,first,rng);
    // Private only: each opening has a chance of different eligible opportunities.
    const roll=rng(); if(roll<.18&&newSupply(s))return;
    if(!first&&roll>=.82)return;
    if(window.FSGMessagesPhase&&roll<.43&&window.FSGMessagesPhase.chooseOpportunity(s,rng))return;
    const rules=window.FSGMessageRules;
    if(rules&&roll<.75){
      const available=rules.pool(s),unseen=available.filter(e=>!s.seen.includes(e.id)),pool=unseen.length?unseen:available;
      if(pool.length){
        const pick=a=>a[Math.min(a.length-1,Math.floor(rng()*a.length))];
        const event=rules.instantiate(pick(pool),s,pick);
        if(event){const n=event.neighbour||{name:'Your farm',farmer:s.farmhandName||'Farmhand',deliveryPoint:'Your farm'};
          if(!s.seen.includes(event.sourceEventId))s.seen.push(event.sourceEventId);const t=thread(s,n,event.topic,(s.playerName?s.playerName+', ':'')+event.opening,'shared',{sourceEventId:event.sourceEventId,event,role:event.role,stage:'reply'});if(event.compulsory)window.FSGMessagesPhase.registerIncident(s,t);return;}
      }
    }
    const eligible=stories.filter(st=>(!rules||['gate','yield','show','winterchat','favour'].includes(st.id))&&(!st.season||st.season.includes(s.calendar.month))&&s.neighbours.some(n=>(!st.need||n.requires.includes(st.need))&&(!st.produce||n.produce.includes(st.produce))));
    if(!eligible.length)return;
    const unseen=eligible.filter(st=>!s.seen.includes(st.id)),pool=unseen.length?unseen:eligible;
    const st=pool[Math.min(pool.length-1,Math.floor(rng()*pool.length))],ns=s.neighbours.filter(n=>(!st.need||n.requires.includes(st.need))&&(!st.produce||n.produce.includes(st.produce)));
    const n=st.role==='farmhand'?{name:'Your farm',farmer:s.farmhandName||'Farmhand',deliveryPoint:'Your own field or yard'}:ns[abs(s)%ns.length];s.seen.push(st.id);
    thread(s,n,st.topic,(s.playerName?s.playerName+', ':'')+st.start,'story',{storyId:st.id,stage:'reply'});
  }
  function options(s,t){
    if(t.kind==='phase')return window.FSGMessagesPhase.options(s,t);
    if(t.kind==='shared'&&['reply','negotiated-story'].includes(t.stage))return [t.event.neighbour||t.event.expanded?'I can do that.':'I’ll deal with it.',...(t.event.bonus&&t.stage==='reply'?['Could you improve the price?']:[]),t.event.neighbour||t.event.expanded?'Not this time.':'Not applicable on my farm.'];
    if(t.kind==='story'&&(t.stage==='reply'||t.stage==='negotiated-story')){
      const st=stories.find(x=>x.id===t.storyId);if(!st)return [];
      if(st.replies[0][2]?.bonus&&t.stage==='reply')return [st.replies[0][0],'Could you improve the price?',st.replies[1][0]];
      return st.replies.map(r=>r[0]);
    }
    if(t.kind==='supply'&&t.stage!=='closed'&&agreements().pending(s)?.id===t.offerId)return t.stage==='negotiated'?['Accept agreement','Decline agreement']:['Accept agreement','Could you improve the bonus?','Decline agreement'];
    return [];
  }
  function reply(s,id,index){
    const t=s.threads.find(x=>x.id===id),opts=t?options(s,t):[];
    if(!Number.isInteger(index)||!opts[index])return false;
    if(t.kind==='phase')return window.FSGMessagesPhase.phaseReply(s,t,index);
    message(s,t,'me',opts[index]);
    if(t.kind==='shared'){
      if(opts[index]==='Could you improve the price?'){
        const bonus=t.event.bonus;t.negotiatedBonus=relationship(s,t.name)>0?Math.round(bonus*1.2/50)*50:bonus;t.stage='negotiated-story';
        message(s,t,'neighbour',t.negotiatedBonus>bonus?'I could make it £'+t.negotiatedBonus+' extra.':'Sorry, that’s as much as I can offer.');return true;
      }
      t.stage='closed';
      if(index===opts.length-1){message(s,t,'neighbour',t.event.neighbour?'No worries, I’ll sort something else.':'Understood. Leave that one with me.');t.archived=true;t.unread=false;return true;}
      const e=t.event,bonus=t.negotiatedBonus??e.bonus;
      const goods=e.bonus?e.action.replace(/£[\d,]+/,'£'+bonus):e.action;
      s.tasks.push({id:t.id,threadId:t.id,month:abs(s),point:t.point,farm:t.name,status:'due',paid:false,goods,bonus,sourceEventId:e.sourceEventId,restriction:e.restriction,afterHarvest:e.afterHarvest,cost:e.cost,free:e.free,collection:e.collection});
      message(s,t,'neighbour',e.neighbour?'Thanks, I’ll look out for you.':'All right. Let me know when it’s sorted.');return true;
    }
    if(t.kind==='story'){
      const st=stories.find(x=>x.id===t.storyId);
      if(opts[index]==='Could you improve the price?'){
        t.negotiatedBonus=Math.round(st.replies[0][2].bonus*1.2/50)*50;t.stage='negotiated-story';
        message(s,t,'neighbour','I could stretch to £'+t.negotiatedBonus.toLocaleString('en-GB')+' extra. Would that work?');return true;
      }
      const r=st.replies[index===opts.length-1?1:0];
      message(s,t,'neighbour',r[1]);t.stage='closed';
      if(r[2])s.tasks.push({id:t.id,threadId:t.id,month:abs(s),point:t.point,farm:t.name,status:'due',paid:false,...r[2],bonus:t.negotiatedBonus??r[2].bonus});
      if(index===opts.length-1){t.archived=true;t.unread=false;}
      if(r[3]&&index!==opts.length-1)s.followups.push({threadId:id,month:abs(s)+1,text:r[3]});
    } else {
      const o=agreements().pending(s);
      if(opts[index]==='Could you improve the bonus?'){
        const previous=o.bonus;o.bonus=Math.max(previous,Math.min(2400,Math.round(previous*1.2/50)*50));if(o.bonus>previous)o.completion=o.bonus*2;t.stage='negotiated';
        message(s,t,'neighbour',o.bonus===previous?'Sorry, that’s the most I can offer.':'I could stretch to £'+o.bonus.toLocaleString('en-GB')+' extra a month, and £'+o.completion.toLocaleString('en-GB')+' at the end. Would that work?');
      }else if(opts[index]==='Accept agreement'){
        if(!agreements().accept(s,o.id))return false;t.stage='closed';
        message(s,t,'neighbour','Thanks. First delivery is due this month. I’ll be in touch each month.');
      }else{
        agreements().decline(s,o.id);t.stage='closed';message(s,t,'neighbour','No problem. I’ll try elsewhere.');t.archived=true;t.unread=false;
      }
    }
    return true;
  }
  function advance(s,rng=Math.random){
    const before=abs(s);s.calendar.month++;if(s.calendar.month===12){s.calendar.month=0;s.calendar.year++;}
    agreements().sync(s);window.FSGMessagesPhase?.advanceTasks(s,rng);
    for(const task of s.tasks)if(task.status==='due'&&task.month<abs(s)&&!task.phaseKind&&!task.compulsory&&!(window.FSGMessagesPhase&&task.collection)){
      const t=s.threads.find(t=>t.id===task.threadId);
      if(task.afterHarvest||task.sourceEventId&&!task.restriction&&task.farm==='Your farm'){if(t)message(s,t,'neighbour','Just checking that job is still on your list.');continue;}
      if(t&&window.FSGMessageExperience?.retry(s,task,t,rng))continue;
      task.status=task.restriction?'expired':'missed';if(task.farm!=='Your farm'){relationship(s,task.farm,-1);if(t)message(s,t,'neighbour','We missed that job last month. I’ve made other arrangements.');}
    }
    for(const t of s.threads){
      if((t.stage==='reply'||t.stage==='negotiated-story')&&t.messages[0].month<=before){t.stage='closed';message(s,t,'neighbour','No worries if you were busy. We’ll catch up another time.');t.archived=true;t.unread=false;}
      if(t.kind==='supply'&&t.stage!=='closed'&&!agreements().pending(s)){t.stage='closed';message(s,t,'neighbour','I’ve made other arrangements for now.');}
    }
    for(const f of s.followups.filter(f=>f.month===abs(s))){const t=s.threads.find(t=>t.id===f.threadId);if(t)message(s,t,'neighbour',f.text);}
    s.followups=s.followups.filter(f=>f.month>abs(s));
    for(const a of agreements().book(s).records){
      const d=a.deliveries.find(d=>d.month===abs(s)),prev=a.deliveries.find(d=>d.month===before);
      const t=s.threads.find(t=>t.offerId===a.id);
      if(prev?.status==='missed')relationship(s,a.farm,-1);if(prev?.status==='delivered')relationship(s,a.farm,1);
      if(t&&prev?.status==='missed')message(s,t,'neighbour','We missed last month’s delivery. I can’t pay that bonus or the final one, but we can still carry on.');
      if(t&&d?.status==='due')message(s,t,'neighbour',window.FSGMessageDialogue?.reminder(s,t,'supply',{item:a.quantity,point:a.point},rng)||'Morning, just a reminder: '+a.quantity+' is due this month at '+a.point+'.');
      if(t&&!d&&prev)message(s,t,'neighbour','That’s the end of our agreement. Thanks for your time.');
    }
    generate(s,false,rng);return s;
  }
  function completeTask(s,id){const task=s.tasks.find(t=>t.id===id);if(task?.compulsory)return window.FSGMessagesPhase.finishIncident(s,id);if(task?.phaseKind)return window.FSGMessagesPhase.finish(s,task);if(task?.status!=='due'||(!task.afterHarvest&&!(task.sourceEventId&&task.farm==='Your farm')&&task.month!==abs(s)))return false;task.status='delivered';if(task.farm!=='Your farm'){const trust=relationship(s,task.farm,1);if(trust===1&&task.sourceEventId)s.followups.push({threadId:id,month:abs(s)+1,text:'Thanks again for helping last month. I’ll bear you in mind when another job comes up.'});}const t=s.threads.find(t=>t.id===id);if(t)message(s,t,'neighbour',task.restriction?'Righto, thanks for confirming.':'Much appreciated, thanks for sorting that.');return true;}
  function reimburse(s,id,amount){const t=s.tasks.find(x=>x.id===id);if(!t?.free||t.freeSilo||t.status!=='delivered'||t.reimbursed!==undefined||!Number.isFinite(amount)||amount<0)return false;t.reimbursed=amount;return true;}
  function payTask(s,id){const task=s.tasks.find(t=>t.id===id);if(task?.status!=='delivered'||!task.bonus||task.paid)return false;task.paid=true;return true;}
  return {stories,create,clone,abs,date,advance,reply,options,completeTask,payTask,inbox,archive,configure,nameOf,displayText,relationship,reimburse,thread,message,generate,newSupply};
})();
