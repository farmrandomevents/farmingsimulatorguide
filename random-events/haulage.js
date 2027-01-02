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
    if(state.neighbourMode!=='realistic')return [];
    const neighbours=FSGFarmSetup.normalizeNeighbours(state.neighbours);
    if(e.haulageKind==='hire')return neighbours.flatMap(n=>(n.haulage?.hire||[]).map(equipment=>({n,equipment})));
    if(e.haulageKind==='swap')return neighbours.flatMap(n=>{
      return grain.filter(g=>n.produce.includes(g)).flatMap(goods=>grain.filter(need=>need!==goods&&FSGFarmSetup.neighbourCanReceive(n,need)&&(state.cropsOwned||[]).includes(need)).map(need=>({n,goods,need})));
    });
    const kind=kinds.find(k=>k.key===e.haulageKind);
    if(!kind)return [];
    if(e.supplyDelivery)return neighbours.flatMap(d=>kind.goods.filter(goods=>FSGFarmSetup.neighbourCanReceive(d,goods)).map(goods=>({d,n:d,goods,kind})));
    return neighbours.flatMap(n=>neighbours.filter(d=>d.name!==n.name).flatMap(d=>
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
      return {...e,t:'Surplus Slurry',tradeOffer:true,template:who+' is running short of space in the slurry store and has offered you some for your own fields.\n\nOPPORTUNITY: Collect 10,000 litres of slurry from '+source+', free of charge.'};
    }
    if(e.id==='weather-2026-25')return {...e,tradeOffer:true};
    if(e.haulageKind){
      const choices=routes(e,state);if(!choices.length)return null;
      // Bias the selection, not the route list, so a route is still unique.
      const weighted=choices.flatMap(r=>Array.from({length:FSGFarmSetup.neighbourGoodsWeight(r.d,r.goods)},()=>r));
      const {n,d,goods,kind,need,equipment}=pick(weighted);
      const snapshot=FSGFarmSetup.neighbourSnapshot(n);
      if(e.haulageKind==='hire'){
        const fee=hire[equipment];
        return {...e,tradeOffer:true,neighbour:snapshot,template:farmer(n)+' has a '+equipment.toLowerCase()+' standing idle and is willing to let it out for a short job.\n\nOPPORTUNITY: Agree £'+fee.toLocaleString('en-GB')+' until the end of this month. Collect the '+equipment.toLowerCase()+' from '+label(n)+', pay the hire once, and return it in good order before the month ends. Complete only after returning it. If unavailable, decline.'};
      }
      if(e.haulageKind==='swap'){
        return {...e,tradeOffer:true,neighbour:snapshot,template:farmer(n)+' could use some '+need.toLowerCase()+' and has '+goods.toLowerCase()+' in the store.\n\nOPPORTUNITY: Agree a swap with '+label(n)+': offer up to 5,000 litres of '+need.toLowerCase()+' from your own stock, and collect an equal market value of '+goods.toLowerCase()+'. Use current prices per 1,000 litres to calculate the exchange. Return any sale proceeds from the delivered stock to the exchange account; no extra bonus or reimbursement. Decline if the exchange is not practical.'};
      }
      const quantity=kind.amount+' '+(['bulk','liquids'].includes(kind.key)?'of ':'')+goods.toLowerCase();
      const load=kind.key==='livestock'?({Cattle:'four cattle',Pigs:'six pigs',Sheep:'eight sheep'}[goods]):kind.key==='bales'&&goods==='Silage'?'six wrapped silage bales':quantity;
      if(e.supplyDelivery)return {...e,tradeOffer:true,neighbour:snapshot,amounts:kind.fee,template:farmer(d)+' is looking for '+load+' this month.\n\nOPPORTUNITY: Supply and deliver '+load+' to '+label(d)+'. Use your own stock or buy it from the merchant.\nReward: Normal sale price plus a £{amount} delivery bonus.'};
      return {...e,tradeOffer:true,neighbour:snapshot,amounts:kind.fee,template:farmer(n)+' has a load of '+goods.toLowerCase()+' ready for '+d.name+'. Their usual driver is tied up.\n\nOPPORTUNITY: Collect '+load+' from '+label(n)+'. Deliver to '+label(d)+'.\nPayment: £{amount}.'+ (kind.key==='livestock'?' Use a suitable livestock trailer and only take the job if the map supports this transfer.':'')};
    }
    let template=e.template;
    if(typeof template!=='string')return e;
    // Only the public game gets these wording changes; the shared source
    // catalogue, old generated cards and private Messages remain untouched.
    if(e.c===6){
      template=template.replace(/before the weekend/g,'before the feed runs out').replace(/this week’s/g,'the next').replace(/this week/g,'this month')
        .replace(/at the discounted rate/g,'at the facility’s actual discounted price');
      if(/neighbour-2026-(?:surplus-straw|hay-surplus|grain-surplus)$/.test(e.id))template+=' Pay the purchase price once; if the facility has no discount, decide whether the normal price is worthwhile.';
      if(/neighbour-2026-(?:slurry|manure)$/.test(e.id))template+=' If the facility charges, recover that actual cost once; nothing is owed if collection is free.';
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
  return {definitions,routes,eligible,prepare,decline};
})();
