/* Public Random Events only. No game money is moved by this companion. */
window.FSGHaulage = (() => {
  'use strict';
  const kinds = [
    {key:'bulk',title:'Bulk Produce Haulage',goods:['Wheat','Barley','Oats','Maize','Sorghum','Canola','Sunflowers','Potatoes','Sugar Beet','Soybeans','Grass','TMR','Manure','Lime'],amount:'10,000 litres',fee:[450,550,650],art:'crop-delivery'},
    {key:'pallets',title:'Pallet Haulage',goods:['Seed','Fertiliser','Pig feed','Wool','Eggs'],amount:'four pallets of',fee:[350,450,550],art:'merchant-haulage'},
    {key:'bales',title:'Bale Haulage',goods:['Hay','Straw','Silage'],amount:'six bales of',fee:[350,450,550],art:'neighbour-bales'},
    {key:'liquids',title:'Tanker Haulage',goods:['Milk','Slurry','Liquid fertiliser','Herbicide'],amount:'10,000 litres',fee:[450,550,650],art:'crop-delivery'},
    {key:'livestock',title:'Livestock Haulage',goods:['Pigs','Sheep','Cattle'],amount:'one trailer load of',fee:[550,750,900],art:'merchant-haulage'}
  ];
  const label=n=>n.name+' ('+n.deliveryPoint+(n.location?' — farm location: '+n.location:'')+')';
  const farmer=n=>n.farmer?n.farmer+' at '+n.name:n.name;
  const pickDefault=a=>a[Math.floor(Math.random()*a.length)];
  const definitions=[...kinds.map(k=>({id:'local-haulage-'+k.key,c:6,t:k.title,p:k.art,eventType:'action',neighbourArtwork:'contracts-neighbours/'+k.art+'.webp',haulageKind:k.key})),
    ...kinds.filter(k=>k.key!=='livestock').map(k=>({id:'local-supply-'+k.key,c:6,t:k.title.replace('Haulage','Supply Delivery'),p:k.art,eventType:'action',neighbourArtwork:'contracts-neighbours/'+k.art+'.webp',haulageKind:k.key,supplyDelivery:true})),
    {id:'local-haulage-swap',c:6,t:'Crop Exchange',p:'crop-delivery',neighbourArtwork:'contracts-neighbours/crop-delivery.webp',eventType:'action',haulageKind:'swap'},
    {id:'local-haulage-hire',c:6,t:'Neighbour’s Machinery',p:'machinery-yard',neighbourArtwork:'machinery/machinery-yard.webp',eventType:'action',haulageKind:'hire'}];
  const grain=['Wheat','Barley','Oats','Maize','Sorghum'];
  const hire={Trailer:150,Mower:250,Baler:400,Seeder:350,Planter:350,Sprayer:300,Harvester:1000};
  function routes(e,state){
    const neighbours=state.neighbourMode==='realistic'?FSGFarmSetup.normalizeNeighbours(state.neighbours):[];
    if(e.haulageKind==='hire')return neighbours.flatMap(n=>(n.haulage?.hire||[]).map(equipment=>({n,equipment})));
    if(e.haulageKind==='swap')return neighbours.flatMap(n=>{
      return grain.filter(g=>n.produce.includes(g)).flatMap(goods=>grain.filter(need=>need!==goods&&FSGFarmSetup.neighbourCanReceive(n,need)&&(state.cropsOwned||[]).includes(need)).map(need=>({n,goods,need})));
    });
    const kind=kinds.find(k=>k.key===e.haulageKind);
    if(!kind)return [];
    if(e.supplyDelivery)return neighbours.flatMap(d=>kind.goods.filter(goods=>FSGFarmSetup.neighbourCanReceive(d,goods)).map(goods=>({d,n:d,goods,kind})));
    const facilities=FSGFarmSetup.normalizeFacilities(state.facilities);
    const endpoints=Object.entries(facilities).filter(([,f])=>f.enabled).map(([facilityType,f])=>({...f,facilityType,type:'other',farmer:'',location:''}));
    const all=[...neighbours,...endpoints];
    return all.flatMap(n=>all.filter(d=>d.name!==n.name&&d.facilityType!=='dealership'&&!(n.facilityType&&n.facilityType===d.facilityType)).flatMap(d=>
      kind.goods.filter(goods=>n.produce.includes(goods)&&FSGFarmSetup.neighbourCanReceive(d,goods)).map(goods=>({n,d,goods,kind}))));

  }
  const harvestHelp='neighbour-2026-harvest-help';
  function harvestSources(state){
    return FSGFarmSetup.normalizeNeighbours(state.neighbours).filter(n=>FSGFarmSetup.neighbourSpecialisms(n).some(t=>['arable','mixed','other'].includes(t))).flatMap(n=>grain.filter(g=>n.produce.includes(g)).map(goods=>({n,goods})));
  }
  const harvestWindows={'neighbour-2026-surplus-straw':[5,6,7,8,9],'neighbour-2026-hay-surplus':[4,5,6,7,8,9]};
  function eligible(e,state){
    if(e.haulageKind)return routes(e,state).length>0;
    if(e.id===harvestHelp&&state.neighbourMode==='realistic')return harvestSources(state).length>0;
    const m=state.calendar?.month;
    return m==null||!harvestWindows[e.id]||harvestWindows[e.id].includes(m);
  }
  // A seasonal preference, never a ban on stored goods or off-season deliveries.
  function seasonalWeight(goods,month){
    const spring=[2,3,4],summer=[5,6,7],autumn=[8,9,10],winter=[11,0,1];
    if(['Seed','Fertiliser','Lime','Slurry','Manure','Liquid fertiliser','Herbicide'].includes(goods)&&spring.includes(month))return 2;
    if(['Hay','Grass','Silage'].includes(goods)&&summer.includes(month))return 2;
    if(['Wheat','Barley','Oats','Maize','Sorghum','Canola','Sunflowers','Soybeans','Potatoes','Sugar Beet','Straw','Seed'].includes(goods)&&autumn.includes(month))return 2;
    if(['Hay','Silage','Straw','TMR','Pig feed','Wheat','Barley','Oats','Maize','Sorghum','Soybeans','Canola','Sunflowers','Potatoes','Sugar Beet'].includes(goods)&&winter.includes(month))return 2;
    return 1;
  }
  const routeInfo=r=>({source:r.n?.name||'',customer:r.d?.name||'',goods:r.goods||''});
  const sameRoute=(a,b)=>a.source===b.source&&a.customer===b.customer&&a.goods===b.goods;
  const monthIndex=c=>Number.isInteger(c?.month)?(Number(c.year)||0)*12+c.month:null;
  function deliverySelection(choices,state,pick){
    const history=[...(state.active||[]),...(state.contractWorkOffers||[])].filter(x=>x.deliveryRoute);
    const now=state.tracking?monthIndex(state.calendar):null;
    const recent=now===null?history.slice(-6):history.filter(x=>{const then=monthIndex(x.created);return then!==null&&now-then>=0&&now-then<=2;});
    const fresh=choices.filter(r=>!recent.some(x=>sameRoute(x.deliveryRoute,routeInfo(r))));
    const varied=fresh.filter(r=>!recent.some(x=>x.deliveryRoute.customer===r.d?.name||x.deliveryRoute.goods===r.goods));
    const pool=varied.length?varied:fresh.length?fresh:choices;
    // Only a genuinely completed, non-declined delivery creates a returning customer.
    const returns=pool.filter(r=>history.some(x=>x.completed&&!x.declined&&x.deliveryRoute.customer===r.d?.name)&&!recent.some(x=>x.deliveryRoute.customer===r.d?.name));
    const returning=returns.length>0&&pick([false,false,false,false,false,false,false,true]);
    let candidates=returning?returns:pool;
    if(candidates.some(r=>r.n?.facilityType||r.d?.facilityType)){
      const group=r=>r.n?.facilityType==='dealership'?(r.d?.facilityType==='merchant'?'dealer-merchant':'dealer-farm'):r.n?.facilityType==='merchant'?'merchant-farm':r.d?.facilityType==='merchant'?'farm-merchant':'farm-farm';
      const weights={'merchant-farm':30,'farm-merchant':25,'dealer-farm':20,'farm-farm':20,'dealer-merchant':5};
      const keys=[...new Set(candidates.map(group))];
      const selected=pick(keys.flatMap(k=>Array(weights[k]).fill(k)));
      candidates=candidates.filter(r=>group(r)===selected);
    }
    const weighted=candidates.flatMap(r=>Array.from({length:FSGFarmSetup.neighbourGoodsWeight(r.d,r.goods)*seasonalWeight(r.goods,state.calendar?.month)},()=>r));
    return {route:pick(weighted),returning:Boolean(returning)};
  }
  const sizes={
    bulk:[[10000,550],[5000,350],[15000,750]],
    liquids:[[10000,550],[5000,350],[15000,750]],
    pallets:[[4,450],[2,300],[6,600]],
    bales:[[6,450],[3,300],[9,600]],
    livestock:[[1,750]]
  };
  function deliveryTerms(kind,goods,state,pick){
    const [qty,fee]=pick(sizes[kind.key]);
    const crop=goods.toLowerCase();
    const load=kind.key==='livestock'?({Cattle:'four cattle',Pigs:'six pigs',Sheep:'eight sheep'}[goods]):
      kind.key==='bales'?qty+(goods==='Silage'?' wrapped silage bales':' '+crop+' bales'):
      kind.key==='pallets'?qty+' pallets of '+crop:qty.toLocaleString('en-GB')+' litres of '+crop;
    // The premium is optional, not a penalty or an automatic second payment.
    const date=state.calendar;
    const urgent=kind.key!=='livestock'&&state.tracking&&monthIndex(date)!==null&&pick([false,false,false,false,false,false,false,false,false,true]);
    const deadline=urgent?FSGFarmSetup.months[date.month]+', Day '+(date.day||1)+', Year '+((date.year||0)+1):'';
    return {load,fee,urgent,deadline};
  }
  function deliveryStory(n,d,goods,supply,state,returning,urgent,pick){
    const crop=goods.toLowerCase(),month=state.calendar?.month;
    if(urgent)return supply?farmer(d)+' needs '+crop+' sooner than expected and is offering extra for delivery today.':farmer(n)+' has '+crop+' ready for '+d.name+', who needs it today.';
    if(returning)return supply?farmer(d)+' was pleased with your previous delivery and has asked if you can supply '+crop+'.':farmer(d)+' has been in touch again. '+farmer(n)+' has '+crop+' ready to go over to them.';
    if(supply){
      const reasons=['is looking for a delivery of '+crop+' this month.','has asked if you can source some '+crop+'.','could do with some extra '+crop+' in the store.','is planning ahead and needs '+crop+' delivered.'];
      if(['Hay','Silage','TMR','Grass','Pig feed','Straw'].includes(goods)&&[11,0,1].includes(month))reasons.push('needs some '+crop+' to keep stocks topped up over winter.');
      if(['Seed','Fertiliser','Lime'].includes(goods)&&[2,3,4].includes(month))reasons.push('is getting ready for spring fieldwork and needs '+crop+'.');
      return farmer(d)+' '+pick(reasons);
    }
    const endings=['Their usual driver is tied up.','They could do with an extra trailer running.','They are busy with other farm jobs.','Their own transport is already booked.','They could use a hand getting it there.'];
    if([6,7,8,9].includes(month)&&['Wheat','Barley','Oats','Straw'].includes(goods))endings.push('They need to make space during harvest.');
    if([2,3,4].includes(month)&&['Seed','Fertiliser','Lime'].includes(goods))endings.push('They are flat out with spring fieldwork.');
    return farmer(n)+' has '+crop+' ready for '+d.name+'. '+pick(endings);
  }
  function prepare(e,state,pick=pickDefault){
    if(e.id===harvestHelp){
      const choices=state.neighbourMode==='realistic'?harvestSources(state):[{n:null,goods:'Wheat'}];
      if(!choices.length)return null;
      const {n,goods}=pick(choices),crop=goods.toLowerCase();
      const who=n?farmer(n):'A neighbouring arable farmer',source=n?label(n):'a suitable local collection point';
      return {...e,t:'Harvest Help',p:'crop-delivery',neighbourArtwork:'contracts-neighbours/crop-delivery.webp',tradeOffer:true,neighbour:FSGFarmSetup.neighbourSnapshot(n),amounts:[550],template:who+' has a tractor in the workshop and needs a hand shifting some '+crop+' from the grain store.\n\nOPPORTUNITY: Collect 10,000 litres of '+crop+' from '+source+' and deliver to a local grain merchant.\nPayment: £{amount}.'};
    }
    if(e.id==='neighbour-2026-slurry'){
      const n=e.neighbour,who=n?farmer(n):'A neighbouring farmer',source=n?label(n):'a suitable local collection point';
      return {...e,t:'Surplus Slurry',tradeOffer:true,freeCollection:true,template:who+' is running short of space in the slurry store and has offered you some for your own fields.\n\nOPPORTUNITY: Collect 10,000 litres of slurry from '+source+', free of charge.'};
    }
    if(e.id==='neighbour-2026-manure'){
      const n=e.neighbour,who=n?farmer(n):'A neighbouring farmer',source=n?label(n):'a suitable local collection point';
      return {...e,tradeOffer:true,freeCollection:true,template:who+' has some manure going spare.\n\nOPPORTUNITY: Collect 8,000 litres of manure from '+source+', free of charge.'};
    }
    if(e.id==='weather-2026-25')return {...e,tradeOffer:true};
    if(e.haulageKind){
      const choices=routes(e,state);if(!choices.length)return null;
      const selection=e.haulageKind==='hire'||e.haulageKind==='swap'?{route:pick(choices),returning:false}:deliverySelection(choices,state,pick);
      const {n,d,goods,kind,need,equipment}=selection.route;
      const contact=n?.facilityType?d:n;
      const snapshot=contact?.facilityType?undefined:FSGFarmSetup.neighbourSnapshot(contact);
      if(e.haulageKind==='hire'){
        const fee=hire[equipment];
        return {...e,tradeOffer:true,neighbour:snapshot,template:farmer(n)+' has a '+equipment.toLowerCase()+' standing idle and is willing to let it out for a short job.\n\nOPPORTUNITY: Agree £'+fee.toLocaleString('en-GB')+' until the end of this month. Collect the '+equipment.toLowerCase()+' from '+label(n)+', pay the hire once, and return it in good order before the month ends. Complete only after returning it. If unavailable, decline.'};
      }
      if(e.haulageKind==='swap'){
        return {...e,tradeOffer:true,neighbour:snapshot,template:farmer(n)+' could use some '+need.toLowerCase()+' and has '+goods.toLowerCase()+' in the store.\n\nOPPORTUNITY: Agree a swap with '+label(n)+': offer up to 5,000 litres of '+need.toLowerCase()+' from your own stock, and collect an equal market value of '+goods.toLowerCase()+'. Use current prices per 1,000 litres to calculate the exchange. Return any sale proceeds from the delivered stock to the exchange account; no extra bonus or reimbursement. Decline if the exchange is not practical.'};
      }
      const terms=deliveryTerms(kind,goods,state,pick),{load,fee,urgent,deadline}=terms;
      const story=deliveryStory(n,d,goods,e.supplyDelivery,state,selection.returning,urgent,pick);
      const premium=urgent?'£'+(fee+150).toLocaleString('en-GB')+' by the end of '+deadline+' (otherwise £{amount})':'£{amount}';
      const deliveryRoute=routeInfo(selection.route);
      const merchant=FSGFarmSetup.normalizeFacilities(state.facilities).merchant;
      const supplier=merchant?.enabled&&merchant.produce.includes(goods)?label({...merchant,location:''}):'the merchant';
      if(e.supplyDelivery)return {...e,tradeOffer:true,neighbour:snapshot,deliveryRoute,amounts:[fee],template:story+'\n\nOPPORTUNITY: Supply and deliver '+load+' to '+label(d)+'. Use your own stock or buy it from '+supplier+'.\nReward: Normal sale price plus '+premium+' delivery bonus.'};
      return {...e,tradeOffer:true,neighbour:snapshot,deliveryRoute,amounts:[fee],template:story+'\n\nOPPORTUNITY: Collect '+load+' from '+label(n)+'. Deliver to '+label(d)+'.\nPayment: '+premium+'.'+(n.facilityType==='dealership'?' Recover any actual collection cost once.':'')+ (kind.key==='livestock'?' Use a suitable livestock trailer and only take the job if the map supports this transfer.':'')};

    }
    let template=e.template;
    if(typeof template!=='string')return e;
    // Only the public game gets these wording changes; the shared source
    // catalogue, old generated cards and private Messages remain untouched.
    if(e.c===6){
      template=template.replace(/before the weekend/g,'before the feed runs out').replace(/this week’s/g,'the next').replace(/this week/g,'this month')
        .replace(/at the discounted rate/g,'at the facility’s actual discounted price');
      if(/neighbour-2026-(?:surplus-straw|hay-surplus|grain-surplus)$/.test(e.id))template+=' Pay the purchase price once; if the facility has no discount, decide whether the normal price is worthwhile.';

      if(!/haulage bonus/.test(template))template=template.replace(/ and (?:receive|record) a £\{amount\} delivery bonus\./, '.\nReward: Normal sale price plus a £{amount} delivery bonus.').replace(/Delivery bonus £\{amount\}\./,'Reward: Normal sale price plus a £{amount} delivery bonus.');
      
      return {...e,template,tradeOffer:true};
    }
    // Review the other categories for real-world week/weekend assumptions,
    // without changing numerical rules or eligibility.
    const [story,...instructions]=template.split('\n\n');
    template=[story.replace(/this week/g,'this month').replace(/for the weekend/g,'for an upcoming order'),...instructions].join('\n\n');
    return template===e.template?e:{...e,template};
  }
  // Saved contracts keep their original instructions. Decline is a terminal,
  // non-payable status and can never be changed to completed by a second tap.
  function decline(event,calendar){
    if(!event?.tradeOffer||event.completed)return false;
    event.declined=true;event.completed=true;event.actionRequired=false;event.finished=calendar?{...calendar}:null;return true;
  }
  return {definitions,routes,eligible,prepare,decline,seasonalWeight};
})();
