import { systemId } from "./dice.mjs";
import { SIDES } from "./sides.mjs";
import { MOONS, skyUniforms } from "./sky.mjs";

/** A colour as 0 to 255, turned into the linear light that shaders work in. */
function rgb(...parts) {
  const light = parts.map(n => n / 255).map(n => n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4);
  return `vec3(${light.map(n => n.toFixed(4)).join(", ")})`;
}

/** The same, without the `vec3`, to go in something bigger. */
const bare = (...parts) => rgb(...parts).slice(5, -1);

/**
 * The sets that move, and how. Their models leave off whatever moves, so these draw it. `emberRoom` comes from the colour
 * picture's alpha, and is 0 on the edges, on the numbers and close round them, and 1 elsewhere. `emberSky` is what Ember's
 * calendar says, from sky.mjs. It's only used for how bright or how many things are, never how fast they move, or they'd jump
 * as it changes.
 *
 * Some have `emberGlow`: light that spills off the die, through Dice So Nice's glow. That draws the table twice, so it's only for
 * things that give off light.
 */
export const ANIMATED = {
  lantyr: /* glsl */`
    // The sun's fire in slow brushstrokes, as she's painted
    vec3 bend = emberBend((emberSpot / 38.0) + (vec3(0.4, -0.3, 0.5) * emberTime * 0.045)) - 0.5;
    vec3 swirl = emberNoise((emberSpot + (bend * 72.0) + (vec3(0.5, 0.6, -0.5) * emberTime * 2.5)) / 36.0);
    float stroke = 0.5 + (0.5 * sin((swirl.x * 44.0) + (bend.y * 9.0)));
    vec3 fire = mix(${rgb(226, 116, 8)}, ${rgb(250, 180, 38)}, smoothstep(0.25, 0.65, swirl.y));
    fire = mix(fire, ${rgb(255, 232, 128)}, stroke * stroke * smoothstep(0.2, 0.7, swirl.y) * 0.75);
    // By night the fire burns low
    float low = max(-emberSky, 0.0), high = max(emberSky, 0.0);
    fire = mix(fire, fire * vec3(0.86, 0.50, 0.34), low);
    fire = mix(fire, ${rgb(255, 240, 160)}, high * smoothstep(0.50, 0.85, swirl.y) * 0.6);
    diffuseColor.rgb = mix(diffuseColor.rgb, fire, emberRoom);
    totalEmissiveRadiance += ${rgb(255, 176, 50)} * stroke * smoothstep(0.45, 0.8, swirl.y) * (0.28 + (0.34 * high) - (0.16 * low)) * emberRoom;
    emberGlow = ${rgb(255, 150, 36)} * stroke * smoothstep(0.45, 0.8, swirl.y) * (0.40 + (0.35 * high) - (0.25 * low)) * emberRoom;`,
  luxarum: /* glsl */`
    // Shafts of light sweeping through deep gold, with motes rising through them
    float across = dot(emberSpot, vec3(0.68, -0.22, 0.70)), along = dot(emberSpot, vec3(0.50, 0.83, -0.23));
    float shaft = emberNoise(vec3((across / 21.0) + (emberTime * 0.06), along / 130.0, emberTime * 0.13)).x;
    shaft = (shaft * 0.86) + (0.14 * emberNoise(vec3((across / 6.0) - (emberTime * 0.12), along / 130.0, 9.0)).x);
    vec3 light = mix(${rgb(176, 112, 10)}, ${rgb(236, 178, 26)}, smoothstep(0.22, 0.50, shaft));
    light = mix(light, ${rgb(255, 232, 118)}, smoothstep(0.50, 0.74, shaft));
    vec3 which, where;
    float away = emberSpeck((emberSpot - (vec3(0.50, 0.83, -0.23) * emberTime * 3.0)) / 11.0, which, where);
    float mote = (1.0 - smoothstep(0.10, 0.24, away)) * step(0.35 - (0.35 * emberSky), which.x);
    // Brighter shafts when the realm is at its height
    light = mix(light, ${rgb(255, 214, 60)}, emberSky * 0.7 * smoothstep(0.30, 0.55, shaft));
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(light, ${rgb(255, 250, 206)}, mote), emberRoom);
    totalEmissiveRadiance += ${rgb(255, 196, 60)} * ((smoothstep(0.52, 0.78, shaft) * 0.22) + (mote * 0.35)) * (1.0 + (1.5 * emberSky)) * emberRoom;`,
  primordis: /* glsl */`
    // Petals of the first forest tumbling through its shadows
    float mist = emberSmoke(emberSpot + 60.0, emberTime * 0.7);
    diffuseColor.rgb *= mix(1.0, mix(0.35, 1.5, mist), emberRoom);
    vec3 which; vec2 at;
    float size = emberMotif((emberSpot + (vec3(0.35, -0.85, 0.40) * emberTime * 3.0)) / 31.0, which, at);
    at = emberTurn(at, (which.z * 6.2832) + (emberTime * mix(-0.5, 0.5, which.y)));
    size = max(size, 0.01);
    // Narrow, and pointed at one end
    float petal = length(vec2(at.x * mix(2.2, 3.4, smoothstep(-0.6, 0.7, at.y)), at.y));
    petal = (1.0 - smoothstep(size * 0.80, size * 0.92, petal)) * step(0.55 - (0.15 * emberSky), size) * step(0.12 * (1.0 - emberSky), which.x);
    vec3 bloom = mix(${rgb(214, 30, 72)}, ${rgb(255, 150, 172)}, clamp(0.5 + at.y, 0.0, 1.0) * which.y);
    diffuseColor.rgb = mix(diffuseColor.rgb, bloom, petal * 0.92 * emberRoom);
    // At its height there are more, smaller ones behind, and the forest glows
    vec3 which2; vec2 at2;
    float size2 = max(emberMotif((emberSpot + (vec3(0.30, -0.80, 0.50) * emberTime * 2.2) + 60.0) / 19.0, which2, at2), 0.01);
    at2 = emberTurn(at2, (which2.z * 6.2832) + (emberTime * mix(-0.6, 0.6, which2.y)));
    float small = length(vec2(at2.x * mix(2.0, 3.2, smoothstep(-0.6, 0.7, at2.y)), at2.y));
    small = (1.0 - smoothstep(size2 * 0.78, size2 * 0.92, small)) * step(0.5, size2) * emberSky * (1.0 - petal);
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(${rgb(236, 70, 110)}, ${rgb(255, 190, 200)}, which2.y), small * 0.85 * emberRoom);
    petal = max(petal, small);
    totalEmissiveRadiance += ${rgb(230, 30, 80)} * ((petal * mix(0.14, 0.42, emberSky)) + (mist * mist * 0.45 * emberSky)) * emberRoom;`,
  signara: /* glsl */`
    // The realm's impossible geometry: glowing lines that fold through each other, with power running along them
    vec3 fold = abs(fract((EMBER_TILT * emberSpot / 46.0) + (vec3(0.013, -0.009, 0.011) * emberTime)) - 0.5);
    float form = max(fold.x + fold.y, max(fold.y + fold.z, fold.z + fold.x)) * 3.6;
    float pixel = max(fwidth(form), 0.0001);
    float line = abs(fract(form - (emberTime * 0.05)) - 0.5) / pixel;
    float thin = 1.0 - smoothstep(0.7, 1.9, line), glow = 1.0 - smoothstep(0.0, 7.0, line);
    float surge = smoothstep(0.45 - (0.22 * emberSky), 0.72 - (0.17 * emberSky), emberNoise((emberSpot - (vec3(0.6, 0.5, -0.6) * emberTime * 9.0)) / 25.0).x);
    diffuseColor.rgb = mix(diffuseColor.rgb, ${rgb(26, 92, 190)}, glow * 0.30 * emberRoom);
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(${rgb(30, 92, 178)}, ${rgb(150, 246, 255)}, surge), thin * emberRoom);
    totalEmissiveRadiance += ${rgb(50, 190, 240)} * ((thin * 0.65) + (glow * mix(0.14, 0.34, emberSky))) * surge * emberRoom;`,
  heart: /* glsl */`
    // The World Heart's lifeforce like a lava lamp: glowing blobs that rise and sink, joining and parting as they pass
    const vec3 rise = vec3(0.36, 0.80, 0.48);
    // A little taller than they're wide
    vec3 lamp = EMBER_TILT * (emberSpot - (rise * dot(emberSpot, rise) * 0.25)), flow = EMBER_TILT * rise * emberTime * 9.0;
    // They wobble and stretch on the way
    lamp += (emberNoise((emberSpot / 40.0) + (vec3(0.5, -0.4, 0.45) * emberTime * 0.32)) - 0.5) * 30.0;
    vec3 up = emberNoise((lamp - flow) / 31.0), down = emberNoise(((lamp + (flow * 0.7)) / 27.0) + 40.0);
    float blob = (up.x + down.x) - 1.12;
    float soft = max(emberPixel * 0.035, 0.012);
    float body = smoothstep(-soft, soft, blob), core = smoothstep(0.02, 0.58, blob);
    vec3 life = mix(${rgb(34, 14, 92)}, ${rgb(104, 24, 124)}, smoothstep(-0.55, 0.0, blob));
    vec3 wax = mix(${rgb(186, 28, 92)}, ${rgb(222, 62, 56)}, smoothstep(0.0, 0.45, core));
    wax = mix(wax, ${rgb(240, 124, 40)}, smoothstep(0.45, 1.0, core));
    vec3 which, where;
    float away = emberSpeck((emberSpot + (vec3(-0.6, 0.5, 0.6) * emberTime * 0.8)) / 10.0, which, where);
    float star = (1.0 - smoothstep(0.05, 0.19, away)) * step(0.55, which.x) * (1.0 - body);
    life = mix(mix(life, wax, body), ${rgb(255, 236, 210)}, star);
    diffuseColor.rgb = mix(diffuseColor.rgb, life, emberRoom);
    totalEmissiveRadiance += life * ((body * mix(0.10, 0.20, core)) + (star * 0.5)) * emberRoom;
    emberGlow = wax * body * core * 0.8 * emberRoom;`,
  abyss: /* glsl */`
    // Something behind the dark, glowing between the tendrils that hold it back
    vec3 bend = emberBend((emberSpot / 32.0) + (vec3(-0.4, 0.5, 0.3) * emberTime * 0.05)) - 0.5;
    vec3 deep = emberNoise((emberSpot + (bend * 30.0) + (vec3(0.4, 0.3, -0.5) * emberTime * 1.5)) / 40.0);
    vec3 along = (emberSpot + (bend * 58.0) + (vec3(-0.5, 0.6, 0.6) * emberTime * 2.4)) / 25.0;
    float tendril = abs((2.0 * emberNoise(along + 13.0).x) - 1.0);
    float glow = smoothstep(0.38, 0.88, deep.x) * smoothstep(0.06, 0.75, tendril);
    vec3 light = mix(${rgb(104, 10, 62)}, ${rgb(240, 70, 84)}, smoothstep(0.15, 0.75, glow));
    diffuseColor.rgb *= mix(1.0, smoothstep(0.0, 0.4, tendril), emberRoom);
    diffuseColor.rgb = mix(diffuseColor.rgb, light, smoothstep(0.0, 0.55, glow) * emberRoom);
    totalEmissiveRadiance += light * glow * glow * 0.6 * emberRoom;`,
  arcturian: /* glsl */`
    // Wind crossing the plateau's wheat fields, with seeds blown along on it
    float across = dot(emberSpot, vec3(0.76, 0.18, -0.62));
    vec3 bend = emberNoise((emberSpot / 24.0) + (vec3(0.3, 0.1, -0.2) * emberTime * 0.25)) - 0.5;
    float stalk = 0.5 + (0.5 * sin((across * 2.1) + (bend.x * 3.0)));
    float gust = smoothstep(0.42, 0.72, emberNoise((emberSpot - (vec3(0.76, 0.18, -0.62) * emberTime * 9.0)) / 36.0).y);
    // The fields through the year, from the middle of one season to the next: shoots, tall grass, turning, ripe, cut and
    // under snow. Each has the ground and how much of it shows, then what the wind lifts
    const vec4 ground[6] = vec4[6](vec4(${bare(52, 74, 30)}, 0.80), vec4(${bare(38, 104, 34)}, 0.92), vec4(${bare(118, 120, 34)}, 0.75),
      vec4(${bare(166, 86, 20)}, 0.0), vec4(${bare(112, 54, 26)}, 0.80), vec4(${bare(62, 86, 114)}, 0.94));
    const vec3 lifted[6] = vec3[6](${rgb(134, 176, 70)}, ${rgb(128, 208, 76)}, ${rgb(214, 204, 84)}, ${rgb(250, 194, 84)}, ${rgb(222, 122, 50)}, ${rgb(186, 210, 232)});
    float year = emberSky + 5.5, turning = fract(year);
    int now = int(year) % 6, next = (now + 1) % 6;
    vec4 field = mix(ground[now], ground[next], turning);
    vec3 crest = mix(lifted[now], lifted[next], turning);
    float shade = dot(diffuseColor.rgb, vec3(0.4, 0.5, 0.1)) / 0.13;
    diffuseColor.rgb = mix(diffuseColor.rgb, field.rgb * shade, field.a * emberRoom);
    diffuseColor.rgb *= mix(1.0, mix(0.72, 1.1, stalk), emberRoom);
    diffuseColor.rgb = mix(diffuseColor.rgb, crest, mix(0.45, 1.0, stalk) * gust * 0.85 * emberRoom);
    vec3 which, where;
    float away = emberSpeck((emberSpot - (vec3(0.70, 0.40, -0.58) * emberTime * 6.0)) / 15.0, which, where);
    float seed = (1.0 - smoothstep(0.07, 0.17, away)) * step(0.40, which.x) * emberRoom;
    diffuseColor.rgb = mix(diffuseColor.rgb, ${rgb(255, 244, 200)}, seed);
    totalEmissiveRadiance += ${rgb(255, 210, 110)} * seed * 0.35;`,
  cascilian: /* glsl */`
    // Sunlight through shallow sea
    vec3 bend = emberBend((emberSpot / 30.0) + (vec3(0.4, 0.5, 0.3) * emberTime * 0.07)) - 0.5;
    vec3 one = emberNoise((emberSpot + (bend * 26.0) + (vec3(0.6, -0.3, 0.6) * emberTime * 3.2)) / 17.0);
    vec3 two = emberNoise((emberSpot - (bend * 26.0) - (vec3(0.3, 0.6, -0.5) * emberTime * 3.2)) / 21.0);
    float net = (1.0 - abs((2.0 * one.x) - 1.0)) * (1.0 - abs((2.0 * two.x) - 1.0));
    vec3 sea = mix(${rgb(2, 48, 96)}, ${rgb(12, 118, 172)}, smoothstep(0.30, 0.70, one.y));
    sea = mix(sea, ${rgb(66, 196, 216)}, smoothstep(0.45, 0.80, net) * 0.65);
    sea = mix(sea, ${rgb(226, 255, 250)}, smoothstep(0.80, 0.97, net) * 0.9);
    // Moonlight by night
    float dark = max(-emberSky, 0.0), bright = max(emberSky, 0.0);
    sea = mix(sea, (sea * vec3(0.16, 0.24, 0.42)) + (${rgb(170, 190, 230)} * smoothstep(0.84, 0.98, net) * 0.45), dark);
    sea = mix(sea, sea * vec3(1.25, 1.18, 1.05), bright);
    diffuseColor.rgb = mix(diffuseColor.rgb, sea, emberRoom);
    totalEmissiveRadiance += ${rgb(120, 230, 240)} * smoothstep(0.82, 1.0, net) * (0.22 + (0.26 * bright) - (0.14 * dark)) * emberRoom;`,
  kithil: /* glsl */`
    // Moons waxing and waning over the night. With Ember's calendar they're its own six, as they are tonight
    float cloud = emberSmoke(emberSpot + 20.0, emberTime * 0.4);
    diffuseColor.rgb *= mix(1.0, mix(0.45, 1.35, cloud), emberRoom);
    vec3 which; vec2 at;
    float size = emberMotif((emberSpot + (vec3(0.6, 0.3, 0.5) * emberTime * 0.7)) / 30.0, which, at);
    size *= step(0.6, size) * 0.72;
    float moon = 1.0 - smoothstep(size - 0.08, size, length(at));
    float halo = (1.0 - smoothstep(size, 1.0, length(at))) * step(0.1, size);
    // The shadow slides across, a little under a minute for a whole month
    float phase = fract((emberTime * 0.022) + which.z);
    int moonHere = int(which.x * 5.999);
    phase = mix(phase, emberMoons[moonHere], step(0.5, emberSky));
    float edge = sqrt(max((size * size) - (at.y * at.y), 0.0)) * cos(phase * 6.2832);
    float lit = phase < 0.5 ? smoothstep(-0.06, 0.06, at.x - edge) : smoothstep(-0.06, 0.06, -at.x - edge);
    vec3 pale = mix(${rgb(206, 232, 150)}, ${rgb(248, 252, 226)}, which.y);
    float full = 1.0 - abs((2.0 * phase) - 1.0);
    halo *= mix(1.0, 0.2 + (1.8 * full), step(0.5, emberSky));
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(${rgb(34, 54, 46)}, pale, lit), moon * emberRoom);
    diffuseColor.rgb = mix(diffuseColor.rgb, pale, halo * halo * 0.22 * (1.0 - moon) * emberRoom);
    totalEmissiveRadiance += pale * moon * lit * mix(0.32, 0.18 + (0.40 * full), step(0.5, emberSky)) * emberRoom;`,
  lumek: /* glsl */`
    // Hearth under siege at sunset: fireballs streaking down through the smoke, and sparks
    float smoke = emberSmoke(emberSpot + 60.0, emberTime * 0.8);
    float glow = emberNoise((emberSpot + (vec3(0.4, 0.2, -0.5) * emberTime * 0.8)) / 46.0).x + (0.10 * emberSky);
    vec3 dusk = mix(${rgb(40, 24, 32)}, ${rgb(122, 48, 24)}, smoothstep(0.15, 0.70, smoke));
    dusk = mix(dusk, ${rgb(204, 100, 32)}, smoothstep(0.38, 0.80, glow) * smoothstep(0.20, 0.85, smoke));
    vec3 which, which2, where; vec2 at;
    // They fall the way that emberMotif draws as down
    vec3 fall = vec3(0.28, 0.90, 0.33) * emberTime;
    float size = emberMotif((emberSpot + (fall * 9.0)) / 76.0, which, at);
    at = emberTurn(at / max(size, 0.01), 0.45);
    at.x += (emberNoise(vec3(at.y * 3.0, emberTime * 1.4, which.z * 30.0)).x - 0.5) * 0.22 * smoothstep(-0.6, 0.6, at.y);
    float along = (at.y + 0.72) / 1.6;      // 0 at the head and 1 at the end of the tail
    float wide = 0.25 * sqrt(clamp(along * 9.0, 0.0, 1.0)) * (1.0 - clamp(along, 0.0, 1.0));
    float here = step(0.0, along) * step(along, 1.0) * step(0.45, size) * step(0.35 * (1.0 - emberSky), which.x);
    float ball = (1.0 - smoothstep(wide * 0.35, wide + 0.02, abs(at.x))) * here;
    float trail = (1.0 - smoothstep(0.0, (wide * 2.4) + 0.04, abs(at.x))) * here * (1.0 - along);
    vec3 fire = mix(${rgb(255, 206, 92)}, ${rgb(238, 92, 20)}, smoothstep(0.05, 0.55, along + (1.0 - ball) * 0.4));
    float away = emberSpeck((emberSpot + (fall * 6.0)) / 11.0, which2, where);
    float spark = (1.0 - smoothstep(0.05, 0.13, away)) * step(0.55 - (0.25 * emberSky), which2.x);
    dusk = mix(dusk, ${rgb(226, 96, 26)}, trail * 0.6);
    dusk = mix(dusk, fire, max(ball, spark * 0.9));
    diffuseColor.rgb = mix(diffuseColor.rgb, dusk, emberRoom);
    totalEmissiveRadiance += ((fire * ball * 0.45) + (${rgb(255, 120, 30)} * ((trail * 0.16) + (spark * 0.30))) + (dusk * glow * 0.12)) * (1.0 + (0.4 * emberSky)) * emberRoom;
    emberGlow = ((fire * ball * 0.9) + (${rgb(255, 120, 30)} * ((trail * 0.12) + (spark * 0.6)))) * emberRoom;`,
  oaken: /* glsl */`
    // Snow falling through dark pines, below a frozen waterfall
    vec2 at = vec2(dot(emberSpot, emberAlong), dot(emberSpot, emberUp)) / emberReach;
    vec3 own = emberHash(floor((emberFacing * 9.0) + 0.5) + 40.0);
    float night = max(emberSky, 0.0), day = max(-emberSky, 0.0);
    // The ice, in long streaks that catch the light one after another
    float streak = emberNoise(vec3(at.x * 7.0, at.y * 0.8, own.x * 90.0)).x;
    float fine = emberNoise(vec3(at.x * 19.0, at.y * 1.7, own.y * 90.0)).y;
    float gleam = emberNoise(vec3(at.x * 3.0, (at.y * 1.4) + (emberTime * 0.35), own.z * 90.0)).z;
    float ice = clamp((streak * 0.75) + (fine * 0.45) - 0.1, 0.0, 1.0);
    vec3 view = mix(${rgb(34, 74, 104)}, ${rgb(150, 198, 220)}, ice);
    view = mix(view, ${rgb(226, 244, 252)}, smoothstep(0.55, 0.80, gleam) * smoothstep(0.45, 0.85, ice) * 0.8);
    // The faintest of northern lights over it, only at night
    view *= 1.0 - (0.62 * night) + (0.12 * day);
    view += mix(${rgb(30, 150, 110)}, ${rgb(80, 70, 170)}, own.x) * smoothstep(0.35, 0.75, gleam) * smoothstep(-0.2, 1.2, at.y) * 0.45 * night;
    // Mist at its foot, then three rows of pines, each nearer and darker, and taller at the sides like a gap in the forest
    view = mix(view, ${rgb(176, 208, 222)} * (1.0 - (0.6 * night)), smoothstep(0.7, -0.8, at.y) * 0.6);
    float white = 0.0, edge = max(emberPixel / emberReach, 0.012);
    for ( float row = 0.0; row < 3.0; row++ ) {
      float gap = 0.40 + (row * 0.16), place = (at.x / gap) + (own[int(row)] * 7.0) + (row * 0.37), tree = floor(place);
      vec3 which = emberHash(vec3(tree, row, own.y * 60.0) + 9.0);
      float across = abs(place - tree - 0.5 - ((which.x - 0.5) * 0.3)) * gap;
      float top = 0.42 - (row * 0.46) + (which.y * 0.42) + (min(abs(at.x), 1.5) * (0.22 + (row * 0.10))), below = top - at.y;
      // Boughs that droop at their ends, and get longer further down
      float bough = fract((below - (across * 0.5)) * (6.5 - (row * 1.2)));
      float wide = min(0.012 + (below * 0.21), gap * 0.47) * mix(0.58, 1.0, bough);
      float pine = (1.0 - smoothstep(wide - edge, wide + edge, across)) * step(0.0, below);
      vec3 needles = mix(${rgb(88, 134, 148)}, ${rgb(8, 38, 34)}, sqrt(row / 2.0)) * mix(1.12, 0.88, bough);
      // A dusting of snow on the top of each
      float snow = (1.0 - smoothstep(0.0, 0.35, bough)) * (1.0 - smoothstep(0.10, 0.45, below)) * smoothstep(0.0, 0.05, below);
      needles = mix(needles, ${rgb(206, 226, 234)}, snow * 0.6) * (1.0 - (0.45 * night));
      view = mix(view, needles, pine);
      // More mist between the rows
      view = mix(view, ${rgb(150, 186, 202)} * (1.0 - (0.6 * night)), smoothstep(0.1, -1.0, at.y) * (0.30 - (row * 0.14)));
    }
    // Snowfall, near and far
    for ( float layer = 0.0; layer < 2.0; layer++ ) {
      float size = 0.36 - (layer * 0.14);
      vec2 fall = vec2(at.x + (sin((emberTime * 0.5) + (at.y * 2.0) + layer) * 0.06), at.y + (emberTime * (0.16 - (layer * 0.05)))) / size;
      vec3 flake = emberHash(vec3(floor(fall), 20.0 + layer + (own.z * 50.0)));
      white += (1.0 - smoothstep(0.05, 0.13, length(fract(fall) - 0.25 - (flake.xy * 0.5)))) * step(0.55, flake.z) * (0.95 - (layer * 0.3));
    }
    view = mix(view, ${rgb(240, 248, 252)}, clamp(white, 0.0, 1.0) * (1.0 - (0.25 * night)));
    diffuseColor.rgb = mix(diffuseColor.rgb, view, emberRoom);
    totalEmissiveRadiance += view * 0.05 * emberRoom;`,
  bejak: /* glsl */`
    // The open plains they cross with the seasons, with the wind in the grass, below snowy mountains
    vec2 at = vec2(dot(emberSpot, emberAlong), dot(emberSpot, emberUp)) / emberReach;
    vec3 own = emberHash(floor((emberFacing * 9.0) + 0.5) + 60.0) * 90.0;
    float cold = max(-emberSky, 0.0), bloom = max(emberSky, 0.0), edge = max(emberPixel / emberReach, 0.012);
    vec3 cloud = emberNoise(vec3((at.x * 1.1) - (emberTime * 0.06), at.y * 2.2, own.x)) + (0.4 * emberNoise(vec3((at.x * 3.0) - (emberTime * 0.10), at.y * 5.5, own.y)));
    vec3 view = mix(${rgb(26, 78, 132)}, ${rgb(112, 166, 196)}, smoothstep(1.5, 0.0, at.y));
    view = mix(view, ${rgb(214, 226, 230)}, smoothstep(0.66, 1.05, cloud.x) * 0.8);
    // Two ranges of mountains, the nearer one lower and darker. The sun's on one side of each ridge
    for ( float row = 0.0; row < 2.0; row++ ) {
      float along = (at.x * (1.15 + (row * 0.5))) + own[int(row)];
      vec3 big = abs((2.0 * emberNoise(vec3(along, row * 7.0, 2.5))) - 1.0), small = abs((2.0 * emberNoise(vec3(along * 3.1, row * 7.0, 5.5))) - 1.0);
      float peak = 0.98 - (row * 0.46) - (big.x * (0.75 - (row * 0.25))) - (small.x * 0.16), under = peak - at.y;
      // Ridges that run down from the tops, leaning one way and the other
      vec3 crag = emberNoise(vec3((along * 4.0) + (under * 1.6), (along * 2.0) - (under * 2.4), 11.5 + row));
      float sun = smoothstep(0.42, 0.58, crag.x + (0.35 * (crag.y - 0.5)));
      vec3 rock = mix(${rgb(44, 66, 96)}, ${rgb(116, 138, 152)}, sun);
      float snow = smoothstep(0.05, -0.05, under - (0.17 - (row * 0.09)) - ((crag.z - 0.5) * 0.50) - (0.5 * cold));
      rock = mix(rock, mix(${rgb(128, 158, 194)}, ${rgb(228, 238, 244)}, sun), snow);
      // Haze at their feet
      rock = mix(rock, ${rgb(142, 178, 190)}, smoothstep(0.55, -0.12, at.y) * (0.75 - (row * 0.25)));
      view = mix(view, rock, smoothstep(-edge, edge, under));
    }
    // The plains, which get finer towards the horizon
    float deep = -0.02 + (0.035 * sin((at.x * 1.7) + own.x)) - at.y, far = 1.0 / (max(deep, 0.0) + 0.16);
    vec2 ground = vec2(at.x * far, far * 1.6);
    float swell = emberNoise(vec3(ground * vec2(0.55, 1.1), own.y)).x;
    // Gusts that cross it, and the shadows of the clouds
    vec3 wind = emberNoise(vec3((ground.x * 0.9) - (emberTime * 0.55), (ground.y * 1.5) + (emberTime * 0.12), own.z));
    float gust = smoothstep(0.42, 0.92, wind.x + (0.25 * (wind.y - 0.5))), shadow = smoothstep(0.35, 0.80, emberNoise(vec3((ground.x * 0.4) - (emberTime * 0.10), ground.y * 0.5, own.x + 30.0)).x);
    float blade = emberNoise(vec3((at.x * 26.0) + (gust * 1.4), (at.y * 6.0) + (at.x * 3.0), own.z)).x;
    float close = smoothstep(0.0, 0.9, deep);
    vec3 grass = mix(${rgb(134, 172, 118)}, mix(${rgb(44, 96, 42)}, ${rgb(92, 142, 66)}, swell), smoothstep(0.0, 0.45, deep));
    grass *= mix(1.0, mix(0.62, 1.30, blade), 0.25 + (0.6 * close)) * (1.0 - (0.34 * shadow));
    grass = mix(grass, ${rgb(190, 212, 130)}, gust * mix(0.35, 0.75, blade));
    vec3 drift = mix(${rgb(140, 168, 196)}, ${rgb(232, 240, 246)}, (swell * 0.7) + (gust * 0.5)) * mix(1.0, mix(0.9, 1.05, blade), close) * (1.0 - (0.18 * shadow));
    grass = mix(grass, drift, smoothstep(0.0, 0.7, cold + ((swell - 0.5) * 0.5 * step(0.001, cold))));
    // White flowers, as in the painting. The Blooming brings more
    vec2 bed = vec2((at.x * far * 4.2) + (gust * 0.10), far * 6.0);
    vec3 seed = emberHash(vec3(floor(bed), own.y + 30.0));
    vec2 off = (fract(bed) - 0.3 - (seed.xy * 0.4)) / vec2(1.0, 1.1);
    float flower = (1.0 - smoothstep(0.09, 0.20, length(off))) * step(0.80 - (0.45 * bloom) + (0.25 * cold), seed.z) * smoothstep(0.12, 0.35, deep);
    grass = mix(grass, ${rgb(250, 248, 232)}, flower * 0.9);
    view = mix(view, grass, smoothstep(-edge, edge, deep));
    diffuseColor.rgb = mix(diffuseColor.rgb, view, emberRoom);
    totalEmissiveRadiance += view * 0.05 * emberRoom;`,
  strider: /* glsl */`
    // Sunlight falling between the giant trees of their forest, with leaves drifting down
    vec2 at = vec2(dot(emberSpot, emberAlong), dot(emberSpot, emberUp)) / emberReach;
    vec3 own = emberHash(floor((emberFacing * 9.0) + 0.5) + 80.0) * 90.0;
    float night = max(-emberSky, 0.0), day = max(emberSky, 0.0), edge = max(emberPixel / emberReach, 0.012);
    // Shafts of light, which lean a little and come and go
    float lean = at.x + (at.y * 0.32);
    vec3 ray = emberNoise(vec3(lean * 2.6, emberTime * 0.12, own.x));
    float beam = smoothstep(0.42, 0.85, ray.x + (0.22 * (emberNoise(vec3(lean * 8.0, emberTime * 0.16, own.y)).x - 0.5))) * smoothstep(-1.15, 0.5, at.y);
    vec3 sun = mix(${rgb(196, 236, 170)}, ${rgb(96, 142, 190)}, night), haze = mix(${rgb(74, 146, 134)}, ${rgb(30, 62, 88)}, night);
    vec3 view = mix(haze * 0.55, haze * 1.25, smoothstep(-1.0, 0.9, at.y));
    view += sun * beam * 0.30 * (1.0 + (0.35 * day));
    // Three rows of trunks, each nearer and darker, that spread at their roots and towards their boughs
    for ( float row = 0.0; row < 3.0; row++ ) {
      float gap = 0.62 + (row * 0.42), place = (at.x / gap) + (own[int(row)] * 1.7) + (row * 0.37), tree = floor(place);
      vec3 which = emberHash(vec3(tree, row, own.z) + 9.0);
      float across = (place - tree - 0.5 - ((which.x - 0.5) * 0.36)) * gap;
      float bark = emberNoise(vec3(across * 15.0 / gap, (at.y * 1.3) + (which.z * 40.0), row + 3.5)).x;
      float wide = gap * mix(0.13, 0.21, which.y) * (1.0 + (1.3 * exp(-(at.y + 1.05) * 3.2)) + (0.7 * exp((at.y - 1.25) * 2.2)));
      wide += (bark - 0.5) * 0.05;
      float trunk = 1.0 - smoothstep(-edge, edge, abs(across) - wide);
      // Rounded, with the light catching one side
      float round = clamp(across / max(wide, 0.01), -1.0, 1.0);
      vec3 wood = mix(${rgb(44, 88, 80)}, ${rgb(8, 24, 24)}, sqrt(row / 2.0)) * mix(0.70, 1.35, bark);
      wood += mix(${rgb(120, 156, 84)}, ${rgb(52, 84, 122)}, night) * smoothstep(0.25, 0.95, round) * (0.42 - (row * 0.08)) * mix(0.5, 1.2, bark);
      view = mix(view, wood, trunk);
      // The light and mist between the rows
      view += sun * beam * (0.16 - (row * 0.05)) * (1.0 + (0.35 * day));
      view = mix(view, haze * 0.7, smoothstep(0.0, -1.1, at.y) * (0.30 - (row * 0.13)));
    }
    // The canopy above and ferns below, in clumps, brightest where the sun comes through
    // The noise is tilted, or its grid would show
    vec3 clump = emberNoise((EMBER_TILT * vec3(at * 3.6, 0.0)) + own.x);
    vec3 leafy = emberNoise((EMBER_TILT * vec3((at * 15.0) + (0.2 * sin((emberTime * 0.7) + (clump.z * 9.0))), 0.0)) + own.y);
    leafy = (leafy + (0.8 * emberNoise((EMBER_TILT * vec3(at.yx * 31.0, 4.0)) + own.z))) / 1.8;
    float crown = smoothstep(-0.05, 0.05, (at.y - 0.92) + ((clump.x - 0.5) * 0.75) + ((leafy.x - 0.5) * 0.50));
    float fern = smoothstep(-0.05, 0.05, (-0.80 - at.y) + ((clump.y - 0.5) * 0.55) + ((leafy.y - 0.5) * 0.50));
    float dapple = smoothstep(0.34, 0.72, leafy.z + (0.3 * (clump.z - 0.5))) * (0.30 + (0.9 * smoothstep(0.35, 0.75, ray.x)));
    vec3 green = mix(${rgb(14, 48, 34)}, mix(${rgb(142, 184, 66)}, ${rgb(44, 84, 104)}, night), dapple * (0.85 + (0.3 * day)));
    view = mix(view, green, crown);
    view = mix(view, green * 0.7, fern);
    // Leaves that tumble as they fall
    vec2 fall = (at + vec2((sin((emberTime * 0.6) + (at.y * 2.0)) * 0.08) - (emberTime * 0.03), emberTime * 0.11)) / 0.42;
    vec3 leaf = emberHash(vec3(floor(fall), own.z + 20.0));
    vec2 off = emberTurn(fract(fall) - 0.3 - (leaf.xy * 0.4), (leaf.z * 6.2832) + (emberTime * (leaf.x - 0.5) * 2.2));
    off.y /= 0.35 + (0.55 * abs(sin((emberTime * 0.9) + (leaf.y * 9.0))));
    float blown = (1.0 - smoothstep(0.75, 1.0, (abs(off.y) / 0.075) + ((off.x * off.x) / 0.0225))) * step(0.58, leaf.z);
    view = mix(view, mix(mix(${rgb(176, 208, 78)}, ${rgb(222, 164, 58)}, step(0.5, leaf.y)), ${rgb(92, 128, 132)}, night * 0.75), blown);
    // Lantern light among the trees, as in the painting. It's brighter by night
    vec2 bed = (at / 0.36) + own.xy;
    vec3 lamp = emberHash(vec3(floor(bed), 50.0));
    float away = length(fract(bed) - 0.3 - (lamp.xy * 0.4)), lit = step(0.80 - (0.14 * night), lamp.z) * smoothstep(0.35, -0.25, at.y) * (0.75 + (0.25 * sin((emberTime * 1.3) + (lamp.x * 40.0))));
    float spark = (1.0 - smoothstep(0.045, 0.11, away)) * lit, aura = pow(clamp(1.0 - (away / 0.30), 0.0, 1.0), 2.0) * lit;
    view += ${rgb(255, 128, 40)} * aura * (0.22 + (0.35 * night));
    view = mix(view, ${rgb(255, 206, 116)}, spark);
    diffuseColor.rgb = mix(diffuseColor.rgb, view, emberRoom);
    totalEmissiveRadiance += ((view * 0.05) + (sun * beam * 0.06) + (${rgb(255, 140, 50)} * ((spark * 0.5) + (aura * 0.2)) * (0.6 + (0.6 * night)))) * emberRoom;`,
  rhivan: /* glsl */`
    // Northern lights and the Sea of Stars, over leaning cliffs and ice at the edge of the world
    vec2 at = vec2(dot(emberSpot, emberAlong), dot(emberSpot, emberUp)) / emberReach;
    vec3 own = emberHash(floor((emberFacing * 9.0) + 0.5) + 100.0) * 90.0;
    float night = max(emberSky, 0.0), day = max(-emberSky, 0.0), edge = max(emberPixel / emberReach, 0.012);
    // The ice is a mirror, so below its shore this is the sky again, upside down and rippled
    float shore = -0.50 + (0.03 * sin((at.x * 2.3) + own.x)), under = smoothstep(edge, -edge, at.y - shore);
    vec2 sky = vec2(at.x, abs(at.y - shore) * mix(1.0, 1.9, under));
    sky.x += under * 0.10 * (emberNoise(vec3(at.x * 2.0, at.y * 16.0, own.y)).x - 0.5);
    vec3 view = mix(mix(${rgb(16, 58, 150)}, ${rgb(10, 12, 74)}, smoothstep(0.0, 1.5, sky.y)), ${rgb(40, 96, 176)}, 0.30 * day);
    // Stars, in two sizes, that twinkle
    float stars = 0.0;
    for ( float layer = 0.0; layer < 2.0; layer++ ) {
      vec2 grid = (emberTurn(sky, 0.5 + layer) / (0.30 - (layer * 0.13))) + own.xy;
      vec3 star = emberHash(vec3(floor(grid), 20.0 + layer));
      float away = length(fract(grid) - 0.25 - (star.xy * 0.5)), twinkle = 0.7 + (0.3 * sin((emberTime * (1.0 + star.x)) + (star.y * 40.0)));
      stars += (1.0 - smoothstep(0.02, 0.095, away)) * step(0.62 - (0.12 * night) + (0.25 * day), star.z) * twinkle * (1.0 - (layer * 0.35));
    }
    view += ${rgb(214, 230, 255)} * stars * (1.0 - (0.7 * under));
    // Curtains of light: each has a bright, wavering foot and fades upwards in fine rays
    vec3 lights = vec3(0.0);
    for ( float fold = 0.0; fold < 2.0; fold++ ) {
      vec3 sway = emberNoise(vec3((sky.x * 0.9) + (emberTime * 0.05), (emberTime * 0.07) + (fold * 9.0), own.z)) - 0.5;
      float foot = 0.36 + (fold * 0.52) + (sway.x * 0.95) + (0.10 * sin((sky.x * 5.0) + (emberTime * 0.35) + (fold * 2.0) + own.x)), high = sky.y - foot;
      float ray = emberNoise(vec3((sky.x * 9.0) + (sway.y * 5.0) + (emberTime * 0.10), (emberTime * 0.22) + (fold * 5.0), own.y)).x;
      ray = mix(ray, emberNoise(vec3((sky.x * 24.0) + (sway.y * 9.0), emberTime * 0.3, own.x + fold)).y, 0.35);
      float curtain = smoothstep(-0.07, 0.05, high) * exp(-max(high, 0.0) * mix(4.2, 1.3, ray)) * mix(0.45, 1.25, ray);
      vec3 hue = mix(${rgb(36, 226, 146)}, ${rgb(30, 170, 230)}, smoothstep(0.05, 0.40, high));
      hue = mix(hue, ${rgb(214, 60, 224)}, smoothstep(0.22, 0.75, high + (0.7 * sway.z) + (fold * 0.18)));
      lights += hue * curtain * (0.85 - (fold * 0.15));
    }
    lights *= (0.66 + (0.34 * night) - (0.34 * day)) * (1.0 - (0.40 * under));
    view += lights;
    // Cliffs that all lean out over the edge, the far ones paler. The ice has their reflection too
    for ( float row = 0.0; row < 2.0; row++ ) {
      float lean = at.x - (sky.y * (0.75 - (row * 0.15))), place = (lean * (0.80 + (row * 0.25))) + own[int(row)];
      float slab = floor(place), part = place - slab;
      vec3 which = emberHash(vec3(slab, row, 31.0));
      // Each slab rises slowly to a point, then falls away
      float point = 0.66 + (0.22 * which.y), top = mix(part / point, (1.0 - part) / (1.0 - point), step(point, part));
      float tall = (0.05 + ((0.62 - (row * 0.24)) * mix(0.35, 1.0, which.x) * top)) + (0.10 * (emberNoise(vec3(place * 7.0, row, 4.5)).x - 0.5));
      float rock = smoothstep(-edge, edge, tall - sky.y);
      // Snow and the lights catch their upper sides
      float strata = emberNoise(vec3(place * 3.0, (sky.y * 15.0) - (at.x * 5.0), row + 8.5)).x;
      vec3 stone = mix(${rgb(30, 54, 112)}, ${rgb(9, 14, 42)}, row) * mix(0.6, 1.5, strata);
      stone += mix(${rgb(66, 130, 190)}, ${rgb(150, 186, 222)}, day) * smoothstep(0.13, 0.0, tall - sky.y) * (0.55 - (row * 0.15)) * step(part, point);
      view = mix(view, stone, rock * (1.0 - (0.35 * under)));
      lights *= 1.0 - rock;
      stars *= 1.0 - rock;
    }
    // The ice: dark blue glass with pale cracks and a bright shore
    float crack = abs(emberNoise(vec3(at.x * 2.6, at.y * 7.0, own.z + 3.0)).x - 0.5);
    view = mix(view, view + ${rgb(40, 92, 160)}, under * 0.45);
    view += ${rgb(120, 190, 235)} * under * (1.0 - smoothstep(0.0, 0.03, crack)) * 0.20;
    view += ${rgb(130, 200, 240)} * (1.0 - smoothstep(0.0, 0.045, abs(at.y - shore))) * 0.40;
    // Snow that drifts up rather than down, as there's so little to hold it here
    float white = 0.0;
    for ( float layer = 0.0; layer < 2.0; layer++ ) {
      vec2 rise = vec2(at.x + (sin((emberTime * 0.4) + (at.y * 1.7) + layer) * 0.08), at.y - (emberTime * (0.07 - (layer * 0.025)))) / (0.40 - (layer * 0.14));
      vec3 flake = emberHash(vec3(floor(rise), 60.0 + layer + own.y));
      white += (1.0 - smoothstep(0.03, 0.11, length(fract(rise) - 0.25 - (flake.xy * 0.5)))) * step(0.78, flake.z) * (0.75 - (layer * 0.3));
    }
    view = mix(view, ${rgb(226, 240, 255)}, clamp(white, 0.0, 1.0));
    diffuseColor.rgb = mix(diffuseColor.rgb, view, emberRoom);
    totalEmissiveRadiance += ((view * 0.05) + (lights * 0.22) + (vec3(0.25) * stars * (1.0 - under))) * emberRoom;`,
  ordani: /* glsl */`
    // Silks in every colour among the city's red
    vec3 bend = emberBend((emberSpot / 60.0) + (vec3(0.3, -0.4, 0.35) * emberTime * 0.06)) - 0.5;
    float flow = (dot(emberSpot, vec3(0.42, 0.66, -0.62)) / 34.0) + (bend.x * 2.4) + (emberTime * 0.03);
    float ribbon = floor(flow), part = fract(flow), dye = mod(ribbon, 6.0);
    // Every other one is red. The rest take turns
    vec3 silk = ${rgb(168, 22, 32)};
    if ( dye == 1.0 ) silk = ${rgb(10, 116, 126)};
    else if ( dye == 3.0 ) silk = ${rgb(220, 132, 16)};
    else if ( dye == 5.0 ) silk = ${rgb(98, 40, 140)};
    float fold = 0.5 + (0.5 * sin((part * 12.566) + (bend.y * 7.0)));
    // Each lies over the next, with a gold hem
    silk *= mix(0.55, 1.15, fold) * mix(0.5, 1.0, smoothstep(0.0, 0.14, part));
    silk += ${rgb(255, 214, 170)} * pow(fold, 6.0) * 0.12;
    float hem = smoothstep(0.95, 0.95 + max(emberPixel * 0.045, 0.01), part) * (1.0 - smoothstep(0.985, 1.0, part));
    silk = mix(silk, ${rgb(236, 184, 84)}, hem * 0.85);
    // By day they're bright. At night they're deeper, with warm lamplight drifting over them
    float night = max(emberSky, 0.0), day = max(-emberSky, 0.0);
    float lamp = smoothstep(0.48, 0.78, emberNoise((emberSpot + (vec3(0.5, -0.4, 0.6) * emberTime * 3.0)) / 34.0).z);
    silk *= 1.0 - (0.45 * night) + (0.12 * day);
    silk += ((silk * 1.5) + ${rgb(96, 44, 10)}) * lamp * mix(0.10, 0.62, night);
    diffuseColor.rgb = mix(diffuseColor.rgb, silk, emberRoom);
    totalEmissiveRadiance += silk * mix(0.04, 0.05 + (0.22 * lamp), night) * emberRoom;`,
  tayan: /* glsl */`
    // Brushed steel with light sliding over it, and aethyra glowing through its seams
    float across = dot(emberSpot, vec3(0.62, 0.35, 0.70)), along = dot(emberSpot, vec3(-0.66, 0.72, 0.22));
    float brush = emberNoise(vec3(across * 1.1, along / 26.0, 3.0)).x;
    float gleam = fract((across / 170.0) - (emberTime * 0.085)) - 0.5;
    gleam = exp(-gleam * gleam * 190.0);
    vec3 steel = mix(${rgb(44, 48, 57)}, ${rgb(92, 99, 112)}, brush);
    steel = mix(steel, ${rgb(206, 214, 226)}, gleam * mix(0.35, 0.80, brush));
    vec3 fold = abs(fract((EMBER_TILT * emberSpot / 54.0) + 0.2) - 0.5);
    float seam = min(fold.x, min(fold.y, fold.z)) * 54.0;
    float heat = smoothstep(0.32, 0.72, emberNoise((emberSpot + (vec3(0.5, -0.6, 0.6) * emberTime * 6.0)) / 27.0).y);
    float cut = 1.0 - smoothstep(0.5, 1.3, seam), glow = 1.0 - smoothstep(0.5, 6.0, seam);
    steel = mix(steel, ${rgb(150, 20, 16)}, glow * heat * 0.6);
    steel = mix(steel, mix(${rgb(40, 12, 14)}, ${rgb(255, 92, 60)}, heat), cut);
    diffuseColor.rgb = mix(diffuseColor.rgb, steel, emberRoom);
    totalEmissiveRadiance += ${rgb(255, 46, 26)} * ((cut * 0.8) + (glow * 0.16)) * heat * emberRoom;
    emberGlow = ${rgb(255, 46, 26)} * ((cut * 0.5) + (glow * 0.05)) * heat * emberRoom;`,
  waerd: /* glsl */`
    // Monster hide, with a sheen that slides over the scales as if it still breathes
    vec3 bend = emberNoise(emberSpot / 28.0) - 0.5;
    vec3 p = (EMBER_TILT * emberSpot / 3.6) + (bend * 5.0);
    float scale = dot(sin(p), cos(p.yzx));
    float seam = 1.0 - smoothstep(0.05, 0.42, abs(scale));
    float sheen = smoothstep(0.44, 0.74, emberNoise((emberSpot + (vec3(0.5, 0.6, -0.5) * emberTime * 5.0)) / 34.0).z);
    diffuseColor.rgb *= mix(1.0, mix(1.25, 0.22, seam), emberRoom);
    vec3 shine = mix(${rgb(30, 176, 170)}, ${rgb(158, 214, 120)}, bend.y + 0.5);
    diffuseColor.rgb = mix(diffuseColor.rgb, shine, sheen * (1.0 - seam) * 0.70 * emberRoom);
    totalEmissiveRadiance += shine * sheen * (1.0 - seam) * 0.10 * emberRoom;`,
  katu: /* glsl */`
    // A storm rolling over, and lightning that strikes somewhere new each time
    float cloud = emberSmoke(emberSpot + 200.0, emberTime * 1.4);
    vec3 storm = mix(${rgb(16, 20, 32)}, ${rgb(54, 65, 90)}, smoothstep(0.05, 0.50, cloud));
    storm = mix(storm, ${rgb(136, 150, 176)}, smoothstep(0.50, 1.0, cloud));
    float strike = floor(emberTime / 2.6), since = fract(emberTime / 2.6) * 2.6;
    vec3 place = emberHash(vec3(strike, strike + 3.0, 7.0));
    // Two flashes, close together
    float flash = max(exp(-since * 4.0), step(0.22, since) * exp(-(since - 0.22) * 2.6));
    // More of the storm is lit when Mayis is up, and a second bolt follows the first
    float later = max(since - 1.1, 0.0);
    float again = step(1.1, since) * exp(-later * 3.2) * emberSky;
    // Bolts take the most work, so they're only worked out while they show
    vec3 bolt = vec3(0.0), bolt2 = vec3(0.0);
    float here = 0.0;
    if ( max(flash, again) > 0.008 ) {
      vec3 bent = (emberSpot + ((emberBend((emberSpot / 14.0) + (place * 40.0)) - 0.5) * 24.0)) / 46.0;
      bolt = emberVein(bent + (place * 90.0), 0.9);
      here = smoothstep(0.42, 0.62, emberNoise((emberSpot / 44.0) + (place * 50.0)).y);
      storm = mix(storm, ${rgb(222, 238, 255)}, bolt.y * flash * here);
      if ( again > 0.008 ) {
        bolt2 = emberVein(bent + (emberHash(vec3(strike + 40.0, strike, 11.0)) * 90.0), 0.9);
        storm = mix(storm, ${rgb(222, 238, 255)}, bolt2.y * again);
      }
    }
    here = mix(here, 1.0, 0.6 * emberSky);
    diffuseColor.rgb = mix(diffuseColor.rgb, storm, emberRoom);
    totalEmissiveRadiance += ${rgb(140, 186, 255)} * again * ((bolt2.y * 1.3) + (bolt2.x * 0.35) + (smoothstep(0.4, 1.0, cloud) * 0.14)) * emberRoom;
    totalEmissiveRadiance += ${rgb(140, 186, 255)} * flash * ((bolt.y * here * 1.3) + (bolt.x * here * 0.35) + (smoothstep(0.4, 1.0, cloud) * 0.12)) * emberRoom;
    emberGlow = ${rgb(120, 172, 255)} * ((flash * here * ((bolt.y * 0.8) + (bolt.x * 0.12))) + (again * ((bolt2.y * 0.8) + (bolt2.x * 0.12)))) * emberRoom;`,
  nite: /* glsl */`
    // Plates of basalt, split apart, with lava moving in the gaps between them
    vec3 bend = emberNoise(emberSpot / 11.0) - 0.5;
    vec3 p = (EMBER_TILT * (emberSpot + (bend * 8.0))) / 36.0;
    vec3 cube = floor(p), plate = vec3(0.0), to = vec3(0.0), beside = vec3(0.0);
    float near = 9.0, next = 9.0;
    // The middles of the nearest plate and the one next to it, then how far it is to the edge they share
    for ( int i = 0; i < 27; i++ ) {
      vec3 cell = cube + vec3(i % 3, (i / 3) % 3, i / 9) - 1.0;
      vec3 off = cell + 0.15 + (0.7 * emberHash(cell + 77.0)) - p;
      float far = dot(off, off);
      if ( far < near ) { next = near; beside = to; near = far; to = off; plate = cell; }
      else if ( far < next ) { next = far; beside = off; }
    }
    float gap = 18.0 * (next - near) / max(length(beside - to), 0.0001);
    vec3 own = emberHash(plate + 7.0);
    vec3 flow = emberNoise((emberSpot + (vec3(0.5, -0.6, 0.5) * emberTime * 2.6)) / 15.0);
    float heat = smoothstep(0.20, 0.80, (flow.x * 0.6) + (emberNoise((emberSpot - (vec3(0.4, 0.3, 0.6) * emberTime * 1.4)) / 40.0).y * 0.5));
    float wide = mix(0.7, 1.9, (own.x * 0.4) + (heat * 0.6));
    float crack = 1.0 - smoothstep(wide - 0.45, wide + 0.45, gap);
    float glow = exp(-max(gap - wide, 0.0) * 0.55) * (1.0 - crack);
    vec3 rock = diffuseColor.rgb * mix(0.65, 1.45, own.y);
    // Threads of white and grey through the stone, as through her skin
    float thread = abs((2.0 * emberNoise((emberSpot + (bend * 18.0)) / 12.0).z) - 1.0);
    rock = mix(rock, ${rgb(150, 150, 160)}, (1.0 - smoothstep(0.0, 0.07, thread)) * 0.30 * step(0.35, own.z));
    rock = mix(rock, ${rgb(150, 38, 10)}, glow * mix(0.25, 0.75, heat));
    vec3 lava = mix(${rgb(186, 34, 8)}, ${rgb(255, 118, 18)}, smoothstep(0.05, 0.55, heat));
    lava = mix(lava, ${rgb(255, 196, 70)}, smoothstep(0.60, 1.0, heat) * (1.0 - smoothstep(0.0, wide, gap)));
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(rock, lava, crack), emberRoom);
    totalEmissiveRadiance += ((lava * crack * mix(0.25, 0.55, heat)) + (${rgb(255, 70, 12)} * glow * heat * 0.12)) * emberRoom;
    emberGlow = lava * crack * heat * heat * 0.45 * emberRoom;`,
  spectra: /* glsl */`
    // Magic that never quite looks the same twice: its colours drift, and motes swirl through it
    vec3 bend = emberBend((emberSpot / 40.0) + (vec3(0.5, -0.4, 0.3) * emberTime * 0.06)) - 0.5;
    vec3 veil = emberNoise((emberSpot + (bend * 80.0) + (vec3(0.4, 0.6, 0.5) * emberTime * 3.0)) / 36.0);
    vec3 hue = 0.5 + (0.5 * cos(6.2832 * ((veil.x * 0.9) + (emberTime * 0.03) + vec3(0.02, 0.36, 0.68))));
    hue = mix(${rgb(150, 110, 240)}, hue, 0.55 + (0.40 * emberSky));       // Wilder with Orbis
    vec3 magic = mix(${rgb(36, 20, 84)}, hue * 0.62, smoothstep(0.25, 0.75, veil.y + (0.14 * emberSky)));
    vec3 which, where;
    float away = emberSpeck((emberSpot + (bend * 14.0) - (vec3(0.5, 0.5, -0.6) * emberTime * 3.5)) / 12.0, which, where);
    float mote = 1.0 - smoothstep(0.07, 0.20, away), halo = 1.0 - smoothstep(0.0, 0.35, away);
    float lit = (0.6 + (0.4 * sin((emberTime * 1.7) + (which.z * 6.2832)))) * step(0.30 * (1.0 - emberSky), which.x);
    vec3 spark = mix(vec3(1.0), 0.5 + (0.5 * cos(6.2832 * (which.y + vec3(0.0, 0.33, 0.67)))), 0.45);
    magic = mix(magic, spark, max(mote, halo * halo * 0.4) * lit);
    diffuseColor.rgb = mix(diffuseColor.rgb, magic, emberRoom);
    totalEmissiveRadiance += ((spark * mote * lit * 0.55) + (hue * hue * smoothstep(0.55, 0.80, veil.y) * 0.16)) * (1.0 + (0.7 * emberSky)) * emberRoom;`,
  venave: /* glsl */`
    // The threads of fate, with light running along them, over the Sea of Stars
    vec3 bend = emberNoise((emberSpot / 44.0) + (vec3(0.3, 0.4, -0.3) * emberTime * 0.03)) - 0.5;
    vec3 slow = vec3(0.4, -0.3, 0.5) * emberTime * 0.8;
    vec3 warp = emberVein(((emberSpot + (bend * 50.0) + slow) / 30.0) + 11.0, 0.42);
    vec3 weft = emberVein(((emberSpot - (bend * 50.0) - slow) / 34.0) + 87.0, 0.42);
    float glint = smoothstep(0.50, 0.74, emberNoise((emberSpot - (vec3(0.6, 0.6, 0.5) * emberTime * 10.0)) / 22.0).x);
    float thread = max(warp.y, weft.y) * emberRoom;
    vec3 which, where;
    float away = emberSpeck(emberSpot / 11.0, which, where);
    float twinkle = 0.5 + (0.5 * sin((emberTime * mix(0.7, 1.7, which.y)) + (which.z * 6.2832)));
    float star = (1.0 - smoothstep(0.05, 0.20, away)) * twinkle * step(0.35 - (0.35 * emberSky), which.x) * emberRoom;
    diffuseColor.rgb = mix(diffuseColor.rgb, ${rgb(206, 218, 255)}, star);
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(${rgb(150, 116, 62)}, ${rgb(255, 232, 160)}, glint), thread);
    totalEmissiveRadiance += (${rgb(255, 206, 110)} * thread * mix(0.08, 0.80 + (0.25 * emberSky), glint)) + (${rgb(190, 206, 255)} * star * (0.35 + (0.30 * emberSky)));`,
  sockets: /* glsl */`
    // Souls passing over pale stone on their way to be reborn
    vec3 way = vec3(0.35, 0.80, -0.48);
    float veil = emberSmoke(emberSpot + 170.0, emberTime * 0.8);
    diffuseColor.rgb = mix(diffuseColor.rgb, ${rgb(120, 178, 186)}, smoothstep(0.42, 0.90, veil) * 0.65 * emberRoom);
    vec3 which; vec2 at;
    float size = emberMotif((emberSpot - (way * emberTime * 3.4)) / 42.0, which, at);
    at /= max(size, 0.01);
    // A round head, and a tail that sways behind it
    float tail = clamp((0.45 - at.y) / 1.35, 0.0, 1.0);
    at.x += sin((at.y * 4.5) + (emberTime * 1.8) + (which.z * 6.2832)) * 0.17 * tail;
    float wide = at.y > 0.45 ? sqrt(max(0.09 - ((at.y - 0.45) * (at.y - 0.45)), 0.0)) : 0.30 * (1.0 - tail);
    float soul = (1.0 - smoothstep(wide * 0.45, wide + 0.05, abs(at.x))) * step(0.01, wide) * step(0.5, size) * step(0.15, which.x);
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(${rgb(60, 170, 190)}, ${rgb(8, 112, 146)}, 1.0 - tail), soul * 0.92 * emberRoom);
    // A few carry a star like the ones in his eyes
    vec2 eye = abs(at - vec2(0.0, 0.45));
    float star = (1.0 - smoothstep(0.10, 0.19, sqrt(eye.x) * sqrt(eye.y) * 1.6 + (max(eye.x, eye.y) * 0.45))) * soul * step(0.62, which.y);
    diffuseColor.rgb = mix(diffuseColor.rgb, ${rgb(255, 146, 36)}, star * emberRoom);
    totalEmissiveRadiance += ((${rgb(30, 180, 200)} * soul * 0.16 * (1.0 - star)) + (${rgb(255, 130, 30)} * star * 0.5)) * emberRoom;`,
  steelsong: /* glsl */`
    // Hot steel on the anvil. Each hammer blow lands somewhere new and sends out a ring of heat and sparks
    vec3 grain = emberNoise(emberSpot / vec3(30.0, 24.0, 34.0));
    vec3 steel = mix(${rgb(44, 40, 44)}, ${rgb(116, 106, 106)}, grain.x);
    steel = mix(steel, ${rgb(96, 66, 118)}, smoothstep(0.50, 0.70, grain.y) * 0.55);      // The colours of heated steel
    steel = mix(steel, ${rgb(176, 122, 58)}, smoothstep(0.55, 0.78, grain.z) * 0.60);
    float blow = floor(emberTime / 1.9), since = fract(emberTime / 1.9) * 1.9;
    vec3 place = normalize(emberHash(vec3(blow, blow * 1.7, 5.0)) - 0.5) * 72.0;
    float gone = length(emberSpot - place);
    float ring = exp(-abs(gone - 8.0 - (since * 70.0)) / 7.0) * exp(-since * 1.5);
    float hot = exp(-gone / 30.0) * exp(-since * 0.9);
    vec3 which, where;
    float away = emberSpeck((emberSpot - (normalize(emberSpot - place + 0.01) * since * 26.0)) / 8.0, which, where);
    float spark = (1.0 - smoothstep(0.06, 0.20, away)) * step(0.45, which.x) * exp(-since * 1.8) * (1.0 - smoothstep(20.0, 130.0, gone));
    float glow = clamp((hot * 1.1) + (ring * 0.8), 0.0, 1.0);
    vec3 heat = mix(${rgb(190, 40, 8)}, ${rgb(255, 196, 86)}, smoothstep(0.25, 0.85, glow));
    steel = mix(mix(steel, heat, smoothstep(0.04, 0.55, glow)), ${rgb(255, 236, 170)}, spark);
    diffuseColor.rgb = mix(diffuseColor.rgb, steel, emberRoom);
    totalEmissiveRadiance += ((heat * glow * 0.65) + (${rgb(255, 190, 90)} * spark * 0.8)) * emberRoom;
    emberGlow = ((heat * glow * 0.7) + (${rgb(255, 190, 90)} * spark * 0.8)) * emberRoom;`,
  aythorn: /* glsl */`
    // Flowers opening and closing among creeping vines
    vec3 bend = emberNoise((emberSpot / 24.0) + (vec3(0.3, -0.2, 0.3) * emberTime * 0.04)) - 0.5;
    vec3 vine = emberVein(((emberSpot + (bend * 34.0) + (vec3(0.4, 0.5, -0.4) * emberTime * 0.7)) / 27.0) + 37.0, mix(0.7, 1.9, bend.y + 0.5));
    diffuseColor.rgb = mix(diffuseColor.rgb, ${rgb(12, 30, 14)}, vine.x * 0.65 * emberRoom);
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(${rgb(134, 178, 72)}, ${rgb(128, 104, 74)}, max(-emberSky, 0.0)), vine.y * emberRoom);
    vec3 which; vec2 at;
    float size = emberMotif(emberSpot / 38.0, which, at);
    float open = 0.5 + (0.5 * sin((emberTime * mix(0.35, 0.6, which.y)) + (which.z * 6.2832)));
    // They bloom with the year, and are buds by the Stilling
    open = clamp(open + (0.55 * emberSky), 0.0, 1.0);
    size = max(size * mix(0.38, 0.95, smoothstep(0.1, 0.9, open)) * step(0.6 - (0.15 * emberSky), size), 0.01);
    float angle = atan(at.y, at.x) + (which.x * 6.2832) + (open * 0.7), away = length(at);
    // Six petals, each hooked like a thorn
    float petal = abs(fract((angle / 1.0472) + (away * 0.55)) - 0.5) * 2.0;
    float flower = (1.0 - smoothstep(0.80, 0.98, (away / size) + (petal * petal * 0.75))) * step(0.1, size);
    float middle = 1.0 - smoothstep(size * 0.16, size * 0.26, away);
    vec3 pink = mix(${rgb(250, 160, 206)}, ${rgb(196, 30, 116)}, clamp(away / size, 0.0, 1.0));
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(pink, ${rgb(255, 226, 120)}, middle), flower * emberRoom);
    totalEmissiveRadiance += pink * flower * (0.12 + (0.12 * max(emberSky, 0.0))) * emberRoom;`,
  sitheera: /* glsl */`
    // Eyes opening in the dark. They look about, and blink
    float dark = emberSmoke(emberSpot + 300.0, emberTime * 0.4);
    diffuseColor.rgb *= mix(1.0, mix(0.3, 1.3, dark), emberRoom);
    vec3 which; vec2 at;
    float size = emberMotif(emberSpot / 47.0, which, at);
    size *= step(0.55 - (0.25 * emberSky), size);      // More of them, with Cora
    at = emberTurn(at / max(size, 0.01), (which.x - 0.5) * 1.6);
    float rest = fract((emberTime * mix(0.045, 0.08, which.y)) + which.z);
    float open = smoothstep(0.05, 0.10, rest) * (1.0 - smoothstep(0.86, 0.92, rest));       // Closed for a while
    open = max(open, smoothstep(0.5, 1.0, emberSky));
    float blink = (fract((emberTime * 0.23) + which.x) - 0.5) * 34.0;
    open *= 1.0 - exp(-blink * blink);        // And now and then a blink
    float lid = (0.52 * open * (1.0 - (at.x * at.x))) - abs(at.y);
    float eye = smoothstep(0.0, 0.07, lid) * step(abs(at.x), 1.0) * step(0.1, size);
    vec2 look = vec2(sin((emberTime * 0.5) + (which.y * 40.0)), sin((emberTime * 0.37) + (which.z * 40.0))) * vec2(0.24, 0.07);
    float iris = length(at - look);
    float slit = 1.0 - smoothstep(0.05, 0.10, abs(at.x - look.x) + (abs(at.y - look.y) * 0.16));
    vec3 green = mix(${rgb(190, 255, 120)}, ${rgb(16, 134, 52)}, smoothstep(0.10, 0.48, iris));
    green = mix(green, ${rgb(6, 40, 20)}, smoothstep(0.46, 0.80, iris));
    green *= 1.0 - slit;
    diffuseColor.rgb = mix(diffuseColor.rgb, green, eye * emberRoom);
    // The dark itself glows round them
    totalEmissiveRadiance += ${rgb(40, 190, 80)} * smoothstep(0.45, 0.95, dark) * 0.45 * emberSky * (1.0 - eye) * emberRoom;
    totalEmissiveRadiance += green * eye * (0.55 + (0.45 * emberSky)) * emberRoom;`
};

