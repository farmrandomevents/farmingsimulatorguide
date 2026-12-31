/* Derived verbatim from the public generator's crop calendar and eligibility.
   Regression checks compare the source; no change to the public runtime. */
window.FSGMessageRules=(()=>{
'use strict';
const cropCalendar={
 'Wheat':{s:[8,9],h:[6,7]},'Barley':{s:[8,9],h:[5,6]},'Oats':{s:[2,3],h:[6,7]},
 'Canola':{s:[7,8],h:[5,6]},'Soybeans':{s:[3,4],h:[9,10]},
 'Corn':{s:[3,4],h:[9,10]},'Sorghum':{s:[3,4],h:[7,8]},
 'Sunflowers':{s:[2,3],h:[9,10]},'Potatoes':{s:[2,3],h:[7,8]},
 'Sugar Beet':{s:[2,3],h:[9,10]},'Cotton':{s:[1,2],h:[9,10]},
 'Rice':{s:[3,4],h:[7,8]},'Long Grain Rice':{s:[3,4],h:[7,8]},
 'Grapes':{s:[2,3,4],h:[8,9]},
 'Olives':{s:[2,3,4],h:[9]},
 'Sugarcane':{s:[2,3],h:[9,10]},
 'Poplar':{s:[2,3,4,5,6,7],h:[0,1,2,3,4,5,6,7,8,9,10,11]},
 'Grass':{s:[2,3,4,5,6,7,8,9,10],h:[0,1,2,3,4,5,6,7,8,9,10,11]},
 'Onions':{s:[2,3],h:[7,8]},
 'Coffee':{s:[8,9,10],h:[4,5,6,7]},
 'Bananas':{s:[0,1,2,3,4,5,6,7,8,9,10,11],h:[0,1,2,3,4,5,6,7,8,9,10,11]}
};
function monthsBetween(start,end){const a=[];for(let m=start;;m=(m+1)%12){a.push(m);if(m===end||a.length>=12)break;}return a;}
function cropStageMatches(crop,stage,month){
 const cal=cropCalendar[crop];if(!cal)return stage==='general'||stage==='stored';
 if(stage==='general'||stage==='stored')return true;
 if(stage==='sowing')return cal.s.includes(month);
 if(stage==='early')return cal.s.some(m=>[m,(m+1)%12].includes(month));
 if(stage==='fieldwork')return true;
 if(stage==='growth')return cal.s.some(m=>monthsBetween(m,cal.h[0]).includes(month))&&!cal.h.includes(month);
 return true;
}
function cropEventEligible(e,state){
 if(e.c===6 && e.crops)return e.crops.some(crop=>state.cropsOwned.includes(crop));
 if(e.c!==1)return true;
 const owned=state.cropsOwned.filter(c=>!e.crops||e.crops.includes(c));
 if(!owned.length)return false;
 if(!state.calendar)return ['general','stored'].includes(e.cropStage);
 return owned.some(c=>cropStageMatches(c,e.cropStage,state.calendar.month));
}

const dialogue={
 'weather-2026-01':"The smallest field's holding water after that rain. I'd keep the machinery out.",
 'weather-2026-02':"The largest field's absolutely sodden. It'll need time to dry out.",
 'weather-2026-04':"It's tipping down here. Best leave the fieldwork until it eases.",
 'weather-2026-07':"It's blowing a gale. I wouldn't spray or spread fertiliser today.",
 'weather-2026-09':"The storm's lifted some of the roofing. We'll need to get it repaired.",
 'weather-2026-14':"The ground's baked hard on the largest field. I'd leave cultivating it for now.",
 'weather-2026-15':"There's a late frost forecast. Shall we hold off planting?",
 'book-01-023':"I've found insect damage along a headland. The damaged strip won't recover.",
 'book-01-031':"There's fungal damage on the edge of the wheat. The rest looks all right.",
 'book-01-030':"I'm concerned about signs of disease in the cereal crop. It needs treatment.",
 'book-01-038':"The soil's getting compacted. We'll need to put it right after harvest.",
 'book-01-039':"There's standing water in the field. We shouldn't take machinery in.",
 'book-06-192':"My hay delivery's fallen through. Could you spare four bales?",
 'book-06-193':"I'm running short of bedding. Could you bring four straw bales?",
 'book-06-194':"Any chance of four wrapped silage bales to tide me over?",
 'neighbour-2026-poultry-feed':"I'm short of feed wheat. Any chance you could bring a load over?",
 'neighbour-2026-surplus-straw':"I've six spare straw bales if you need them.",
 'neighbour-2026-slurry':"I'm running out of room in the slurry tank. You're welcome to a free load.",
 'neighbour-2026-winter-feed':"I'm getting the winter feed in. Could you bring some silage?"
};
function pool(s){
 const all=Object.values(window.FSG_EVENT_CATEGORIES||{}).flat(),S=window.FSGFarmSetup;
 return all.filter(e=>dialogue[e.id]&&(!e.seasonMonths||e.seasonMonths.includes(s.calendar.month))&&cropEventEligible(e,{...s,cropsOwned:s.cropsOwned||[]})&&S.neighbourEventEligible(e,s)&&
 (e.c!==6||S.suitableNeighbours(e,s).length)&&!s.tasks.some(t=>t.sourceEventId===e.id&&t.status==='due')&&
 !s.threads.some(t=>t.sourceEventId===e.id&&(s.calendar.year*12+s.calendar.month)-t.messages[0].month<4));
}
function instantiate(e,s,pick){
 const S=window.FSGFarmSetup,n=e.c===6?pick(S.suitableNeighbours(e,s)):null;
 const v=S.neighbourEventVariant(e,s,items=>n||pick(items)),amount=e.amounts?pick(e.amounts):0;
 const field=pick(['smallest','largest']),width=e.widths?pick(e.widths):0;
 let action=e.c===1?e.instruction:v.template.split(/\n\n(?:ACTION REQUIRED|OPPORTUNITY|Opportunity|GOOD NEWS): /)[1];
 if(!action)return null;
 action=action.replace('{field}',field).replace('{width}',String(width)).replace('{money}','£'+amount.toLocaleString('en-GB')).replace('{amount}',amount.toLocaleString('en-GB')).replace('{duration}','1 day');
 if(/\{[^}]+\}/.test(action))return null;
 const bonus=e.c===6&&e.amounts?amount:0;
 return {sourceEventId:e.id,topic:e.t,opening:dialogue[e.id],action,bonus,neighbour:n,restriction:e.eventType==='timed',afterHarvest:/after (?:its |the )?next harvest/i.test(action),cost:e.c!==6&&/^Pay /i.test(action)?Number(action.match(/£([\d,]+)/)?.[1].replace(/,/g,'')||0):0,collection:e.neighbourProduce||null,free:/free /i.test(action)};
}
return {pool,instantiate,cropEventEligible,cropStageMatches};
})();
