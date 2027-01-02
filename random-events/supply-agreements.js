/* Calendar-based roleplay agreements. Money is transferred by the player in FS,
   never by this companion. All records live inside the existing per-farm progress. */
window.FSGSupplyAgreements = (() => {
  'use strict';
  const MAX_ACTIVE=2;
  const catalogue=[
    {key:'hay',title:'Regular Hay Supply',need:'Hay',amount:6,unit:'hay bales',baseBonus:750,art:'supplies-storage/feed-bale-store.webp'},
    {key:'straw',title:'Regular Straw Supply',need:'Straw',amount:6,unit:'straw bales',baseBonus:750,art:'contracts-neighbours/neighbour-bales.webp'},
    {key:'silage',title:'Regular Silage Supply',need:'Silage',amount:8,unit:'wrapped silage bales',baseBonus:1000,art:'supplies-storage/feed-bale-store.webp'},
    {key:'wheat',title:'Regular Feed Grain Supply',need:'Wheat',amount:5000,unit:'litres of wheat',baseBonus:750,art:'contracts-neighbours/crop-delivery.webp'},
    {key:'barley',title:'Regular Barley Supply',need:'Barley',amount:5000,unit:'litres of barley',baseBonus:750,art:'supplies-storage/grain-silo.webp'},
    {key:'pig-feed',title:'Regular Pig Feed Supply',need:'Pig feed',amount:4,unit:'pig feed pallets',baseBonus:1000,art:'animals/pigs.webp'},
    {key:'oats',title:'Regular Oats Supply',need:'Oats',amount:2000,unit:'litres of oats',baseBonus:500,art:'animals/horses.webp'},
    {key:'tmr',title:'Regular Dairy Ration Supply',need:'TMR',amount:5000,unit:'litres of total mixed ration (TMR)',baseBonus:1000,art:'animals/cattle.webp'},
    ...[['maize','Maize'],['sorghum','Sorghum'],['soybeans','Soybeans'],['canola','Canola'],['sunflowers','Sunflowers'],['potatoes','Potatoes'],['sugar-beet','Sugar Beet']].map(([key,need])=>({key,title:'Regular '+need+' Supply',need,amount:5000,unit:'litres of '+need.toLowerCase(),baseBonus:750,art:'contracts-neighbours/crop-delivery.webp',publicOnly:true}))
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
  function candidates(state,setup){
    const now=month(state.calendar),b=state.supplyAgreements||{records:[],offer:null,lastOfferMonth:null,highWater:null};
    if(!state.tracking||now===null||!state.selected?.includes(6)||state.eventPool==='custom'||now<(b.highWater??now)||active(b).length>=MAX_ACTIVE)return [];
    if(b.offer?.month===now)return [{existing:b.offer}];
    if(b.lastOfferMonth!==null&&b.lastOfferMonth>=now)return [];
    const result=[];
    for(const spec of catalogue){
      if(spec.publicOnly&&(!state.eventWeights||state.neighbourMode!=='realistic'))continue;
      const options=state.neighbourMode==='realistic'?setup.suitableNeighbours({c:6,neighbourNeed:spec.need},state):[null];
      for(const n of options){
        if(active(b).some(a=>a.key===spec.key&&a.farm===(n?.name||'a neighbouring farm')))continue;
        result.push({spec,n});
      }
    }
    return result;
  }
  function offer(state,setup,random=Math.random){
    sync(state);const now=month(state.calendar),b=book(state);
    const options=candidates(state,setup);
    if(!options.length)return null;
    if(options[0].existing)return options[0].existing;
    const preferred=state.eventWeights?options.filter(x=>x.spec.key!==b.lastOfferKey&&((x.n?.name||'a neighbouring farm')!==b.lastOfferFarm)):[];
    const differentGoods=state.eventWeights?options.filter(x=>x.spec.key!==b.lastOfferKey):[];
    const candidatesList=preferred.length?preferred:differentGoods.length?differentGoods:options;
    const weighted=state.eventWeights?candidatesList.flatMap(x=>Array.from({length:setup.neighbourGoodsWeight?.(x.n,x.spec.need)||1},()=>x)):candidatesList;
    const {spec,n}=weighted[Math.min(weighted.length-1,Math.floor(random()*weighted.length))];
    const months=3+Math.min(3,Math.floor(random()*4));
    const scale=[1,1.5,2][Math.min(2,Math.floor(random()*3))];
    const amount=Math.round(spec.amount*scale), bonus=Math.round(spec.baseBonus*scale/50)*50;
    const quantity=amount.toLocaleString('en-GB')+' '+spec.unit;
    b.lastOfferMonth=now;
    b.lastOfferKey=spec.key;b.lastOfferFarm=n?.name||'a neighbouring farm';
    b.offer={...spec,quantity,bonus,completion:bonus*2,id:'supply-'+now,month:now,months,farm:n?.name||'a neighbouring farm',farmer:n?.farmer||'',point:n?.deliveryPoint||'a suitable local selling point',location:n?.location||'',picture:n?.picture||'',type:n?.type||'',specialisms:n?.specialisms?[...n.specialisms]:undefined};
    return b.offer;
  }
  function accept(state,id){
    sync(state);const b=book(state),o=b.offer,now=month(state.calendar);
    if(!state.tracking||now!==b.highWater||!o||o.id!==id||o.month!==now||active(b).length>=MAX_ACTIVE||b.records.some(r=>r.id===id))return false;
    b.records.push({...o,deliveries:Array.from({length:o.months},(_,i)=>({month:now+i,status:'due',paid:false})),completionPaid:false});
    b.offer=null;return true;
  }
  function decline(state,id){sync(state);const b=book(state);if(pending(state)?.id!==id)return false;b.offer=null;return true;}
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
  const eventId='regular-supply-agreement';
  const canOffer=(state,setup)=>candidates(state,setup).length>0;
  // One guaranteed introduction per saved farm, including saves from the old
  // separate-offer panel. Keep all normal eligibility, caps and month guards.
  function shouldOffer(state,setup,random=Math.random){
    if(!canOffer(state,setup))return false;
    return Boolean(pending(state))||state.supplyAgreements?.introPresented!==true||
      random()<(state.selected.length===1?.5:.3);
  }
  function markPresented(state){book(state).introPresented=true;}
  function introductionHint(state,setup){
    if(state.supplyAgreements?.introPresented||!state.selected?.includes(6)||state.eventPool==='custom')return '';
    if(!state.tracking||month(state.calendar)===null)return 'Enable calendar tracking for regular supply agreements.';
    if(state.neighbourMode==='realistic'&&!catalogue.some(spec=>(!spec.publicOnly||state.eventWeights)&&setup.suitableNeighbours({c:6,neighbourNeed:spec.need},state).length))
      return 'No named neighbour needs goods covered by a regular supply agreement. Check My Neighbours.';
    return '';
  }
  const agreementTitle=a=>'Regular Supply Agreement – '+a.need;

  const pending=state=>{const o=state.supplyAgreements?.offer;return state.tracking&&o?.month===month(state.calendar)&&o.month>= (state.supplyAgreements?.highWater??o.month)?o:null;};
  const status=(state,id)=>state.supplyAgreements?.records.some(r=>r.id===id)?'accepted':pending(state)?.id===id?'pending':'closed';
  function eventCard(a,calendar){
    const farm=a.farm==='a neighbouring farm'?'A neighbouring farmer':(a.farmer?a.farmer+' at ':'')+a.farm;
    const destination=a.farm==='a neighbouring farm'?a.point:a.farm+' ('+a.point+(a.location?' — farm location: '+a.location:'')+')';
    return {id:a.id,eventId,title:agreementTitle(a),category:6,supplyOfferId:a.id,supplyArtwork:a.art,
      description:farm+' is looking for a regular supply of '+a.need.toLowerCase()+'.\n\nOPPORTUNITY: Deliver '+a.quantity+' each month for '+a.months+' months to '+destination+'. Monthly bonus £'+a.bonus.toLocaleString('en-GB')+'; completion bonus £'+a.completion.toLocaleString('en-GB')+'. Keep the sale proceeds.',
      neighbour:a.farm==='a neighbouring farm'?null:{name:a.farm,farmer:a.farmer,deliveryPoint:a.point,location:a.location,picture:a.picture,type:a.type,specialisms:a.specialisms?[...a.specialisms]:undefined},
      eventType:'supply-offer',completed:false,total:0,remaining:0,created:calendar?{...calendar}:null};
  }
  const unpaid=r=>r.deliveries.some(d=>d.status==='delivered'&&!d.paid)||(qualifies(r)&&!r.completionPaid);
  const visibleProgress=state=>state.supplyAgreements?.records.filter(r=>r.deliveries.some(d=>d.status==='due')||unpaid(r))||[];
  function renderProgress(state,root,save,money,history=false){
    if(!root||!state.tracking||!state.supplyAgreements)return;
    const data=book(state),running=active(data),records=history?data.records.filter(r=>!running.includes(r)):visibleProgress(state);
    if(!records.length)return;
    const node=(tag,text,cls)=>{const e=document.createElement(tag);e.textContent=text||'';if(cls)e.className=cls;return e;};
    const label=m=>new Intl.DateTimeFormat('en-GB',{month:'long',timeZone:'UTC'}).format(new Date(Date.UTC(2000,m%12,1)))+' · Year '+(Math.floor(m/12)+1);
    const button=(title,fn)=>{const btn=node('button',title,'fsg-dash-done');btn.type='button';btn.onclick=()=>{if(fn())save();};return btn;};
    const card=a=>{const div=node('article','','fsg-dash-row');div.append(node('strong',agreementTitle(a)),node('p',(a.farmer?a.farmer+' at ':'')+a.farm+' · '+a.point+(a.location?' · Farm location: '+a.location:'')),node('p',a.quantity+' each month for '+a.months+' months. Monthly bonus '+money(a.bonus)+'; completion bonus '+money(a.completion)+'.'));return div;};
    const today=month(state.calendar);
    const draw=(r,container)=>{const div=card(r);const count=r.deliveries.filter(d=>d.status==='delivered').length;
      div.append(node('small',count+' of '+r.months+' deliveries completed'));
      for(const d of r.deliveries){
        const row=node('div','','fsg-dash-row');row.append(node('strong',label(d.month)+' — '+(d.status==='due'?(d.month===today?'Due now':'Upcoming'):d.status==='missed'?'Missed':'Delivered')));
        if(d.status==='due'&&d.month===today&&today===data.highWater)row.append(button('Record delivery',()=>confirm('Confirm the full delivery has been sold at the in-game selling point?')&&deliver(state,r.id,d.month)));
        if(d.status==='delivered'){row.append(node('small',d.paid?'Bonus recorded: '+money(r.bonus):'Bonus to transfer: '+money(r.bonus)));if(!d.paid)row.append(button('Record bonus paid',()=>confirm('Have you received the '+money(r.bonus)+' bonus exactly once?')&&recordPayment(state,r.id,d.month)));}
        div.append(row);
      }
      if(qualifies(r)){div.append(node('small',r.completionPaid?'Completion bonus recorded: '+money(r.completion):'Completion bonus to transfer: '+money(r.completion)));if(!r.completionPaid)div.append(button('Record completion bonus paid',()=>confirm('Have you received the '+money(r.completion)+' completion bonus exactly once?')&&recordPayment(state,r.id,'completion')));}
      else if(r.deliveries.some(d=>d.status==='missed'))div.append(node('small','Completion bonus forfeited due to a missed delivery.'));
      container.append(div);
    };
    const section=node('section');section.append(node('h3',history?'Completed supply agreements':'Regular supply agreements'));
    records.slice().reverse().forEach(r=>draw(r,section));root.append(section);
  }
  return {catalogue,month,book,active,sync,offer,accept,decline,deliver,recordPayment,qualifies,canOffer,shouldOffer,markPresented,introductionHint,pending,status,eventCard,eventId,visibleProgress,renderProgress};
})();
