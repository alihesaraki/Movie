// "Add" dialog: live OMDb search and a manual form.
import { $ } from '../core/dom.js';
import { addTitleWithConfirmation } from '../features/catalog-actions.js';
import { hasOmdbKey, searchTitles } from '../services/omdb.js';
import { convertInputToEnglish } from '../utils/persian-keyboard.js';
import { smallPosterUrl } from '../utils/images.js';
import { debounce } from '../utils/timing.js';

const SEARCH_DELAY_MS = 400;

const dialog = $('#addDialog');
const searchInput = $('#omdbSearchInput');
const resultsBox = $('#searchResults');
const manualForm = $('#manualForm');

let latestSearchId = 0;   // ignores answers of older searches

async function addAndClose(item) {
  if (await addTitleWithConfirmation(item)) dialog.close();
}

function createResultRow(result) {
  const row = document.createElement('div');
  row.className = 'search-results__row';
  row.tabIndex = 0;
  row.setAttribute('role', 'button');
  const poster = document.createElement('img');
  poster.alt = '';
  if (result.poster !== 'none') poster.src = smallPosterUrl(result.poster);
  const label = document.createElement('span');
  label.textContent = `${result.title} (${result.year || '—'}) · ${result.type === 'movie' ? 'Movie' : 'TV'}`;
  row.append(poster, label);
  const choose = () => addAndClose({
    id: 'imdb-' + result.imdb, type: result.type, title: result.title,
    year: result.year, imdb: result.imdb, poster: result.poster
  });
  row.addEventListener('click', choose);
  row.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); choose(); }
  });
  return row;
}

async function runSearch() {
  const searchId = ++latestSearchId;
  const query = searchInput.value.trim();
  resultsBox.textContent = '';
  if (!query) return;
  if (!await hasOmdbKey()) {
    if (searchId === latestSearchId) resultsBox.textContent = 'No OMDb key is saved for this account. Sign out and sign in again with an OMDb key to enable search, or use the manual form below.';
    return;
  }
  try {
    const { results, message } = await searchTitles(query);
    if (searchId !== latestSearchId) return;
    resultsBox.append(...results.map(createResultRow));
    if (!results.length) resultsBox.textContent = message || 'No results.';
  } catch {
    if (searchId === latestSearchId) resultsBox.textContent = 'Could not reach OMDb.';
  }
}

export function initAddDialog() {
  $('#addButton').addEventListener('click', () => {
    searchInput.value = '';
    resultsBox.textContent = '';
    manualForm.reset();
    dialog.showModal();
  });
  $('#addCloseButton').addEventListener('click', () => dialog.close());

  const searchSoon = debounce(runSearch, SEARCH_DELAY_MS);
  searchInput.addEventListener('input', () => { convertInputToEnglish(searchInput); searchSoon(); });

  manualForm.addEventListener('submit', event => {
    event.preventDefault();
    const title = $('#manualTitle').value.trim();
    if (!title) return;
    const imdb = $('#manualImdb').value.trim() || null;
    addAndClose({
      id: imdb ? 'imdb-' + imdb : 'u' + Date.now(),
      type: $('#manualType').value, title,
      year: Number($('#manualYear').value) || null, imdb
    });
  });
}
