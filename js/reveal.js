// Uitgeprobeerd: met meer stappen moet het laatste element te lang wachten.
const MAX_STAGGER = 5;

/**
 * Toont een groep in één keer, zodat kaarten naast elkaar na elkaar verschijnen en geen enkele achterblijft.
 * @type {(element: Element) => HTMLElement[]}
 */
const revealSiblings = (element) => {
  const siblings = /** @type {HTMLElement[]} */ ([...(element.parentElement?.children ?? [])]);
  const group = siblings.filter((child) => child.hasAttribute("data-reveal"));
  group.forEach((item, index) => {
    if (item.classList.contains("is-visible")) return;
    item.style.setProperty("--reveal-index", String(Math.min(index, MAX_STAGGER)));
    item.classList.add("is-visible");
  });
  return group;
};

/**
 * Laat onderdelen verschijnen bij het scrollen. Alleen de class reveal-ready verbergt ze, dus zonder JavaScript
 * is alles gewoon zichtbaar.
 */
export function initReveal() {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reducedMotion || !("IntersectionObserver" in window)) return;

  const items = [...document.querySelectorAll("[data-reveal]")];
  const pending = items.filter((item) => {
    // Wat al in beeld staat doet niet mee, anders zou het eerst verdwijnen.
    if (item.getBoundingClientRect().top < window.innerHeight) {
      item.removeAttribute("data-reveal");
      return false;
    }
    return true;
  });

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        for (const item of revealSiblings(entry.target)) observer.unobserve(item);
      }
    },
    { rootMargin: "0px 0px -10% 0px" },
  );

  pending.forEach((item) => observer.observe(item));
  document.documentElement.classList.add("reveal-ready");
}
