// Dialog to set the watch progress of a show: a season, Completed, or clear.
import { $ } from '../core/dom.js';
import { getItem, markDirty, notifyItemsChanged } from '../store/items-store.js';
import { applyProgressRules, needsSeasonRefresh, recheckShow } from '../features/seasons.js';
import { parseProgress } from '../domain/progress.js';
import { pluralize, titleWithYear } from '../utils/text.js';
import { paintProgressButton } from './card.js';
import { showToast } from './dialogs.js';
import { view } from './view-state.js';

const FALLBACK_SEASON_OPTIONS = 30;   // used only while the real season count is unknown

const dialog = $('#progressDialog');
const titleElement = $('#progressTitle');
const infoElement = $('#progressInfo');
const seasonSelect = $('#progressSeasonSelect');

let currentItem = null;
let currentButton = null;

function renderSeasonOptions() {
  const savedSeason = parseProgress(currentItem.progress).season;
  const count = currentItem.seasons || Math.max(FALLBACK_SEASON_OPTIONS, savedSeason);
  const selected = Number(seasonSelect.value) || savedSeason;
  seasonSelect.innerHTML = '<option value="">Choose season…</option>' +
    Array.from({ length: count }, (_, index) => `<option value="${index + 1}">Season ${index + 1}</option>`).join('');
  seasonSelect.value = selected ? String(selected) : '';
}

const renderSeasonInfo = () => {
  infoElement.textContent = currentItem.seasons ? pluralize(currentItem.seasons, 'season') : '';
};

export function openProgressDialog(item, button) {
  currentItem = item;
  currentButton = button;
  titleElement.textContent = titleWithYear(item);
  seasonSelect.value = '';
  renderSeasonOptions();
  renderSeasonInfo();
  dialog.showModal();

  if (!needsSeasonRefresh(item)) return;
  if (!item.seasons) infoElement.textContent = 'Loading seasons…';
  const refresh = recheckShow(item);
  refresh
    .then(() => {
      if (currentItem === item) { renderSeasonOptions(); renderSeasonInfo(); }
      paintProgressButton(button, item);
    })
    .catch(() => {
      if (currentItem === item && !item.seasons) infoElement.textContent = 'Season data unavailable.';
    });
}

function saveProgress(value) {
  const item = getItem(currentItem.id);
  if (!item) { dialog.close(); showToast('Title removed.'); return; }
  item.progress = value || null;
  const completedAutomatically = applyProgressRules(item);   // last season reached -> Completed
  markDirty(item);
  if (completedAutomatically) showToast('✓ Completed');
  if (view.progress) notifyItemsChanged();                   // a progress filter may hide or show the card
  else paintProgressButton(currentButton, item);
  dialog.close();
}

export function initProgressDialog() {
  $('#progressSaveButton').addEventListener('click', () => {
    const season = Number(seasonSelect.value);
    if (!season) { showToast('Choose a season.'); return; }
    saveProgress(String(season));
  });
  $('#progressCompletedButton').addEventListener('click', () => {
    if (!currentItem.seasons) { showToast('Select a finished season.'); return; }
    saveProgress(`c${currentItem.seasons}`);
  });
  $('#progressClearButton').addEventListener('click', () => saveProgress(null));
  $('#progressCloseButton').addEventListener('click', () => dialog.close());
}
