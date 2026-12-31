/**
 * What's on the highest side of the dice. The models have Ember's swirl there. For anything else, that side's part of their
 * pictures is painted again the first time a player's dice need it, from a picture of the side with nothing on it. Each player
 * picks their own, in Dice So Nice's settings, so the model's own pictures are left as they are.
 *
 * The D&D ampersand and Crucible's symbol are read from the player's own copy of the system, and never kept here: their licenses only
 * allow them for running that system in Foundry.
 */

import { MODULE_ID, SETS, modelFile, systemId } from "./dice.mjs";

/** The choices, by their key in the setting. */
export const MARKS = ["ember", "dnd", "crucible", "number"];

/** What the models have already. */
export const DEFAULT = MARKS[0];

/** The dice with a mark. The d4 has its numbers at the corners, and the coin of a coin flip has pictures. */
export const MARKED = ["d2", "d6", "d8", "d10", "d100", "d12", "d20"];

// The marks that are a game system's own, only for worlds that use it. Neither has a ring round it like Ember's swirl, so on the d20's
// small triangles there's room to be bigger. Crucible's has loose sparks round it, which would only look like dirt
const SYSTEMS = {
  dnd: { system: "dnd5e", file: "systems/dnd5e/ui/official/ampersand-gold.svg", bigger: { d20: 1.2 } },
  crucible: { system: "crucible", file: "systems/crucible/ui/crucible-icon.webp", bigger: { d20: 1.12 }, sparks: true }
};
const FOLDER = `modules/${MODULE_ID}/assets/dice`;

/** The choices this world has: a game system's own mark is only for its worlds. */
export function marksFor(system) {
  return MARKS.filter(mark => !SYSTEMS[mark] || (SYSTEMS[mark].system === system));
}

/** The picture of a die's highest side with nothing on it. */
export const blankFile = (set, type) => `${FOLDER}/${set}/blank/${type}.webp`;

/** The shape of a die's highest number. */
export const numberFile = type => `${FOLDER}/marks/${type}.webp`;

/* ---- Painting. It matches the other sides ---- */

// For the sets with dark numbers: how dark a mark is all over and by its sides, how bright its rim is, and how deep it's cut
const [FLOOR, SHADE, RIM, DEPTH] = [0.16, 0.6, 0.35, 6.5];

const step = (low, high, x) => {
  const t = Math.min(1, Math.max(0, (x - low) / (high - low)));
  return t * t * (3 - (2 * t));
};

/** Blur a square of numbers, `size` across. */
export function blur(values, size, radius, reach = 4) {
  const kernel = Array.from({ length: (2 * reach) + 1 }, (_, i) => Math.exp(-0.5 * (((i - reach) / radius) ** 2)));
  const total = kernel.reduce((sum, k) => sum + k, 0);
  const pass = (from, along, across) => {
    const to = new Float32Array(from.length);
    for ( let line = 0; line < size; line++ ) {
      // Most of a side is empty
      let any = false;
      for ( let i = 0; (i < size) && !any; i++ ) any = from[(line * across) + (i * along)] !== 0;
      if ( !any ) continue;
      for ( let i = 0; i < size; i++ ) {
        let sum = 0;
        for ( let k = -reach; k <= reach; k++ ) {
          const at = Math.min(size - 1, Math.max(0, i + k));
          sum += from[(line * across) + (at * along)] * kernel[k + reach];
        }
        to[(line * across) + (i * along)] = sum / total;
      }
    }
    return to;
  };
  return pass(pass(values, 1, size), size, 1);
}

/** Half as big each way, each number the average of four. */
function halved(values, size) {
  const half = size / 2;
  return Float32Array.from({ length: half * half }, (_, i) => {
    const at = (Math.floor(i / half) * 2 * size) + ((i % half) * 2);
    return (values[at] + values[at + 1] + values[at + size] + values[at + size + 1]) / 4;
  });
}

/**
 * Paint a mark on a side with nothing on it.
 * @param {Uint8ClampedArray} blank    The picture from {@link blankFile}: the side's colour, with how much can move there as its
 *   alpha, then beside it how shiny it is above which way it slopes, both at half the size.
 * @param {Float32Array} ink           How much of the mark is on each pixel, from 0 to 1.
 * @param {number[]} letters           Its colour.
 * @param {number} size                How many pixels across the side is.
 * @param {number} [big]               To cut it deep, how wide its sides are.
 * @returns {{colour: Uint8ClampedArray, surface: Uint8ClampedArray, slopes: Uint8ClampedArray}}
 */
