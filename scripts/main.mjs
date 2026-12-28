import { animateDice } from "./animate.mjs";
import { useCoins } from "./coins.mjs";
import { MODULE_ID, registerDice } from "./dice.mjs";
import { useGhosts } from "./ghosts.mjs";
import { marksFor, useMarks } from "./marks.mjs";

Hooks.once("init", () => {
  game.settings.register(MODULE_ID, "animate", {
    name: "SOGROM_EMBER_DICE.Settings.Animate.Name",
    hint: "SOGROM_EMBER_DICE.Settings.Animate.Hint",
    scope: "client",
    config: true,
    type: Boolean,
    default: true,
    requiresReload: true
  });
});

Hooks.once("diceSoNiceReady", dice3d => {
  const localize = key => game.i18n.localize(key);
  registerDice(dice3d, localize);
  useGhosts(dice3d.DiceFactory);
  useCoins(dice3d.DiceFactory);
  useMarks(dice3d.DiceFactory, marksFor(game.system.id), localize);
  animateDice(dice3d, game.settings.get(MODULE_ID, "animate"));
});
