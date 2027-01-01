/* Contract career rules for public Random Events. Delivery-only. Existing historical contract cards keep their original terms. */
window.FSGContractor = (() => {
 'use strict';
 const definitions=[];
 const local=e=>['bulk','pallets','bales','liquids','livestock'].includes(e?.haulageKind);
 const enabled=(state,key)=>state.contractWorkMode!=='farm'&&['mixed','contractor'].includes(state.contractWorkMode)&&(state.contractServices||[]).includes(key);
 const isWork=e=>Boolean(e?.contractService||local(e));
 function allows(e,state){
  if(e.contractService)return enabled(state,e.contractService);
  if(local(e))return state.contractWorkMode==='contractor'||state.contractWorkMode==='mixed'?enabled(state,e.supplyDelivery?'supply':e.haulageKind):true;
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
