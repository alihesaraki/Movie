// MOVIES watchlist - entry point. Only wires the modules together.
//
// Flow: sign in (Supabase) -> show the local copy -> pull the database -> redraw
//       -> posters (OMDb) are fetched lazily for visible cards -> changes are saved in debounced batches.
import { getItems, onItemsChanged, persistNow } from './store/items-store.js';
import { setOmdbKeySource } from './services/omdb.js';
import { getSession, setSessionLostHandler } from './services/supabase.js';
import { fetchOmdbKey } from './services/user-settings.js';
import { initSync, syncAll, syncIfStale } from './features/sync.js';
import { refreshShows } from './features/seasons.js';
import { initAddDialog } from './ui/add-dialog.js';
import { initBackToTop } from './ui/back-to-top.js';
import { initList, renderList } from './ui/list.js';
// Login is handled by the startup gate.
import { initPosterDialog } from './ui/poster-dialog.js';
import { initProgressDialog } from './ui/progress-dialog.js';
import { initSettingsDialog } from './ui/settings-dialog.js';
import { initToolbar, refreshYearOptions } from './ui/toolbar.js';
import { onceAFrame } from './utils/timing.js';

const BACKGROUND_SEASON_CHECK_MS = 30 * 60e3;   // how often to look for shows that are due a season check

// Redraw after the data changed (several changes in one frame cost one redraw).
function redrawFromData() {
  refreshYearOptions(getItems());
  renderList();
}

function startApp() {
  redrawFromData();
  syncAll({ first: true });
}

// The OMDb key lives in the user's account, so it is read from the database on every start.
setOmdbKeySource(fetchOmdbKey());

initSync();
initList();
initToolbar(() => renderList());
initAddDialog();
initSettingsDialog();
initPosterDialog();
initProgressDialog();
initBackToTop();
setSessionLostHandler(() => location.reload());
onItemsChanged(onceAFrame(redrawFromData));

// Write the local copy when the page is hidden or closed (it is otherwise written in small delayed steps).
window.addEventListener('pagehide', persistNow);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) persistNow();
  else syncIfStale();
});
// Keep new-season detection running while the app stays open.
setInterval(() => { if (!document.hidden && getSession()) refreshShows(); }, BACKGROUND_SEASON_CHECK_MS);

startApp();
