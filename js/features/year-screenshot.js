// "Screenshot" of one year: draws every title of that year (poster + name) on a canvas and saves it as a PNG.
// It is drawn from the data, not captured from the page, so it is always complete and sharp even when
// most cards of the year are not on screen yet.
import { hasPosterImage } from '../domain/poster.js';
import { centeredCropRect, loadImageForCanvas, smallPosterUrl } from '../utils/images.js';
import { askSaveTarget, writeToTarget } from '../utils/save-file.js';

const FONT_FAMILY = 'Vazirmatn, Tahoma, system-ui, sans-serif';
const COLORS = { background: '#0f0f12', placeholder: '#22222b', placeholderText: '#8b8b99', title: '#ececf1', muted: '#8b8b99', rule: '#2a2a33' };

const MAX_COLUMNS = 8;                    // same as the site
const MIN_COLUMNS = 4;                    // keeps the header readable for years with only a few titles
const POSTER_WIDTH_STEPS = [300, 240, 180, 140];   // largest first; a big year falls back to smaller posters
const POSTER_ASPECT_RATIO = 2 / 3;
const MAX_CANVAS_HEIGHT = 16000;          // far below the browsers' limit (32767), keeps memory reasonable
const MAX_PARALLEL_IMAGE_LOADS = 10;
const REFERENCE_POSTER_WIDTH = 300;       // sizes below are for this width and scaled for smaller posters

// ---- layout ----
function chooseLayout(count) {
  const columns = Math.min(MAX_COLUMNS, Math.max(MIN_COLUMNS, count));
  const rows = Math.ceil(count / columns);
  for (const posterWidth of POSTER_WIDTH_STEPS) {
    const layout = buildLayout(columns, rows, posterWidth);
    if (layout.height <= MAX_CANVAS_HEIGHT || posterWidth === POSTER_WIDTH_STEPS.at(-1)) return layout;
  }
}

function buildLayout(columns, rows, posterWidth) {
  const scale = posterWidth / REFERENCE_POSTER_WIDTH;
  const posterHeight = Math.round(posterWidth / POSTER_ASPECT_RATIO);
  const margin = Math.round(48 * scale);
  const columnGap = Math.round(20 * scale);
  const rowGap = Math.round(26 * scale);
  const captionHeight = Math.round(44 * scale);
  const headerHeight = Math.round(150 * scale);
  return {
    scale, columns, posterWidth, posterHeight, margin, columnGap, rowGap, captionHeight, headerHeight,
    width: margin * 2 + columns * posterWidth + (columns - 1) * columnGap,
    height: margin * 2 + headerHeight + rows * (posterHeight + captionHeight) + (rows - 1) * rowGap
  };
}

// ---- text helpers ----
function fitText(context, text, maxWidth) {
  if (context.measureText(text).width <= maxWidth) return text;
  let end = text.length;
  while (end > 1 && context.measureText(text.slice(0, end) + '…').width > maxWidth) end--;
  return text.slice(0, end).trimEnd() + '…';
}

function wrapLines(context, text, maxWidth, maxLines) {
  const lines = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    const candidate = line ? `${line} ${word}` : word;
    if (line && context.measureText(candidate).width > maxWidth) { lines.push(line); line = word; }
    else line = candidate;
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) { lines.length = maxLines; lines[maxLines - 1] = fitText(context, lines[maxLines - 1] + '…', maxWidth); }
  return lines.map(entry => fitText(context, entry, maxWidth));
}

// ---- drawing ----
function drawHeader(context, layout, label, count) {
  const { scale, margin } = layout;
  const baseline = margin + Math.round(86 * scale);
  context.textBaseline = 'alphabetic';
  context.textAlign = 'left';
  context.fillStyle = COLORS.title;
  context.font = `700 ${Math.round(88 * scale)}px ${FONT_FAMILY}`;
  context.fillText(String(label), margin, baseline);
  context.fillStyle = COLORS.muted;
  context.font = `400 ${Math.round(28 * scale)}px ${FONT_FAMILY}`;
  context.textAlign = 'right';
  context.fillText(`${count} ${count === 1 ? 'title' : 'titles'}`, layout.width - margin, baseline);
  context.fillStyle = COLORS.rule;
  context.fillRect(margin, margin + layout.headerHeight - Math.round(22 * scale), layout.width - margin * 2, Math.max(1, Math.round(2 * scale)));
}

