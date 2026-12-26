import { avatarSvg } from "@/lib/avatar";
import { IDENTITY_META } from "@/lib/identity";

/** A round, cute portrait of one of you. The SVG is our own fixed markup. */
export default function Avatar({ who, mood = "happy", size = 56, className = "" }) {
  const { color, colorSoft } = IDENTITY_META[who];
  return (
    <span
      className={`inline-block shrink-0 rounded-full overflow-hidden ${className}`}
      style={{ width: size, height: size, background: colorSoft, boxShadow: `0 0 0 3px #fff, 0 0 0 5px ${color}` }}
      dangerouslySetInnerHTML={{ __html: avatarSvg(who, { mood, size }) }}
    />
  );
}