export function paintMark(blank, ink, letters, size, big = 0) {
  const half = size / 2;
  const wide = size + half;
  const colour = new Uint8ClampedArray(size * size * 4);
  const inside = big ? blur(ink, size, 2.2 * big, 10) : blur(blur(ink, size, 3), size, 3);
  const rim = big ? blur(ink, size, 1.1 * big, 10) : null;
  const less = halved(ink, size);
  const near = blur(less, half, size / 90, Math.ceil(size / 36));      // So wide that half the size does, and it's much quicker
  for ( let i = 0; i < ink.length; i++ ) {
    const from = ((Math.floor(i / size) * wide) + (i % size)) * 4;
    // Cut deep, it's dark inside close to its sides, and its rim catches the light. Otherwise it has a soft shadow round it
    const shade = big ? (1 - (FLOOR * ink[i])) * (1 - (ink[i] * Math.min(SHADE, 1.35 * (1 - inside[i]))))
      : 1 - (0.55 * Math.min(1, Math.max(0, 1.4 * inside[i] * (1 - ink[i]))));
    const lit = big ? RIM * (1 - ink[i]) * rim[i] : 0;
    for ( let c = 0; c < 3; c++ ) {
      const n = (blank[from + c] + ((letters[c] - blank[from + c]) * ink[i])) * shade;
      colour[(i * 4) + c] = n + ((255 - n) * lit);
    }
    const room = (blank[from + 3] / 255) * (1 - step(0.04, 0.3, near[(Math.floor(i / size / 2) * half) + Math.floor((i % size) / 2)])) * (1 - ink[i]);
    colour[(i * 4) + 3] = 25.5 + (229.5 * room);
  }

  // How deep it's cut, then how steeply that changes
  const deep = big ? blur(ink, size, 1.7 * big, 10).map(n => n * -DEPTH * big)
    : blur(ink, size, Math.max(size / 420, 0.5)).map(n => n * -0.7 * 3.4);
  const slope = by => deep.map((_, i) => {
    const place = by === 1 ? i % size : Math.floor(i / size);
    return ((place === 0) || (place === size - 1)) ? 0 : (deep[i + by] - deep[i - by]) / 2;
  });
  const [across, down] = [halved(slope(1), size), halved(slope(size), size)];
  const surface = new Uint8ClampedArray(half * half * 4);
  const slopes = new Uint8ClampedArray(half * half * 4);
  for ( let i = 0; i < half * half; i++ ) {
    const top = ((Math.floor(i / half) * wide) + size + (i % half)) * 4;
    surface.set([255, blank[top + 1] - (0.05 * 255 * less[i]), blank[top + 2] - (0.1 * 255 * less[i]), 255], i * 4);
    const [x, y, z] = [0, 1, 2].map(c => (blank[top + (half * wide * 4) + c] / 127.5) - 1);
    const way = [(x / z) - across[i], (y / z) + down[i], 1];
    const long = Math.hypot(...way);
    slopes.set([...way.map(n => ((n / long) * 127.5) + 127.5), 255], i * 4);
  }
  return { colour, surface, slopes };
}

/** Put a small picture into a big one, with its corner at a place. */
export function paste(big, small, size, left, top) {
  for ( let y = 0; y < size; y++ ) {
    big.data.set(small.subarray(y * size * 4, (y + 1) * size * 4), (((top + y) * big.width) + left) * 4);
  }
}

/* ---- Pictures ---- */

export async function loadImage(src) {
  const image = new Image();
  image.src = foundry.utils.getRoute(src);
  await image.decode();
  return image;
}

/**
 * Read pictures' pixels just as they are. A 2D canvas would spoil the colour wherever alpha is low, which is where the numbers are.
 * @returns {{read: (image: TexImageSource) => ImageData, close: () => void}}
 */
export function pixelReader() {
  const gl = new OffscreenCanvas(1, 1).getContext("webgl2");
  if ( !gl ) throw new Error("WebGL isn't available");
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer());
  return {
    read(image) {
      const { width, height } = image;
      const texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
      const pixels = new ImageData(width, height);
      gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(pixels.data.buffer));
      gl.deleteTexture(texture);
      if ( gl.getError() ) throw new Error("couldn't read a picture");
      return pixels;
    },
    close: () => gl.getExtension("WEBGL_lose_context")?.loseContext()
  };
}

/** Draw on a square canvas, and read back one channel of it from 0 to 1. */
export function drawn(size, channel, draw) {
  const context = new OffscreenCanvas(size, size).getContext("2d", { willReadFrequently: true });
  draw(context);
  const { data } = context.getImageData(0, 0, size, size);
  return Float32Array.from({ length: size * size }, (_, i) => data[(i * 4) + channel] / 255);
}

