/**
 * The two of you, drawn as little chibi faces. Used on the map (as an SVG
 * string) and in the games (through <Avatar />).
 * mood: happy | wow | love | think
 */
const HAIR = { me: "#3A2A2A", her: "#4A2B2E" };
const SKIN = "#FFDCC2";

function eyes(mood, who) {
  const y = 58;
  if (mood === "love")
    return [36, 64].map((x) => `<path d="M${x} ${y + 6}c-9-6-8-13-3.5-13 2 0 3.5 1.5 3.5 3 0-1.5 1.5-3 3.5-3 4.5 0 5.5 7-3.5 13z" fill="#E8476A"/>`).join("");
  const r = mood === "wow" ? 7.2 : 6.2;
  const look = mood === "think" ? -2 : 0;
  const lash = who === "her" ? (x, s) => `<path d="M${x + s * 5} ${y - 5}l${s * 4}-3M${x + s * 6} ${y - 2}l${s * 4.5}-1" stroke="#3A2226" stroke-width="1.8" stroke-linecap="round"/>` : () => "";
  return `<g class="av-eyes">${[[36, -1], [64, 1]].map(([x, s]) => `<ellipse cx="${x}" cy="${y}" rx="${r - 0.8}" ry="${r}" fill="#3A2226"/><circle cx="${x + 1.8}" cy="${y - 2.5 + look}" r="2.3" fill="#fff"/><circle cx="${x - 2}" cy="${y + 2.5 + look}" r="1.1" fill="#fff"/>${lash(x, s)}`).join("")}</g>`;
}

function mouth(mood) {
  if (mood === "wow") return `<ellipse cx="50" cy="71" rx="3.6" ry="4.6" fill="#B5384F"/>`;
  if (mood === "think") return `<path d="M46 71h7" stroke="#8A4A45" stroke-width="2.2" stroke-linecap="round"/>`;
  if (mood === "love") return `<path d="M43 68q7 10 14 0z" fill="#B5384F"/>`;
  return `<path d="M44.5 68.500q2.7 4 5.5 0 2.8 4 5.5 0" stroke="#8A4A45" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
}

function face(who, mood) {
  const h = HAIR[who];
  const blush = `<ellipse cx="27.5" cy="67" rx="5.5" ry="3.4" fill="#FF9DA9" opacity=".75"/><ellipse cx="72.5" cy="67" rx="5.5" ry="3.4" fill="#FF9DA9" opacity=".75"/>`;
  if (who === "her") {
    return `<path d="M50 12C22 12 13 34 14 56c.5 16-3 26-6 32 10 5 22 3 27-2h30c5 5 17 7 27 2-3-6-6.5-16-6-32 1-22-8-44-36-44z" fill="${h}"/>
      <path d="M30 100c0-12 9-17 20-17s20 5 20 17z" fill="#F582AE"/><path d="M42 84q8 7 16 0" fill="#fff"/>
      <ellipse cx="50" cy="56" rx="31" ry="28.5" fill="${SKIN}"/>${blush}${eyes(mood, who)}${mouth(mood)}
      <path d="M18.5 55C17 29 34 19 50 19s33 10 31.5 36c-4-7-7-12-9-18-4 6-15 9-26 7 2-2 3-4 3.5-7-6 8-19 9-24 7-3 3-5 7-7.5 11z" fill="${h}"/>
      <path d="M36 24q10-5 22-3" stroke="#8A5A5A" stroke-width="2.5" fill="none" stroke-linecap="round" opacity=".7"/>
      <g transform="translate(74 27) rotate(18)"><path d="M0 0C-5-9-15-8-14 0c-1 8 9 9 14 0zM0 0c5-9 15-8 14 0 1 8-9 9-14 0z" fill="#FF6F9C"/><circle r="3.6" fill="#FFB3CB"/></g>`;
  }
  return `<path d="M28 100c0-12 9-18 22-18s22 6 22 18z" fill="#5B9BF3"/><path d="M41 83q9 9 18 0l-2 7q-7 5-14 0z" fill="#3E7BD6"/>
    <circle cx="19" cy="60" r="6" fill="${SKIN}"/><circle cx="81" cy="60" r="6" fill="${SKIN}"/>
    <ellipse cx="50" cy="56" rx="31" ry="28.5" fill="${SKIN}"/>${blush}${eyes(mood, who)}${mouth(mood)}
    <path d="M18 54C12 30 24 17 38 17c2-5 8-8 12-6-1 1-1.5 2.5-1 4 5-3 12-2 15 2-2 0-3 .5-3.5 1.500C78 21 88 34 82 54c-2-6-4-10-7-13-2 2-5 3.5-8 4 1-2 1.5-4 1.5-6-6 5-15 7-22 6 2-1.5 3-3 3.5-5-7 5-16 6-22 5-4 2-7 5-10 9z" fill="${h}"/>
    <path d="M34 25q9-5 19-3" stroke="#77605C" stroke-width="2.5" fill="none" stroke-linecap="round" opacity=".7"/>`;
}

export function avatarSvg(who, { mood = "happy", size = 56 } = {}) {
  return `<svg viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true">${face(who, mood)}</svg>`.replace(/(\.\d)00/g, "$1");
}