function drawPoster(context, layout, x, y, item, image) {
  const { posterWidth, posterHeight, scale } = layout;
  context.save();
  context.beginPath();
  context.roundRect(x, y, posterWidth, posterHeight, Math.round(12 * scale));
  context.clip();
  if (image) {
    const crop = centeredCropRect(image.naturalWidth, image.naturalHeight);
    context.drawImage(image, crop.x, crop.y, crop.width, crop.height, x, y, posterWidth, posterHeight);
  } else {
    context.fillStyle = COLORS.placeholder;
    context.fillRect(x, y, posterWidth, posterHeight);
    context.fillStyle = COLORS.placeholderText;
    context.font = `600 ${Math.round(24 * scale)}px ${FONT_FAMILY}`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    const lineHeight = Math.round(32 * scale);
    const lines = wrapLines(context, item.title, posterWidth - Math.round(32 * scale), 5);
    lines.forEach((line, index) => context.fillText(line, x + posterWidth / 2, y + posterHeight / 2 + (index - (lines.length - 1) / 2) * lineHeight));
  }
  context.restore();
}

function drawCaption(context, layout, x, y, item) {
  context.fillStyle = COLORS.title;
  context.font = `600 ${Math.round(22 * layout.scale)}px ${FONT_FAMILY}`;
  context.textAlign = 'left';
  context.textBaseline = 'top';
  context.fillText(fitText(context, item.title, layout.posterWidth), x, y + Math.round(12 * layout.scale));
}

// ---- poster loading (a few at a time, so a big year does not open hundreds of connections at once) ----
async function loadPosterImage(item) {
  if (!hasPosterImage(item)) return null;
  const smallUrl = smallPosterUrl(item.poster);
  return (await loadImageForCanvas(smallUrl)) ?? (smallUrl !== item.poster ? loadImageForCanvas(item.poster) : null);
}

async function loadAllPosters(items, onProgress) {
  const images = new Array(items.length).fill(null);
  let nextIndex = 0;
  let finished = 0;
  async function worker() {
    while (nextIndex < items.length) {
      const index = nextIndex++;
      images[index] = await loadPosterImage(items[index]);
      onProgress(++finished, items.length);
    }
  }
  await Promise.all(Array.from({ length: Math.min(MAX_PARALLEL_IMAGE_LOADS, items.length) }, worker));
  return images;
}

// Draws the sheet. Returns the PNG and how many posters could not be loaded (those show the title instead).
export async function renderYearSheet(label, items, onProgress = () => {}) {
  const layout = chooseLayout(items.length);
  const images = await loadAllPosters(items, onProgress);
  await document.fonts.ready;

  const canvas = document.createElement('canvas');
  canvas.width = layout.width;
  canvas.height = layout.height;
  const context = canvas.getContext('2d');
  context.fillStyle = COLORS.background;
  context.fillRect(0, 0, layout.width, layout.height);
  drawHeader(context, layout, label, items.length);

  const gridTop = layout.margin + layout.headerHeight;
  items.forEach((item, index) => {
    const x = layout.margin + (index % layout.columns) * (layout.posterWidth + layout.columnGap);
    const y = gridTop + Math.floor(index / layout.columns) * (layout.posterHeight + layout.captionHeight + layout.rowGap);
    drawPoster(context, layout, x, y, item, images[index]);
    drawCaption(context, layout, x, y + layout.posterHeight, item);
  });

  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('canvas-export-failed');
  const missingPosters = items.filter((item, index) => hasPosterImage(item) && !images[index]).length;
  return { blob, missingPosters };
}

// Asks where to save, draws the sheet, writes the file.
// Resolves to { saved: false } when the user cancels, otherwise { saved: true, missingPosters, usedDownload }.
export async function saveYearScreenshot({ label, items, fileName, onProgress }) {
  // The save window must open first: it needs the user's click, which expires while the posters load.
  const target = await askSaveTarget({ suggestedName: fileName, mimeType: 'image/png', extension: '.png', description: 'PNG image' });
  if (!target) return { saved: false };
  const { blob, missingPosters } = await renderYearSheet(label, items, onProgress);
  await writeToTarget(target, blob);
  return { saved: true, missingPosters, usedDownload: target.kind === 'download' };
}