/** Where the middle of a see-through picture's shape is, and how far it reaches from there, as parts of its width. */
export function extent(image) {
  const size = 256;
  const tall = image.height / image.width;
  const shape = drawn(size, 3, context => context.drawImage(image, 0, 0, size, size * Math.min(1, tall)));
  const points = [];
  shape.forEach((n, i) => { if ( n > 0.5 ) points.push([(i % size) + 0.5, Math.floor(i / size) + 0.5]); });
  const [x, y] = [0, 1].map(c => {
    const [low, high] = points.reduce(([a, b], p) => [Math.min(a, p[c]), Math.max(b, p[c])], [size, 0]);
    return (low + high) / 2;
  });
  const reach = points.reduce((far, p) => Math.max(far, Math.hypot(p[0] - x, p[1] - y)), 0);
  return { x: x / size, y: y / size, reach: reach / size };
}

/**
 * Leave only the big pieces of a shape.
 * @param {Float32Array} shape   A square, `size` across. Anything over a half is part of it.
 * @param {number} size
 * @param {number} least         How big a piece has to be to stay, in pixels.
 * @returns {Uint8Array}         1 where it stays.
 */
export function bigPieces(shape, size, least) {
  const seen = new Uint8Array(shape.length);
  const kept = new Uint8Array(shape.length);
  for ( let start = 0; start < shape.length; start++ ) {
    if ( seen[start] || (shape[start] <= 0.5) ) continue;
    const piece = [start];
    seen[start] = 1;
    // It grows as it's gone through
    for ( const i of piece ) {
      const x = i % size;
      for ( const [next, inside] of [[i - 1, x > 0], [i + 1, x < size - 1], [i - size, i >= size], [i + size, i < shape.length - size]] ) {
        if ( !inside || seen[next] || (shape[next] <= 0.5) ) continue;
        seen[next] = 1;
        piece.push(next);
      }
    }
    if ( piece.length >= least ) for ( const i of piece ) kept[i] = 1;
  }
  return kept;
}

/** A see-through picture without the specks round it, as a canvas. */
function withoutSparks(image) {
  const size = 512;
  const canvas = new OffscreenCanvas(size, size);
  const context = canvas.getContext("2d", { willReadFrequently: true });
  context.drawImage(image, 0, 0, size, size);
  const pixels = context.getImageData(0, 0, size, size);
  const kept = bigPieces(Float32Array.from({ length: size * size }, (_, i) => pixels.data[(i * 4) + 3] / 255), size, size);
  // What's beside a piece is its soft edge, so that stays too
  const near = i => [i, i - 1, i + 1, i - size, i + size].some(n => kept[n]);
  for ( let i = 0; i < kept.length; i++ ) if ( !near(i) ) pixels.data[(i * 4) + 3] = 0;
  context.putImageData(pixels, 0, 0);
  return canvas;
}

/* ---- Using them ---- */

/**
 * Change a die's model as it loads, before it's shown.
 * @param {object} factory   Dice So Nice's DiceFactory. Left alone if it doesn't work as expected.
 * @param {string} set
 * @param {string} type
 * @param {(model: object) => Promise<void>} change   This mustn't fail, or the die never shows.
 */
export function onLoad(factory, set, type, change) {
  const preset = factory?.systems?.get(systemId(set))?.dice?.get(type);
  if ( (typeof preset?.loadModel !== "function") || (preset.modelFile !== modelFile(set, type)) ) return;
  const { loadModel } = preset;
  // Not enumerable, so ghosts.mjs doesn't copy it to the ghost dice
  Object.defineProperty(preset, "loadModel", { configurable: true, writable: true, value(loader, ...rest) {
    // Dice So Nice waits for its loader, so a die is never shown before it's ready
    const waiting = loader && { load: (file, done, ...others) => loader.load(file, model => {
      change(model).then(() => done(model));
    }, ...others) };
    return loadModel.call(this, waiting ?? loader, ...rest);
  } });
}

/** The sets, by their id in Dice So Nice. */
const SET_OF = new Map(SETS.map(set => [systemId(set), set]));

/**
 * Add the choice to every set's own options in Dice So Nice's settings, and show what each player picked. If that fails for a die, it
 * keeps Ember's swirl.
 * @param {object} factory   Dice So Nice's DiceFactory, once our dice are added. Left alone if it doesn't work as expected.
 * @param {string[]} marks   What there is to choose from, from {@link marksFor}.
 * @param {(key: string) => string} localize
 */
