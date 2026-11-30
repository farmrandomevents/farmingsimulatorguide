(() => {
  'use strict';
  const element = id => document.getElementById(id);
  const status = element('farm-settings-status');
  const setup = window.FSGFarmSetup;
  if (!setup) {
    status.textContent = 'Farm setup could not load. Reload this page and try again.';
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
    brand.focus();
  };

  form.onsubmit = event => {
    event.preventDefault();
    const data = new FormData(form);
    const current = setup.load();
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
      setup.save(updated);
      savedSetup = setup.load();
      status.textContent = 'Farm setup saved.';
    } catch {
      status.textContent = 'The browser could not save your farm setup. Please try again.';
    }
  };

  renderChoices();
  renderTractors();
  form.hidden = false;
})();
