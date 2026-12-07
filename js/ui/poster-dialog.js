// Dialog to set a poster manually: an image URL or an uploaded image.
import { $ } from '../core/dom.js';
import { markDirty } from '../store/items-store.js';
import { allowPosterRetry, requestPosterLookup } from '../features/posters.js';
import { hasPosterImage } from '../domain/poster.js';
import { shrinkImage } from '../utils/images.js';
import { titleWithYear } from '../utils/text.js';
import { paintPoster } from './card.js';

const VALID_POSTER_SOURCE = /^(https?:\/\/|data:image\/)/i;

const dialog = $('#posterDialog');
const titleElement = $('#posterTitle');
const previewBox = $('#posterPreview');
const urlInput = $('#posterUrlInput');
const fileInput = $('#posterFileInput');
const errorElement = $('#posterError');

let currentItem = null;
let currentCard = null;
let pendingPoster = '';   // URL or data URL waiting to be saved

function showPreview() {
  previewBox.textContent = '';
  if (!pendingPoster) { previewBox.textContent = 'No poster'; return; }
  const image = new Image();
  image.referrerPolicy = 'no-referrer';
  image.onerror = () => { image.remove(); previewBox.textContent = 'Cannot load this image'; };
  image.src = pendingPoster;
  previewBox.append(image);
}

export function openPosterDialog(item, card) {
  currentItem = item;
  currentCard = card;
  pendingPoster = hasPosterImage(item) ? item.poster : '';
  titleElement.textContent = titleWithYear(item);
  urlInput.value = pendingPoster.startsWith('data:') ? '' : pendingPoster;
  errorElement.textContent = '';
  showPreview();
  dialog.showModal();
}

function savePoster() {
  if (!pendingPoster) { errorElement.textContent = 'Enter an image URL or choose an image.'; return; }
  if (!VALID_POSTER_SOURCE.test(pendingPoster)) { errorElement.textContent = 'The URL must start with http:// or https://'; return; }
  currentItem.poster = pendingPoster;
  markDirty(currentItem);
  paintPoster(currentCard, currentItem);
  dialog.close();
}

// Forgets the stored poster and lets OMDb look it up again.
function resetPosterToAuto() {
  const item = currentItem, card = currentCard;
  item.poster = null;
  allowPosterRetry(item);
  markDirty(item);
  paintPoster(card, item);
  requestPosterLookup(item)?.then(found => { if (found) paintPoster(card, item); });
  dialog.close();
}

export function initPosterDialog() {
  urlInput.addEventListener('input', () => {
    pendingPoster = urlInput.value.trim();
    errorElement.textContent = '';
    showPreview();
  });
  $('#posterPickButton').addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', async event => {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    try {
      pendingPoster = await shrinkImage(file);
      urlInput.value = '';
      errorElement.textContent = '';
      showPreview();
    } catch { errorElement.textContent = 'Could not read that image.'; }
  });
  $('#posterSaveButton').addEventListener('click', savePoster);
  $('#posterResetButton').addEventListener('click', resetPosterToAuto);
  $('#posterCloseButton').addEventListener('click', () => dialog.close());
}
