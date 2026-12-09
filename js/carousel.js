import { find } from "./dom.js";
import { wrapIndex } from "./format.js";
import { SMALL_WIDTH } from "./travel-data.js";
import { localName, placeName, text } from "./travel-places.js";

/** @import { Name, Place } from "./travel-data.js" */

const SWIPE_THRESHOLD = 40;

/**
 * De carrousel met foto's. Via onChange weet de kaart welke stad in beeld is, zonder dat de carrousel de kaart kent.
 * @param {HTMLElement} root
 * @param {HTMLElement} dots
 * @param {{ onChange?: (city: Name) => void }} [options]
 */
export function createCarousel(root, dots, { onChange } = {}) {
  const viewport = find(root, "[data-carousel-viewport]");
  const counter = find(root, "[data-carousel-counter]");
  const city = find(root, "[data-carousel-city]");
  /** @type {Place | null} */
  let place = null;
  /** @type {HTMLImageElement[]} */
  let slides = [];
  let index = 0;

  /**
   * Laadt een foto pas als hij nodig is, want een land heeft er al snel vijf.
   * @type {(position: number) => void}
   */
  const load = (position) => {
    if (!place) return;
    const img = slides[wrapIndex(position, slides.length)];
    if (img.getAttribute("src")) return;
    const photo = place.photos[wrapIndex(position, slides.length)];
    // De foto vult het kader, dus een liggende foto wordt breder getekend dan het kader zelf.
    img.sizes = `${Math.ceil(Math.max(root.clientWidth, (root.clientHeight * photo.width) / photo.height))}px`;
    img.srcset = `${photo.srcSmall} ${SMALL_WIDTH}w, ${photo.src} ${photo.width}w`;
    img.src = photo.src;
  };

  /** @type {(position: number) => void} */
  const show = (position) => {
    if (!place || !slides.length) return;
    index = wrapIndex(position, slides.length);
    slides.forEach((img, n) => {
      img.classList.toggle("is-active", n === index);
      img.setAttribute("aria-hidden", String(n !== index));
    });
    load(index);
    // De volgende foto staat alvast klaar, zodat doorklikken niet hapert.
    if (slides.length > 1) load(index + 1);
    counter.textContent = `${index + 1} / ${slides.length}`;
    city.textContent = localName(place.photos[index].city);
    [...dots.children].forEach((dot, n) => dot.setAttribute("aria-current", String(n === index)));
    onChange?.(place.photos[index].city);
  };

  const translate = () => {
    if (!place) return;
    const { id } = place;
    root.setAttribute("aria-label", `${text("travel.photos")}: ${placeName(place)}`);
    slides.forEach((img, n) => {
      img.alt = text(`travel.places.${id}.alts.${n}`);
    });
    [...dots.children].forEach((dot, n) => {
      dot.setAttribute("aria-label", text("travel.photo", { n: n + 1, total: slides.length }));
    });
    if (slides.length) city.textContent = localName(place.photos[index].city);
  };

  /** @type {(nextPlace: Place) => void} */
  const render = (nextPlace) => {
    place = nextPlace;
    index = 0;
    slides = place.photos.map(() => {
      const img = document.createElement("img");
      img.className = "carousel__slide";
      // De carrousel staat al bij het laden klaar, ver onder in de pagina. Zo laden de foto's pas in de buurt,
      // ook als de kaart niet laadt en de landenlijst verschijnt.
      img.loading = "lazy";
      img.decoding = "async";
      img.alt = "";
      return img;
    });
    viewport.replaceChildren(...slides);
    dots.replaceChildren(
      ...place.photos.map((_, n) => {
        const dot = document.createElement("button");
        dot.type = "button";
        dot.className = "carousel__dot";
        dot.addEventListener("click", () => show(n));
        return dot;
      }),
    );
    root.hidden = !slides.length;
    dots.hidden = slides.length < 2;
    root.classList.toggle("carousel--single", slides.length < 2);
    translate();
    show(0);
  };

  /** @type {(name: Name) => void} */
  const showCity = (name) => {
    if (!place) return;
    const position = place.photos.findIndex((photo) => localName(photo.city) === localName(name));
    if (position !== -1) show(position);
  };

  find(root, "[data-carousel-prev]").addEventListener("click", () => show(index - 1));
  find(root, "[data-carousel-next]").addEventListener("click", () => show(index + 1));

  root.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft") show(index - 1);
    else if (event.key === "ArrowRight") show(index + 1);
  });

  /** @type {number | null} */
  let startX = null;
  root.addEventListener("pointerdown", (event) => {
    // Alleen vegen met een vinger of pen. Met de muis zijn er de pijlen.
    if (event.pointerType !== "mouse") startX = event.clientX;
  });
  root.addEventListener("pointerup", (event) => {
    if (startX === null) return;
    const distance = event.clientX - startX;
    startX = null;
    if (Math.abs(distance) > SWIPE_THRESHOLD) show(index + (distance < 0 ? 1 : -1));
  });
  root.addEventListener("pointercancel", () => {
    startX = null;
  });

  return { render, translate, showCity };
}
