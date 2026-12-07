// Poster states of a title: a URL / data URL, 'none' (OMDb has no poster) or empty (not looked up yet).
export const POSTER_NOT_FOUND = 'none';

export const hasPosterImage = item => Boolean(item.poster) && item.poster !== POSTER_NOT_FOUND;
export const needsPosterLookup = item => !item.poster;
