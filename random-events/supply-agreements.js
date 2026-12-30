/* Calendar-based roleplay agreements. Money is transferred by the player in FS,
   never by this companion. All records live inside the existing per-farm progress. */
window.FSGSupplyAgreements = (() => {
  'use strict';
  const MAX_ACTIVE=2;
  const catalogue=[
    {key:'hay',title:'Regular Hay Supply',need:'Hay',quantity:'6 hay bales',bonus:250,completion:500,art:'supplies-storage/feed-bale-store.webp'},
    {key:'straw',title:'Regular Straw Supply',need:'Straw',quantity:'6 straw bales',bonus:250,completion:500,art:'contracts-neighbours/neighbour-bales.webp'},
    {key:'silage',title:'Regular Silage Supply',need:'Silage',quantity:'8 wrapped silage bales',bonus:350,completion:650,art:'supplies-storage/feed-bale-store.webp'},
    {key:'wheat',title:'Regular Feed Grain Supply',need:'Wheat',quantity:'5,000 litres of wheat',bonus:300,completion:600,art:'contracts-neighbours/crop-delivery.webp'},
    {key:'barley',title:'Regular Barley Supply',need:'Barley',quantity:'5,000 litres of barley',bonus:300,completion:600,art:'supplies-storage/grain-silo.webp'},
    {key:'pig-feed',title:'Regular Pig Feed Supply',need:'Pig feed',quantity:'4 pig feed pallets',bonus:350,completion:650,art:'animals/pigs.webp'},
    {key:'oats',title:'Regular Oats Supply',need:'Oats',quantity:'2,000 litres of oats',bonus:200,completion:400,art:'animals/horses.webp'},
    {key:'tmr',title:'Regular Dairy Ration Supply',need:'TMR',quantity:'5,000 litres of total mixed ration (TMR)',bonus:350,completion:650,art:'animals/cattle.webp'}
  ];
  const month=c=>c&&Number.isInteger(c.month)&&c.month>=0&&c.month<=11&&Number.isInteger(c.year??0)&&(c.year??0)>=0?(c.year??0)*12+c.month:null;
  const book=state=>state.supplyAgreements??={records:[],offer:null,lastOfferMonth:null,highWater:null};
  const active=b=>b.records.filter(r=>r.deliveries.some(d=>d.status==='due'));
  function sync(state){
    const now=month(state.calendar);if(now===null||!state.tracking)return false;
    const existing=!!state.supplyAgreements,b=book(state);let changed=!existing;
    if(b.highWater===null||now>b.highWater){b.highWater=now;changed=true;}
    if(b.offer&&b.offer.month<b.highWater){b.offer=null;changed=true;}
    for(const r of active(b))for(const d of r.deliveries)if(d.status==='due'&&d.month<b.highWater){d.status='missed';changed=true;}
    return changed;
  }
  function offer(state,setup,random=Math.random){
    sync(state);const now=month(state.calendar);
    if(!state.tracking||now===null||!state.selected?.includes(6)||state.eventPool==='custom')return null;
    const b=book(state);if(now!==b.highWater||active(b).length>=MAX_ACTIVE)return null;
    if(b.offer)return b.offer;
    if(b.lastOfferMonth!==null&&b.lastOfferMonth>=now)return null;
    const candidates=[];
    for(const spec of catalogue){
      const options=state.neighbourMode==='realistic'?setup.suitableNeighbours({c:6,neighbourNeed:spec.need},state):[null];
      for(const n of options){
        if(active(b).some(a=>a.key===spec.key&&a.farm===(n?.name||'a neighbouring farm')))continue;
        candidates.push({spec,n});
      }
    }
    if(!candidates.length)return null;
    const {spec,n}=candidates[Math.min(candidates.length-1,Math.floor(random()*candidates.length))];
    const months=3+Math.min(3,Math.floor(random()*4));
    b.lastOfferMonth=now;
    b.offer={...spec,id:'supply-'+now,month:now,months,farm:n?.name||'a neighbouring farm',farmer:n?.farmer||'',point:n?.deliveryPoint||'a suitable local selling point',location:n?.location||'',picture:n?.picture||''};
    return b.offer;
  }
  function accept(state,id){
    sync(state);const b=book(state),o=b.offer,now=month(state.calendar);
    if(!state.tracking||now!==b.highWater||!o||o.id!==id||o.month!==now||active(b).length>=MAX_ACTIVE||b.records.some(r=>r.id===id))return false;
    b.records.push({...o,deliveries:Array.from({length:o.months},(_,i)=>({month:now+i,status:'due',paid:false})),completionPaid:false});
    b.offer=null;return true;
  }
  function decline(state,id){const b=book(state);if(b.offer?.id!==id)return false;b.offer=null;return true;}
  function deliver(state,id,due){
    sync(state);const b=book(state),now=month(state.calendar),r=b.records.find(x=>x.id===id),d=r?.deliveries.find(x=>x.month===due);
    if(!state.tracking||now!==b.highWater||due!==now||d?.status!=='due')return false;
    d.status='delivered';return true;
  }
  const qualifies=r=>r.deliveries.every(d=>d.status==='delivered');
  function recordPayment(state,id,due){
    const r=book(state).records.find(x=>x.id===id);if(!r)return false;
    if(due==='completion'){if(!qualifies(r)||r.completionPaid)return false;r.completionPaid=true;return true;}
    const d=r.deliveries.find(x=>x.month===due);if(d?.status!=='delivered'||d.paid)return false;d.paid=true;return true;
  }
  function render(state,setup,root,save,money){
    if(!root)return;
    let changed=sync(state);const b=state.supplyAgreements;
    root.hidden=!state.tracking||month(state.calendar)===null||(!state.selected?.includes(6)&&!b?.offer&&!b?.records.length);
    if(root.hidden){if(changed)save();return;}
    const prior=b?.offer;const o=offer(state,setup);if(o&&o!==prior)changed=true;
    if(changed)save();
    const data=book(state),running=active(data),history=data.records.filter(r=>!running.includes(r));
    root.querySelector('summary').textContent='Supply Agreements · '+running.length+'/2 active'+(data.offer?' · New offer':'');
    const body=root.querySelector('.supply-body');body.replaceChildren();
    const node=(tag,text,cls)=>{const e=document.createElement(tag);e.textContent=text||'';if(cls)e.className=cls;return e;};
    const label=m=>new Intl.DateTimeFormat('en-GB',{month:'long',timeZone:'UTC'}).format(new Date(Date.UTC(2000,m%12,1)))+' · Year '+(Math.floor(m/12)+1);
    const button=(title,fn)=>{const btn=node('button',title,'fsg-dash-done');btn.type='button';btn.onclick=()=>{if(fn()){save();render(state,setup,root,save,money);}};return btn;};
    const photo=(a)=>{const img=document.createElement('img');img.src='images/'+a.art;img.alt=a.title+' farming scene';img.loading='lazy';img.style.cssText='width:100%;max-height:180px;object-fit:cover;border-radius:6px';return img;};
    const card=(a)=>{const div=node('article','','fsg-dash-row');div.append(photo(a),node('strong',a.title),node('p',(a.farmer?a.farmer+' at ':'')+a.farm+' · '+a.point+(a.location?' · Farm location: '+a.location:'')),node('p',a.quantity+' each month for '+a.months+' months. Keep normal sale proceeds; monthly bonus '+money(a.bonus)+' and all-on-time completion bonus '+money(a.completion)+'.'));if(a.farm!=='a neighbouring farm'){const portrait=document.createElement('img');portrait.src=setup.neighbourPicture(state.neighbours?.find(x=>x.name===a.farm)||{picture:a.picture},window.matchMedia('(max-width: 760px) and (pointer: coarse)').matches);portrait.alt=a.farm;portrait.loading='lazy';portrait.style.cssText='width:88px;height:62px;object-fit:cover;border-radius:5px';div.append(portrait);}return div;};
    body.append(node('p','Use your own goods or buy them from a merchant or neighbour. Sell at a compatible point. Only the bonus is transferred through your Payment Farm; this website does not move game money.'));
    if(data.offer){const a=data.offer,div=card(a);div.append(node('small','Starts this month · '+label(a.month)),button('Accept agreement',()=>accept(state,a.id)),button('Decline',()=>decline(state,a.id)));body.append(div);}
    else if(running.length<MAX_ACTIVE)body.append(node('p','No further offer currently available. A new offer may appear next month if Contracts & Neighbours is selected.'));
    const today=month(state.calendar);
    const draw=(r,container)=>{const div=card(r);const count=r.deliveries.filter(d=>d.status==='delivered').length;
      div.append(node('small',count+' of '+r.months+' deliveries completed'));
      for(const d of r.deliveries){
        const row=node('div','','fsg-dash-row');row.append(node('strong',label(d.month)+' — '+(d.status==='due'?(d.month===today?'Due now':'Upcoming'):d.status==='missed'?'Missed':'Delivered')));
        if(d.status==='due'&&d.month===today&&today===data.highWater)row.append(button('Record delivery',()=>confirm('Confirm the full delivery has been sold at the in-game selling point?')&&deliver(state,r.id,d.month)));
        if(d.status==='delivered'){row.append(node('small',d.paid?'Bonus recorded: '+money(r.bonus):'Bonus to transfer: '+money(r.bonus)));if(!d.paid)row.append(button('Record bonus paid',()=>confirm('Have you already transferred '+money(r.bonus)+' from the Payment Farm exactly once?')&&recordPayment(state,r.id,d.month)));}
        div.append(row);
      }
      if(qualifies(r)){div.append(node('small',r.completionPaid?'Completion bonus recorded: '+money(r.completion):'Completion bonus to transfer: '+money(r.completion)));if(!r.completionPaid)div.append(button('Record completion bonus paid',()=>confirm('Have you already transferred '+money(r.completion)+' from the Payment Farm exactly once?')&&recordPayment(state,r.id,'completion')));}
      else if(r.deliveries.some(d=>d.status==='missed'))div.append(node('small','Completion bonus forfeited due to a missed delivery.'));
      container.append(div);
    };
    running.forEach(r=>draw(r,body));
    if(history.length){const h=node('details');h.append(node('summary','Agreement History ('+history.length+')'));history.slice().reverse().forEach(r=>draw(r,h));body.append(h);}
  }
  return {catalogue,month,book,active,sync,offer,accept,decline,deliver,recordPayment,qualifies,render};
})();
