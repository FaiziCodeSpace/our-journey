/**
 * Every kind of card has its own picture, not just its own symbol, and each
 * colour also has its own shape and written name. All original artwork.
 */
export const COLOR = {
  red: { hex: "#DE2C45", deep: "#A3142B", name: "Red" },
  yellow: { hex: "#FFC926", deep: "#C98A00", name: "Yellow" },
  green: { hex: "#1E9E57", deep: "#0B6B36", name: "Green" },
  blue: { hex: "#2467E3", deep: "#123F9C", name: "Blue" },
};
const SHAPE = {
  red: "M0-3.500C-3-9-11-7-10 0c.6 5 6 8 10 11 4-3 9.4-6 10-11C11-7 3-9 0-3.500z",
  yellow: "M0-10l3 6.5 7 .8-5.2 4.8 1.5 7L0 5.6-6.3 9.100l1.5-7L-10-2.700l7-.800z",
  green: "M0-10a5 5 0 0 1 4.7 6.700A5 5 0 1 1 2 5l2 5h-8l2-5a5 5 0 1 1-2.7-8.300A5 5 0 0 1 0-10z",
  blue: "M0-11C5-4 8-1 8 3.500A8 8 0 0 1-8 3.500C-8-1-5-4 0-11z",
};
export const SPOKEN = { skip: "skip", reverse: "reverse", wild: "colour change", "+2": "plus two", "+4": "plus four" };
export const cardName = (c) => (c.c === "wild" ? SPOKEN[c.v] : `${COLOR[c.c].name} ${SPOKEN[c.v] || c.v}`);

export function Shape({ color, x = 0, y = 0, s = 1, fill = "#fff" }) {
  return <path d={SHAPE[color]} transform={`translate(${x} ${y}) scale(${s})`} fill={fill} />;
}
const font = { fontFamily: "var(--font-ui)", fontWeight: 700 };
const T = ({ x, y, size, fill = "#fff", stroke, w = 0, children, anchor = "middle" }) => (
  <text x={x} y={y} fontSize={size} fill={fill} textAnchor={anchor} stroke={stroke} strokeWidth={w} paintOrder="stroke" strokeLinejoin="round" style={font}>{children}</text>
);
const mini = (x, y, r, fill, key) => <rect key={key} x={-13} y={-19} width={26} height={38} rx={5} fill={fill} stroke="#fff" strokeWidth={3} transform={`translate(${x} ${y}) rotate(${r})`} />;

