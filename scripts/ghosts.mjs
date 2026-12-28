import { SETS, modelFile, systemId } from "./dice.mjs";

const SET_OF = new Map(SETS.map(set => [systemId(set), set]));

/**
 * Show our own ghost dice, with "?" on every side, when a roll's result is hidden.
 *
 * For a ghost roll, Dice So Nice swaps any die that has a model for its standard one, as the model would show the
 * result. It has no way for a pack to offer a ghost model, so this wraps the function that makes the swap. The roll is
 * still a ghost to everything else, so effects and sounds don't give the result away.
 * @param {object} factory  Dice So Nice's DiceFactory. Left alone if it doesn't work as expected.
 */
export function useGhosts(factory) {
  if ( (typeof factory?.resolvePreset !== "function") || (typeof factory.getPresetBySystem !== "function") ) return;
  const standard = factory.resolvePreset;
  const ghosts = new Map();

  factory.resolvePreset = function(type, appearance) {
    const set = appearance?.isGhost ? SET_OF.get(appearance.system) : null;
    const preset = set && this.getPresetBySystem(type, appearance.system);
    // A die we don't have comes back as another system's
    if ( !preset || (preset.modelFile !== modelFile(set, preset.type)) ) return standard.call(this, type, appearance);
    const file = modelFile(set, preset.type, true);
    if ( !ghosts.has(file) ) {
      ghosts.set(file, Object.assign(Object.create(Object.getPrototypeOf(preset)), preset,
        { modelFile: file, model: null, modelLoaded: false, modelLoading: false }));
    }
    return ghosts.get(file);
  };
}
