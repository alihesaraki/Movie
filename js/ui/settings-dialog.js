// Settings dialog: sync, backup, retry posters, sign out.
import { $ } from '../core/dom.js';
import { getItems, markDirty, notifyItemsChanged } from '../store/items-store.js';
import { getSession, signOut } from '../services/supabase.js';
import { downloadBackup, importBackup } from '../features/backup.js';
import { allowAllPosterRetries } from '../features/posters.js';
import { syncAll } from '../features/sync.js';
import { POSTER_NOT_FOUND } from '../domain/poster.js';
import { showToast } from './dialogs.js';
import { showLogin } from './login.js';

const dialog = $('#settingsDialog');
const importFileInput = $('#importFileInput');

// Gives titles that had no poster another chance.
function retryMissingPosters() {
  for (const item of getItems()) {
    if (item.poster === POSTER_NOT_FOUND) { item.poster = null; markDirty(item); }
  }
  allowAllPosterRetries();
  dialog.close();
  notifyItemsChanged();
}

export function initSettingsDialog() {
  $('#settingsButton').addEventListener('click', () => {
    const session = getSession();
    $('#currentUser').textContent = session ? session.email.replace('@example.com', '') : '';
    dialog.showModal();
  });
  $('#settingsCloseButton').addEventListener('click', () => dialog.close());

  $('#syncButton').addEventListener('click', () => { dialog.close(); syncAll(); });
  $('#exportButton').addEventListener('click', downloadBackup);
  $('#importButton').addEventListener('click', () => importFileInput.click());
  $('#retryPostersButton').addEventListener('click', retryMissingPosters);
  $('#signOutButton').addEventListener('click', () => { dialog.close(); signOut({ manual: true }); location.reload(); });

  importFileInput.addEventListener('change', async event => {
    const [file] = event.target.files;
    event.target.value = '';
    if (!file) return;
    try {
      const added = await importBackup(file);
      dialog.close();
      showToast(added + ' added.');
    } catch { showToast('Invalid file.'); }
  });
}
