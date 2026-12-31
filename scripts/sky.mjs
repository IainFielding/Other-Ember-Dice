/**
 * What Ember's calendar says about each set: whether it's day or night, how strong a realm or a moon is, and the season.
 * Ember only tells the official dice whether their own moon is full, so this reads the rest from its calendar.
 */

/** Ember's moons, in the order that shaders have them. */
export const MOONS = ["akon", "aura", "cora", "mayis", "orbis", "ragen"];

/** When everything looks as it does without Ember. */
const ORDINARY = 0;

const clamp = (n, low, high) => Math.min(Math.max(n, low), high);

/** From -1 at night to 1 by day, with dawn and dusk between. */
const day = calendar => (2 * calendar.sun.animation.influence) - 1;
const night = calendar => -day(calendar);

/** From 0 to 1, which it is for as long as Ember calls the realm dominant. */
const realm = id => calendar => clamp(calendar.realms[id].animation.influence / 0.66, 0, 1);

/** From 0 to 1, which it is for as long as Ember calls the moon full. */
const moon = id => calendar => clamp(calendar.moons[id].animation.influence / 0.75, 0, 1);

/** How far through the year it is, in seasons: 0 is the start of the Seeding and 6 the end of the Stilling. */
const season = ({ animation, days }) => 6 * (animation.day + (animation.hour / days.hoursPerDay)) / days.daysPerYear;

/** How much is in flower, from -1 to 1, in the middle of each season from the Seeding to the Stilling. */
const FLOWERS = [0.2, 1, 0.5, 0.1, -0.6, -1];
function flowers(calendar) {
  const at = season(calendar) + 5.5;
  const from = Math.floor(at);
  const [a, b] = [FLOWERS[from % 6], FLOWERS[(from + 1) % 6]];
  return a + ((b - a) * (at - from));
}

/**
 * The sets that follow the calendar, and what they follow. Each gives the number its shader has as `emberSky`. The rest
 * have no tie to it in Ember's lore, so they always look the same.
 */
export const SKY = {
  lantyr: day,                    // She is the sun
  luxarum: realm("luxarum"),      // At its height in the Gleaning
  primordis: realm("primordis"),  // In the Blooming
  signara: realm("signara"),      // In the Stilling
  arcturian: season,
  cascilian: day,
  kithil: () => 1,                // They worship the moons, so theirs are the real ones: see `emberMoons`
  lumek: moon("ragen"),           // The moon they're bound to
  oaken: night,
  bejak: flowers,                 // Nomads who follow the seasons
  strider: day,                   // Sunbeams by day, and lanterns by night
  rhivan: night,                  // The stars and northern lights are brightest then
  ordani: night,
  katu: moon("mayis"),            // The Tempest Moon
  spectra: moon("orbis"),         // The source of wild magic
  venave: night,
  aythorn: flowers,
  sitheera: moon("cora")          // Where she lives
};

/** What a set's `emberSky` is without Ember. The wheat is ripe, as in the middle of the Gleaning. */
export const ordinary = set => set === "arcturian" ? 3.5 : ORDINARY;

/** Ember's calendar, or null if it isn't running. It only runs in worlds that have Ember's setting. */
function runningCalendar() {
  const calendar = globalThis.ember?.calendar;
  return calendar?.animation && calendar.sun?.animation ? calendar : null;
}

/** What `read` makes of Ember's calendar, or `otherwise` without it or if a later version of Ember has changed it. */
function ask(read, otherwise) {
  const calendar = runningCalendar();
  if ( !calendar ) return otherwise;
  try {
    const answer = read(calendar);
    return [answer].flat().every(Number.isFinite) ? answer : otherwise;
  } catch {
    return otherwise;
  }
}

/**
 * How full each moon is, for drawing it: 0 is new, 0.5 full and just under 1 new again. A moon is full, or not there at
 * all, for as long as Ember's calendar says it is.
 */
const phases = calendar => MOONS.map(id => {
  const { angle } = calendar.moons[id].animation;
  const full = moon(id)(calendar) / 2;
  return angle > Math.PI ? 1 - full : full;
});

/**
 * A set's shader inputs. Each is worked out as it's drawn, so dice on the table change as Ember's clock moves on.
 * @param {string} set  One of `SETS`.
 */
export function skyUniforms(set) {
  const none = MOONS.map(() => 0);
  return {
    emberSky: { get value() { return SKY[set] ? ask(SKY[set], ordinary(set)) : ORDINARY; } },
    ...(set === "kithil" ? { emberMoons: { get value() { return ask(phases, none); } } } : {})
  };
}
