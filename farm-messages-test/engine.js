/* Fictional roleplay only. Separate state; the production farm is read-only. */
window.FSGMessages = (() => {
  'use strict';
  const months=['January','February','March','April','May','June','July','August','September','October','November','December'];
  // Each story has two responses and, where useful, a next-month consequence.
  // The first reply is cooperative, the second leaves the player free to decline.
  const stories=[
    {id:'dry',season:[4,5,6,7],topic:'Dry spell',start:"They reckon we're in for a dry spell this month. The grass is already looking a bit tired. How's yours?",
      replies:[["I'll keep an eye on it.","Good shout. I’m holding off any fieldwork that can wait."],["I'll stick to my plans.","Fair enough. Fingers crossed we get a shower."]]},
    {id:'storm',season:[0,1,2,3,8,9,10,11],topic:'Storm damage',start:"That wind was fierce last night. There's a branch down by my field gate. Might be worth checking your own boundaries.",
      replies:[["I'll check mine.","Cheers. Don't go shifting anything unsafe; I'll sort my own gate."],["Thanks for the heads-up.","No bother. Hope you've got away with it."]]},
    {id:'bales',need:'Hay',topic:'Spare hay',start:"I'm a bit short of hay. Have you got time to bring six bales over this month?",
      replies:[["I can look into that.","Lovely. Six hay bales to my usual delivery point, please. Keep the selling proceeds; £500 extra for your trouble.",{goods:'6 hay bales',bonus:500}],["Sorry, I'm tied up.","Not to worry. I'll ring the merchant."]]},
    {id:'straw',produce:'Straw',season:[6,7,8,9],topic:'A few spare bales',start:"We've finished baling and there's a bit of straw left over. If you're interested, you're welcome to buy a few bales at my discounted facility rate.",
      replies:[["I'll see what my yard needs.","No rush. Only collect if your map has a suitable buying point. Pay whatever the facility charges."],["I'll leave it this time.","Fair enough; I'll keep it under cover."]]},
    {id:'gate',topic:'Gate hinge',start:"One of the gate hinges has given up. Any chance you could spare a few minutes to help me sort it out?",
      replies:[["I'll pop over when I'm free.","Thanks. Roleplay a short visit with your tractor; there is no money due.",{goods:'Visit the neighbour and help with the gate',bonus:0}],["Can't manage today.","No worries, I'll get it sorted."]]},
    {id:'rain',season:[0,1,2,3,8,9,10,11],topic:'Wet fields',start:"The forecast looks wet again. The bottom field here is already sodden.",
      replies:[["I'll avoid the soft ground.","Same here. No point making a mess if it can wait."],["I've got work I need to finish.","I know the feeling. Hope you find a dry window."]]},
    {id:'slurry',produce:'Slurry',topic:'Room in the slurry tank',start:"The slurry tank's getting full. If you've a suitable tanker, you're welcome to a free load of 10,000 litres.",
      replies:[["I might take a load.","Check you've got a compatible collection point. If it charges, reimburse only the actual cost once; no extra payment."],["I've no room for it.","No problem. I'll manage."]]},
    {id:'grain',need:'Wheat',topic:'Feed grain',start:"I'm short of feed wheat this month. Could you manage 5,000 litres at my usual selling point?",
      replies:[["I'll price it up.","If it works for you, deliver 5,000 litres this month. Keep the sale income and add a £750 bonus.",{goods:'5,000 litres of wheat',bonus:750}],["Prices don't suit me.","Understood. The market's been all over the place."]]},
    {id:'yield',season:[6,7,8,9,10],topic:'Harvest catch-up',start:"Still a fair bit to cut here. Had a decent yield on the first field, though. How's your season going?",
      replies:[["Not bad, keeping busy.","Glad to hear it. Let's catch up once things quieten down."],["It's been a difficult one.","Here's hoping the rest of harvest goes better."]]},
    {id:'show',season:[3,4,5,6,7,8],topic:'Village show',start:"The village show committee's looking for a tractor and trailer for a display. Would you be up for joining in?",
      replies:[["Count me in.","Brilliant. Take a suitable tractor and empty trailer to an agreed showground and bring them home afterwards.",{goods:'Take a tractor and trailer to the showground and return them',bonus:0}],["I'll have to miss it.","No worries. See you another time."]]},
    {id:'frost',season:[0,1,2,9,10,11],topic:'Frost forecast',start:"It's supposed to turn frosty this month. I'm making sure the livestock have plenty of bedding and feed.",
      replies:[["I'll make sure I'm prepared.","That's the way. Keep an eye on the forecast in your own game."],["I should be all right.","Good. Give us a shout if you need anything."]]},
    {id:'favour',topic:'Borrowing a trailer',start:"My trailer's away for a repair. Could you do me a favour and bring a load over from the merchant?",
      replies:[["What do you need?","Nothing just yet; I'll let you know next month if the repair is delayed.",null,"Trailer's back now, thankfully. Thanks for offering a hand."],["I'm busy this month.","Fair enough, I'll arrange it another way.",null,"Managed to sort the trailer. Hope all's well."]]},
    {id:'winterchat',season:[0,1,2,10,11],topic:'A quiet spell',start:"It's a bit quieter in the yard at last. I'm getting through jobs I've been putting off all year.",
      replies:[["Same here.","Makes a change not having to chase the weather!"],["Still plenty to do here.","There always is, isn't there?"]]}
  ];
  const clone=x=>JSON.parse(JSON.stringify(x));
  const abs=s=>s.calendar.year*12+s.calendar.month;
  const date=s=>months[s.calendar.month]+' · Year '+(s.calendar.year+1);
  const setup=()=>window.FSGFarmSetup, agreements=()=>window.FSGSupplyAgreements;
  function create(farm,month=2,year=1){
    const f=setup().normalize(farm?.setup||{});
    let neighbours=f.neighbours.map(n=>({...n,picture:''}));
    if(!neighbours.length)neighbours=setup().normalizeNeighbours([
      {name:'Oakridge Farm',farmer:'Arthur Giles',type:'dairy',deliveryPoint:'Main farmyard'},
      {name:'Willow Brook Farm',farmer:'Margaret Bennett',type:'arable',deliveryPoint:'Grain store'},
      {name:'Grange Farm',farmer:'Farhan',type:'mixed',deliveryPoint:'Main farmyard'}]);
    const s={version:1,farmName:farm?.name||'Test Farm',neighbours,selected:[6],tracking:true,neighbourMode:'realistic',eventPool:'built-in',calendar:{year:year-1,month,day:1,daysPerMonth:1},threads:[],seen:[],tasks:[],followups:[],nextId:0};
    generate(s,true);return s;
  }
  function message(s,t,from,text){t.messages.push({from,text,month:abs(s)});if(from==='neighbour')t.unread=true;}
  function thread(s,n,topic,text,kind='story',extra={}){
    const t={id:'thread-'+(++s.nextId),name:n.name,farmer:n.farmer||n.name,point:n.deliveryPoint||'Main farmyard',topic,kind,messages:[],unread:true,...extra};
    s.threads.push(t);message(s,t,'neighbour',text);return t;
  }
  function proposed(s,o){
    return 'Could you deliver '+o.quantity+' each month for '+o.months+' months? Use your own stock or buy from a merchant or neighbour. Deliver to '+o.point+' at '+o.farm+'. Keep the normal selling income, plus £'+o.bonus.toLocaleString('en-GB')+' each month and £'+o.completion.toLocaleString('en-GB')+' if you complete every delivery.';
  }
  function newSupply(s){
    const o=agreements().offer(s,setup(),()=>((abs(s)*13+7)%97)/97);if(!o)return false;
    const n=s.neighbours.find(n=>n.name===o.farm);if(!n)return false;
    thread(s,n,'Regular supply agreement',proposed(s,o),'supply',{offerId:o.id,stage:'offer'});return true;
  }
  function generate(s,first=false){
    // First visit introduces agreement if possible; some ordinary months are quiet.
    if(first||abs(s)%4===1){if(newSupply(s))return;}
    if(!first&&abs(s)%5===0)return;
    const eligible=stories.filter(st=>(!st.season||st.season.includes(s.calendar.month))&&s.neighbours.some(n=>(!st.need||n.requires.includes(st.need))&&(!st.produce||n.produce.includes(st.produce))));
    if(!eligible.length)return;
    const unseen=eligible.filter(st=>!s.seen.includes(st.id)),pool=unseen.length?unseen:eligible;
    const st=pool[abs(s)%pool.length],ns=s.neighbours.filter(n=>(!st.need||n.requires.includes(st.need))&&(!st.produce||n.produce.includes(st.produce)));
    const n=ns[abs(s)%ns.length];s.seen.push(st.id);
    thread(s,n,st.topic,st.start,'story',{storyId:st.id,stage:'reply'});
  }
  function options(s,t){
    if(t.kind==='story'&&t.stage==='reply')return stories.find(x=>x.id===t.storyId)?.replies.map(r=>r[0])||[];
    if(t.kind==='supply'&&t.stage!=='closed'&&agreements().pending(s)?.id===t.offerId)return t.stage==='negotiated'?['Accept agreement','Decline agreement']:['Accept agreement','Could you improve the bonus?','Decline agreement'];
    return [];
  }
  function reply(s,id,index){
    const t=s.threads.find(x=>x.id===id),opts=t?options(s,t):[];
    if(!Number.isInteger(index)||!opts[index])return false;
    message(s,t,'me',opts[index]);
    if(t.kind==='story'){
      const r=stories.find(x=>x.id===t.storyId).replies[index];
      message(s,t,'neighbour',r[1]);t.stage='closed';
      if(r[2])s.tasks.push({id:t.id,threadId:t.id,month:abs(s),point:t.point,farm:t.name,status:'due',paid:false,...r[2]});
      if(r[3])s.followups.push({threadId:id,month:abs(s)+1,text:r[3]});
    } else {
      const o=agreements().pending(s);
      if(opts[index]==='Could you improve the bonus?'){
        o.bonus=Math.min(2400,Math.round(o.bonus*1.2/50)*50);o.completion=o.bonus*2;t.stage='negotiated';
        message(s,t,'neighbour','I can stretch a little. '+proposed(s,o));
      }else if(opts[index]==='Accept agreement'){
        if(!agreements().accept(s,o.id))return false;t.stage='closed';
        message(s,t,'neighbour','Thanks. First delivery is due this month. I’ll be in touch each month.');
      }else{
        agreements().decline(s,o.id);t.stage='closed';message(s,t,'neighbour','No problem. I’ll try elsewhere.');
      }
    }
    return true;
  }
  function advance(s){
    const before=abs(s);s.calendar.month++;if(s.calendar.month===12){s.calendar.month=0;s.calendar.year++;}
    agreements().sync(s);
    for(const task of s.tasks)if(task.status==='due'&&task.month<abs(s))task.status='missed';
    for(const t of s.threads){
      if(t.stage==='reply'&&t.messages[0].month<=before){t.stage='closed';message(s,t,'neighbour','No worries if you were busy. We’ll catch up another time.');}
      if(t.kind==='supply'&&t.stage!=='closed'&&!agreements().pending(s)){t.stage='closed';message(s,t,'neighbour','I’ve made other arrangements for now.');}
    }
    for(const f of s.followups.filter(f=>f.month===abs(s))){const t=s.threads.find(t=>t.id===f.threadId);if(t)message(s,t,'neighbour',f.text);}
    s.followups=s.followups.filter(f=>f.month>abs(s));
    for(const a of agreements().book(s).records){
      const d=a.deliveries.find(d=>d.month===abs(s)),prev=a.deliveries.find(d=>d.month===before);
      const t=s.threads.find(t=>t.offerId===a.id);
      if(t&&prev?.status==='missed')message(s,t,'neighbour','Last month’s delivery did not arrive. That monthly bonus and the completion bonus are forfeited.');
      if(t&&d?.status==='due')message(s,t,'neighbour','Morning, just a reminder: '+a.quantity+' is due this month at '+a.point+'.');
      if(t&&!d&&prev)message(s,t,'neighbour','That’s the end of our agreement. Thanks for your time.');
    }
    generate(s);return s;
  }
  function completeTask(s,id){const task=s.tasks.find(t=>t.id===id);if(task?.status!=='due'||task.month!==abs(s))return false;task.status='delivered';const t=s.threads.find(t=>t.id===id);if(t)message(s,t,'neighbour','Much appreciated, thanks for sorting that.');return true;}
  function payTask(s,id){const task=s.tasks.find(t=>t.id===id);if(task?.status!=='delivered'||!task.bonus||task.paid)return false;task.paid=true;return true;}
  return {stories,create,clone,abs,date,advance,reply,options,completeTask,payTask};
})();
