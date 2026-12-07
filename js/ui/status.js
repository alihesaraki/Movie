// Short status text in the top bar ("Syncing…", "✓ Synced", errors).
import { $ } from '../core/dom.js';

const statusElement = $('#statusText');

export const setStatus = text => { statusElement.textContent = text; };
