// A Persian keyboard layout is converted to the English key on the same physical key,
// so searching works without switching the keyboard language.
const PERSIAN_LETTERS = 'ضصثقفغعهخحجچشسیبلاتنمکگظطزرذدپو';
const ENGLISH_KEYS = "qwertyuiop[]asdfghjkl;'zxcvbnm,";

const keyMap = new Map([...PERSIAN_LETTERS].map((letter, i) => [letter, ENGLISH_KEYS[i]]));
keyMap.set('ي', 'd');   // Arabic yeh
keyMap.set('ك', ';');   // Arabic kaf

const PERSIAN_DIGIT_ZERO = 0x06F0;
const ARABIC_DIGIT_ZERO = 0x0660;

export function persianToEnglish(text) {
  return text.replace(/[\u0600-\u06FF]/g, char => {
    if (keyMap.has(char)) return keyMap.get(char);
    const code = char.charCodeAt(0);
    if (code >= PERSIAN_DIGIT_ZERO && code <= PERSIAN_DIGIT_ZERO + 9) return String(code - PERSIAN_DIGIT_ZERO);
    if (code >= ARABIC_DIGIT_ZERO && code <= ARABIC_DIGIT_ZERO + 9) return String(code - ARABIC_DIGIT_ZERO);
    return char;
  });
}

// Rewrites the field's text in English (keeping the caret) and returns the new text.
export function convertInputToEnglish(input) {
  const original = input.value;
  const converted = persianToEnglish(original);
  if (original !== converted) {
    const { selectionStart, selectionEnd } = input;
    input.value = converted;
    try { input.setSelectionRange(selectionStart, selectionEnd); } catch { /* not supported by this input type */ }
  }
  return converted;
}