// How long to leave between pictures when nothing else is moving, in milliseconds
const REDRAW = 50;

// Dice So Nice draws the table as fast as the screen can go while there are dice to pick up. While they lie still, it's kept
// to about 30 times a second, by leaving out a picture this soon after the last, in milliseconds
const STILL = 30;

// How often to check whether the player's back, while Foundry is in a tab they can't see
const HIDDEN = 500;

// Every pixel of every die works this out on every frame, so it's kept short: two or three look-ups of smooth noise,
// which each give three numbers at once
const NOISE = /* glsl */`
  // Which way the die's surface faces here, and how far apart pixels are on it
  vec3 emberFacing;
  // Which way is up for the side's number, and along it. Only for sets that use them
  vec3 emberUp, emberAlong;
  float emberPixel;
  vec3 emberGlow = vec3(0.0);
  // Turned so that a die's flat sides pass through a grid at every depth
  const mat3 EMBER_TILT = mat3(0.36, 0.48, -0.80, -0.80, 0.60, 0.0, 0.48, 0.64, 0.60);
  vec3 emberHash(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.xxy + p.yxx) * p.zyx);
  }
  vec3 emberNoise(vec3 p) {
    vec3 i = floor(p), f = p - i;
    f = f * f * f * ((f * ((f * 6.0) - 15.0)) + 10.0);
    vec2 o = vec2(0.0, 1.0);
    return mix(
      mix(mix(emberHash(i), emberHash(i + o.yxx), f.x), mix(emberHash(i + o.xyx), emberHash(i + o.yyx), f.x), f.y),
      mix(mix(emberHash(i + o.xxy), emberHash(i + o.yxy), f.x), mix(emberHash(i + o.xyy), emberHash(i + 1.0), f.x), f.y), f.z);
  }
  vec3 emberBend(vec3 p) {
    return (emberNoise(p) + (0.4 * emberNoise((p * 2.0) + 7.3))) / 1.4;
  }
  // Soft smoke that drifts and curls, from 0 where it's darkest to 1
  float emberSmoke(vec3 p, float time) {
    vec3 bend = emberBend((p / 30.0) + (vec3(0.4, -0.5, 0.35) * time * 0.06)) - 0.5;
    p += (bend * 48.0) - (vec3(0.35, 0.80, 0.45) * time * 4.5);
    vec3 wide = emberNoise(p / 30.0), fine = emberNoise((p + (wide * 14.0)) / 17.0);
    return clamp(0.44 + (1.15 * (wide.x - 0.5)) + (0.65 * (fine.x - 0.5)), 0.0, 1.0);
  }
  // The glow round a vein, the vein itself, and how thin it is there, for dimming wide patches. Veins run where the noise is halfway
  vec3 emberVein(vec3 along, float wide) {
    float field = (2.0 * emberNoise(along).x) - 1.0;
    // How far it is to the middle of a vein, from how fast the field changes here, so they don't spread into blots
    float pixel = emberPixel;
    float away = abs(field) / max(fwidth(field) / pixel, 0.035);
    // None are thinner than a pixel, or they'd break into dots
    wide = max(wide, pixel * 0.6);
    float soft = max(0.5, pixel * 0.7);
    return vec3(1.0 - smoothstep(wide * 0.5, (wide * 2.2) + 1.5, away), 1.0 - smoothstep(wide - soft, wide + soft, away), smoothstep(0.02, 0.06, fwidth(field) / pixel));
  }
  // How far it is to the nearest star or ember, and some numbers that are its own. There's at most one in each cube of
  // space, so none is cut off
  float emberSpeck(vec3 p, out vec3 which, out vec3 where) {
    p = EMBER_TILT * p;
    vec3 cube = floor(p);
    which = emberHash(cube + 77.0);
    where = emberHash(cube + 177.0);
    return length(p - cube - 0.35 - (0.3 * where));
  }
  vec2 emberTurn(vec2 at, float angle) {
    float c = cos(angle), s = sin(angle);
    return vec2((c * at.x) - (s * at.y), (s * at.x) + (c * at.y));
  }
  // The same for something with a shape, drawn flat on the die: where this is on it, from -1 to 1 each way, and how big it
  // is, up to 1. It's smaller the further its middle is from the die's surface
  // p has to be emberSpot moved and scaled, not bent
  float emberMotif(vec3 p, out vec3 which, out vec2 at) {
    p = EMBER_TILT * p;
    vec3 facing = EMBER_TILT * emberFacing;
    vec3 cube = floor(p);
    which = emberHash(cube + 77.0);
    vec3 off = (p - cube - 0.35 - (0.3 * emberHash(cube + 177.0))) / 0.35;
    vec3 side = normalize(cross(vec3(0.28, 0.90, 0.33), facing));
    at = vec2(dot(off, side), dot(off, cross(facing, side)));
    float deep = dot(off, facing);
    return sqrt(max(0.0, 1.0 - (deep * deep)));
  }`;

