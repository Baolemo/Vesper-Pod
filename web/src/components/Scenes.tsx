// 原创场景插画（SVG）：热点题背景与创作工坊分镜
export function SceneArt({ scene }: { scene: string }) {
  if (scene === "ai-home") return <AiHome />;
  if (scene === "cat-photo") return <CatPhoto />;
  if (scene === "data-check") return <DataCheck />;
  return <AiHome />;
}

const box = { width: "100%", height: "100%", display: "block" } as const;

function AiHome() {
  return (
    <svg viewBox="0 0 800 450" style={box} preserveAspectRatio="xMidYMid slice" role="img" aria-label="客厅场景">
      <defs>
        <linearGradient id="wall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FBF1DE" />
          <stop offset="1" stopColor="#F1E0C4" />
        </linearGradient>
        <linearGradient id="floor" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#DDB183" />
          <stop offset="1" stopColor="#C79465" />
        </linearGradient>
      </defs>
      <rect width="800" height="450" fill="url(#wall)" />
      <rect y="330" width="800" height="120" fill="url(#floor)" />
      <rect y="326" width="800" height="8" fill="#B98058" opacity=".4" />
      {/* window */}
      <rect x="40" y="40" width="160" height="180" rx="12" fill="#FFF9ED" />
      <rect x="54" y="54" width="132" height="152" rx="8" fill="#BFE3F7" />
      <rect x="114" y="54" width="8" height="152" fill="#FFF9ED" />
      <rect x="54" y="126" width="132" height="8" fill="#FFF9ED" />
      <path d="M54 186 q40 -22 80 -4 t52 6 v18 h-132 z" fill="#9BD3B9" opacity=".7" />
      {/* shelf */}
      <rect x="250" y="120" width="250" height="14" rx="6" fill="#C99464" />
      <rect x="280" y="74" width="44" height="46" rx="6" fill="#F7C36B" />
      <rect x="334" y="84" width="34" height="36" rx="6" fill="#8FD9C4" />
      <rect x="380" y="66" width="52" height="54" rx="6" fill="#B7A8F5" />
      {/* TV */}
      <rect x="290" y="150" width="170" height="98" rx="12" fill="#33306B" />
      <rect x="300" y="160" width="150" height="78" rx="6" fill="#5B9BE6" />
      <path d="M322 200 q20 -26 40 -4 q16 -18 34 6 q14 -8 24 8 v26 h-98 z" fill="#8FD9C4" />
      <circle cx="424" cy="182" r="10" fill="#FFE29A" />
      <text x="375" y="226" textAnchor="middle" fontSize="13" fontWeight="800" fill="#FFF9ED" fontFamily="Microsoft YaHei, sans-serif">小芽频道</text>
      <rect x="352" y="248" width="46" height="10" rx="4" fill="#4B3F86" />
      <circle cx="432" cy="240" r="6" fill="#FFD98E" />
      {/* sofa */}
      <rect x="490" y="260" width="280" height="96" rx="24" fill="#8FD9C4" />
      <rect x="506" y="270" width="248" height="58" rx="18" fill="#A8E5D4" />
      <rect x="490" y="322" width="280" height="40" rx="18" fill="#76CCB5" />
      <rect x="474" y="284" width="28" height="74" rx="14" fill="#6AC4AC" />
      <rect x="758" y="284" width="28" height="74" rx="14" fill="#6AC4AC" />
      <rect x="504" y="356" width="14" height="22" rx="5" fill="#B9825E" />
      <rect x="744" y="356" width="14" height="22" rx="5" fill="#B9825E" />
      {/* side table + smart speaker */}
      <rect x="60" y="330" width="84" height="12" rx="6" fill="#C99464" />
      <rect x="74" y="342" width="10" height="60" rx="5" fill="#B07B52" />
      <rect x="120" y="342" width="10" height="60" rx="5" fill="#B07B52" />
      <rect x="76" y="292" width="50" height="40" rx="14" fill="#FFF6E6" stroke="#E7A77F" strokeWidth="3" />
      <circle cx="101" cy="312" r="9" fill="#6C5BC9" />
      <circle cx="101" cy="312" r="4" fill="#FFD98E" />
      <path d="M92 282 q9 -14 18 0" fill="none" stroke="#F7C36B" strokeWidth="4" strokeLinecap="round" />
      {/* phone on right wall */}
      <rect x="650" y="46" width="44" height="80" rx="10" fill="#33306B" />
      <rect x="656" y="54" width="32" height="64" rx="6" fill="#8FD9C4" />
      <path d="M660 82 q6 8 12 0 q6 8 12 0" fill="none" stroke="#FFF6E6" strokeWidth="3" strokeLinecap="round" />
      <rect x="596" y="68" width="44" height="24" rx="12" fill="#F7C36B" />
      <text x="618" y="85" textAnchor="middle" fontSize="12" fontWeight="800" fill="#4A3E96" fontFamily="Microsoft YaHei, sans-serif">AI</text>
      {/* robot vacuum */}
      <ellipse cx="636" cy="360" rx="52" ry="16" fill="#2E8B7E" opacity=".2" />
      <ellipse cx="636" cy="350" rx="46" ry="18" fill="#FFF6E6" />
      <ellipse cx="636" cy="340" rx="46" ry="18" fill="#F1D9B8" />
      <ellipse cx="636" cy="336" rx="30" ry="11" fill="#FFF9ED" />
      <circle cx="636" cy="336" r="6" fill="#6C5BC9" />
      <circle cx="656" cy="330" r="5" fill="#8FE4CC" />
      {/* plant */}
      <rect x="296" y="300" width="46" height="52" rx="10" fill="#F6B07C" />
      <path d="M319 300 q-24 -34 -4 -62 q18 22 6 62 M319 300 q8 -30 34 -34 q-6 28 -34 34" fill="#63CFB4" />
    </svg>
  );
}

