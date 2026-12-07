// Acquire the writer lock BEFORE importing anything that snapshots localStorage.
const message = text => {
  const panel = document.querySelector('#loginOverlay');
  const note = document.createElement('p'); note.textContent = text;
  panel.replaceChildren(note); panel.hidden = false;
};
if (!navigator.locks) message('Open this app on localhost or HTTPS in a browser with Web Locks.');
else navigator.locks.request('movies:active-window', { ifAvailable: true }, async lock => {
  if (!lock) { message('Movies is open in another tab. Close it, then reload here.'); return; }
  const {getSession} = await import('./services/supabase.js');
  const {hasConnection} = await import('./services/connection.js');
  if (!getSession()?.uid || !hasConnection()) {
    const {initLogin, showLogin} = await import('./ui/login.js');
    initLogin(() => location.reload()); showLogin();
  } else {
    await import('./main.js');
    delete document.body.dataset.starting;
  }
  window.addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
  await new Promise(() => {}); // released by the browser when this document is destroyed
}).catch(() => message('Could not start Movies. Reload to try again.'));
