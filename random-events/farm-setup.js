window.FSGFarmSetup = (() => {
  'use strict';
  const key = 'fsg-random-events-farm-setup-v1';
  const legacyKey = 'fsg-first-events-test-v1';
  const dealershipOffers=(window.FSG_EVENT_CATEGORIES[7]||[]).find(event=>event.brandOffers)?.brandOffers||[];
  const tractorBrands=['Case IH','CLAAS','Fendt','John Deere','Kubota','Massey Ferguson','New Holland','Valtra','Ford','Mercedes-Benz'];
  const machineryNames=['Harvester','Seeder','Planter','Baler','Sprayer','Mower','Trailer'];
  const tractorSizes=['Small','Medium','Large'];
  const dealershipPacks=[...new Set(dealershipOffers.map(offer=>offer.pack).filter(Boolean))];
  const animalNames=['Cattle','Sheep','Pigs','Chickens','Goats','Horses','Water Buffalo','Bees','Alpacas'];
  const cropNames=['Wheat', 'Barley', 'Oats', 'Canola', 'Soybeans', 'Corn', 'Sorghum', 'Sunflowers', 'Potatoes', 'Sugar Beet', 'Cotton', 'Rice', 'Long Grain Rice', 'Grapes', 'Olives', 'Sugarcane', 'Poplar', 'Grass', 'Onions', 'Coffee', 'Bananas'];

  function read(key) {
    try { return JSON.parse(localStorage.getItem(key)); }
    catch { return null; }
  }

  function choices(items, allowed) {
    return Array.isArray(items) ? [...new Set(items.filter(item => allowed.includes(item)))] : [];
  }

  function normalize(source) {
    const machineryOwned = choices(source?.machineryOwned, machineryNames);
    const machineryModels = Object.fromEntries(machineryOwned.flatMap(name => {
      const value = source?.machineryModels?.[name];
      const model = typeof value === 'string' ? value.trim().slice(0, 60) : '';
      return model ? [[name, model]] : [];
    }));
    return {
      customEventIds: Array.isArray(source?.customEventIds)?source.customEventIds.filter(x=>typeof x==='string'):[],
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

  const load = () => normalize(read(key) ?? read(legacyKey));
  const save = setup => localStorage.setItem(key, JSON.stringify(normalize(setup)));
  return { key, load, save, normalize, loadLocalProgress: () => read(legacyKey) ?? {}, cropNames, animalNames, dealershipPacks, tractorBrands, tractorSizes, machineryNames };
})();
