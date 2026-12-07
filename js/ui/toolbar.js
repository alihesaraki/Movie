// Top bar controls: search, type switch, year, progress filter and sort order.
import { $, $$ } from '../core/dom.js';
import { listYears } from '../domain/catalog.js';
import { convertInputToEnglish } from '../utils/persian-keyboard.js';
import { debounce } from '../utils/timing.js';
import { view } from './view-state.js';

const SEARCH_DELAY_MS = 120;

const searchInput = $('#searchInput');
const typeButtons = $$('[data-type]');
const yearSelect = $('#yearSelect');
const progressSelect = $('#progressSelect');
const sortSelect = $('#sortSelect');

let yearOptionsKey = '';

// Keeps the year list in sync with the titles (rebuilt only when the set of years changes).
export function refreshYearOptions(items) {
  const years = listYears(items);
  const key = years.join(',');
  if (key === yearOptionsKey) return;
  yearOptionsKey = key;
  const selected = yearSelect.value;
  yearSelect.innerHTML = '<option value="">All years</option>' + years.map(year => `<option value="${year}">${year}</option>`).join('');
  yearSelect.value = years.map(String).includes(selected) ? selected : '';
  view.year = Number(yearSelect.value) || 0;
}

// onViewChange runs whenever the user changes a control and the list must be redrawn.
export function initToolbar(onViewChange) {
  const redrawSoon = debounce(onViewChange, SEARCH_DELAY_MS);

  searchInput.addEventListener('input', () => {
    view.query = convertInputToEnglish(searchInput).trim().toLowerCase();
    redrawSoon();
  });

  yearSelect.addEventListener('change', () => { view.year = Number(yearSelect.value) || 0; onViewChange(); });
  sortSelect.addEventListener('change', () => { view.sort = sortSelect.value; onViewChange(); });
  progressSelect.addEventListener('change', () => { view.progress = progressSelect.value; onViewChange(); });

  typeButtons.forEach(button => button.addEventListener('click', () => {
    view.type = button.dataset.type;
    typeButtons.forEach(other => other.classList.toggle('is-active', other === button));
    progressSelect.hidden = view.type !== 'show';          // the progress filter exists only in the Shows view
    if (view.type !== 'show') { progressSelect.value = ''; view.progress = ''; }
    onViewChange();
  }));
}
