import { find } from "./dom.js";
import { wrapIndex } from "./format.js";

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

/**
 * aria-controls is nodig voor schermlezers en wijst ook hier het paneel of venster aan, zodat er één bron is.
 * @type {(element: Element) => HTMLElement}
 */
const controlledBy = (element) => find(document, `#${element.getAttribute("aria-controls")}`);

/**
 * Volgt het toetsenbordpatroon van WAI-ARIA voor tabs: alleen de gekozen tab zit in de tabvolgorde, de rest
 * bereik je met de pijltjes.
 * @param {HTMLElement} tablist
 */
function initTabs(tablist) {
  /** @type {HTMLElement[]} */
  const tabs = [.../** @type {NodeListOf<HTMLElement>} */ (tablist.querySelectorAll('[role="tab"]'))];

  const scrollBehavior = () => (reducedMotion.matches ? "auto" : "smooth");

  /** @type {(tab: HTMLElement) => void} */
  const bringIntoRow = (tab) => {
    if (tablist.scrollWidth <= tablist.clientWidth) return;
    const padding = parseFloat(getComputedStyle(tablist).scrollPaddingInlineStart) || 0;
    const start = tab.offsetLeft - padding;
    const end = tab.offsetLeft + tab.offsetWidth + padding - tablist.clientWidth;
    if (tablist.scrollLeft > start) tablist.scrollTo({ left: start, behavior: scrollBehavior() });
    else if (tablist.scrollLeft < end) tablist.scrollTo({ left: end, behavior: scrollBehavior() });
  };

  /** @type {(tab: HTMLElement) => void} */
  const activate = (tab) => {
    for (const other of tabs) {
      const isActive = other === tab;
      other.setAttribute("aria-selected", String(isActive));
      other.tabIndex = isActive ? 0 : -1;
      controlledBy(other).hidden = !isActive;
    }
  };

  /** @type {(tab: HTMLElement, options?: { focus?: boolean }) => void} */
  const select = (tab, { focus = false } = {}) => {
    activate(tab);
    // preventScroll, omdat bringIntoRow de kaart zelf netjes in de rij schuift.
    if (focus) tab.focus({ preventScroll: true });
    bringIntoRow(tab);
  };

  /** @type {(tab: HTMLElement) => void} */
  const revealPanel = (tab) => {
    const panel = controlledBy(tab);
    const { top, bottom } = panel.getBoundingClientRect();
    if (top < 0 || bottom > window.innerHeight) {
      panel.scrollIntoView({ block: "nearest", behavior: scrollBehavior() });
    }
  };

  // De HTML verbergt geen panelen, zodat ze zonder JavaScript allemaal te zien zijn. De CSS toont tot hier alleen het eerste.
  activate(tabs[0]);
  controlledBy(tabs[0]).parentElement?.setAttribute("data-tabs-ready", "");

  tablist.addEventListener("click", (event) => {
    /** @type {HTMLElement | null} */
    const tab = /** @type {Element} */ (event.target).closest('[role="tab"]');
    if (!tab) return;
    select(tab);
    revealPanel(tab);
  });

  tablist.addEventListener("keydown", (event) => {
    const index = tabs.findIndex((tab) => tab === document.activeElement);
    if (index === -1) return;
    const following = tabs[wrapIndex(index + 1, tabs.length)];
    const previous = tabs[wrapIndex(index - 1, tabs.length)];
    /** @type {Record<string, HTMLElement>} */
    const targets = {
      ArrowRight: following,
      ArrowDown: following,
      ArrowLeft: previous,
      ArrowUp: previous,
      Home: tabs[0],
      End: tabs[tabs.length - 1],
    };
    const next = targets[event.key];
    if (!next) return;
    event.preventDefault();
    select(next, { focus: true });
  });
}

/**
 * Gebruikt het dialog-element, omdat de browser dan zelf focus en Escape regelt.
 */
function initModals() {
  /** @type {HTMLElement | null} */
  let opener = null;

  document.addEventListener("click", (event) => {
    const target = /** @type {Element} */ (event.target);
    /** @type {HTMLElement | null} */
    const openButton = target.closest("[data-modal-open]");
    if (openButton) {
      const dialog = /** @type {HTMLDialogElement} */ (controlledBy(openButton));
      opener = openButton;
      dialog.showModal();
      // Anders opent het venster op de plek waar je het de vorige keer achterliet.
      dialog.scrollTop = 0;
      // Hier en niet met data-goatcounter-click: dat telt ook een rechtsklik, en dan opent er niets.
      window.goatcounter?.count?.({ path: `project-${dialog.id.replace(/^modal-/, "")}`, event: true });
      return;
    }

    if (target.closest("[data-modal-close]")) {
      target.closest("dialog")?.close();
      return;
    }

    // Een klik op de achtergrond komt bij het dialog-element zelf aan. De inhoud vult het hele venster.
    if (target instanceof HTMLDialogElement && target.open) {
      target.close();
    }
  });

  for (const dialog of document.querySelectorAll("dialog.modal")) {
    dialog.addEventListener("close", () => {
      opener?.focus();
      opener = null;
    });
  }
}

/**
 * Zet de projectkaarten en vensters aan. Het venster werkt los van de tabs.
 */
export function initProjects() {
  /** @type {HTMLElement | null} */
  const tablist = document.querySelector("[data-project-tabs]");
  if (tablist) initTabs(tablist);
  initModals();
}
