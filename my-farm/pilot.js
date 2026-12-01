'use strict';

const element = id => document.getElementById(id);
const message = text => { element('status').textContent = text; };

if (!window.supabase) {
  message('Could not load sign-in. Check your connection and reload the page.');
} else {
  start(window.FSGAccount = window.supabase.createClient(
    'https://cuioopkcmhvkwwheeikv.supabase.co',
    'sb_publishable_d4l29QfLiltyRpNbC-CQRg_vtq0ZM6q'
  ));
}

function start(client) {
  let owner = null;
  let busy = false;
  let pendingSession;
  const page = new URL('.', location.href);
  const callbackUrl = new URL(location.href);
  const callbackParams = new URLSearchParams(callbackUrl.hash.slice(1));
  const recoveryUrl = new URL('?reset=1', page);
  let recoveryMode = callbackUrl.searchParams.has('reset');
  let recoveryUser = null;

  function showPanel(panel) {
    for (const id of ['account', 'register-panel', 'forgot-panel', 'recovery-panel', 'farm']) {
      element(id).hidden = id !== panel;
    }
    element('account-options').hidden = panel !== 'account';
  }

  function controls() {
    element('login-fields').disabled = busy;
    element('sign-out').disabled = busy;
    for (const control of document.querySelectorAll('#register fieldset, #forgot fieldset, #recovery fieldset, [data-back], #account-options button, #book-access-form fieldset')) {
      control.disabled = busy;
    }
  }

  function showUser(user) {
    owner = user?.id ?? null;
    showPanel(owner ? 'farm' : 'account');
    element('signed-in').textContent = user?.email ?? '';
    window.dispatchEvent(new CustomEvent('fsg-account', { detail: user }));
  }

  async function run(task) {
    if (busy) return;
    busy = true;
    controls();
    try {
      await task();
    } catch (error) {
      message(error.message || 'Something went wrong. Check your connection and try again.');
    } finally {
      busy = false;
      controls();
      applySession();
    }
  }

  element('login').onsubmit = event => {
    event.preventDefault();
    const form = event.currentTarget;
    const credentials = { email: form.elements.email.value.trim(), password: form.elements.password.value };
    run(async () => {
      message('Signing in…');
      const { data, error } = await client.auth.signInWithPassword(credentials);
      if (error) throw new Error('Sign-in failed. Check the test email and password and try again.');
      clearForm(form);
      showUser(data.user);
      message('Signed in.');
    });
  };

  document.querySelectorAll('[data-show-password]').forEach(toggle => {
    toggle.onchange = () => {
      for (const input of toggle.form.querySelectorAll('[autocomplete$="password"]')) {
        input.type = toggle.checked ? 'text' : 'password';
      }
    };
  });

  function clearForm(form) {
    form.reset();
    form.querySelector('[data-show-password]')?.onchange();
  }

  function openPanel(panel) {
    showPanel(panel);
    message('');
    element(panel).querySelector('input')?.focus();
  }

  element('open-register').onclick = () => openPanel('register-panel');
  element('open-forgot').onclick = () => {
    element('forgot').elements.email.value = element('login').elements.email.value;
    openPanel('forgot-panel');
  };
  document.querySelectorAll('[data-back]').forEach(button => {
    button.onclick = () => {
      clearForm(button.closest('section').querySelector('form'));
      openPanel('account');
    };
  });

  element('register').onsubmit = event => {
    event.preventDefault();
    const form = event.currentTarget;
    const { email, password, confirm } = form.elements;
    if (password.value !== confirm.value) {
      message('Passwords don’t match.');
      confirm.focus();
      return;
    }
    run(async () => {
      const { data, error } = await client.auth.signUp({
        email: email.value.trim(),
        password: password.value,
        options: { emailRedirectTo: page.href, data: { book_access_code: form.elements.bookCode.value.trim() } }
      });
      if (error) throw error;
      clearForm(form);
      if (data.session) {
        showUser(data.user);
        message('Your account is ready.');
        return;
      }
      showPanel('account');
      message('Check your inbox for a link to confirm your email. Then sign in.');
    });
  };

  element('forgot').onsubmit = event => {
    event.preventDefault();
    const form = event.currentTarget;
    run(async () => {
      const { error } = await client.auth.resetPasswordForEmail(form.elements.email.value.trim(), {
        redirectTo: recoveryUrl.href
      });
      if (error?.status === 429) throw new Error('Too many attempts. Wait a few minutes and try again.');
      if (error && error.status !== 404) throw new Error('Could not request a reset right now. Try again shortly.');
      clearForm(form);
      showPanel('account');
      message('If an account exists for that email, a password reset link will arrive shortly.');
    });
  };

  element('recovery').onsubmit = event => {
    event.preventDefault();
    const form = event.currentTarget;
    const { password, confirm } = form.elements;
    if (password.value !== confirm.value) {
      message('Passwords don’t match.');
      confirm.focus();
      return;
    }
    run(async () => {
      const { data: { session } } = await client.auth.getSession();
      if (!recoveryUser || recoveryUser.id !== session?.user.id) {
        throw new Error('Your reset session has ended. Open a new password reset link.');
      }
      const { data, error } = await client.auth.updateUser({ password: password.value });
      if (error) throw error;
      clearForm(form);
      history.replaceState(null, '', page.href);
      recoveryMode = false;
      recoveryUser = null;
      showUser(data.user);
      message('Password changed.');

    });
  };

  element('book-access-form').onsubmit = event => {
    event.preventDefault();
    const form = event.currentTarget;
    run(async () => {
      const { data, error } = await client.rpc('fsg_redeem_book_code', {
        code: form.elements.bookCode.value.trim()
      });
      if (error) throw error;
      if (!data) {
        message('That book access code was not recognised. Check the code in your book.');
        return;
      }
      form.reset();
      const { data: sessionData } = await client.auth.getSession();
      showUser(sessionData?.session?.user);
      message('Farm Events unlocked.');
    });
  };

  element('sign-out').onclick = () => run(async () => {
    const { error } = await client.auth.signOut({ scope: 'local' });
    if (error) throw new Error('Could not sign out. Check your connection and try again.');
    showUser(null);
    message('Signed out on this device.');
  });

  function applySession() {
    if (busy || recoveryMode || pendingSession === undefined) return;
    const user = pendingSession;
    pendingSession = undefined;
    if ((user?.id ?? null) === owner) return;
    showUser(user);
    if (!user) {
      message('Signed out. Sign in to see your saved farms.');
      return;
    }
    message('Signed in.');
  }

  // Defer calls through the client until the auth event handler has returned.
  client.auth.onAuthStateChange((event, session) => {
    if (event === 'PASSWORD_RECOVERY') {
      recoveryMode = true;
      recoveryUser = session?.user ?? null;
      return;
    }
    if (event !== 'SIGNED_OUT' && event !== 'SIGNED_IN') return;
    pendingSession = session?.user ?? null;
    setTimeout(applySession, 0);
  });

  run(async () => {
    const { data, error } = await client.auth.getSession();
    if (recoveryMode) {
      const session = data?.session;
      if (session && callbackParams.get('type') === 'recovery' &&
          callbackParams.get('access_token') === session.access_token) {
        recoveryUser = session.user;
      }
      if (recoveryUser && recoveryUser.id === session?.user.id) {
        showPanel('recovery-panel');
        message('Enter and confirm your new password.');
        return;
      }
      recoveryMode = false;
      history.replaceState(null, '', page.href);
      showUser(data?.session?.user);
      message('This reset link is invalid or has expired. Sign out if needed, then request a new link.');
      return;
    }
    showUser(data?.session?.user);
    if (error) throw new Error('Could not restore your session. Sign in again.');
    const linkError = callbackParams.has('error');
    if (linkError) history.replaceState(null, '', page.href);
    message(linkError ? 'This email link is invalid or has expired.' :
      owner ? 'Signed in.' : 'Sign in or create an account.');
  });
}
