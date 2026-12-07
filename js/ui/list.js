// The title list, grouped by release year.
// Every year section exists from the start with an ESTIMATED height, so the page (and the scrollbar
// thumb) keeps a stable size. A section's cards are created only when it comes near the viewport,
// which keeps the first paint, searching and filtering fast even with thousands of titles.
import { $ } from '../core/dom.js';
import { getItem, getItems } from '../store/items-store.js';
import { removeTitleWithConfirmation } from '../features/catalog-actions.js';
import { saveYearScreenshot } from '../features/year-screenshot.js';
import { filterItems, groupByYear } from '../domain/catalog.js';
import { pluralize } from '../utils/text.js';
import { debounce } from '../utils/timing.js';
import { createCard, stopObservingPosters } from './card.js';
import { showToast } from './dialogs.js';
import { openPosterDialog } from './poster-dialog.js';
import { openProgressDialog } from './progress-dialog.js';
import { setStatus } from './status.js';
import { view } from './view-state.js';

const FIRST_SCREEN_CARDS = 60;          // sections are filled right away until this many cards exist
const FILL_MARGIN = '2500px 0px';       // fill a section this far before it scrolls into view
const POSTER_HEIGHT_PER_WIDTH = 1.5;    // posters are 2:3 (--poster-ratio in style.css)
const CARD_EXTRA_HEIGHT = 46;           // card height beyond its 2:3 poster (title + year) until measured
const PROGRESS_BUTTON_HEIGHT = 27;      // extra height of the progress button in the Shows view

const listElement = $('#titleList');
const countElement = $('#countLabel');

const pendingItems = new Map();          // empty grid element -> items to put into it
const itemsByYearLabel = new Map();      // year label (as text) -> every title of that year in the current view
let isSavingScreenshot = false;          // one screenshot at a time
let measuredExtraHeight = null;          // real card height minus its poster height, measured once

const sectionObserver = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    sectionObserver.unobserve(entry.target);
    fillSection(entry.target);
  }
}, { rootMargin: FILL_MARGIN });

// ---- height estimate of sections that have no cards yet ----
// Column count and gap come from the CSS variables on :root, so the estimate always matches the real grid.
function readGridMetrics() {
  const styles = getComputedStyle(document.documentElement);
  const columns = Number.parseInt(styles.getPropertyValue('--grid-columns'), 10);
  const gap = Number.parseFloat(styles.getPropertyValue('--grid-gap'));
  return { columns: columns > 0 ? columns : 1, gap: gap >= 0 ? gap : 0 };
}

function estimateGridHeight(count, width) {
  const { columns, gap } = readGridMetrics();
  const cardWidth = (width - gap * (columns - 1)) / columns;
  const extra = measuredExtraHeight ?? (CARD_EXTRA_HEIGHT + (view.type === 'show' ? PROGRESS_BUTTON_HEIGHT : 0));
  const rows = Math.ceil(count / columns);
  return Math.round(rows * (cardWidth * POSTER_HEIGHT_PER_WIDTH + extra) + (rows - 1) * gap);
}

function updateEstimates() {
  const width = listElement.clientWidth;
  for (const [grid, items] of pendingItems) grid.style.minHeight = estimateGridHeight(items.length, width) + 'px';
}

// ---- year screenshot button (small camera icon next to the year) ----
const CAMERA_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l1.5-2h7L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.5"/></svg>';

function createScreenshotButton(label) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'year-section__shot';
  button.dataset.action = 'year-screenshot';
  button.dataset.year = label;
  button.title = `Save a picture of all titles of ${label}`;
  button.setAttribute('aria-label', button.title);
  button.innerHTML = CAMERA_ICON;
  return button;
}

const screenshotFileName = label => {
  const prefix = { movie: 'movies', show: 'shows' }[view.type] ?? 'titles';
  return `${prefix}-${String(label).replace(/\s+/g, '-')}.png`;
};

async function saveYearPicture(button) {
  const label = button.dataset.year;
  const items = itemsByYearLabel.get(label);
  if (!items?.length || isSavingScreenshot) return;
  isSavingScreenshot = true;
  button.setAttribute('aria-busy', 'true');
  try {
    const result = await saveYearScreenshot({
      label, items, fileName: screenshotFileName(label),
      onProgress: (done, total) => setStatus(`Picture of ${label}: loading posters ${done}/${total}`)
    });
    if (!result.saved) return;                                   // the user closed the save window
    const place = result.usedDownload ? ' (see your browser\'s downloads)' : '';
    const missing = result.missingPosters ? ` ${result.missingPosters} poster(s) could not be loaded and show the title instead.` : '';
    showToast(`Picture of ${label} saved${place}.${missing}`);
  } catch (error) {
    console.error('Year screenshot failed', error);
    showToast('Could not save the picture.');
  } finally {
    setStatus('');
    button.removeAttribute('aria-busy');
    isSavingScreenshot = false;
  }
}

