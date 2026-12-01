(() => {
  'use strict';
  const element = id => document.getElementById(id);
  const status = element('farm-settings-status');
  const setup = window.FSGFarmSetup;
  const farms = window.FSGSavedFarms;
  const savedFarmsSection = element('random-events-farm');
  if (!setup || !farms) {
    window.addEventListener('fsg-account', event => {
      savedFarmsSection.hidden = !event.detail;
      savedFarmsSection.open = !!event.detail;
      status.textContent = 'Farm settings could not load. Reload My Farm and try again.';
    });
    return;
  }

  const form = element('farm-settings-form');
  const choices = element('farm-choices');
  const brand = element('farm-tractor-brand');
  const size = element('farm-tractor-size');
  const list = element('farm-event-tractors');
  const add = element('farm-add-tractor');
  const groups = [
    ['cropsOwned', 'Crops', setup.cropNames],
    ['animalsOwned', 'Livestock', setup.animalNames],
    ['dealershipPacks', 'Installed DLC for dealership offers', setup.dealershipPacks]
  ];
  const picker = element('saved-farm-picker');
  const panel = element('saved-farms');
  const create = element('new-saved-farm');
  const existing = element('existing-farms');
  const setupHeading = element('farm-setup-heading');
  const saveAndReturn = element('save-and-return');
  const editingFromGame = new URLSearchParams(location.search).has('farm');
  let creating = false;
  let hasFarms = false;
  let dirty = false;
  const continueLink = element('continue-farm');
  const farmStatus = element('saved-farm-status');
  let activeFarm = null;
  let account = null;
  let generation = 0;
  let savedSetup = setup.load();
  let tractors = [...savedSetup.tractorsOwned];

  function checkbox(text) {
    const label = document.createElement('label');
    const input = document.createElement('input');
    input.type = 'checkbox';
    label.append(input, text);
    return { label, input };
  }

  function renderChoices() {
    choices.replaceChildren();
    for (const [key, title, names] of groups) {
      if (!names.length) continue;
      const fieldset = document.createElement('fieldset');
      fieldset.className = 'farm-choices';
      const legend = document.createElement('legend');
      legend.textContent = title;
      const all = checkbox('Select all / deselect all');
      const options = document.createElement('div');
      options.className = 'farm-options';
      const checks = names.map(name => {
        const {label, input} = checkbox(name);
        input.name = key;
        input.value = name;
        input.checked = savedSetup[key].includes(name);
        options.append(label);
        return input;
      });
      function updateSelectAll() {
        const count = checks.filter(input => input.checked).length;
        all.input.checked = count === checks.length;
        all.input.indeterminate = count > 0 && count < checks.length;
      }
      all.input.onchange = () => {
        for (const input of checks) input.checked = all.input.checked;
        updateSelectAll();
      };
      options.addEventListener('change', updateSelectAll);
      updateSelectAll();
      fieldset.append(legend, all.label, options);
      choices.append(fieldset);
    }
  }

  for (const [select, placeholder, values] of [
    [brand, 'Select a brand', setup.tractorBrands],
    [size, 'Select a size', setup.tractorSizes]
  ]) {
    select.add(new Option(placeholder, ''));
    for (const value of values) select.add(new Option(value, value));
  }

  function updateAddButton() {
    add.disabled = !brand.value || !size.value ||
      tractors.some(tractor => tractor.brand === brand.value && tractor.size === size.value);
  }

  function updatePlayLink() {
    continueLink.hidden = creating || dirty || !(activeFarm?.setup_version > 0);
    saveAndReturn.hidden = !editingFromGame;
  }

  function markDirty() {
    dirty = true;
    updatePlayLink();
    status.textContent = 'Save Farm Setup to apply your changes.';
  }

  choices.addEventListener('change', markDirty);

  function renderTractors() {
    list.replaceChildren();
    for (const tractor of tractors) {
      const row = document.createElement('li');
      const remove = document.createElement('button');
      const name = tractor.brand + ' · ' + tractor.size;
      remove.type = 'button';
      remove.textContent = 'Remove';
      remove.setAttribute('aria-label', 'Remove ' + name);
      remove.onclick = () => {
        tractors = tractors.filter(item => item !== tractor);
        renderTractors();
        markDirty();
        brand.focus();
      };
      row.append(name, remove);
      list.append(row);
    }
    updateAddButton();
  }

  brand.onchange = size.onchange = updateAddButton;
  add.onclick = () => {
    tractors.push({brand: brand.value, size: size.value});
    brand.value = size.value = '';
    renderTractors();
    markDirty();
    brand.focus();
  };

  form.onsubmit = async event => {
    event.preventDefault();
    const data = new FormData(form);
    const current = activeFarm ? savedSetup : setup.load();
    if (JSON.stringify(current) !== JSON.stringify(savedSetup)) {
      savedSetup = current;
      tractors = [...current.tractorsOwned];
      renderChoices();
      renderTractors();
      status.textContent = 'Farm setup changed in another tab. Review the refreshed setup before making changes.';
      return;
    }
    const updated = { tractorsOwned: tractors };
    for (const [key] of groups) updated[key] = data.getAll(key);
    try {
      const farm = activeFarm;
      if (farm) {
        form.inert = true;
        picker.disabled = true;
        continueLink.hidden = true;
        const saved = await farms.save(window.FSGAccount, farm, 'setup', updated);
        if (activeFarm !== farm) return;
        if (!saved) throw new Error('This setup changed on another device. Reopen the farm before editing.');
        selectFarm(saved);
      } else {
        setup.save(updated);
        savedSetup = setup.load();
      }
      status.textContent = 'Farm setup saved.';
      if (event.submitter?.value === 'return') location.assign(continueLink.href);
    } catch (error) {
      status.textContent = activeFarm ? error.message : 'The browser could not save your farm setup. Please try again.';
    } finally {
      form.inert = false;
      picker.disabled = false;
      updatePlayLink();
    }
  };

  function selectFarm(farm) {
    activeFarm = farm;
    dirty = false;
    savedSetup = farm ? setup.normalize(farm.setup) : setup.load();
    tractors = [...savedSetup.tractorsOwned];
    renderChoices();
    renderTractors();
    form.hidden = creating || !account || !farm;
    setupHeading.textContent = farm ? 'Farm setup — ' + farm.name : 'Farm setup';
    updatePlayLink();
    continueLink.href = farm ? '../random-events/?farm=' + encodeURIComponent(farm.id) : '../random-events/';
    continueLink.textContent = farm ? 'Play Random Events — ' + farm.name : 'Play Random Events';
  }

  function showCreate(show) {
    creating = show;
    create.hidden = !show;
    existing.hidden = show || !hasFarms;
    form.hidden = show || !activeFarm;
    element('cancel-new-farm').hidden = !hasFarms;
    const local = setup.loadLocalProgress();
    const localSetup = setup.load();
    element('import-farm-option').hidden = !Object.keys(local).length &&
      !Object.values(localSetup).some(items => items.length);
    updatePlayLink();
  }

  element('new-farm-button').onclick = () => {
    status.textContent = farmStatus.textContent = '';
    showCreate(true);
    create.elements.farmName.focus();
  };
  element('cancel-new-farm').onclick = () => {
    create.reset();
    showCreate(false);
    picker.focus();
  };

  async function refresh(preferred) {
    const request = ++generation;
    const list = await farms.list(window.FSGAccount);
    if (request !== generation) return;
    hasFarms = list.length > 0;
    showCreate(!hasFarms);
    picker.replaceChildren(new Option('Choose a farm', ''));
    for (const item of list) picker.add(new Option(item.name, item.id));
    picker.value = preferred ?? '';
    if (!picker.value && list.length === 1) picker.value = list[0].id;
    if (picker.value) await chooseFarm();
    else farmStatus.textContent = '';
  }

  async function chooseFarm() {
    const request = ++generation;
    const id = picker.value;
    selectFarm(null);
    status.textContent = '';
    farmStatus.textContent = '';
    try {
      if (!id) return;
      const farm = await farms.get(window.FSGAccount, id);
      if (request !== generation) return;
      if (!farm) throw new Error('This farm could not be found.');
      selectFarm(farm);
    } catch (error) {
      if (request === generation) farmStatus.textContent = error.message;
    }
  }

  picker.onchange = chooseFarm;
  create.onsubmit = async event => {
    event.preventDefault();
    const name = create.elements.farmName.value.trim();
    if (!name || !account) return;
    const owner = account;
    const importSave = create.elements.importSave.checked;
    create.inert = true;
    try {
      const farm = await farms.create(window.FSGAccount, {
        name,
        setup: importSave ? setup.load() : {},
        progress: importSave ? setup.loadLocalProgress() : {}
      });
      if (account !== owner) return;
      create.reset();
      showCreate(false);
      await refresh(farm.id);
      if (account === owner && activeFarm?.id === farm.id) {
        status.textContent = 'Farm created. Choose your options, then select Save Farm Setup.';
        setupHeading.focus();
      }
    } catch (error) {
      if (account === owner) farmStatus.textContent = error.message;
    } finally {
      create.inert = false;
    }
  };

  window.addEventListener('fsg-account', async event => {
    generation++;
    account = event.detail?.id ?? null;
    form.inert = false;
    picker.disabled = false;
    create.reset();
    hasFarms = false;
    showCreate(false);
    panel.hidden = !account;
    savedFarmsSection.hidden = true;
    const bookPanel = element('book-access-panel');
    bookPanel.hidden = true;
    status.textContent = farmStatus.textContent = '';
    selectFarm(null);
    if (!account) return;
    const owner = account;
    const accessRequest = generation;
    const requestedFarm = new URLSearchParams(location.search).get('farm');
    try {
      const { data, error } = await window.FSGAccount.rpc('fsg_has_book_access');
      if (accessRequest !== generation || account !== owner) return;
      if (error) throw error;
      if (!data) {
        bookPanel.hidden = false;
        return;
      }
      savedFarmsSection.hidden = false;
      savedFarmsSection.open = true;
      await refresh(requestedFarm);
      if (requestedFarm && account === owner && activeFarm?.id === requestedFarm) {
        setupHeading.focus();
      }
    } catch (error) {
      if (account === owner) {
        savedFarmsSection.hidden = false;
        savedFarmsSection.open = true;
        farmStatus.textContent = 'Could not check book access. Reload My Farm and try again.';
      }
    }
  });
  selectFarm(null);
})();
