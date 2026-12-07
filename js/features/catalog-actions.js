// Adding and removing titles (with confirmation).
import { addItem, getItems } from '../store/items-store.js';
import { deleteTitle } from './sync.js';
import { isAuthError } from '../services/supabase.js';
import { askConfirm, showToast } from '../ui/dialogs.js';
import { titleWithYear } from '../utils/text.js';

const typeLabel = item => (item.type === 'movie' ? 'Movie' : 'Show');

// Asks first, then adds. Returns true if the title was added.
export async function addTitleWithConfirmation(item) {
  if (item.imdb && getItems().some(existing => existing.imdb === item.imdb)) {
    showToast('Already in your list.');
    return false;
  }
  const confirmed = await askConfirm({ title: 'Add this title?', text: `“${titleWithYear(item)}” · ${typeLabel(item)}`, confirmLabel: 'Add' });
  if (!confirmed) return false;
  addItem(item);
  showToast('Added.');
  return true;
}

// Asks first, then deletes the title from the database and the local list.
export async function removeTitleWithConfirmation(item) {
  const confirmed = await askConfirm({ title: 'Remove this title?', text: `“${titleWithYear(item)}” will be deleted.`, confirmLabel: 'Remove', danger: true });
  if (!confirmed) return;
  try {
    await deleteTitle(item.id);
  } catch (error) {
    if (!isAuthError(error)) showToast('Could not remove. Check your connection.');
  }
}