function Art({ card, chosen }) {
  const { v } = card;
  const c = COLOR[card.c];
  if (v === "+4") {
    return (
      <>
        <rect width="100" height="150" fill="#1E1420" />
        {chosen && <rect y="112" width="100" height="38" fill={COLOR[chosen].hex} />}
        {["red", "yellow", "green", "blue"].map((k, i) => mini(26 + i * 16, 52 + Math.abs(i - 1.5) * 5, -24 + i * 16, COLOR[k].hex, k))}
        <T x={50} y={107} size={42} stroke="#1E1420" w={7}>+4</T>
        <T x={50} y={137} size={13}>{chosen ? COLOR[chosen].name.toUpperCase() : "PICK COLOUR"}</T>
      </>
    );
  }
  if (v === "wild") {
    const heart = "M50 48C41 28 14 34 17 58c2 18 20 28 33 40 13-12 31-22 33-40 3-24-24-30-33-10z";
    return (
      <>
        <rect width="100" height="150" fill="#fff" />
        {chosen && <rect y="112" width="100" height="38" fill={COLOR[chosen].hex} />}
        <clipPath id={`h${card.id}`}><path d={heart} /></clipPath>
        <g clipPath={`url(#h${card.id})`}>
          <rect x="0" y="20" width="50" height="42" fill={COLOR.red.hex} /><rect x="50" y="20" width="50" height="42" fill={COLOR.yellow.hex} />
          <rect x="0" y="62" width="50" height="42" fill={COLOR.blue.hex} /><rect x="50" y="62" width="50" height="42" fill={COLOR.green.hex} />
        </g>
        <path d={heart} fill="none" stroke="#1E1420" strokeWidth="4" />
        <T x={50} y={137} size={13} fill={chosen && chosen !== "yellow" ? "#fff" : "#1E1420"}>{chosen ? COLOR[chosen].name.toUpperCase() : "PICK COLOUR"}</T>
      </>
    );
  }
  const ink = card.c === "yellow" ? "#3A2500" : "#fff";
  const foot = <><rect y="124" width="100" height="26" fill={c.deep} /><T x={50} y={142} size={14}>{c.name.toUpperCase()}</T></>;
  if (v === "+2") {
    return (
      <>
        <rect width="100" height="150" fill="#fff" />
        <path d="M0 0h100L0 150z" fill={c.hex} />
        {mini(38, 62, -14, c.deep, "a")}{mini(62, 66, 12, c.hex, "b")}
        <T x={50} y={112} size={38} fill={c.deep} stroke="#fff" w={8}>+2</T>{foot}
      </>
    );
  }
  if (v === "skip") {
    return (
      <>
        <rect width="100" height="150" fill={c.hex} />
        <circle cx="50" cy="64" r="27" fill="#fff" stroke={c.deep} strokeWidth="9" /><path d="M31 83l38-38" stroke={c.deep} strokeWidth="9" />
        <T x={50} y={114} size={17} fill={ink}>SKIP</T>{foot}
      </>
    );
  }
  if (v === "reverse") {
    return (
      <>
        <rect width="100" height="150" fill={c.hex} />
        <g fill="#fff" stroke={c.deep} strokeWidth="3" strokeLinejoin="round"><path d="M20 56h36V43l26 20-26 20V70H20z" transform="translate(0 -14)" /><path d="M80 78H44V65L18 85l26 20V92h36z" transform="translate(0 -10)" /></g>
        <T x={50} y={117} size={13} fill={ink}>REVERSE</T>{foot}
      </>
    );
  }
  return (
    <>
      <rect width="100" height="150" fill={c.hex} />
      <Shape color={card.c} x={50} y={68} s={4} fill="#fff" />
      <T x={50} y={86} size={50} fill={c.deep}>{v}</T>
      {(v === "6" || v === "9") && <rect x="37" y="92" width="26" height="4" rx="2" fill={c.deep} />}
      {foot}
    </>
  );
}

/** Top-left corner: always readable, because hands overlap from the right. */
function Corner({ card }) {
  const c = COLOR[card.c];
  const text = { skip: "⊘", reverse: "⇄", wild: "?" }[card.v] || card.v;
  return (
    <>
      <path d="M0 0h42v20a22 22 0 0 1-22 22H0z" fill={c ? "#fff" : card.v === "+4" ? "#fff" : "#1E1420"} />
      <T x={18} y={text.length > 1 ? 21 : 22} size={text.length > 1 ? 19 : 23} fill={c ? c.deep : card.v === "+4" ? "#1E1420" : "#fff"}>{text}</T>
      {c ? <Shape color={card.c} x={14} y={32} s={0.66} fill={c.hex} /> : ["red", "yellow", "green", "blue"].map((k, i) => <circle key={k} cx={7 + i * 7.5} cy={31} r={3.2} fill={COLOR[k].hex} />)}
    </>
  );
}

export function Card({ card, back, chosen, width = 76, style }) {
  return (
    <span className="block shrink-0 overflow-hidden bg-white" style={{ width, height: width * 1.5, borderRadius: width * 0.15, border: "3px solid #fff", boxShadow: "0 2px 7px rgba(0,0,0,.4)", ...style }}>
      <svg viewBox="0 0 100 150" className="block h-full w-full" aria-hidden="true" preserveAspectRatio="none">
        {back ? (
          <>
            <rect width="100" height="150" fill="#5B2A3F" />
            {Array.from({ length: 24 }, (_, i) => <Shape key={i} color="red" x={12 + (i % 4) * 25} y={14 + Math.floor(i / 4) * 25} s={0.5} fill="#7D3F58" />)}
            <circle cx="50" cy="75" r="26" fill="#F7D9E3" /><Shape color="red" x={50} y={74} s={1.7} fill="#B5384F" />
          </>
        ) : (
          <><Art card={card} chosen={chosen} /><Corner card={card} /></>
        )}
      </svg>
    </span>
  );
}
