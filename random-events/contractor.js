/* Contract career rules for public Random Events. Native contract availability
   and payments are determined by the actual game, never simulated as guaranteed. */
window.FSGContractor = (() => {
 'use strict';
 const jobs=[
  ['haulage','Transport Contract','transport', 'Find one available transport contract on your map (if supported). Use the specified collection and delivery points.','contracts-neighbours/merchant-haulage.webp'],
  ['cultivation','Cultivating or Ploughing Contract','cultivation or ploughing','Complete one available cultivation or ploughing contract on the customer’s field.','crops-fields/05-field-cultivation.webp'],
  ['planting','Drilling or Planting Contract','drilling or planting','Complete one available sowing or planting contract using the requested seed and field.','crops-fields/01-crops-fields-universal.webp'],
  ['crop-care','Fertilising or Spraying Contract','fertilising or spraying','Complete one available fertilising or spraying contract on the customer’s field.','crops-fields/02-crop-spraying.webp'],
  ['harvesting','Harvesting Contract','harvesting','Complete one available harvest contract and deliver its crop to the destination stated in the game.','crops-fields/06-harvesting-grain-trailer.webp'],
  ['grass','Mowing or Baling Contract','grassland work','Complete one available mowing, baling or bale-wrapping contract, including any specified bale delivery.','contracts-neighbours/neighbour-bales.webp'],
  ['livestock','Livestock Transport Contract','livestock transport','Complete one actual livestock transport contract if offered by your map or a compatible mod. Follow the customer’s specified animals, quantity and destination.','animals/category-3.webp']
 ];
 const definitions=jobs.map(([key,t,service,action,art])=>({id:'contract-work-'+key,c:6,t,p:'category-6',neighbourArtwork:art,eventType:'action',contractService:key,tradeOffer:true,
  template:'There may be local work available for '+service+'.\n\nOPPORTUNITY: '+action+' Use your own equipment or the contract’s offered machinery. Keep the normal game contract payment only; no extra Payment Farm bonus. Confirm after completion. If no matching job exists, decline. Do not count the same in-game job twice.'}));
 const local=e=>['bulk','pallets','bales'].includes(e?.haulageKind);
 const enabled=(state,key)=>state.contractWorkMode!=='farm'&&['mixed','contractor'].includes(state.contractWorkMode)&&(state.contractServices||[]).includes(key);
 const isWork=e=>Boolean(e?.contractService||local(e));
 function allows(e,state){
  if(e.contractService)return enabled(state,e.contractService);
  if(local(e))return state.contractWorkMode==='contractor'||state.contractWorkMode==='mixed'?enabled(state,'haulage'):true;
  return state.contractWorkMode!=='contractor';
 }
 const isOpen=(state,id)=>[...(state.active||[]),...(state.contractWorkOffers||[]),...(state.periodEvents||[]),state.current].some(item=>{
   if(!item||item.eventId!==id)return false;
   const tracked=(state.active||[]).find(a=>a.id===item.id&&a.eventId===item.eventId);
   return !(tracked||item).completed;
 });
 const monthSeen=(state,id)=>Boolean(state.tracking&&state.calendar&&(state.monthSeen?.[`${state.calendar.year||0}-${state.calendar.month}`]||[]).includes(id));
 function available(e,state){return !isOpen(state,e.id)&&!monthSeen(state,e.id);}
 function manualOptions(state,haulage){
  if(!['mixed','contractor'].includes(state.contractWorkMode))return [];
  const built=state.eventPool==='custom'?[]:[...definitions,...haulage.definitions.filter(local)].filter(e=>allows(e,state)&&haulage.eligible(e,state));
  const custom=state.eventPool==='built-in'?[]:(state.customEvents||[]).filter(e=>e.enabled&&e.category===6).map(e=>({id:e.id,c:e.category,t:e.title,custom:e}));
  return [...built,...custom].filter(e=>available(e,state));
 }
 return {definitions,enabled,isWork,allows,available,manualOptions};
})();
