import type { CSSProperties } from "react";

const raw: Record<string, string> = {
  compass: `<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="21" fill="#FFF6E6"/><circle cx="32" cy="32" r="21" fill="none" stroke="#6C5BC9" stroke-width="4"/><path d="M41 23 L35.5 35.5 L23 41 L28.5 28.5 Z" fill="#F7C36B"/><path d="M41 23 L35.5 35.5 L28.5 28.5 Z" fill="#F2855B"/><circle cx="32" cy="32" r="3.2" fill="#fff"/></svg>`,
  data: `<svg viewBox="0 0 64 64"><rect x="11" y="36" width="11" height="18" rx="4.5" fill="#8FD9C4"/><rect x="26.5" y="26" width="11" height="28" rx="4.5" fill="#5FC9B2"/><rect x="42" y="15" width="11" height="39" rx="4.5" fill="#2F9E8F"/><path d="M18 18 q-6 -9 -13 -5 q4 9 13 5z" fill="#8FE4CC"/><path d="M18 18 q2 -10 9 -11 q2 10 -9 11z" fill="#63CFB4"/><path d="M18 19 v8" stroke="#43B598" stroke-width="3" stroke-linecap="round"/><circle cx="49" cy="10" r="3" fill="#F7C36B"/></svg>`,
  train: `<svg viewBox="0 0 64 64"><rect x="8" y="27" width="7" height="11" rx="3.5" fill="#F3B055"/><rect x="49" y="27" width="7" height="11" rx="3.5" fill="#F3B055"/><rect x="13" y="17" width="38" height="32" rx="13" fill="#FFF6E6" stroke="#E7A77F" stroke-width="3"/><rect x="18.5" y="23.5" width="27" height="18" rx="9" fill="#33306B"/><circle cx="26" cy="32.5" r="3.2" fill="#8FE4CC"/><circle cx="38" cy="32.5" r="3.2" fill="#8FE4CC"/><path d="M32 17 v-5" stroke="#43B598" stroke-width="3.4" stroke-linecap="round"/><circle cx="32" cy="9.5" r="3.6" fill="#F7C36B"/></svg>`,
  chat: `<svg viewBox="0 0 64 64"><rect x="8" y="12" width="35" height="25" rx="10.5" fill="#5B9BE6"/><path d="M17 35 l-3 9 l11 -8z" fill="#5B9BE6"/><circle cx="19" cy="24.5" r="2.7" fill="#fff"/><circle cx="28" cy="24.5" r="2.7" fill="#fff"/><circle cx="37" cy="24.5" r="2.7" fill="#fff"/><rect x="29" y="29" width="27" height="19" rx="8.5" fill="#F7C36B"/><path d="M48 47 l3 7 l-10 -6z" fill="#F7C36B"/><path d="M36 38.5 h13 M36 42.5 h8" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/></svg>`,
  detect: `<svg viewBox="0 0 64 64"><circle cx="27" cy="27" r="17" fill="#FFF6E6" stroke="#6C5BC9" stroke-width="4.5"/><path d="M40 40 l13 13" stroke="#6C5BC9" stroke-width="5.5" stroke-linecap="round"/><path d="M17 27 q10 -11 20 0 q-10 11 -20 0z" fill="#F7C36B"/><circle cx="27" cy="27" r="4.2" fill="#3A316B"/><circle cx="28.4" cy="25.6" r="1.4" fill="#fff"/></svg>`,
  create: `<svg viewBox="0 0 64 64"><path d="M18 38 L10 49 L21 46 Z" fill="#F2855B"/><path d="M46 38 L54 49 L43 46 Z" fill="#F2855B"/><path d="M32 7 C42 13 46 26 44 41 L20 41 C18 26 22 13 32 7 Z" fill="#FFF6E6" stroke="#6C5BC9" stroke-width="3"/><circle cx="32" cy="24" r="6.2" fill="#8FD9C4" stroke="#6C5BC9" stroke-width="3"/><path d="M26 46 q6 12 12 0 q-6 5 -12 0z" fill="#F7C36B"/></svg>`,
};

export function IslandIcon({ name, size = 64, style }: { name: string; size?: number; style?: CSSProperties }) {
  const html = { __html: raw[name] ?? raw.compass };
  return <span style={{ display: "block", width: size, height: size, ...style }} dangerouslySetInnerHTML={html} />;
}

