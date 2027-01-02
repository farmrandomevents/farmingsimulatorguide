window.FSGFarmSetup = (() => {
  'use strict';
  const key = 'fsg-random-events-farm-setup-v1';
  const legacyKey = 'fsg-first-events-test-v1';
  const tractorBrands=['Case IH','CLAAS','Fendt','John Deere','Kubota','Massey Ferguson','New Holland','Valtra','Ford','Mercedes-Benz'];
  const machineryNames=['Harvester','Seeder','Planter','Baler','Sprayer','Mower','Trailer'];
  const tractorSizes=['Small','Medium','Large'];
  const dealershipPacks = [
    'NEXAT Pack',
    'Plains & Prairies Pack',
    'Mercedes-Benz Trucks Pack',
    'Highlands Fishing Expansion',
    'Vredo Pack',
    'SKY Agriculture Pack',
    'Beans & Alpacas Expansion',
    "Pumps n' Hoses Pack",
    'Emergency Pack',
    'Straw Harvest Pack',
    'Precision Farming 3.0',
    'MacDon Pack',
    'JCB - WFT',
    'New Holland CR11 Gold Edition'
  ];
  const animalNames=['Cattle','Sheep','Pigs','Chickens','Goats','Horses','Water Buffalo','Bees','Alpacas'];
  const cropNames=['Wheat', 'Barley', 'Oats', 'Canola', 'Soybeans', 'Corn', 'Sorghum', 'Sunflowers', 'Potatoes', 'Sugar Beet', 'Cotton', 'Rice', 'Long Grain Rice', 'Grapes', 'Olives', 'Sugarcane', 'Poplar', 'Grass', 'Onions', 'Coffee', 'Bananas'];

  function read(key) {
    try { return JSON.parse(localStorage.getItem(key)); }
    catch { return null; }
  }

  function choices(items, allowed) {
    return Array.isArray(items) ? [...new Set(items.filter(item => allowed.includes(item)))] : [];
  }

  const eventCategories = [
    ['Weather', 'weather'], ['Crops & Fields', 'crops-fields'], ['Machinery', 'machinery'],
    ['Animals', 'animals'], ['Supplies & Storage', 'supplies-storage'], ['Finance', 'finance'],
    ['Contracts & Neighbours', 'contracts-neighbours'], ['Dealership', 'dealership'],
    ['Challenges', 'challenges'], ['Community', 'community']
  ];
  const eventFrequencyGroups=[['0','Weather',60],['1','Crops & Fields',80],['2','Machinery & breakdowns',65],['3','Livestock',70],['4','Supplies & Storage',50],['5','Finance',40],['6','Neighbour trading',70],['supply','Supply & delivery contracts',75],['haulage','Farm-to-farm haulage',65],['agreement','Regular supply agreements',15],['7','Dealership',30],['8','Challenges',40],['9','Community',40]];
  const eventGroup=e=>{
    if(e.id==='regular-supply-agreement')return 'agreement';
    if(e.c!==6||e.custom)return String(e.c);
    if(e.supplyDelivery||/^book-06-(?:19[2-9]|20[0-9]|21[0-5])$/.test(e.id)||/^neighbour-2026-(?:pig-feed|poultry-feed|winter-feed|horse-feed|dairy-ration|spring-seed)$/.test(e.id))return 'supply';
    if(['bulk','pallets','bales','liquids','livestock'].includes(e.haulageKind)||e.id==='neighbour-2026-harvest-help')return 'haulage';
    return '6';
  };
  const groupCategory=key=>['supply','haulage','agreement'].includes(key)?6:Number(key);
  function eventWeights(progress={},setup={}){
    const stored=progress.eventWeights,selected=Array.isArray(progress.selected)?progress.selected:eventCategories.map((_,i)=>i);
    return Object.fromEntries(eventFrequencyGroups.map(([key,,value])=>{
      if(stored&&Object.hasOwn(stored,key))return [key,Math.max(0,Math.min(100,Math.round((Number(stored[key])||0)/5)*5))];
      if(setup.contractWorkMode==='contractor')return [key,key==='supply'||key==='agreement'?(setup.contractServices||[]).includes('supply')?value:0:key==='haulage'?(setup.contractServices||[]).some(k=>k!=='supply')?value:0:0];
      return [key,selected.includes(groupCategory(key))?value:0];
    }));
  }
  function eventFrequencyLevels(progress={},setup={}){
    const effective=eventWeights(progress,setup);
    return Object.fromEntries(eventFrequencyGroups.map(([key,,fallback])=>{
      const old=Number(progress.eventFrequencyLevels?.[key]);
      return [key,effective[key]>0?effective[key]:Number.isFinite(old)&&old>0?Math.max(5,Math.min(100,Math.round(old/5)*5)):fallback];
    }));
  }
  const selectedFromWeights=weights=>[...new Set(eventFrequencyGroups.filter(([key])=>weights[key]>0).map(([key])=>groupCategory(key)))];
  function weightedEvent(pool,state,chosen=[],random=Math.random){
    const weights=eventWeights(state,state),groups=new Map();
    for(const e of pool){const key=eventGroup(e);if(weights[key]>0){if(!groups.has(key))groups.set(key,[]);groups.get(key).push(e);}}
    const items=[...groups].map(([key,events])=>({events,weight:weights[key]*(chosen.some(e=>eventGroup(e)===key)?.35:1)}));
    if(!items.length)return null;
    let r=random()*items.reduce((sum,x)=>sum+x.weight,0);
    const group=items.find(x=>(r-=x.weight)<0)||items.at(-1);
    return group.events[Math.min(group.events.length-1,Math.floor(random()*group.events.length))];
  }
  function recentEventPool(pool,state){
    const now=state.calendar?(state.calendar.year||0)*12+state.calendar.month:null,recent=new Set();
    if(state.tracking&&now!==null){for(let i=1;i<=2;i++){const m=now-i;if(m>=0)for(const id of state.monthSeen?.[Math.floor(m/12)+'-'+(m%12)]||[])recent.add(id);}}
    else for(const id of (state.used||[]).slice(-8))recent.add(id);
    const fresh=pool.filter(e=>!recent.has(e.id));return fresh.length?fresh:pool;
  }
  function agreementEligible(state,agreements){
    if(eventWeights(state,state).agreement<=0||!agreements.canOffer(state,window.FSGFarmSetup))return false;
    if(agreements.pending(state))return true;
    const last=state.supplyAgreements?.lastOfferMonth,now=agreements.month(state.calendar);
    return last==null||now-last>=4;
  }
  const eventArtwork = [
    [
      ['heavy-rain', 'Heavy rain'],
      ['dry-spell', 'Dry ground'],
      ['prolonged-sunshine', 'Sunny fields'],
      ['early-frost', 'Frost'],
      ['severe-cold-weather', 'Snow'],
      ['high-winds', 'High winds'],
      ['lightning-strike', 'Thunderstorm'],
      ['severe-flooding', 'Flooded field']
    ],
    [["01-crops-fields-universal", "Crop field"], ["06-harvesting-grain-trailer", "Grain harvest"], ["07-waterlogged-field", "Waterlogged field"]],
    [["machinery-workshop", "Workshop"], ["machinery-puncture", "Tractor puncture"], ["machinery-engine", "Engine repair"], ["machinery-harvester", "Harvester"], ["machinery-seeder", "Seeder"], ["machinery-baler", "Baler"], ["machinery-trailer", "Trailer"], ["machinery-yard", "Machinery yard"]],
    [["cattle", "Cattle"], ["sheep", "Sheep"], ["pigs", "Pigs"], ["chickens", "Chickens"], ["goats", "Goats"], ["horses", "Horses"], ["water-buffalo", "Water buffalo"], ["bees", "Bees"], ["alpacas", "Alpacas"]],
    [["feed-bale-store", "Feed and bale store"], ["grain-silo", "Grain silo"], ["supplier-delivery", "Supply delivery"]],
    [["farm-accounts", "Farm accounts"], ["farm-repairs", "Farm repairs"], ["farm-income", "Farm income"]],
    [["crop-delivery", "Crop delivery"], ["neighbour-bales", "Neighbour’s bales"], ["merchant-haulage", "Farm haulage"]],
    [["tractor-lineup", "Tractor dealership"], ["dealer-workshop", "Dealer workshop"], ["harvester-demo", "Harvester demonstration"]],
    [["limited-fleet", "Limited fleet"], ["one-field-at-a-time", "Fieldwork"], ["old-school-day", "Older machinery"]],
    [["farm-open-day", "Farm open day"], ["harvest-supper", "Harvest supper"], ["village-show", "Village show"]]
  ];
  const eventPools = [
    ['mixed', 'Built-in and custom events'],
    ['built-in', 'Built-in events only'],
    ['custom', 'My custom events only']
  ];

  function artworkKey(category, value) {
    // Keep existing custom events that used the retired picker option.
    if (category === 0 && value === 'fallen-tree') return value;
    const options = eventArtwork[category];
    return options.find(([key]) => key === value)?.[0] ?? options[0][0];
  }

  function eventImage(category, image, mobile = false) {
    const name = artworkKey(category, image);
    return `${mobile ? 'mobile/' : ''}${eventCategories[category][1]}/${name}.webp`;
  }

  function normalizeCustomEvents(source) {
    if (!Array.isArray(source)) return [];
    const ids = new Set();
    const cleanText = (value, max) => typeof value === 'string' ? value.trim().slice(0, max) : '';
    return source.flatMap(item => {
      if (!/^custom-[a-f0-9-]{36}$/.test(item?.id) || ids.has(item.id) ||
          !Number.isInteger(item.category) || !eventCategories[item.category]) return [];
      const title = cleanText(item.title, 80);
      const description = cleanText(item.description, 500);
      const action = cleanText(item.action, 300);
      if (!title || !description || !action) return [];
      ids.add(item.id);
      return [{id: item.id, category: item.category, title, description, action, image: artworkKey(item.category, item.image), enabled: item.enabled !== false}];
    });
  }

  const neighbourTypes = [['arable','Arable'],['dairy','Dairy / cattle'],['sheep','Sheep'],['pigs','Pigs'],['chickens','Chickens'],['horses','Horses'],['goats','Goats'],['mixed','Mixed'],['other','Other / custom']];
  const neighbourGoods = ['Wheat','Barley','Oats','Maize','Sorghum','Canola','Sunflowers','Potatoes','Sugar Beet','Soybeans','Hay','Straw','Silage','Grass','Pig feed','TMR','Seed','Fertiliser','Liquid fertiliser','Lime','Herbicide','Slurry','Manure','Milk','Wool','Eggs','Pigs','Sheep','Cattle'];
  const defaults = {
    arable:[['Wheat','Barley','Oats','Maize','Sorghum','Straw'],['Seed','Fertiliser','Liquid fertiliser','Lime','Herbicide']],
    dairy:[['Milk','Slurry','Manure','Hay','Silage'],['Hay','Silage','Straw','Grass','TMR','Maize','Fertiliser','Liquid fertiliser','Lime']],
    sheep:[['Wool','Sheep','Hay','Grass'],['Hay','Grass','Fertiliser','Liquid fertiliser','Lime']],
    pigs:[['Pigs','Manure','Slurry'],['Pig feed','Straw','Maize','Sorghum','Wheat','Barley','Soybeans','Canola','Sunflowers','Potatoes','Sugar Beet']],
    chickens:[['Eggs'],['Wheat','Barley','Sorghum']],
    horses:[[],['Oats','Sorghum','Hay','Straw']],
    goats:[['Milk','Hay','Grass'],['Hay','Grass']],
    mixed:[['Wheat','Barley','Oats','Maize','Straw','Hay','Silage','Slurry','Manure'],['Hay','Silage','Straw','Grass','Pig feed','TMR','Wheat','Barley','Maize','Seed','Fertiliser','Liquid fertiliser','Lime','Herbicide']],
    other:[[],[]]
  };
  // Keep the old single type as a compatibility field. The new array is
  // authoritative for the farm's actual specialisms.
  function neighbourSpecialisms(item) {
    const allowed=neighbourTypes.map(([key])=>key);
    const valid=choices(item?.specialisms,allowed);
    const specific=valid.filter(key=>key!=='mixed'&&key!=='other');
    if(specific.length)return specific;
    if(valid.length)return [valid[0]];
    return allowed.includes(item?.type)?[item.type]:[];
  }
  function neighbourTypeLabel(item) {
    return neighbourSpecialisms(item).map(key=>neighbourTypes.find(([id])=>id===key)?.[1]).filter(Boolean).join(' + ');
  }
  function neighbourDefaults(types) {
    const selected=Array.isArray(types)?neighbourSpecialisms({specialisms:types}):neighbourSpecialisms({type:types});
    const lists=selected.map(type=>defaults[type]||defaults.other);
    return {produce:[...new Set(lists.flatMap(d=>d[0]))],requires:[...new Set(lists.flatMap(d=>d[1]))]};
  }
  function updateNeighbourSpecialisms(item,selection) {
    const specialisms=neighbourSpecialisms({specialisms:selection});
    if(!specialisms.length)specialisms.push('other');
    const before=neighbourDefaults(neighbourSpecialisms(item)),after=neighbourDefaults(specialisms);
    const updated={...item,specialisms,type:specialisms.length>1?'mixed':specialisms[0]};
    for(const key of ['produce','requires']){
      const current=Array.isArray(item[key])?choices(item[key],neighbourGoods):before[key];
      // An explicitly customised list (including empty and all) stays intact.
      updated[key]=current.length===before[key].length&&current.every(g=>before[key].includes(g))?after[key]:current;
    }
    return updated;
  }
  // Existing paired image files; mobile and desktop use the same subject with different art.
  const neighbourPictures = [['stone','Stone farmhouse'],['brick','Red brick farm'],['white','White farmhouse'],['modern','Modern farmyard'],['timber','Timber barns'],['golden','Limestone farm'],['american-red','American red barn'],['american-mill','American timber farm']];
  // Suggested profiles are optional, editable presets, never active farms.
  const neighbourProfiles = [
    {name:'Oakridge Farm',farmer:'Arthur Giles',picture:'stone'},
    {name:'Willow Brook Farm',farmer:'Margaret Bennett',picture:'brick'},
    {name:'Meadow View Farm',farmer:'George Hayward',picture:'white'},
    {name:'Church Farm',farmer:'Thomas Green',picture:'modern'},
    {name:'Manor Farm',farmer:'Edward Carter',picture:'timber'},
    {name:'Ashwood Farm',farmer:'Robert Turner',picture:'golden'},
    {name:'Grange Farm',farmer:'Hank Miller',picture:'american-red'},
    {name:'Old Mill Farm',farmer:'Susan Walker',picture:'american-mill'}
  ];
  const maxNeighbours = 6;
  function availableNeighbourProfiles(items) {
    const names=new Set(items.map(n=>String(n.name||'').trim().toLowerCase()));
    return neighbourProfiles.filter(p=>!names.has(p.name.toLowerCase()));
  }
  function nextNeighbourProfile(items) {
    const available=availableNeighbourProfiles(items),pictures=new Set(items.map(neighbourPictureKey));
    const p=available.find(p=>!pictures.has(p.picture))||available[0];
    return p?{...p}:{name:'',farmer:'',picture:nextNeighbourPicture(items)};
  }
  function newNeighbourProfile(items) {
    const p=nextNeighbourProfile(items);
    return {...p,type:'mixed',specialisms:['mixed'],location:'',deliveryPoint:'Main farmyard',...neighbourDefaults('mixed')};
  }
  // Map older type-based picture selections onto the new building portraits.
  const legacyPictures = {arable:'stone',dairy:'brick',sheep:'white',pigs:'modern',chickens:'timber',horses:'golden',goats:'white',mixed:'stone',other:'stone'};
  function neighbourPictureKey(item) {
    const key=item?.picture||item?.type;
    return neighbourPictures.some(p=>p[0]===key)?key:legacyPictures[key]||'stone';
  }
  function nextNeighbourPicture(items) {
    const used=new Set(items.map(neighbourPictureKey));
    return neighbourPictures.find(([key])=>!used.has(key))?.[0]||neighbourPictures[0][0];
  }
  const maxNeighbourPhoto = 100000, maxNeighbourPhotos = 500000;
  function validNeighbourPhoto(value) {return typeof value==='string'&&value.length<=maxNeighbourPhoto&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value);}
  function neighbourPicture(item,mobile=false) {
    const selected=neighbourPictureKey(item);
    const custom=mobile?item?.mobilePhoto:item?.desktopPhoto;
    return validNeighbourPhoto(custom)?custom:'../my-farm/neighbour-pictures/'+(mobile?'mobile/':'desktop/')+selected+'.webp';
  }
  function normalizeNeighbours(source) {
    const seen = new Set();let photoTotal=0;
    return (Array.isArray(source) ? source : []).flatMap(item => {
      const clean = (value, max) => typeof value === 'string' ? value.replace(/[\u0000-\u001f\u007f{}]/g, ' ').trim().slice(0,max) : '';
      const name = clean(item?.name, 60), deliveryPoint = clean(item?.deliveryPoint, 100)||'Main farmyard';
      const specialisms=neighbourSpecialisms(item);
      if (!name || !deliveryPoint || seen.has(name.toLowerCase()) || !specialisms.length) return [];
      seen.add(name.toLowerCase());
      const d=neighbourDefaults(specialisms);
      const n={name,type:specialisms.length>1?'mixed':specialisms[0],specialisms,farmer:clean(item.farmer,60),location:clean(item.location,100),deliveryPoint,
        produce:Array.isArray(item.produce)?choices(item.produce,neighbourGoods):d.produce,
        requires:Array.isArray(item.requires)?choices(item.requires,neighbourGoods):d.requires,
        picture:neighbourPictureKey(item)};
      // Retain legacy facility records for compatibility; public delivery matching uses goods lists.
      if(item.haulage && typeof item.haulage==='object')n.haulage={
        dispatch:choices(item.haulage.dispatch,['bulk','pallets','bales']),
        receive:choices(item.haulage.receive,['bulk','pallets','bales']),
        hire:choices(item.haulage.hire,machineryNames)
      };
      for(const key of ['desktopPhoto','mobilePhoto'])if(validNeighbourPhoto(item[key])&&photoTotal+item[key].length<=maxNeighbourPhotos){n[key]=item[key];photoTotal+=item[key].length;}
      return [n];
    }).slice(0,50);
  }
  // Six new neighbours per save; preserve any legacy saves already above six.
  function canAddNeighbour(items) {return items.length<maxNeighbours;}
  function neighbourSnapshot(n) {
    return n?{name:n.name,farmer:n.farmer,type:n.type,specialisms:neighbourSpecialisms(n),location:n.location,deliveryPoint:n.deliveryPoint,picture:neighbourPictureKey(n)}:undefined;
  }
  // Explicit goods and direction; a customised selection is authoritative, even if empty.
  const contractNeeds={192:'Hay',193:'Straw',194:'Silage',195:['Hay','Straw','Silage','Grass'],196:['Hay','Straw','Silage','Grass'],197:['Hay','Straw','Silage','Grass'],203:'Maize',208:'Seed',209:'Fertiliser',210:'Liquid fertiliser',211:'Herbicide',212:'Pig feed',213:'Lime',214:'Seed',215:'Fertiliser'};
  function neighbourRule(event) {
    if(event?.custom)return null;
    if(event?.c===9&&event.communityStory)return {any:true};
    if(event?.neighbourNeed)return {need:event.neighbourNeed};
    if(event?.neighbourProduce)return {produce:event.neighbourProduce};
    if(event?.neighbourAny)return {any:true};
    if(event?.c===6){
      const need=contractNeeds[Number(/^book-06-(\d+)$/.exec(event.id)?.[1])];
      return need?{need}:null;
    }
    if(event?.id==='book-04-100')return {produce:'Hay'};
    // A neighbour helps with repairs or community organisation, but no goods are implied.
    if(event?.id==='book-04-098')return {any:true};
    return null;
  }
  // Keep the editable lists intact. Public job generation applies the
  // livestock's actual base-game feed/bedding compatibility independently.
  const feedByType={
    dairy:['Hay','Grass','Silage','TMR','Straw'],
    sheep:['Hay','Grass'],goats:['Hay','Grass'],
    pigs:['Maize','Sorghum','Wheat','Barley','Soybeans','Canola','Sunflowers','Potatoes','Sugar Beet','Pig feed','Straw'],
    chickens:['Wheat','Barley','Sorghum'],horses:['Oats','Sorghum','Hay','Straw'],
    arable:[]
  };
  const feeds=[...new Set(Object.values(feedByType).flat())];
  function neighbourCanReceive(n,g,strict=true){
    if(!n.requires.includes(g))return false;
    const types=neighbourSpecialisms(n);
    if(!feeds.includes(g)||!types.length||types.some(t=>t==='mixed'||t==='other'))return true;
    // Legacy shared callers (private Messages) retain their earlier matching.
    if(!strict){
      if(!types.every(t=>['sheep','goats','chickens','dairy','pigs','horses'].includes(t)))return true;
      return types.some(t=>['sheep','goats','chickens'].includes(t)?(defaults[t][1]||[]).includes(g):true);
    }
    return types.some(t=>(feedByType[t]||[]).includes(g));
  }
  function neighbourGoodsWeight(n,g){
    if(!n||!neighbourSpecialisms(n).includes('pigs'))return 1;
    return g==='Maize'||g==='Sorghum'?4:1;
  }
  function suitableNeighbours(event, source) {
    const rule=neighbourRule(event);
    if(!rule)return [];
    const strict=!!source?.eventWeights;
    return normalizeNeighbours(source?.neighbours).filter(n=>rule.any||
      (rule.need?[rule.need].flat().some(g=>neighbourCanReceive(n,g,strict)):[rule.produce].flat().some(g=>n.produce.includes(g))));
  }
  function neighbourEventEligible(event, source) {
    return source?.neighbourMode !== 'realistic' || !neighbourRule(event) || suitableNeighbours(event, source).length > 0 || (event?.c===9||event?.id==='book-04-098');
  }
  // Old saved cards retain their exact stored text. Strip only the boilerplate
  // that the previous release appended, when rendering that existing text.
  function conciseEventText(value){
    return String(value).replace(/Pay (£[\d,]+) from your farm to the Payment Farm as a donation\./g,'Donate $1 to the appeal.')
      .replace(/Pay (£[\d,]+) from your farm to the Payment Farm as a contribution to the repairs\./g,'Contribute $1 towards the repairs.')
      .replace(/Pay (£[\d,]+) from your farm to the Payment Farm to cover the voucher\./g,'Donate $1 towards the village fête raffle.')
      .replace(/Pay the full sale proceeds to the Payment Farm as (?:the|a) donation\./g,'Donate the sale proceeds.')
      .replace(/ If you play without a Payment Farm, record the amount as a roleplay expense instead\./g,'')
      .replace(/ No additional produce delivery is required\./g,'')
      .replace(/ If charged, reimburse only the actual purchase cost once through the Payment Farm\./g,'')
      .replace(/at the installed buying (?:facility|silo)’s discounted rate/g,'at the discounted rate');
  }
  function conciseNeighbourText(value, currentContract=false) {
    return String(value).replace(/ Keep the normal in-game sale proceeds for your own goods\. Do not add the sale value manually a second time\. If you purchased goods specially for the job, deduct that cost when checking whether the delivery is worthwhile\./g,'')
      .replace(/ Keep the in-game sale proceeds; do not also add a haulage fee\. If you bought these goods, recover only any purchase-cost shortfall not covered by the sale\. If the delivery generates no sale payment, recover any purchase cost and take a (£[\d,]+|£\{amount\}) haulage fee instead\./g,currentContract?' Receive a $1 haulage bonus.':' Haulage fee: $1 if the delivery is unpaid.')
      .replace(/ Keep the in-game sale proceeds instead of adding a haulage fee\.[^.]*\.[^.]*\./g,'');
  }
  function neighbourEventVariant(event, source, pick = items => items[Math.floor(Math.random()*items.length)]) {
    if(event?.custom)return event;
    const rule=neighbourRule(event), named=source?.neighbourMode==='realistic'&&rule;
    const options=named?suitableNeighbours(event,source):[];
    if(named&&!options.length)return event;
    const n=options.length?pick(options):null;
    const farm=n?n.name:'a neighbouring farm', subject=n?(n.farmer?n.farmer+' at '+n.name:'A farmer at '+n.name):'A neighbouring farmer';
    if(event.c===9){
      if(!n||!event.communityStory)return event;
      const action=event.template.split('\n\n')[1];
      return {...event,template:event.communityStory.replace(/\{farmer\}/g,()=>n.farmer?subject:'A farmer at '+n.name)+'\n\n'+action,neighbour:neighbourSnapshot(n)};
    }
    const point=n?n.deliveryPoint+(n.location?' — farm location: '+n.location:''):'a suitable local collection or sell point';
    const dest=n?farm+' ('+point+')':event.neighbourProduce?'a suitable local buying or collection point':'a suitable delivery point';
    const substitute=text=>text.replace(/\{(farm|farmer|point|destination)\}/g,(_,k)=>({farm,farmer:subject,point,destination:dest})[k]);
    if(event.neighbourNeed||event.neighbourProduce||event.neighbourAny)return {...event,template:substitute(event.template),neighbour:neighbourSnapshot(n)};
    if(event.c===6){
      const id=Number(/^book-06-(\d+)$/.exec(event.id)?.[1]);
      if(!Number.isFinite(id)||id<192||id>215)return event;
      let [story,action]=event.template.split('\n\nOPPORTUNITY: ');
      if(!action)return event;
      if(id>=208){
        const goods=/^(?:Collect|Buy) (.*?) from the merchant/.exec(action)?.[1];if(!goods)return event;
        if(n)story=subject+' is waiting for '+goods+'. The merchant has asked you to make the delivery.';
        else if(id===212)story='A neighbouring pig farm is waiting for feed. The merchant needs someone to make the delivery.';
        action='Buy '+goods+' from the merchant and deliver to '+dest+'. Receive a £{amount} haulage bonus.';
      }else if(n){
        const stories={192:subject+' has run short of hay after a delivery fell through.',193:subject+' needs fresh bedding before the next muck-out.',194:subject+' is running low on silage and needs a few bales to tide the herd over.',196:subject+' is short of bales and only needs a small top-up.',203:subject+' has room for an extra load of maize.'};
        story=stories[id]||story;
        action=action.replace(/^Sell /,'Deliver ').replace(/ at a sell point that accepts them/,'').replace(/ and record a £\{amount\} delivery bonus\.$/,()=>' to '+dest+' and receive a £{amount} delivery bonus.');
        if([195,196,197].includes(id)){const goods=pick(['Hay','Straw','Silage','Grass'].filter(g=>neighbourCanReceive(n,g,!!source?.eventWeights)));action=action.replace('bales of your choice',goods.toLowerCase()+' bales');}
      }
      if(!n&&id<208&&!/sell(?:ing)? point/i.test(action))action=action.replace(' and record a',' at a compatible selling point and record a');
      return {...event,template:story+'\n\nOPPORTUNITY: '+conciseNeighbourText(action),neighbour:neighbourSnapshot(n)};
    }
    if(n&&rule){
      let [story,action]=event.template.split('\n\n');
      if(event.id==='book-04-098')story='A damaged roof panel has let water into the feed store. '+subject+' has offered to help you cover the exposed stock.';
      else if(event.id==='book-04-100')story='A broken trailer has held up your hay delivery. '+subject+' has offered to bring over two bales from their own stack.';
      return {...event,template:story+(action?'\n\n'+action:''),neighbour:neighbourSnapshot(n)};
    }
    return event;
  }

  const contractServices=[['bulk','Bulk crops and feed'],['pallets','Pallet deliveries'],['bales','Bale deliveries'],['liquids','Tanker deliveries'],['livestock','Livestock transport (map/mod dependent)'],['supply','Supply contracts — sale price plus bonus']];
  const deliveryServices=source=>{const keys=contractServices.map(([key])=>key);if(!Array.isArray(source))return keys;const valid=choices(source,keys);if(source.includes('haulage'))return [...new Set([...valid,...keys.filter(k=>k!=='livestock')])];if(!valid.length&&source.some(k=>['cultivation','planting','crop-care','harvesting','grass'].includes(k)))return keys;return valid;};

  const characterRoles=['General farmwork','Crops & fields','Machinery','Mechanic','Accountant','Livestock',...animalNames.map(a=>'Livestock: '+a)];
  const defaultCharacters=[{name:'Tom Wilson',portrait:1,roles:['General farmwork','Crops & fields','Livestock']},{name:'David Mitchell',portrait:2,roles:['Machinery','Mechanic']},{name:'Sarah Bennett',portrait:3,roles:['Accountant']}];
  function normalizeCharacters(source){
    return (Array.isArray(source)?source:defaultCharacters).flatMap(c=>{
      const name=typeof c?.name==='string'?c.name.trim().slice(0,60):'';
      const portrait=Number(c?.portrait),roles=choices(c?.roles,characterRoles);
      return name&&roles.length&&Number.isInteger(portrait)&&portrait>=1&&portrait<=30?[{name,portrait,roles}]:[];
    }).slice(0,30);
  }
  function characterFor(event,state,pick=items=>items[Math.floor(Math.random()*items.length)]){
    if(!state.charactersEnabled||event.neighbour||event.category===6||event.category===7)return undefined;
    const roles=event.category===5?['Accountant']:event.category===2?['Mechanic','Machinery']:event.category===3?['Livestock',...(event.animalSpecies?['Livestock: '+event.animalSpecies]:[])]:event.category===1?['Crops & fields','General farmwork']:['General farmwork'];
    const eligible=normalizeCharacters(state.characters).filter(c=>c.roles.some(role=>roles.includes(role)));
    return eligible.length?pick(eligible):undefined;
  }
  function normalizeFacilities(source){
    const obj=source&&typeof source==='object'?source:{};
    return Object.fromEntries(['merchant','dealership'].flatMap(kind=>{
      const f=obj[kind];if(!f||typeof f!=='object')return [];
      const clean=(v,d)=>typeof v==='string'&&v.trim()?v.trim().slice(0,80):d;
      const allowed=neighbourGoods;
      const defaults=kind==='merchant'?allowed:['Seed','Fertiliser','Liquid fertiliser','Herbicide','Lime','Pig feed'];
      return [[kind,{enabled:f.enabled===true,name:clean(f.name,kind==='merchant'?'Local merchant':'Dealership'),deliveryPoint:clean(f.deliveryPoint,'Main yard'),produce:Array.isArray(f.produce)?choices(f.produce,allowed):defaults,requires:kind==='merchant'?(Array.isArray(f.requires)?choices(f.requires,allowed):allowed):[]}]];
    }));
  }
  function normalize(source) {
    const machineryOwned = choices(source?.machineryOwned, machineryNames);
    const machineryModels = Object.fromEntries(machineryOwned.flatMap(name => {
      const value = source?.machineryModels?.[name];
      const model = typeof value === 'string' ? value.trim().slice(0, 60) : '';
      return model ? [[name, model]] : [];
    }));
    return {
      charactersEnabled:source?.charactersEnabled===true, characters:normalizeCharacters(source?.characters), facilities:normalizeFacilities(source?.facilities),
      contractWorkMode: ['mixed','contractor'].includes(source?.contractWorkMode)?source.contractWorkMode:'farm',
      contractServices: deliveryServices(source?.contractServices),
      neighbourMode: source?.neighbourMode === 'realistic' ? 'realistic' : 'casual',
      neighbours: normalizeNeighbours(source?.neighbours),
      customEvents: normalizeCustomEvents(source?.customEvents),
      eventPool: eventPools.find(([key]) => key === source?.eventPool)?.[0] ?? 'mixed',
      cropsOwned: choices(source?.cropsOwned, cropNames),
      animalsOwned: choices(source?.animalsOwned, animalNames),
      dealershipPacks: choices(source?.dealershipPacks, dealershipPacks),
      filterMachinery: source?.filterMachinery === true,
      machineryOwned,
      machineryModels,
      tractorsOwned: Array.isArray(source?.tractorsOwned)
        ? source.tractorsOwned.filter(item => tractorBrands.includes(item?.brand) && tractorSizes.includes(item?.size))
            .map(({brand, size, model}) => {
              const name = typeof model === 'string' ? model.trim().slice(0, 60) : '';
              return name ? {brand, size, model: name} : {brand, size};
            })
        : []
    };
  }

  const months = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  const frequencies = [
    ['manual','Whenever I choose'], ['daily','Every game day'], ['1','Every month'],
    ['3','Every 3 months'], ['6','Every 6 months'], ['12','Once a year']
  ];
  const clamp = (value, low, high, fallback) => Number.isFinite(Number(value)) && value !== null && value !== ''
    ? Math.max(low, Math.min(high, Math.trunc(Number(value)))) : fallback;

  function readPlaySettings(progress = {}) {
    const calendar = progress.calendar ?? {};
    const daysPerMonth = clamp(calendar.daysPerMonth, 1, 28, 3);
    const oldMin = progress.count === 'random' ? 1 : clamp(progress.count, 0, 10, 1);
    const minEvents = clamp(progress.minEvents, 0, 10, oldMin);
    return {
      tracking: progress.tracking === true,
      calendar: {
        month: clamp(calendar.month, 0, 11, 2),
        day: clamp(calendar.day, 1, daysPerMonth, 1),
        daysPerMonth,
        year: clamp(calendar.year, 0, Number.MAX_SAFE_INTEGER, 0)
      },
      frequency: frequencies.some(([key]) => key === progress.frequency) ? progress.frequency : 'manual',
      minEvents,
      maxEvents: clamp(progress.maxEvents, minEvents, 10, progress.count === 'random' ? 10 : minEvents),
      ...(progress.eventWeights?{eventWeights:eventWeights(progress),eventFrequencyLevels:eventFrequencyLevels(progress)}:{}),
      selected: Array.isArray(progress.selected)
        ? [...new Set(progress.selected.filter(value => Number.isInteger(value) && eventCategories[value]))]
        : eventCategories.map((_, index) => index),
      areaUnit: progress.areaUnit === 'hectares' ? 'hectares' : 'acres',
      currency: ['GBP','EUR','USD'].includes(progress.currency) ? progress.currency : 'GBP'
    };
  }

  function updatePlaySettings(progress, changes) {
    const before = readPlaySettings(progress);
    const after = readPlaySettings({...before, ...changes});
    if (JSON.stringify(before) === JSON.stringify(after) && (!after.tracking || progress.calendar)) return null;
    const {calendar, ...settings} = after;
    const next = {...progress, ...settings};
    next.count = after.minEvents === after.maxEvents ? String(after.minEvents) : 'random';
    if (after.tracking || progress.calendar) next.calendar = calendar;
    const monthChanged = before.calendar.month !== calendar.month || (!progress.calendar && after.tracking);
    const frequencyChanged = before.frequency !== after.frequency;
    if (monthChanged || frequencyChanged) next.scheduleAnchor = calendar.year * 12 + calendar.month;
    if (monthChanged || frequencyChanged || (after.frequency === 'daily' && before.calendar.day !== calendar.day)) {
      Object.assign(next, {periodEvents: [], periodKey: null, current: null});
    }
    return next;
  }

  // Keep one recoverable snapshot in the same atomic, versioned progress write.
  // Never nest backups or change the separate farm setup.
  function restartProgress(progress, month, year, timestamp = new Date().toISOString()) {
    if (!Number.isInteger(month) || month < 0 || month > 11 ||
        !Number.isSafeInteger(year) || year < 1 || year > 9999) throw new Error('Choose a valid starting month and year.');
    const {restartBackup, ...previous} = progress || {};
    const settings = readPlaySettings(previous);
    return {...settings, calendar:{...settings.calendar, month, year:year-1, day:1},
      count:settings.minEvents===settings.maxEvents?String(settings.minEvents):'random',
      scheduleAnchor:(year-1)*12+month, restartBackup:{savedAt:timestamp, progress:JSON.parse(JSON.stringify(previous))}};
  }
  function restoreProgress(progress, timestamp = new Date().toISOString()) {
    if (!progress?.restartBackup?.progress || typeof progress.restartBackup.progress !== 'object') throw new Error('No restart backup is available.');
    const {restartBackup, ...current} = progress;
    const {restartBackup:ignored, ...previous}=restartBackup.progress;
    return {...JSON.parse(JSON.stringify(previous)),restartBackup:{savedAt:timestamp,progress:JSON.parse(JSON.stringify(current))}};
  }

  const load = () => normalize(read(key) ?? read(legacyKey));
  const save = setup => localStorage.setItem(key, JSON.stringify(normalize(setup)));
  return { characterRoles,defaultCharacters,normalizeCharacters,characterFor,normalizeFacilities,neighbourCanReceive,neighbourGoodsWeight,eventFrequencyGroups,eventGroup,groupCategory,eventWeights,eventFrequencyLevels,selectedFromWeights,weightedEvent,recentEventPool,agreementEligible,contractServices, maxNeighbours, canAddNeighbour, nextNeighbourPicture, neighbourProfiles, availableNeighbourProfiles, nextNeighbourProfile, newNeighbourProfile, neighbourSnapshot, neighbourTypes, neighbourGoods, neighbourDefaults, neighbourSpecialisms, neighbourTypeLabel, updateNeighbourSpecialisms, neighbourPictures, neighbourPicture, validNeighbourPhoto, maxNeighbourPhoto, maxNeighbourPhotos, conciseNeighbourText, conciseEventText, normalizeNeighbours, suitableNeighbours, neighbourEventEligible, neighbourEventVariant, months, frequencies, readPlaySettings, updatePlaySettings, restartProgress, restoreProgress, eventCategories, eventArtwork, eventImage, eventPools, key, load, save, normalize, loadLocalProgress: () => read(legacyKey) ?? {}, cropNames, animalNames, dealershipPacks, tractorBrands, tractorSizes, machineryNames };
})();

