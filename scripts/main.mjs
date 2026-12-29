import { animateDice, offerMovement } from "./animate.mjs";
import { useCoins } from "./coins.mjs";
import { registerDice } from "./dice.mjs";
import { useGhosts } from "./ghosts.mjs";
import { marksFor, useMarks } from "./marks.mjs";

Hooks.once("diceSoNiceReady", dice3d => {
  const localize = key => game.i18n.localize(key);
  registerDice(dice3d, localize);
  useGhosts(dice3d.DiceFactory);
  useCoins(dice3d.DiceFactory);
  useMarks(dice3d.DiceFactory, marksFor(game.system.id), localize);
  offerMovement(dice3d.DiceFactory, localize);
  animateDice(dice3d);
});