function CatPhoto() {
  return (
    <svg viewBox="0 0 800 450" style={box} preserveAspectRatio="xMidYMid slice" role="img" aria-label="AI 生成的小猫照片">
      <defs>
        <linearGradient id="cWall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#F7E9D5" />
          <stop offset="1" stopColor="#EDD7BC" />
        </linearGradient>
        <linearGradient id="cFloor" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#D9A877" />
          <stop offset="1" stopColor="#C08A5C" />
        </linearGradient>
        <radialGradient id="cLight" cx="22%" cy="20%" r="80%">
          <stop offset="0" stopColor="#FFF6E0" stopOpacity=".7" />
          <stop offset="1" stopColor="#FFF6E0" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="800" height="450" fill="url(#cWall)" />
      <path d="M0 330 Q200 318 400 332 T800 326 L800 450 L0 450 Z" fill="url(#cFloor)" />
      <path d="M0 330 Q200 318 400 332 T800 326" fill="none" stroke="#B27B52" strokeWidth="7" opacity=".45" />
      <rect width="800" height="450" fill="url(#cLight)" />
      {/* crooked window */}
      <g transform="rotate(2.4 160 150)">
        <rect x="48" y="52" width="212" height="190" rx="12" fill="#FFF6E6" />
        <path d="M62 66 h184 v162 h-184 z" fill="#BFE3F7" />
        <path d="M62 66 h84 q16 80 -8 162 h-76 z" fill="#D6EEFB" opacity=".7" />
        <path d="M142 66 q12 84 -4 162" fill="none" stroke="#FFF6E6" strokeWidth="8" />
        <path d="M62 144 q96 14 184 4" fill="none" stroke="#FFF6E6" strokeWidth="8" />
        <path d="M44 48 h34 q18 76 0 150 h-30 z" fill="#F4B56E" />
        <path d="M266 48 h-32 q-8 76 8 150 h22 z" fill="#F4B56E" opacity=".85" />
      </g>
      {/* garbled poster */}
      <g transform="rotate(-2 660 112)">
        <rect x="596" y="56" width="132" height="112" rx="10" fill="#FFF6E6" stroke="#D9B183" strokeWidth="6" />
        <text x="614" y="128" fontSize="44" fontWeight="800" fill="#6C5BC9" fontFamily="Microsoft YaHei, sans-serif" transform="rotate(-10 614 128)">C</text>
        <text x="648" y="132" fontSize="40" fontWeight="800" fill="#6C5BC9" fontFamily="Microsoft YaHei, sans-serif" transform="rotate(12 648 132)">A</text>
        <text x="676" y="124" fontSize="44" fontWeight="800" fill="#6C5BC9" fontFamily="Microsoft YaHei, sans-serif" transform="rotate(-14 676 124)">7</text>
        <text x="696" y="134" fontSize="34" fontWeight="800" fill="#6C5BC9" fontFamily="Microsoft YaHei, sans-serif" transform="rotate(18 696 134)">T</text>
      </g>
      {/* sofa */}
      <rect x="170" y="246" width="450" height="120" rx="28" fill="#8FD9C4" />
      <rect x="190" y="258" width="410" height="72" rx="20" fill="#A8E5D4" />
      <rect x="170" y="330" width="450" height="50" rx="22" fill="#76CCB5" />
      <rect x="152" y="282" width="34" height="86" rx="16" fill="#6AC4AC" />
      <rect x="604" y="282" width="34" height="86" rx="16" fill="#6AC4AC" />
      <rect x="190" y="372" width="16" height="26" rx="5" fill="#B9825E" />
      <rect x="584" y="372" width="16" height="26" rx="5" fill="#B9825E" />
      {/* cat with AI artifacts */}
      <ellipse cx="310" cy="418" rx="120" ry="16" fill="#5E3F2B" opacity=".24" />
      {/* forked tail */}
      <path d="M 470 388 q 64 14 62 -38 q -4 -26 -26 -22" fill="none" stroke="#F2A65A" strokeWidth="22" strokeLinecap="round" />
      <path d="M 530 344 q 26 -10 30 -36 M 532 348 q 28 8 44 -10" fill="none" stroke="#F2A65A" strokeWidth="15" strokeLinecap="round" />
      <path d="M 452 380 q 8 -14 0 -24" stroke="#D9823B" strokeWidth="6" fill="none" strokeLinecap="round" />
      {/* body */}
      <path d="M 310 408 q -20 -104 74 -114 q 92 10 72 114 z" fill="#F2A65A" />
      <path d="M 330 348 q 20 -14 40 -10 M 414 340 q 22 -4 40 10" stroke="#D9823B" strokeWidth="7" fill="none" strokeLinecap="round" opacity=".7" />
      <ellipse cx="384" cy="372" rx="38" ry="40" fill="#FFF1DF" />
      <rect x="348" y="356" width="28" height="62" rx="14" fill="#F2A65A" />
      <rect x="388" y="356" width="28" height="62" rx="14" fill="#F2A65A" />
      {/* left paw: 5 toes */}
      <ellipse cx="366" cy="428" rx="32" ry="16" fill="#FFF1DF" />
      <path d="M340 422 v 8 M352 420 v 10 M364 420 v 10 M376 421 v 10 M388 423 v 8" stroke="#D9A97F" strokeWidth="4" strokeLinecap="round" />
      {/* right paw: 4 toes */}
      <ellipse cx="410" cy="428" rx="19" ry="11" fill="#FFF1DF" />
      <path d="M398 425 v 6 M406 423 v 8 M414 423 v 8 M422 425 v 6" stroke="#D9A97F" strokeWidth="4" strokeLinecap="round" />
      {/* head */}
      <path d="M 330 254 L 284 174 L 360 224 Z" fill="#F2A65A" />
      <path d="M 328 240 L 298 190 L 344 220 Z" fill="#FFD3DC" />
      <path d="M 444 254 L 490 174 L 414 224 Z" fill="#F2A65A" />
      <path d="M 446 240 L 476 190 L 430 220 Z" fill="#FFD3DC" />
      {/* third ear */}
      <path d="M 356 216 L 402 106 L 438 218 Z" fill="#F2A65A" />
      <path d="M 372 210 L 402 132 L 426 212 Z" fill="#FFD3DC" />
      <circle cx="386" cy="272" r="74" fill="#F2A65A" />
      <path d="M 356 214 q 6 14 2 26 M 402 208 q 0 14 0 26" stroke="#D9823B" strokeWidth="8" fill="none" strokeLinecap="round" opacity=".75" />
      <ellipse cx="386" cy="296" rx="38" ry="27" fill="#FFF1DF" />
      <circle cx="360" cy="270" r="11" fill="#3A316B" />
      <circle cx="414" cy="272" r="9" fill="#3A316B" />
      <circle cx="363" cy="266" r="4" fill="#fff" />
      <circle cx="417" cy="269" r="3.2" fill="#fff" />
      <path d="M 378 288 L 386 282 L 394 288 L 386 297 Z" fill="#F2858C" />
      <path d="M 386 297 q -10 12 -20 4 M 386 297 q 10 12 20 4" stroke="#8A5A44" strokeWidth="5" fill="none" strokeLinecap="round" />
      <path d="M 320 280 l -28 -6 M 320 296 l -28 8 M 452 280 l 28 -6 M 452 296 l 28 8" stroke="#8A5A44" strokeWidth="4.5" strokeLinecap="round" opacity=".6" />
      <ellipse cx="330" cy="294" rx="11" ry="7" fill="#F6A5B8" opacity=".6" />
      <ellipse cx="442" cy="294" rx="11" ry="7" fill="#F6A5B8" opacity=".6" />
    </svg>
  );
}