// ---- sections ----
function createYearSection(group, width) {
  const section = document.createElement('section');
  section.className = 'year-section';
  const head = document.createElement('div');
  head.className = 'year-section__head';
  const count = document.createElement('span');
  count.textContent = pluralize(group.items.length, 'title');
  const label = document.createElement('b');
  label.textContent = group.label;
  const title = document.createElement('div');
  title.className = 'year-section__title';
  title.append(label, createScreenshotButton(String(group.label)));
  head.append(count, title);   // count on the left, year and camera on the right
  itemsByYearLabel.set(String(group.label), group.items);
  const grid = document.createElement('div');
  grid.className = 'year-section__grid';
  grid.style.minHeight = estimateGridHeight(group.items.length, width) + 'px';
  section.append(head, grid);
  pendingItems.set(grid, group.items);
  return { section, grid };
}

function fillSection(grid) {
  const items = pendingItems.get(grid);
  if (!items) return;
  pendingItems.delete(grid);
  const cards = document.createDocumentFragment();
  for (const item of items) cards.append(createCard(item));
  grid.append(cards);
  grid.style.minHeight = '';                     // real content now defines the height
  if (measuredExtraHeight === null) {            // measure one real card, then refine all estimates
    const card = grid.firstElementChild;
    measuredExtraHeight = card.offsetHeight - card.offsetWidth * POSTER_HEIGHT_PER_WIDTH;
    updateEstimates();
  }
}

export function renderList() {
  const visibleItems = filterItems(getItems(), view);
  countElement.textContent = view.year ? '' : pluralize(visibleItems.length, 'title');   // total only for "All years"

  sectionObserver.disconnect();
  stopObservingPosters();
  pendingItems.clear();
  itemsByYearLabel.clear();
  measuredExtraHeight = null;
  listElement.textContent = '';
  if (!visibleItems.length) {
    listElement.innerHTML = '<p class="muted">Nothing found.</p>';
    return;
  }

  const width = listElement.clientWidth;
  const sections = document.createDocumentFragment();
  const grids = [];
  for (const group of groupByYear(visibleItems, view.sort === 'asc' ? 1 : -1)) {
    const { section, grid } = createYearSection(group, width);
    sections.append(section);
    grids.push(grid);
  }
  listElement.append(sections);

  let filledCards = 0;
  for (const grid of grids) {
    if (filledCards < FIRST_SCREEN_CARDS) { filledCards += pendingItems.get(grid).length; fillSection(grid); }
    else sectionObserver.observe(grid);
  }
}

// One click listener for the whole list: card buttons (remove, edit poster, progress) and the year screenshot button.
export function initList() {
  listElement.addEventListener('click', event => {
    const button = event.target.closest('[data-action]');
    if (!button) return;
    if (button.dataset.action === 'year-screenshot') { saveYearPicture(button); return; }   // must run inside this click (save window)
    const card = button.closest('.card');
    const item = card && getItem(card.dataset.id);
    if (!item) return;
    switch (button.dataset.action) {
      case 'remove': removeTitleWithConfirmation(item); break;
      case 'edit-poster': openPosterDialog(item, card); break;
      case 'progress': openProgressDialog(item, button); break;
    }
  });
  // Double-click on a name copies it (the page is served over localhost/HTTPS, where the clipboard API works).
  listElement.addEventListener('dblclick', async event => {
    const titleElement = event.target.closest('.card__title');
    const item = titleElement && getItem(titleElement.closest('.card')?.dataset.id);
    if (!item) return;
    getSelection()?.removeAllRanges();                       // the double-click would otherwise leave one word highlighted
    try {
      await navigator.clipboard.writeText(item.title);
      showToast(`Copied: ${item.title}`);
    } catch (error) {
      console.error('Copy failed', error);
      showToast('Could not copy the name.');
    }
  });
  // A resized window changes the number of columns, so the estimates of empty sections change too.
  window.addEventListener('resize', debounce(updateEstimates, 150));
}