// Nothing's drawn on the numbers and edges, so those pixels can skip the work. Not in sets that compare a value with the
// pixels next to it though, as that needs them all worked out
const COMPARES = /fwidth|dFdx|emberVein/;

// Dice So Nice first draws only what glows, with this at 1. Its own way needs a picture of where that is, but we've just worked
// it out, and can leave before all the lighting
const GLOW_ONLY = `if ( globalBloom > 0.5 ) {
      gl_FragColor = vec4(emberGlow * opacity, opacity);
      return;
    }`;

// Which way is up on a side is the same all over it, so each corner of the model looks its side up
const MOST_SIDES = 20;
const LOOK_UP = /* glsl */`
    float emberNearest = -2.0;
    for ( int i = 0; i < ${MOST_SIDES}; i++ ) {
      float near = dot(normal, emberSides[i * 2]);
      if ( near > emberNearest ) { emberNearest = near; emberTop = emberSides[(i * 2) + 1]; }
    }`;

const UPRIGHT = /* glsl */`
    emberUp = emberTop;
    // Dice So Nice turns the d2, so work its out from how the picture runs over it. That goes wrong between the parts that a
    // side is made of, but it's always along one of the model's own axes, so take the nearest
    if ( emberReach > 80.0 ) {
      vec2 emberAcross = dFdx(vMapUv * 7.0), emberDown = dFdy(vMapUv * 7.0);
      emberUp = ((dFdx(emberSpot) * emberDown.x) - (dFdy(emberSpot) * emberAcross.x)) * sign((emberAcross.x * emberDown.y) - (emberAcross.y * emberDown.x));
      emberUp = normalize(emberUp - (emberFacing * dot(emberUp, emberFacing)));
      vec3 emberMost = abs(emberUp);
      emberUp = sign(emberUp) * step(max(emberMost.x, max(emberMost.y, emberMost.z)), emberMost);
    }
    emberAlong = cross(emberUp, emberFacing);`;

