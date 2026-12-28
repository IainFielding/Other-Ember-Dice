/**
 * The coin of a coin flip. It's gold in every set, like Dice So Nice's own, with the set's emblem engraved on heads and Foundry's
 * logo on tails.
 *
 * The emblems are in the models. The logo isn't ours to keep there, so it's read from the player's own Foundry, and engraved as
 * each coin loads.
 */

import { MODULE_ID, SETS } from "./dice.mjs";
import { drawn, extent, loadImage, onLoad, paintMark, paste, pixelReader } from "./marks.mjs";

const LOGO = "nue/defaultscene/fvtt-logo.webp";
// How much of the logo's picture is the die. Below that is Foundry's name
const DIE = 0.755;

/** Keep only a picture's dark lines, leaving the rest see-through. */
export function keepDark(data) {
  for ( let i = 0; i < data.length; i += 4 ) {
    const bright = Math.max(data[i], data[i + 1], data[i + 2]) / 255;
    data[i + 3] *= Math.min(1, Math.max(0, (0.62 - bright) / 0.3));
  }
}

/** Foundry's logo, the d20 with an anvil on it: its lines, on nothing. */
async function logo() {
  const image = await loadImage(LOGO);
  const canvas = new OffscreenCanvas(image.width, Math.round(image.height * DIE));
  const context = canvas.getContext("2d", { willReadFrequently: true });
  context.drawImage(image, 0, 0);
  const picture = context.getImageData(0, 0, canvas.width, canvas.height);
  keepDark(picture.data);
  context.putImageData(picture, 0, 0);
  return canvas;
}

/**
 * A coin's tails, laid out as {@link paintMark} reads it: its colour, then beside it how shiny it is above which way it
 * slopes, both at half the size.
 * @param {ImageData[]} pictures   The model's colour, shine and slopes, with tails on the left of each.
 * @param {number} cell            How many pixels across a side is.
 */
export function tailsOf([colour, surface, slopes], cell) {
  const [half, wide] = [cell / 2, cell * 1.5];
  const data = new Uint8ClampedArray(wide * cell * 4);
  const copy = (from, size, left, top) => {
    for ( let y = 0; y < size; y++ ) {
      const start = y * from.width * 4;
      data.set(from.data.subarray(start, start + (size * 4)), (((top + y) * wide) + left) * 4);
    }
  };
  copy(colour, cell, 0, 0);
  copy(surface, half, cell, 0);
  copy(slopes, half, cell, half);
  return data;
}

/** Engrave the logo on a coin's tails, which its model leaves empty. */
async function engrave(model, getLogo) {
  const materials = new Set();
  model.scene.traverse(({ material }) => { if ( material?.userData?.coin ) materials.add(material); });
  for ( const { userData: { coin }, map, roughnessMap, normalMap } of materials ) {
    const { cell, across, big, ink: colour } = coin;
    const image = await getLogo();
    const { x, y, reach } = extent(image);
    const wide = across / 2 / reach;
    const ink = drawn(cell, 3, context => context.drawImage(image, (cell / 2) - (x * wide), (cell / 2) - (y * wide),
      wide, wide * image.height / image.width));
    const reader = pixelReader();
    try {
      const pictures = [map, roughnessMap, normalMap].map(texture => reader.read(texture.image));
      const painted = paintMark(tailsOf(pictures, cell), ink, colour, cell, big);
      // Nothing moves on a coin, so its alpha doesn't say where that could be
      for ( let i = 3; i < painted.colour.length; i += 4 ) painted.colour[i] = 255;
      // It's as shiny where it's engraved, as it's all one metal
      paste(pictures[0], painted.colour, cell, 0, 0);
      paste(pictures[2], painted.slopes, cell / 2, 0, 0);
      [map, roughnessMap, normalMap].forEach((texture, i) => {
        texture.image.close?.();
        texture.image = pictures[i];
        texture.needsUpdate = true;
      });
    } finally {
      reader.close();
    }
  }
}

/**
 * Engrave every set's coin as it loads. If that fails, its tails is left as plain gold.
 * @param {object} factory   Dice So Nice's DiceFactory, once our dice are added. Left alone if it doesn't work as expected.
 */
export function useCoins(factory) {
  let made;
  const once = () => made ??= logo();
  for ( const set of SETS ) onLoad(factory, set, "dc", model => engrave(model, once)
    .catch(err => console.warn(`${MODULE_ID} | Couldn't engrave ${set}'s coin, so its tails is plain:`, err)));
}
