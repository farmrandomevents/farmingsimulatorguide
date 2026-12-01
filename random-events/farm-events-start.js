(async () => {
  'use strict';
  const id = new URLSearchParams(location.search).get('farm');
  const generator = document.createElement('script');
  generator.src = 'generator.js?v=individual-event-status';
  const panel = document.createElement('p');
  panel.className = 'event-save-status';
  panel.setAttribute('role', 'status');
  const status = document.createElement('span');
  const back = document.createElement('a');
  back.className = 'event-farm-link';
  back.href = id ? '../my-farm/?farm=' + encodeURIComponent(id) + '#random-events-farm' : '../my-farm/';
  back.textContent = id ? 'Edit Farm Setup' : 'Open My Farm';
  const accessMessage = document.getElementById('event-access-message');
  accessMessage.append(panel, back);
  panel.append(status);
  status.textContent = 'Checking book access…';

  try {
    await new Promise((resolve, reject) => {
      const sdk = document.createElement('script');
      sdk.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
      sdk.onload = resolve;
      sdk.onerror = reject;
      document.head.append(sdk);
    });
    const client = window.supabase.createClient(
      'https://cuioopkcmhvkwwheeikv.supabase.co',
      'sb_publishable_d4l29QfLiltyRpNbC-CQRg_vtq0ZM6q'
    );
    const { data, error } = await client.auth.getUser();
    if (error || !data?.user) throw new Error('Sign in through My Farm to open this save.');
    const access = await client.rpc('fsg_has_book_access');
    if (access.error) throw new Error('Could not check book access. Try again.');
    if (!access.data) throw new Error('Enter your book access code in My Farm to play.');
    const game = document.querySelector('main.wrap');
    const tools = document.getElementById('event-farm-tools');
    const accountLabel = document.querySelector('.header-account-label');
    accountLabel.hidden = true;
    function showGame() {
      tools.append(back, panel);
      accessMessage.hidden = true;
      game.hidden = false;
      document.body.append(generator);
    }
    if (!id) {
      status.textContent = '';
      showGame();
      return;
    }
    const farms = window.FSGSavedFarms;
    let farm = await farms.get(client, id);
    if (!farm) throw new Error('This saved farm could not be opened.');
    const farmName = document.getElementById('event-farm-name');
    farmName.textContent = /^\d+$/.test(farm.name) ? 'Farm ' + farm.name : farm.name;
    farmName.hidden = false;
    let pending = null;
    let writing = false;
    let conflict = false;
    let resetPending = false;
    const retry = document.createElement('button');
    retry.type = 'button';
    retry.textContent = 'Retry save';
    retry.hidden = true;
    retry.onclick = flush;
    panel.append(' ', retry);

    function warnBeforeLeaving(event) {
      event.preventDefault();
      event.returnValue = true;
    }

    async function flush() {
      if (writing || conflict || pending === null) return;
      writing = true;
      retry.hidden = true;
      status.textContent = 'Saving…';
      const snapshot = pending;
      pending = null;
      try {
        const saved = await farms.save(client, farm, 'progress', snapshot);
        if (!saved) {
          conflict = true;
          status.textContent = 'A newer save exists on another device. Reload to open that save.';
          window.removeEventListener('beforeunload', warnBeforeLeaving);
          return;
        }
        farm = saved;
        status.textContent = 'Progress saved';
        if (resetPending && pending === null) {
          window.removeEventListener('beforeunload', warnBeforeLeaving);
          location.reload();
        }
      } catch {
        pending ??= snapshot;
        status.textContent = 'Save failed. Stay on this page and retry.';
        retry.hidden = false;
      } finally {
        writing = false;
      }
      if (pending === null) window.removeEventListener('beforeunload', warnBeforeLeaving);
      else if (retry.hidden) flush();
    }

    function save(state) {
      if (conflict || resetPending) return;
      pending = JSON.parse(JSON.stringify(state));
      window.addEventListener('beforeunload', warnBeforeLeaving);
      flush();
    }

    window.FSGCloudFarm = {
      id, setup: farm.setup, progress: farm.progress, save,
      reset() {
        if (conflict || resetPending) return;
        save({});
        resetPending = true;
      }
    };
    status.textContent = '';
    showGame();
  } catch (error) {
    status.textContent = error?.message || 'Could not load Farm Events. Check your connection and try again.';
    back.textContent = 'Sign in or unlock in My Farm';
    const demo = document.createElement('a');
    demo.href = 'demo.html';
    demo.textContent = 'Try the free demo';
    demo.style.color = '#f5d48c';
    panel.append(' · ', demo);
  }
})();