/** The sides of a die for `LOOK_UP`: which way each faces, then its up. Every die's list is as long, as they share a shader. */
const sidesFor = die => {
  const sides = (SIDES[die] ?? SIDES.d20).flat(2);
  return [...sides, ...Array(MOST_SIDES * 6 - sides.length).fill(0)];
};

/** How far the middle of each die's sides is from their edges, from tools/dice/shapes.py. */
export const REACH = { d2: 90, d4: 56.6, d6: 52, d8: 40.8, d10: 29.2, d12: 44.2, d20: 30.4, d100: 29.2, df: 52 };

const upright = set => ANIMATED[set].includes("emberUp");

const glows = set => ANIMATED[set].includes("emberGlow");

/** Whether Katu's lightning is about to show or hasn't faded yet. Between strikes there's no need to draw the glow. */
const lightning = (time, sky) => ((time % 2.6) < 1.6) || ((time % 2.6) > 2.4) || (sky > 0.05);

/** Dice So Nice only draws the glow if something on the table has a colour here. It's far too dark to see. */
const light = (material, on) => material.emissive?.setScalar(on ? 0.0001 : 0);

/** Whether a material is from one of our models that can move. Ghost dice and coins can't. */
const canMove = material => !!(material.userData?.animated || material.userData?.stopped);