export function SproutMark({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <path d="M12 1.8 Q13.5 10.5 22.2 12 Q13.5 13.5 12 22.2 Q10.5 13.5 1.8 12 Q10.5 10.5 12 1.8 Z" fill="#FFD98E" />
      <circle cx="18.4" cy="5.6" r="1.7" fill="#FFF6E6" />
    </svg>
  );
}

export function StarIcon({ size = 14, color = "#F7C36B", empty = false }: { size?: number; color?: string; empty?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" style={{ flex: "none" }} aria-hidden>
      <path d="M12 2.6 l2.9 6 l6.6 .9 l-4.8 4.6 l1.2 6.6 L12 17.6 L6.1 20.7 l1.2 -6.6 L2.5 9.5 l6.6 -.9 z" fill={empty ? "#DED7C8" : color} />
    </svg>
  );
}

export function Spark({ size = 14, color = "#FFD98E" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <path d="M12 2 Q13.4 10.6 22 12 Q13.4 13.4 12 22 Q10.6 13.4 2 12 Q10.6 10.6 12 2 Z" fill={color} />
    </svg>
  );
}

export function LockIcon({ size = 12, color = "#9B97B3" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" style={{ flex: "none" }} aria-hidden>
      <rect x="4.5" y="10" width="15" height="11" rx="3" fill={color} />
      <path d="M8 10 V7.5 a4 4 0 0 1 8 0 V10" fill="none" stroke={color} strokeWidth="2.6" />
    </svg>
  );
}

