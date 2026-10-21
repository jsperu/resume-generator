/**
 * Thèmes du CV : ils ne changent que la typographie, les titres et la densité.
 * La mise en page reste une colonne (ordre de lecture ATS).
 */
const THEMES = ['classique', 'moderne', 'serif', 'compact', 'fil'];
const DEFAULT_THEME = 'classique';

function safeTheme(value) {
  return typeof value === 'string' && THEMES.includes(value) ? value : DEFAULT_THEME;
}

module.exports = { THEMES, DEFAULT_THEME, safeTheme };