/**
 * Add a set's movement to its material's shader.
 * @param {object} shader
 * @param {string} set
 * @param {{value: number}} time    Dice So Nice's clock, in seconds.
 * @param {boolean} moving          Whether whoever rolled wants movement. If not, everything is drawn but stays still.
 * @param {string} [die]            Which die it is, such as "d20".
 */
export function addMovement(shader, set, time, moving, die = "d20") {
  shader.uniforms.emberTime = moving ? time : { value: 0 };
  Object.assign(shader.uniforms, skyUniforms(set));
  shader.uniforms.emberReach = { value: REACH[die] ?? REACH.d20 };
  const stands = upright(set);
  if ( stands ) shader.uniforms.emberSides = { value: sidesFor(die) };
  shader.vertexShader = `varying vec3 emberSpot;\n${stands ? `varying vec3 emberTop;\nuniform vec3 emberSides[${MOST_SIDES * 2}];\n` : ""}${shader.vertexShader}`
    .replace("#include <begin_vertex>", `#include <begin_vertex>\nemberSpot = position;${stands ? LOOK_UP : ""}`);
  // The picture's alpha isn't how see-through it is, so put that back for when Dice So Nice fades the dice out
  shader.fragmentShader = `uniform float emberTime;\nuniform float emberSky;\nuniform float emberReach;\nuniform float emberMoons[${MOONS.length}];\nvarying vec3 emberSpot;\n${stands ? "varying vec3 emberTop;\n" : ""}${NOISE}\n${shader.fragmentShader}`
    .replace("#include <map_fragment>", `#include <map_fragment>
    float emberRoom = clamp((sampledDiffuseColor.a - 0.1) / 0.9, 0.0, 1.0);
    diffuseColor.a = opacity;
    emberFacing = normalize(cross(dFdx(emberSpot), dFdy(emberSpot)));
    emberPixel = max(length(fwidth(emberSpot)), 0.0001);
    ${stands ? UPRIGHT : ""}
    ${COMPARES.test(ANIMATED[set]) ? "" : "if ( emberRoom > 0.0 ) "}{ ${ANIMATED[set]} }
    ${glows(set) && shader.uniforms.globalBloom ? GLOW_ONLY : ""}`);
}

