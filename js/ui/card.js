// One poster card: built from the <template> in index.html, painted from the item.
// Clicks are handled once for the whole list (see list.js), so cards carry no listeners.
import { $ } from '../core/dom.js';
import { getItem } from '../store/items-store.js';
import { requestPosterLookup } from '../features/posters.js';
import { POSTER_NOT_FOUND, hasPosterImage, needsPosterLookup } from '../domain/poster.js';
import { describeProgress } from '../domain/progress.js';
import { smallPosterUrl } from '../utils/images.js';
import { view } from './view-state.js';

const cardTemplate = $('#cardTemplate');
const POSTER_LOOKUP_MARGIN = '600px';   // start the OMDb lookup this far before a card scrolls into view

// Looks up missing posters only for cards that are about to scroll into view.
const posterObserver = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    const card = entry.target;
    posterObserver.unobserve(card);
    const item = getItem(card.dataset.id);
    if (item && needsPosterLookup(item)) {
      requestPosterLookup(item)?.then(found => { if (found) paintPoster(card, item); });
    }
  }
}, { rootMargin: POSTER_LOOKUP_MARGIN });

// Call before the list is cleared so removed cards are not observed any more.
export const stopObservingPosters = () => posterObserver.disconnect();

function linkOf(item) {
  if (item.imdb) return `https://www.imdb.com/title/${item.imdb}/`;
  if (item.tmdb) return `https://www.themoviedb.org/${item.type === 'movie' ? 'movie' : 'tv'}/${item.tmdb}`;
  return 'https://www.google.com/search?q=' + encodeURIComponent(item.title + ' ' + (item.year || ''));
}

function showPoster(box, item) {
  box.textContent = '';
  if (!hasPosterImage(item)) {
    box.textContent = item.poster === POSTER_NOT_FOUND ? item.title : '…';
    return;
  }
  const image = new Image();
  let triedFullSize = false;
  image.alt = item.title;
  image.decoding = 'async';
  image.loading = 'lazy';                 // the browser downloads the image only near the viewport
  image.referrerPolicy = 'no-referrer';
  image.onerror = () => {
    if (!triedFullSize) { triedFullSize = true; image.src = item.poster; }   // fall back to the full-size URL
    else { image.remove(); box.textContent = item.title; }
  };
  image.src = smallPosterUrl(item.poster);
  box.append(image);
}

// Updates the poster of one card.
export function paintPoster(card, item) {
  showPoster(card.querySelector('.card__poster'), item);
  card.querySelector('.card__add-poster').hidden = item.poster !== POSTER_NOT_FOUND;   // offer a manual poster only when none was found
}

export function paintProgressButton(button, item) {
  const { label, variant } = describeProgress(item);
  button.textContent = label;
  button.className = 'progress-btn progress-btn--' + variant;
}

function createProgressButton(item) {
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.action = 'progress';
  button.title = 'Set watch progress';
  paintProgressButton(button, item);
  return button;
}

export function createCard(item) {
  const card = cardTemplate.content.firstElementChild.cloneNode(true);
  card.dataset.id = item.id;
  card.querySelector('.card__link').href = linkOf(item);
  card.querySelector('.card__title').textContent = item.title;
  card.querySelector('.card__title').title = item.title;
  card.querySelector('.card__year').textContent = item.year || '—';
  card.querySelector('.card__badge').textContent = item.type === 'movie' ? 'Movie' : 'Show';
  if (item.type === 'show' && view.type === 'show') card.append(createProgressButton(item));   // progress is shown only in the Shows view
  paintPoster(card, item);
  if (needsPosterLookup(item)) posterObserver.observe(card);
  return card;
}