function DataCheck() {
  const cards: { x: number; y: number; kind: string }[] = [
    { x: 70, y: 60, kind: "apple" },
    { x: 270, y: 60, kind: "apple" },
    { x: 470, y: 60, kind: "pear" },
    { x: 670, y: 60, kind: "pear" },
    { x: 70, y: 250, kind: "apple" },
    { x: 270, y: 250, kind: "pear" },
    { x: 470, y: 250, kind: "apple" },
    { x: 670, y: 250, kind: "pear" },
  ];
  const fruit = (kind: string, x: number, y: number) => {
    if (kind === "apple") {
      return (
        <g>
          <circle cx={x} cy={y} r="46" fill="#F2855B" />
          <circle cx={x - 14} cy={y - 16} r="14" fill="#FFB39B" opacity=".7" />
          <path d={`M ${x} ${y - 44} q 6 -18 24 -22 q 0 16 -18 22`} fill="#63CFB4" />
          <rect x={x - 3} y={y - 58} width="6" height="16" rx="3" fill="#B9825E" />
        </g>
      );
    }
    return (
      <g>
        <ellipse cx={x} cy={y} rx="36" ry="48" fill="#C8D86B" />
        <ellipse cx={x - 10} cy={y - 12} rx="12" ry="22" fill="#E3EE9B" opacity=".7" />
        <rect x={x - 3} y={y - 58} width="6" height="18" rx="3" fill="#B9825E" />
        <path d={`M ${x} ${y - 42} q 14 -10 24 -2 q -12 10 -24 2`} fill="#63CFB4" />
      </g>
    );
  };
  return (
    <svg viewBox="0 0 800 450" style={box} preserveAspectRatio="xMidYMid slice" role="img" aria-label="数据体检表">
      <defs>
        <linearGradient id="dWall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#EEF8F3" />
          <stop offset="1" stopColor="#DDEFE7" />
        </linearGradient>
      </defs>
      <rect width="800" height="450" fill="url(#dWall)" />
      <rect x="30" y="30" width="740" height="390" rx="28" fill="#FFFDF8" stroke="#E7DFD0" strokeWidth="3" />
      {cards.map((c, i) => {
        const cx = c.x + 68;
        const cy = c.y + 46;
        const isRotten = i === 4;
        const isMislabel = i === 5;
        const isBlurry = i === 7;
        return (
          <g key={i}>
            <rect x={c.x} y={c.y} width="136" height="140" rx="20" fill="#FBF6EC" stroke="#EFE6D6" strokeWidth="3" />
            <g opacity={isBlurry ? 0.45 : 1}>{fruit(c.kind, cx, cy)}</g>
            {isRotten && (
              <g>
                <circle cx={cx + 14} cy={cy + 12} r="20" fill="#8A5A44" opacity=".75" />
                <circle cx={cx + 6} cy={cy + 20} r="9" fill="#5E3F2B" opacity=".6" />
                <ellipse cx={cx - 20} cy={cy + 30} rx="12" ry="12" fill="#C0392B" opacity=".5" />
              </g>
            )}
            {isBlurry && <rect x={c.x + 4} y={c.y + 4} width="128" height="132" rx="18" fill="#FFFFFF" opacity=".35" />}
            <rect x={c.x + 20} y={c.y + 104} width="96" height="26" rx="12" fill={isMislabel ? "#FDEBDD" : "#E6F7F1"} />
            <text x={c.x + 68} y={c.y + 122} textAnchor="middle" fontSize="15" fontWeight="800" fill={isMislabel ? "#B05B3C" : "#237E72"} fontFamily="Microsoft YaHei, sans-serif">
              {isMislabel ? (i % 2 === 0 ? "苹果" : "梨") : i % 2 === 0 ? "苹果" : "梨"}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/* 创作工坊三格分镜 */
export function StoryScene({ n }: { n: number }) {
  return (
    <svg viewBox="0 0 800 430" style={box} preserveAspectRatio="xMidYMid slice" role="img" aria-label={`分镜 ${n}`}>
      <defs>
        <linearGradient id={`st${n}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2C2662" />
          <stop offset="55%" stopColor="#4A3D91" />
          <stop offset="100%" stopColor="#6C5CBC" />
        </linearGradient>
      </defs>
      <rect width="800" height="430" fill={`url(#st${n})`} />
      {[[60, 40], [140, 76], [220, 36], [330, 62], [470, 40], [560, 84], [660, 44], [740, 90], [390, 100], [700, 150], [90, 160]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={i % 3 === 0 ? 2.4 : 1.5} fill="#FFE9B0" opacity=".85" />
      ))}
      <circle cx="120" cy="92" r="44" fill="#5B9BE6" />
      <path d="M96 80 q14 -18 34 -6 q14 10 0 22 q-22 12 -34 -16 z" fill="#7BD6B4" />
      <circle cx="690" cy="58" r="26" fill="#FFD98E" />
      <circle cx="702" cy="50" r="24" fill="#3B3278" />
      {n === 1 && (
        <>
          <path d="M0 330 Q220 262 420 292 T800 316 L800 430 L0 430 Z" fill="#E9E4F8" />
          <ellipse cx="150" cy="372" rx="46" ry="14" fill="#D5CEEE" />
          <ellipse cx="620" cy="392" rx="58" ry="16" fill="#D5CEEE" />
          <rect x="600" y="280" width="8" height="60" rx="4" fill="#B9825E" />
          <rect x="556" y="244" width="118" height="44" rx="12" fill="#FFF6E6" />
          <text x="615" y="273" textAnchor="middle" fontSize="18" fontWeight="800" fill="#4A3E96" fontFamily="Microsoft YaHei, sans-serif">月球快递站</text>
          <g transform="translate(390 250) rotate(-6)">
            <rect width="46" height="40" rx="8" fill="#F6B07C" />
            <rect width="46" height="12" rx="6" fill="#F9C49B" />
            <rect x="19" width="8" height="40" fill="#FFF1DF" />
          </g>
          <g transform="translate(270 160) scale(1.05)">
            <rect x="34" y="68" width="52" height="46" rx="20" fill="#F7C36B" />
            <rect x="24" y="16" width="72" height="62" rx="27" fill="#FFF6E6" />
            <rect x="32" y="26" width="56" height="40" rx="19" fill="#33306B" />
            <circle cx="48" cy="45" r="6" fill="#8FE4CC" />
            <circle cx="72" cy="45" r="6" fill="#8FE4CC" />
            <path d="M53 54 q7 7 14 0" fill="none" stroke="#8FE4CC" strokeWidth="2.8" strokeLinecap="round" />
            <path d="M60 16 q-1 -13 5 -19" fill="none" stroke="#43B598" strokeWidth="3.8" strokeLinecap="round" />
            <path d="M63 2 q-18 -9 -24 3 q14 10 24 -3 z" fill="#63CFB4" />
            <path d="M65 0 q18 -12 26 -2 q-12 12 -26 2 z" fill="#8FE4CC" />
          </g>
        </>
      )}
      {n === 2 && (
        <>
          <ellipse cx="300" cy="392" rx="190" ry="30" fill="#E9E4F8" opacity=".9" />
          {([
            [372, 120, "#F7C36B", 36],
            [452, 94, "#8FD9C4", 32],
            [524, 126, "#B7A8F5", 34],
            [322, 160, "#F6A5B8", 28],
            [474, 176, "#7FB6F0", 28],
          ] as [number, number, string, number][]).map(([x, y, c, r], i) => (
            <g key={i}>
              <ellipse cx={x} cy={y} rx={r} ry={r * 1.14} fill={c} />
              <ellipse cx={x - r * 0.3} cy={y - r * 0.4} rx={r * 0.24} ry={r * 0.34} fill="#fff" opacity=".5" />
            </g>
          ))}
          <path d="M372 160 q-20 70 14 116 M452 134 q-30 70 -22 138 M524 166 q-24 64 -46 108 M322 190 q14 56 42 92 M474 206 q-6 40 -8 70" fill="none" stroke="#FFF1D6" strokeWidth="2.4" strokeLinecap="round" />
          <g transform="translate(318 214) scale(1.05)">
            <rect x="34" y="68" width="52" height="46" rx="20" fill="#F7C36B" />
            <rect x="24" y="16" width="72" height="62" rx="27" fill="#FFF6E6" />
            <rect x="32" y="26" width="56" height="40" rx="19" fill="#33306B" />
            <circle cx="48" cy="45" r="6" fill="#8FE4CC" />
            <circle cx="72" cy="45" r="6" fill="#8FE4CC" />
            <path d="M53 54 q7 7 14 0" fill="none" stroke="#8FE4CC" strokeWidth="2.8" strokeLinecap="round" />
            <rect x="20" y="58" width="13" height="28" rx="6.5" fill="#F3B055" transform="rotate(32 26 72)" />
            <rect x="87" y="58" width="13" height="28" rx="6.5" fill="#F3B055" transform="rotate(-32 94 72)" />
            <path d="M60 16 q-1 -13 5 -19" fill="none" stroke="#43B598" strokeWidth="3.8" strokeLinecap="round" />
            <path d="M63 2 q-18 -9 -24 3 q14 10 24 -3 z" fill="#63CFB4" />
            <path d="M65 0 q18 -12 26 -2 q-12 12 -26 2 z" fill="#8FE4CC" />
          </g>
        </>
      )}
      {n === 3 && (
        <>
          <path d="M0 320 Q220 258 420 286 T800 308 L800 430 L0 430 Z" fill="#E9E4F8" />
          <ellipse cx="160" cy="386" rx="52" ry="13" fill="#D5CEEE" />
          <g transform="translate(96 180)">
            <rect x="20" y="74" width="110" height="84" rx="14" fill="#F6CFA9" />
            <path d="M6 84 Q75 6 144 84 L130 96 L20 96 Z" fill="#7A6BDB" />
            <rect x="58" y="110" width="34" height="48" rx="12" fill="#5B4DC0" />
            <circle cx="84" cy="134" r="3" fill="#FFD98E" />
          </g>
          <path d="M210 258 q120 40 250 6 q120 -30 230 8" fill="none" stroke="#F1D9B8" strokeWidth="2.4" />
          {[[250, 274], [310, 286], [370, 290], [440, 282], [510, 270], [580, 264], [650, 268]].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r="7" fill={["#FFD98E", "#F6A5B8", "#8FD9C4", "#FFD98E", "#B7A8F5", "#F7C36B", "#8FD9C4"][i]} />
          ))}
          <g transform="translate(470 254)">
            <ellipse cx="42" cy="112" rx="34" ry="32" fill="#FFF6E6" />
            <ellipse cx="20" cy="40" rx="11" ry="30" fill="#FFF6E6" transform="rotate(-8 20 40)" />
            <ellipse cx="64" cy="40" rx="11" ry="30" fill="#FFF6E6" transform="rotate(8 64 40)" />
            <circle cx="30" cy="86" r="4.2" fill="#3A316B" />
            <circle cx="54" cy="86" r="4.2" fill="#3A316B" />
            <path d="M39 96 l3 -2.6 l3 2.6 l-3 3 z" fill="#F2858C" />
            <circle cx="96" cy="106" r="15" fill="#F7C36B" />
          </g>
        </>
      )}
    </svg>
  );
}