/**
 * Make drawing the table cheaper while nothing on it moves. Dice So Nice draws it as fast as the screen can go for as long as
 * there are dice to pick up, and each time it draws every shadow again, and the glow over the whole screen. This leaves out
 * some pictures, and keeps the shadows from last time. The screen goes on showing the last picture when one's left out. The
 * glow is drawn with every picture, as what glows moves, and would jump if it were kept.
 * @param {object} box                Dice So Nice's table.
 * @param {() => boolean} ours        Whether any of our dice are on it. If not, this does nothing.
 */
function saveWork(box, ours) {
  const { renderScene } = box;
  let places = [];
  let drawn = -Infinity;

  /** Whether everything is where it was for the last picture. Fading dice count as moving. */
  const still = () => {
    const now = (box.scene?.children ?? []).flatMap(o => [o.id, o.visible, ...(o.position ?? []), ...(o.quaternion ?? []), o.scale?.x]);
    const same = (now.length === places.length) && now.every((n, i) => n === places[i]);
    places = now;
    return same && !box.fadingDice?.length;
  };

  /** Whether another pack's dice are glowing. Those are left as they are. */
  const others = () => {
    let found = false;
    box.scene?.traverseVisible?.(({ material }) => {
      const { r, g, b } = material?.emissive ?? {};
      if ( ((r + g + b) > 0) && !canMove(material) ) found = true;
    });
    return found;
  };

  box.renderScene = function(...args) {
    const nothingMoved = still();
    // Dice So Nice's effects, and dice being thrown or carried, need every picture
    const saving = ours() && nothingMoved && !box.diceAnimating;
    const now = performance.now();
    if ( saving && ((now - drawn) < STILL) && !others() ) return;
    drawn = now;
    const shadows = saving ? box.renderer?.shadowMap : null;
    const update = shadows?.autoUpdate;
    if ( shadows ) shadows.autoUpdate = false;
    try {
      renderScene.apply(this, args);
    } finally {
      if ( shadows ) shadows.autoUpdate = update;
    }
  };
}