export function useMarks(factory, marks, localize) {
  if ( (marks.length < 2) || (typeof factory?.create !== "function") || (typeof factory.getPresetBySystem !== "function") ) return;
  const once = make => { let made; return () => (made ??= make()); };
  const about = once(async () => {
    const response = await fetch(foundry.utils.getRoute(`${FOLDER}/marks/marks.json`));
    if ( !response.ok ) throw new Error(`marks.json: ${response.status}`);
    return response.json();
  });
  const symbols = Object.fromEntries(Object.entries(SYSTEMS).map(([mark, { file, sparks }]) => [mark, once(async () => {
    const whole = await loadImage(file);
    const image = sparks ? withoutSparks(whole) : whole;
    return { image, ...extent(image) };
  })]));

  const inkFor = async (mark, type, { cell, middle, across }) => {
    if ( mark === "number" ) {
      const image = await loadImage(numberFile(type));
      return drawn(cell, 0, context => context.drawImage(image, 0, 0));
    }
    const { image, x, y, reach } = await symbols[mark]();
    const wide = across / 2 / reach * (SYSTEMS[mark].bigger[type] ?? 1);
    return drawn(cell, 3, context => context.drawImage(image, middle[0] + 0.5 - (x * wide), middle[1] + 0.5 - (y * wide),
      wide, wide * image.height / image.width));
  };

  // The painted copies of a model's pictures, by the picture then the mark
  const painted = new WeakMap();
  const paint = async (mark, set, type, model) => {
    const { dice, letters, carved } = await about();
    const { cell, column, row, big } = dice[type];
    const [blank, ink] = await Promise.all([loadImage(blankFile(set, type)), inkFor(mark, type, dice[type])]);
    const materials = new Set();
    model.scene.traverse(({ material }) => { if ( material?.map ) materials.add(material); });
    const reader = pixelReader();
    try {
      const { colour, surface, slopes } = paintMark(reader.read(blank).data, ink, letters[set], cell, carved.includes(set) ? big : 0);
      const copies = [];
      for ( const { map, roughnessMap, normalMap } of materials ) {
        for ( const [texture, part, size] of [[map, colour, cell], [roughnessMap, surface, cell / 2], [normalMap, slopes, cell / 2]] ) {
          const whole = reader.read(texture.image);
          paste(whole, part, size, column * size, row * size);
          const copy = texture.clone();
          // A copy shares its picture with the first, so it needs one of its own
          copy.source = new texture.source.constructor(whole);
          copy.needsUpdate = true;
          copies.push([texture, copy]);
        }
      }
      // Only once they're all done, so a die never has some of each
      for ( const [texture, copy] of copies ) painted.set(texture, { ...painted.get(texture), [mark]: copy });
    } finally {
      reader.close();
    }
  };

  // Dice So Nice makes a die's material as soon as it's asked for the die, so what it needs is painted before then
  const { create } = factory;
  const painting = new WeakMap();
  const ready = async (mark, set, type) => {
    const preset = factory.getPresetBySystem(type, systemId(set));
    // A die we don't have comes back as another system's
    if ( preset?.modelFile !== modelFile(set, type) ) return;
    if ( !preset.modelLoaded ) await preset.loadModel(factory.loaderGLTF);
    if ( !preset.model ) return;
    const under = painting.get(preset.model) ?? {};
    painting.set(preset.model, under);
    await (under[mark] ??= paint(mark, set, type, preset.model)
      .catch(err => console.warn(`${MODULE_ID} | Couldn't change the mark on ${set}'s ${type}, so it has Ember's:`, err)));
  };
  factory.create = async function(cache, type, appearance, ...rest) {
    const set = SET_OF.get(appearance?.system);
    const mark = appearance?.systemSettings?.mark;
    // A ghost die has "?" on every side
    if ( set && !appearance.isGhost && MARKED.includes(type) && marks.includes(mark) && (mark !== DEFAULT) ) await ready(mark, set, type);
    return create.call(this, cache, type, appearance, ...rest);
  };

  const options = Object.fromEntries(marks.map(mark => [mark, localize(`SOGROM_EMBER_DICE.Mark.${mark}`)]));
  for ( const id of SET_OF.keys() ) {
    const system = factory.systems?.get(id);
    if ( !system?.addSettingSelect || !system.registerProcessMaterialCallback ) continue;
    system.addSettingSelect({ id: "mark", name: localize("SOGROM_EMBER_DICE.Mark.Name"), defaultValue: DEFAULT, options });
    // It read what's saved when it was added, before it had this
    system.loadSettings();
    system.registerProcessMaterialCallback((type, material, appearance) => {
      const mark = appearance?.systemSettings?.mark;
      for ( const key of ["map", "roughnessMap", "metalnessMap", "normalMap"] ) {
        const copy = painted.get(material[key])?.[mark];
        if ( copy ) material[key] = copy;
      }
    });
  }
}
