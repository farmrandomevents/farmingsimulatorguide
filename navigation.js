const navigationScript = document.currentScript.src;
const accountUrl = new URL('my-farm/', navigationScript);
const guidesUrl = new URL('gameplay-guides.html', navigationScript);

const mainMenus = document.querySelectorAll('nav.nav[aria-label="Main navigation"]');
const brandHeader = document.querySelector('header.brand');

if (brandHeader && mainMenus.length) {
  const stylesheet = document.createElement('link');
  stylesheet.rel = 'stylesheet';
  stylesheet.href = new URL('site-header.css', navigationScript);
  document.head.append(stylesheet);

  brandHeader.classList.add('account-header');
  if (!brandHeader.querySelector('.header-account[href]')) {
    const account = document.createElement('a');
    account.className = 'header-account';
    account.href = accountUrl.href;
    const title = document.createElement('span');
    title.textContent = 'My Farm';
    const label = document.createElement('span');
    label.className = 'header-account-label';
    label.textContent = 'Sign in';
    account.append(title, label);
    brandHeader.append(account);
  }

  for (const menu of mainMenus) {
    const links = Array.from(menu.querySelectorAll('a[href]'));
    const pathOf = link => new URL(link.href).pathname.replace(/\/$/, '');
    const books = links.find(link => pathOf(link) === new URL('books.html', navigationScript).pathname);
    const guideLinks = links.filter(link => pathOf(link) === guidesUrl.pathname);
    const guide = guideLinks.find(link => link.parentElement === menu) || guideLinks[0] || document.createElement('a');

    for (const link of links) {
      if (pathOf(link) === accountUrl.pathname.replace(/\/$/, '') ||
          (guideLinks.includes(link) && link !== guide)) link.remove();
    }

    guide.href = guidesUrl.href;
    guide.textContent = 'Gameplay Guides';
    if (location.pathname === guidesUrl.pathname) guide.setAttribute('aria-current', 'page');
    else guide.removeAttribute('aria-current');
    if (books && books.parentElement === menu) books.after(guide);
    else menu.append(guide);
  }
}

const gameplayTools = [
  ['farm-events.html', 'Farm Events'],
  ['farm-messages.html', 'Farm Messages'],
  ['ai-competitors.html', 'AI Competitors'],
  ['campaigns.html', 'Campaigns & Challenges'],
  ['multiplayer-events.html', 'Multiplayer Events'],
];

for (const menu of mainMenus) {
  for (const panel of menu.querySelectorAll('.nav-menu')) {
    const toggle = panel.querySelector('.nav-toggle');
    const links = panel.querySelector('.nav-dropdown');
    if (!links || !/^(gameplay tools|games)\b/i.test(toggle?.textContent.trim() ?? '')) continue;

    links.replaceChildren(...gameplayTools.map(([path, title]) => {
      const link = document.createElement('a');
      const url = new URL(path, navigationScript);
      link.href = url.href;
      link.textContent = title;
      if (location.pathname === url.pathname) link.setAttribute('aria-current', 'page');
      return link;
    }));
  }
}

const dropdowns = document.querySelectorAll('.nav-menu');
for (const dropdown of dropdowns) {
  const toggle = dropdown.querySelector('.nav-toggle');
  if (!toggle) continue;
  toggle.onclick = () => {
    toggle.setAttribute('aria-expanded', String(toggle.getAttribute('aria-expanded') !== 'true'));
  };
}

document.addEventListener('click', (event) => {
  for (const dropdown of dropdowns) {
    if (!dropdown.contains(event.target)) dropdown.querySelector('.nav-toggle')?.setAttribute('aria-expanded', 'false');
  }
});

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  for (const dropdown of dropdowns) {
    const toggle = dropdown.querySelector('.nav-toggle[aria-expanded="true"]');
    if (!toggle) continue;
    toggle.setAttribute('aria-expanded', 'false');
    if (dropdown.contains(document.activeElement)) toggle.focus();
  }
});