/**
 * Keep the table drawn while there are animated dice on it, but no more often than slow movement needs. Dice So Nice
 * would do it for a material with a `mixer`, but as fast as the screen can go.
 * @param {object} dice3d
 * @returns {(scene: object) => void}  To call whenever an animated die is drawn. It stops by itself once none are.
 */
export function keepDrawing(dice3d) {
  let drawn = 0;
  let timer = null;
  let saving = null;
  const wait = ms => { timer = setTimeout(next, ms); };
  const next = () => {
    timer = null;
    // Dice So Nice may be drawing already, such as while dice roll
    const left = drawn + REDRAW - performance.now();
    if ( left > 1 ) wait(left);
    else if ( globalThis.document?.hidden ) wait(HIDDEN);
    else dice3d.box?.renderScene();
  };
  return scene => {
    if ( scene !== dice3d.box?.scene ) return;      // The preview in its settings, which draws itself
    drawn = performance.now();
    if ( saving !== dice3d.box ) {
      saving = dice3d.box;
      saveWork(saving, () => (performance.now() - drawn) < (4 * REDRAW));
    }
    if ( timer === null ) wait(REDRAW);
  };
}

/**
 * Add the choice to the options of each set that moves, in Dice So Nice's settings. Whoever rolls picks, and everyone sees the same.
 * @param {object} factory                    Dice So Nice's `DiceFactory`.
 * @param {(key: string) => string} localize
 */
