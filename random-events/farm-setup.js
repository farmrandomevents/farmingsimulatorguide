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

  function normalize(source) {
    const machineryOwned = choices(source?.machineryOwned, machineryNames);
    const machineryModels = Object.fromEntries(machineryOwned.flatMap(name => {
      const value = source?.machineryModels?.[name];
      const model = typeof value === 'string' ? value.trim().slice(0, 60) : '';
      return model ? [[name, model]] : [];
    }));
    return {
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

  const load = () => normalize(read(key) ?? read(legacyKey));
  const save = setup => localStorage.setItem(key, JSON.stringify(normalize(setup)));
  return { months, frequencies, readPlaySettings, updatePlaySettings, eventCategories, eventArtwork, eventImage, eventPools, key, load, save, normalize, loadLocalProgress: () => read(legacyKey) ?? {}, cropNames, animalNames, dealershipPacks, tractorBrands, tractorSizes, machineryNames };
})();
