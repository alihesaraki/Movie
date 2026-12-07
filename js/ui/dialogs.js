// Replacements for the browser's confirm() and alert(): a confirm dialog and a small toast.
import { $ } from '../core/dom.js';

const confirmDialog = $('#confirmDialog');
const confirmTitle = $('#confirmTitle');
const confirmText = $('#confirmText');
const confirmOk = $('#confirmOkButton');
const toastElement = $('#toast');

const TOAST_DURATION_MS = 2600;

// Resolves true if the user confirms.
export function askConfirm({ title, text = '', confirmLabel = 'Confirm', danger = false }) {
  return new Promise(resolve => {
    confirmTitle.textContent = title;
    confirmText.textContent = text;
    confirmOk.textContent = confirmLabel;
    confirmOk.classList.toggle('is-danger', danger);
    confirmDialog.returnValue = '';
    confirmDialog.addEventListener('close', () => resolve(confirmDialog.returnValue === 'ok'), { once: true });
    confirmDialog.showModal();
  });
}

// Small message at the bottom (a popover, so it also shows above open dialogs).
let toastTimer;
export function showToast(message) {
  toastElement.textContent = message;
  try { if (!toastElement.matches(':popover-open')) toastElement.showPopover(); } catch { /* popover not supported */ }
  toastElement.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastElement.classList.remove('is-visible');
    try { toastElement.hidePopover(); } catch { /* already hidden */ }
  }, TOAST_DURATION_MS);
}