export function offerMovement(factory, localize) {
  for ( const set of Object.keys(ANIMATED) ) {
    const system = factory?.systems?.get(systemId(set));
    if ( !system?.addSettingBoolean ) continue;
    system.addSettingBoolean({ id: "animate", name: localize("SOGROM_EMBER_DICE.Animate.Name"), defaultValue: true });
    // It read what's saved when it was added, before it had this
    system.loadSettings();
  }
}

/**
 * Make the animated sets move. If Dice So Nice has changed too much for that, they're left without what moves.
 * @param {object} dice3d         Dice So Nice's API.
 */
export function animateDice(dice3d) {
  const redraw = keepDrawing(dice3d);
  for ( const set of Object.keys(ANIMATED) ) {
    const system = dice3d.DiceFactory?.systems?.get(systemId(set));
    const time = dice3d.uniforms?.time;
    const sky = skyUniforms(set).emberSky;
    if ( !time || !system?.registerProcessMaterialCallback || !system.registerBeforeShaderCompileCallback ) continue;
    system.registerProcessMaterialCallback((type, material, appearance) => {
      if ( !canMove(material) ) return;
      material.userData.emberDie = type;
      // Whoever rolls can have theirs stay still. Dice with different options never share a material. Dice So Nice 7 draws dice
      // that are `animated` on every frame, so those mustn't be
      const moving = appearance?.systemSettings?.animate !== false;
      Object.assign(material.userData, { animated: moving, stopped: !moving });
      // Materials with the same key share a compiled shader, and by default all of Dice So Nice's models have the same
      // one. Without its own, this set's fire, stars or eyes would turn up on other dice
      material.customProgramCacheKey = () => `${systemId(set)}-animated`;
      if ( glows(set) ) light(material, true);
      if ( !moving ) return;
      material.onBeforeRender = (renderer, scene) => {
        if ( set === "katu" ) light(material, lightning(time.value, sky.value));
        redraw(scene);
      };
    });
    system.registerBeforeShaderCompileCallback((shader, material) => {
      if ( canMove(material) ) addMovement(shader, set, time, material.userData.animated, material.userData.emberDie);
    });
  }
}
