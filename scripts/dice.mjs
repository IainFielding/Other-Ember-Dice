/** What the module adds to Dice So Nice: 25 dice sets for the world of Ember, each with a model of every die. */

export const MODULE_ID = "sogrom-ember-dice";

/**
 * The sets, by their heading in Dice So Nice's settings, as they are in the README. Dice So Nice sorts the headings by name, and the
 * sets under each, so the headings' names in `lang` are what keeps them in this order. Each set is a folder under `assets/dice`.
 * Ember's six moons aren't here, as Ember Lunar Dice has those, under "Ember".
 */
export const GROUPS = {
  Cosmos: ["heart", "abyss", "luxarum", "primordis", "signara"],
  ProminentCultures: ["ordani", "arcturian", "cascilian", "lumek", "kithil", "waerd", "tayan"],
  RegionalCultures: ["oaken", "bejak", "strider", "rhivan"],
  Gods: ["spectra", "venave", "lantyr", "sockets", "aythorn", "nite", "katu", "steelsong", "sitheera"]
};

/** Every set. */
export const SETS = Object.values(GROUPS).flat();

/** The dice in every set. "dc" is the coin of a coin flip; the d2 is a coin with numbers. "df" is a Fate die, a d6 with signs. */
export const DICE = ["d2", "dc", "d4", "d6", "df", "d8", "d10", "d100", "d12", "d20"];

/** @param {string} set  One of {@link SETS}. */
export function systemId(set) {
  return `${MODULE_ID}-${set}`;
}

/** Where a die's model is. A ghost die has "?" on every side. */
export function modelFile(set, type, ghost = false) {
  return `modules/${MODULE_ID}/assets/dice/${set}/${ghost ? "ghost/" : ""}${type}.glb`;
}

/** Where a set's picture is, for Dice So Nice's list of dice. */
export const pictureFile = set => `modules/${MODULE_ID}/assets/dice/${set}/picture.webp`;

/**
 * Add every set to Dice So Nice.
 * @param {object} dice3d                        Dice So Nice's API, from its `diceSoNiceReady` hook.
 * @param {(key: string) => string} localize
 */
export function registerDice(dice3d, localize) {
  for ( const [heading, sets] of Object.entries(GROUPS) ) for ( const set of sets ) {
    const system = systemId(set);
    const group = localize(`SOGROM_EMBER_DICE.Headings.${heading}`);
    dice3d.addSystem({ id: system, name: localize(`SOGROM_EMBER_DICE.Set.${set}`), group }, "default");
    // Without this, the list only shows sets whose models have loaded, which is when they're first rolled
    dice3d.DiceFactory?.systems?.get(system)?.setPicture?.(pictureFile(set));
    for ( const type of DICE ) {
      dice3d.addDicePreset({ type, labels: "", modelFile: modelFile(set, type), system });
    }
  }
}