export function CheckIcon({ size = 12, color = "#fff" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" style={{ flex: "none" }} aria-hidden>
      <path d="M4.5 12.5 L10 18 L19.5 6.5" fill="none" stroke={color} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ArrowIcon({ size = 16, color = "currentColor" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <path d="M4 12 h15 M13 6 l6 6 l-6 6" fill="none" stroke={color} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Mascot({ size = 150, mood = "happy" }: { size?: number; mood?: "happy" | "think" }) {
  return (
    <svg width={size} height={Math.round(size * 1.25)} viewBox="0 0 120 150" aria-label="小芽机器人" style={{ display: "block" }}>
      <ellipse cx="60" cy="140" rx="34" ry="8" fill="#1E5F5E" opacity=".16" />
      <rect x="41" y="102" width="14" height="30" rx="7" fill="#E8A548" />
      <rect x="65" y="102" width="14" height="30" rx="7" fill="#E8A548" />
      <rect x="36" y="128" width="22" height="10" rx="5" fill="#F7E8CF" />
      <rect x="62" y="128" width="22" height="10" rx="5" fill="#F7E8CF" />
      <rect x="34" y="68" width="52" height="46" rx="20" fill="#F7C36B" />
      <rect x="34" y="68" width="52" height="22" rx="16" fill="#FFE0A6" opacity=".6" />
      <circle cx="60" cy="93" r="10" fill="#FFF6E6" />
      <path d="M55.5 92 l3.4 3.6 l6.4 -7.4" fill="none" stroke="#F2855B" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="20" y="72" width="13" height="28" rx="6.5" fill="#F3B055" transform="rotate(18 26 72)" />
      <rect x="87" y="72" width="13" height="28" rx="6.5" fill="#F3B055" transform="rotate(-30 94 72)" />
      <rect x="24" y="16" width="72" height="62" rx="27" fill="#FFF6E6" />
      <rect x="24" y="16" width="72" height="62" rx="27" fill="none" stroke="#F1D9B8" strokeWidth="2" />
      <rect x="32" y="26" width="56" height="40" rx="19" fill="#33306B" />
      <circle cx="48" cy="45" r="6" fill="#8FE4CC" />
      <circle cx="72" cy="45" r="6" fill="#8FE4CC" />
      <circle cx="46" cy="43" r="2" fill="#FFFFFF" />
      <circle cx="70" cy="43" r="2" fill="#FFFFFF" />
      {mood === "happy" ? (
        <path d="M53 54 q7 7 14 0" fill="none" stroke="#8FE4CC" strokeWidth="2.8" strokeLinecap="round" />
      ) : (
        <circle cx="60" cy="55" r="2.8" fill="#8FE4CC" />
      )}
      <rect x="15" y="34" width="11" height="24" rx="5.5" fill="#F3B055" />
      <rect x="94" y="34" width="11" height="24" rx="5.5" fill="#F3B055" />
      <path d="M60 16 q-1 -13 5 -19" fill="none" stroke="#43B598" strokeWidth="3.8" strokeLinecap="round" />
      <path d="M63 2 q-18 -9 -24 3 q14 10 24 -3 z" fill="#63CFB4" />
      <path d="M65 0 q18 -12 26 -2 q-12 12 -26 2 z" fill="#8FE4CC" />
      <circle cx="60" cy="12" r="4.6" fill="#FFD98E" />
    </svg>
  );
}

export function CatArt({ body = "#F2A65A", stripe = "#D9823B", muzzle = "#FFF1DF" }: { body?: string; stripe?: string; muzzle?: string }) {
  return (
    <svg viewBox="0 0 80 80" width="100%" height="100%">
      <path d="M18 35 L13 11 L34 22 Z" fill={body} />
      <path d="M19.5 29 L17.5 17 L28 23 Z" fill="#FFD3DC" />
      <path d="M62 35 L67 11 L46 22 Z" fill={body} />
      <path d="M60.5 29 L62.5 17 L52 23 Z" fill="#FFD3DC" />
      <ellipse cx="40" cy="45" rx="28" ry="25" fill={body} />
      <path d="M31 24 q2 7 1 12 M40 22 q0 8 0 13 M49 24 q-2 7 -1 12" stroke={stripe} strokeWidth="3" strokeLinecap="round" fill="none" opacity=".7" />
      <ellipse cx="40" cy="53" rx="14" ry="10" fill={muzzle} />
      <circle cx="29.5" cy="43" r="3.8" fill="#3A316B" />
      <circle cx="50.5" cy="43" r="3.8" fill="#3A316B" />
      <circle cx="30.8" cy="41.7" r="1.3" fill="#fff" />
      <circle cx="51.8" cy="41.7" r="1.3" fill="#fff" />
      <path d="M37 49.5 L40 47 L43 49.5 L40 52.5 Z" fill="#F2858C" />
      <path d="M40 52.5 q-4 5 -8 2 M40 52.5 q4 5 8 2" stroke="#8A5A44" strokeWidth="2" fill="none" strokeLinecap="round" />
      <path d="M14 49 l-8 -2 M14 54 l-8 2 M66 49 l8 -2 M66 54 l8 2" stroke="#8A5A44" strokeWidth="1.8" strokeLinecap="round" opacity=".6" />
      <ellipse cx="20" cy="52" rx="5" ry="3" fill="#F6A5B8" opacity=".6" />
      <ellipse cx="60" cy="52" rx="5" ry="3" fill="#F6A5B8" opacity=".6" />
    </svg>
  );
}

export function DogArt({ body = "#E3A96A", ear = "#C98A4E", muzzle = "#FFF1DF", spot = "#C98A4E" }: { body?: string; ear?: string; muzzle?: string; spot?: string }) {
  return (
    <svg viewBox="0 0 80 80" width="100%" height="100%">
      <ellipse cx="16" cy="40" rx="11" ry="19" fill={ear} />
      <ellipse cx="64" cy="40" rx="11" ry="19" fill={ear} />
      <ellipse cx="40" cy="43" rx="26" ry="25" fill={body} />
      <ellipse cx="40" cy="54" rx="16" ry="12" fill={muzzle} />
      <ellipse cx="40" cy="49" rx="5.4" ry="4" fill="#3A316B" />
      <path d="M40 53 v5 M40 58 q-5 4 -9 0 M40 58 q5 4 9 0" stroke="#6B4A3A" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      <path d="M36 65 q4 7 8 0 z" fill="#F2858C" />
      <circle cx="29" cy="39" r="3.8" fill="#3A316B" />
      <circle cx="51" cy="39" r="3.8" fill="#3A316B" />
      <circle cx="30.3" cy="37.7" r="1.3" fill="#fff" />
      <circle cx="52.3" cy="37.7" r="1.3" fill="#fff" />
      <circle cx="25" cy="31" r="2.6" fill={spot} opacity=".8" />
      <circle cx="55" cy="31" r="2.6" fill={spot} opacity=".8" />
      <ellipse cx="21" cy="49" rx="4.5" ry="2.8" fill="#F6A5B8" opacity=".5" />
      <ellipse cx="59" cy="49" rx="4.5" ry="2.8" fill="#F6A5B8" opacity=".5" />
    </svg>
  );
}
