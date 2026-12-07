// What the user currently sees: the values of the top bar controls.
// Written by toolbar.js, read by list.js and card.js.
export const view = {
  type: 'all',        // 'all' | 'movie' | 'show'
  query: '',          // trimmed, lower-case search text
  year: 0,            // 0 = all years
  sort: 'desc',       // 'desc' = newest first, 'asc' = oldest first
  progress: ''        // progress filter (shows only), '' = any
};
