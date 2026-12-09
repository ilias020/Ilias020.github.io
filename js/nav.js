import { find } from "./dom.js";

const NONE = -1;

/**
 * Houdt de indicator in het menu gelijk met de sectie in beeld. IntersectionObserver hoeft daarvoor niet bij
 * elke scroll posities te meten.
 * @param {HTMLElement} nav
 */
function initIndicator(nav) {
  const pill = find(nav, ".segmented");
  const indicator = find(pill, ".segmented__indicator");
  /** @type {HTMLAnchorElement[]} */
  const links = [...nav.querySelectorAll('a[href^="#"]')].filter((link) => link instanceof HTMLAnchorElement);

  /** @type {{ element: Element, index: number }[]} */
  const sections = [];
  links.forEach((link, index) => {
    const targets = [link.getAttribute("href") ?? "", ...(link.dataset.navAlso ?? "").split(" ")].filter(Boolean);
    for (const selector of targets) {
      const element = document.querySelector(selector);
      if (element) sections.push({ element, index });
    }
  });
  const contact = sections.find(({ element }) => element.tagName === "FOOTER");

  let current = NONE;
  let locked = false;

  /** @type {(index: number) => void} */
  const setActive = (index) => {
    if (index === current) return;
    if (current === NONE) {
      // De eerste keer verschijnt de indicator meteen op zijn plek, in plaats van er vanaf links naartoe te schuiven.
      indicator.style.transition = "none";
      pill.style.setProperty("--segmented-active", String(Math.max(index, 0)));
      // Dwingt de browser om de nieuwe plek te verwerken voordat de animatie weer aangaat.
      indicator.getBoundingClientRect();
      indicator.style.transition = "";
    } else if (index !== NONE) {
      pill.style.setProperty("--segmented-active", String(index));
    }
    pill.dataset.active = index === NONE ? "none" : String(index);
    links.forEach((link, i) => {
      if (i === index) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    });
    current = index;
  };

  /** @type {Set<Element>} */
  const intersecting = new Set();
  let footerRatio = 0;

  const resolve = () => {
    // Onderaan de pagina komt de footer soms niet tot de middellijn, dus telt hoeveel ervan in beeld is.
    if (contact && footerRatio >= 0.5) return contact.index;
    const visible = sections.filter(({ element }) => intersecting.has(element));
    return visible.length ? visible[visible.length - 1].index : NONE;
  };

  const update = () => {
    if (!locked) setActive(resolve());
  };

  const middleLine = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) intersecting.add(entry.target);
        else intersecting.delete(entry.target);
      }
      update();
    },
    { rootMargin: "-40% 0px -55% 0px" },
  );
  sections.forEach(({ element }) => middleLine.observe(element));

  if (contact) {
    new IntersectionObserver(
      ([entry]) => {
        footerRatio = entry.intersectionRatio;
        update();
      },
      { threshold: [0, 0.25, 0.5, 0.75, 1] },
    ).observe(contact.element);
  }

  /** @type {number | undefined} */
  let unlockTimer;
  const unlock = () => {
    clearTimeout(unlockTimer);
    locked = false;
    update();
  };

  links.forEach((link, index) => {
    link.addEventListener("click", () => {
      setActive(index);
      // Anders springt de indicator tijdens het scrollen langs alle secties ertussen.
      locked = true;
      clearTimeout(unlockTimer);
      // Niet elke browser kent scrollend, en zonder scrollen komt dat signaal niet.
      unlockTimer = setTimeout(unlock, 1200);
    });
  });

  if ("onscrollend" in window) {
    window.addEventListener("scrollend", () => {
      if (locked) unlock();
    });
  }
}

/**
 * Toont een lijn onder de header zodra je scrolt. De meeste browsers doen dat met alleen CSS.
 * @param {HTMLElement} header
 */
function createDivider(header) {
  if (CSS.supports("animation-timeline: scroll()")) return () => {};
  return () => header.classList.toggle("is-scrolled", window.scrollY > 8);
}

/**
 * Op smalle schermen neemt de header twee rijen in. Hij schuift weg bij naar beneden scrollen en
 * komt terug zodra je omhoog scrolt, bovenaan de pagina of als er iets in de header focus krijgt.
 * @param {HTMLElement} header
 */
function createAutoHide(header) {
  const compact = window.matchMedia("(max-width: 64rem)");
  const THRESHOLD = 6;
  let lastY = window.scrollY;

  const show = () => header.classList.remove("is-hidden");
  header.addEventListener("focusin", show);
  compact.addEventListener("change", show);

  // Wordt de pagina hoger of lager, bijvoorbeeld door een font dat later binnenkomt, dan verschuift de browser de
  // pagina zelf, zodat wat je ziet op zijn plek blijft (scroll anchoring). Die verschuiving is hoogstens zo groot als
  // de hoogteverandering en gaat dezelfde kant op. Echt scrollen is bijna altijd groter, en telt dan gewoon.
  const TOLERANCE = 2;
  let frameY = window.scrollY;
  let frameHeight = document.documentElement.scrollHeight;

  return () => {
    const y = window.scrollY;
    const height = document.documentElement.scrollHeight;
    const shift = y - frameY;
    const grown = height - frameHeight;
    frameY = y;
    frameHeight = height;
    // De verschuiving van de browser telt niet mee als scrollen.
    if (shift !== 0 && Math.sign(shift) === Math.sign(grown) && Math.abs(shift) <= Math.abs(grown) + TOLERANCE) lastY += shift;

    const delta = y - lastY;
    if (!compact.matches || y <= header.offsetHeight || header.contains(document.activeElement)) {
      show();
      lastY = y;
      return;
    }
    // Een kleine beweging van je vinger mag de header niet laten flikkeren.
    if (Math.abs(delta) < THRESHOLD) return;
    header.classList.toggle("is-hidden", delta > 0);
    lastY = y;
  };
}

/**
 * Eén scroll-listener voor beide onderdelen, hoogstens één keer per beeld, zodat scrollen soepel blijft.
 * @param {HTMLElement} header
 */
function initHeader(header) {
  const syncDivider = createDivider(header);
  const syncAutoHide = createAutoHide(header);
  let ticking = false;
  window.addEventListener(
    "scroll",
    () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        syncDivider();
        syncAutoHide();
      });
    },
    { passive: true },
  );
  syncDivider();
}

/**
 * Zet het menu en de header aan. Ze werken los van elkaar, dus zonder de een werkt de ander nog.
 */
export function initNav() {
  /** @type {HTMLElement | null} */
  const nav = document.querySelector("[data-site-nav]");
  /** @type {HTMLElement | null} */
  const header = document.querySelector("[data-site-header]");
  if (nav) initIndicator(nav);
  if (header) initHeader(header);
}
