/**
 * Zoekt een element dat er moet zijn. Ontbreekt het, dan zegt de fout meteen welk element.
 * @param {ParentNode} root
 * @param {string} selector
 * @returns {HTMLElement}
 */
export const find = (root, selector) => {
  const element = root.querySelector(selector);
  if (!(element instanceof HTMLElement)) throw new Error(`Element "${selector}" ontbreekt in de HTML`);
  return element;
};
