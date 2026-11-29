// Local wall-clock lighting, independent of the animation clock. These are
// artistic day phases, not location/season-dependent sunrise calculations.
export const NIGHT_ENVIRONMENT = Object.freeze({
  skyDeep: "#0c1028", skyMid: "#20163c", skyLight: "#3a2157", skyGlow: "#803762",
  city: "#101b2e", cityEdge: "#25374b", cityWindow: "#30465b", cityAccent: "#64445b",
  ambient: "#808080", light: "#91faff",
});

const DAWN = Object.freeze({
  skyDeep: "#545677", skyMid: "#98788d", skyLight: "#d59c99", skyGlow: "#f3c69e",
  city: "#3f4059", cityEdge: "#8b7b8e", cityWindow: "#b3abb3", cityAccent: "#e5b591",
  ambient: "#f2ad83", light: "#ffd6a6",
});
const DAY = Object.freeze({
  skyDeep: "#518eb8", skyMid: "#6fabca", skyLight: "#a6cfda", skyGlow: "#eadbb5",
  city: "#334e67", cityEdge: "#607d8b", cityWindow: "#7695a2", cityAccent: "#88a8b4",
  ambient: "#ecf1e4", light: "#fff0bf",
});
const DUSK = Object.freeze({
  skyDeep: "#373452", skyMid: "#75476b", skyLight: "#b46982", skyGlow: "#ec9c83",
  city: "#272c46", cityEdge: "#66556f", cityWindow: "#c6a67c", cityAccent: "#b974a0",
  ambient: "#c785ac", light: "#ffb68d",
});
const KEYFRAMES = Object.freeze([
  [0, NIGHT_ENVIRONMENT], [5, NIGHT_ENVIRONMENT], [6.5, DAWN],
  [9, DAY], [16, DAY], [18, DUSK], [20, NIGHT_ENVIRONMENT], [24, NIGHT_ENVIRONMENT],
].map(([hour, colors]) => Object.freeze({ hour, colors })));

function blendColor(from, to, amount) {
  let color = "#";
  for (const offset of [1, 3, 5]) {
    const start = parseInt(from.slice(offset, offset + 2), 16);
    const end = parseInt(to.slice(offset, offset + 2), 16);
    color += Math.round(start + (end - start) * amount).toString(16).padStart(2, "0");
  }
  return color;
}

export function getEnvironment(date) {
  // A stable night fallback also keeps standalone renderer calls deterministic.
  if (!(date instanceof Date) || !Number.isFinite(date.getTime())) return NIGHT_ENVIRONMENT;
  const hour = date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600 + date.getMilliseconds() / 3600000;
  const endIndex = KEYFRAMES.findIndex((frame) => frame.hour > hour);
  const start = KEYFRAMES[endIndex - 1];
  const end = KEYFRAMES[endIndex];
  if (start.colors === end.colors) return start.colors;
  const amount = (hour - start.hour) / (end.hour - start.hour);
  return Object.freeze(Object.fromEntries(Object.keys(NIGHT_ENVIRONMENT)
    .map((key) => [key, blendColor(start.colors[key], end.colors[key], amount)])));
}
