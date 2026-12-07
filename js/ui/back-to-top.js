// Back-to-top button. No scroll listener: an invisible sentinel covers the top of the page and
// the button is shown while the sentinel is out of view.
import { $ } from '../core/dom.js';

export function initBackToTop() {
  const button = $('#backToTop');
  new IntersectionObserver(([entry]) => {
    button.classList.toggle('is-visible', !entry.isIntersecting);
  }).observe($('#topSentinel'));
  button.addEventListener('click', () => window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }));
}
