'use strict';

function words(value) {
  return value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
    .split(/[^a-z0-9]+/).filter(Boolean);
}

function matches(query, searchable) {
  return query.every(word => searchable.some(term => term.startsWith(word)));
}

const filters = document.querySelector('#guide-filters');
if (filters) {
  const search = document.querySelector('#guide-search');
  const category = document.querySelector('#guide-category');
  const status = document.querySelector('#guide-status');
  const empty = document.querySelector('#guide-empty');
  const groups = Array.from(document.querySelectorAll('.guide-group'), group => ({
    element: group,
    cards: Array.from(group.querySelectorAll('[data-keywords]'), card => ({
      element: card,
      terms: words(group.querySelector('h2').textContent + ' ' + card.innerText + ' ' + card.dataset.keywords)
    }))
  }));

  function updateGuides() {
    const query = words(search.value);
    let count = 0;
    for (const {element, cards} of groups) {
      const eligible = !category.value || category.value === element.id;
      let visible = 0;
      for (const card of cards) {
        const show = eligible && matches(query, card.terms);
        card.element.hidden = !show;
        visible += Number(show);
      }
      element.hidden = visible === 0;
      count += visible;
    }
    status.textContent = count === 1 ? '1 guide' : count + ' guides';
    empty.hidden = count !== 0;
  }

  search.addEventListener('input', updateGuides);
  category.addEventListener('change', updateGuides);
  document.querySelector('#guide-reset').addEventListener('click', () => {
    search.value = '';
    category.value = '';
    updateGuides();
    search.focus();
  });
  document.querySelectorAll('.guide-jumps a').forEach(link => {
    link.addEventListener('click', () => {
      search.value = '';
      category.value = '';
      updateGuides();
    });
  });
  filters.hidden = false;
  updateGuides();
}

const format = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 2 });
const number = value => format.format(value);
const calculations = {
  fieldwork({ area, width, speed, efficiency }) {
    const capacity = width * speed / 10 * efficiency / 100;
    return 'Estimated work time ' + number(area / capacity) + ' hours. Effective rate ' +
      number(capacity) + ' ha per hour.';
  },
  cropcalc({ area, yield: litresPerHectare, price, byproducts, costs }) {
    const volume = area * litresPerHectare;
    const gross = volume * price / 1000 + byproducts;
    return 'Harvest ' + number(volume) + ' L. Gross income ' + number(gross) +
      '. Estimated margin ' + number(gross - costs) + '. Margin per hectare ' +
      number((gross - costs) / area) + '.';
  },
  feedcalc({ head, rate, months, reserve }) {
    const base = head * rate * months;
    return 'Expected use ' + number(base) + ' L. Target including reserve ' +
      number(Math.ceil(base * (1 + reserve / 100))) + ' L.';
  },
  productioncalc({ outputs, inputs, costs, investment }) {
    const margin = outputs - inputs - costs;
    const payback = margin > 0 ? number(investment / margin) + ' periods.' : 'No payback at this margin.';
    return 'Added value per period ' + number(margin) + '. ' + payback;
  }
};

for (const form of document.querySelectorAll('[data-calc]')) {
  form.hidden = false;
  form.addEventListener('submit', event => {
    event.preventDefault();
    const values = Object.fromEntries(Array.from(new FormData(form), ([key, value]) => [key, Number(value)]));
    const result = calculations[form.dataset.calc](values);
    form.querySelector('output').textContent = /[∞]|NaN/.test(result) ?
      'Enter values within a realistic range for your farm.' : result;
  });
  form.addEventListener('input', () => { form.querySelector('output').textContent = ''; });
}

const equipmentSearch = document.querySelector('#equipment-search');
if (equipmentSearch) {
  const records = Array.from(document.querySelectorAll('#equipment-table tbody tr'), row => ({
    row, terms: words(row.innerText)
  }));
  const status = document.querySelector('#equipment-status');
  function updateEquipment() {
    const query = words(equipmentSearch.value);
    let count = 0;
    for (const {row, terms} of records) {
      row.hidden = !matches(query, terms);
      count += Number(!row.hidden);
    }
    status.textContent = count ? count + (count === 1 ? ' matching machine' : ' matching machines') : 'No matching machines.';
  }
  document.querySelector('#equipment-controls').hidden = false;
  equipmentSearch.addEventListener('input', updateEquipment);
  updateEquipment();

  const setup = document.querySelector('#compatibility');
  const checks = {
    field: 'Confirm hitch and PTO, tool width, crop or material icons and ballast.',
    harvest: 'Confirm the crop icon, harvester and header combination, and receiving trailer.',
    loading: 'Confirm carrier mount, attachment type, lifting height and load capacity.',
    haulage: 'Confirm hitch, accepted fill type or bale dimensions, load capacity and unload method.'
  };
  setup.hidden = false;
  setup.addEventListener('submit', event => {
    event.preventDefault();
    const data = new FormData(setup);
    const tractor = Number(data.get('tractor'));
    const required = Number(data.get('required'));
    let power = '';
    if (tractor && required) {
      power = tractor >= required ? 'Power meets the entered requirement. ' :
        'Available power is below the entered requirement. ';
    } else if (tractor || required) {
      power = 'Enter both power values for a comparison. ';
    }
    setup.querySelector('output').textContent = power + checks[data.get('job')];
  });
  setup.addEventListener('input', () => { setup.querySelector('output').textContent = ''; });
}
