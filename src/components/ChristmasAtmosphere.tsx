import { useEffect, useRef } from 'react';

interface ChristmasAtmosphereProps {
  enabled: boolean;
  surfaceTone?: 'light' | 'dark';
  showHorizon?: boolean;
}

interface SnowParticle {
  x: number;
  y: number;
  radius: number;
  speedY: number;
  driftAmp: number;
  driftFreq: number;
  phase: number;
  opacity: number;
  layer: 0 | 1 | 2;
}

function SnowfallCanvas({ surfaceTone = 'light' }: { surfaceTone: 'light' | 'dark' }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let animationId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;

    const setupSize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    setupSize();

    const particleCount = Math.min(82, Math.max(42, Math.floor(width / 20)));
    const particles: SnowParticle[] = Array.from({ length: particleCount }, (_, i) => {
      const layer = (i % 7 === 0 ? 2 : i % 3 === 0 ? 1 : 0) as 0 | 1 | 2;
      const radius =
        layer === 2
          ? 3.4 + Math.random() * 2.6
          : layer === 1
          ? 1.8 + Math.random() * 1.4
          : 0.9 + Math.random() * 0.9;
      const speedY =
        layer === 2
          ? 0.72 + Math.random() * 0.45
          : layer === 1
          ? 0.45 + Math.random() * 0.35
          : 0.22 + Math.random() * 0.25;
      const opacity =
        surfaceTone === 'dark'
          ? layer === 2
            ? 0.34 + Math.random() * 0.22
            : layer === 1
            ? 0.55 + Math.random() * 0.3
            : 0.35 + Math.random() * 0.3
          : layer === 2
          ? 0.42 + Math.random() * 0.18
          : layer === 1
          ? 0.52 + Math.random() * 0.22
          : 0.38 + Math.random() * 0.22;

      return {
        x: Math.random() * width,
        y: Math.random() * height,
        radius,
        speedY,
        driftAmp: layer === 2 ? 0.48 : layer === 1 ? 0.32 : 0.18,
        driftFreq: 0.004 + Math.random() * 0.008,
        phase: Math.random() * Math.PI * 2,
        opacity,
        layer,
      };
    });

    let tick = 0;

    const drawFrame = () => {
      ctx.clearRect(0, 0, width, height);
      tick += 1;

      const globalWind = Math.sin(tick * 0.0035) * 0.22;

      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];
        if (!prefersReduced) {
          p.y += p.speedY;
          p.x += Math.sin(tick * p.driftFreq + p.phase) * p.driftAmp + globalWind * (p.layer + 1) * 0.35;

          if (p.y - p.radius > height) {
            p.y = -p.radius * 2;
            p.x = Math.random() * width;
          }
          if (p.x - p.radius > width) {
            p.x = -p.radius;
          } else if (p.x + p.radius < 0) {
            p.x = width + p.radius;
          }
        }

        const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.radius);
        if (surfaceTone === 'dark') {
          grad.addColorStop(0, `rgba(255, 255, 255, ${p.opacity})`);
          grad.addColorStop(0.55, `rgba(226, 240, 250, ${p.opacity * 0.65})`);
          grad.addColorStop(1, 'rgba(226, 240, 250, 0)');
        } else {
          // Delicate frosted silver-blue halo + bright snow core so snowflakes stay legible on crisp white pages
          grad.addColorStop(0, `rgba(255, 255, 255, ${Math.min(1, p.opacity + 0.3)})`);
          grad.addColorStop(0.5, `rgba(148, 179, 198, ${p.opacity * 0.55})`);
          grad.addColorStop(1, 'rgba(148, 179, 198, 0)');
        }

        ctx.beginPath();
        ctx.fillStyle = grad;
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!prefersReduced) {
        animationId = window.requestAnimationFrame(drawFrame);
      }
    };

    drawFrame();

    const handleResize = () => {
      setupSize();
      if (prefersReduced) drawFrame();
    };

    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      if (animationId) window.cancelAnimationFrame(animationId);
    };
  }, [surfaceTone]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="no-print fixed inset-0 z-40 pointer-events-none"
    />
  );
}

interface BulbSpec {
  id: number;
  cx: number;
  cy: number;
  variant: 'warm' | 'ruby' | 'champagne' | 'pine';
  delay: string;
}

const BULB_PALETTE = {
  warm: {
    glassTop: '#FEF3C7',
    glassMid: '#F59E0B',
    glassDeep: '#B45309',
    halo: '#F59E0B',
    animClass: 'xmas-bulb-warm',
  },
  ruby: {
    glassTop: '#FEE2E2',
    glassMid: '#DC2626',
    glassDeep: '#7F1D1D',
    halo: '#DC2626',
    animClass: 'xmas-bulb-ruby',
  },
  champagne: {
    glassTop: '#FFFBEB',
    glassMid: '#FDE68A',
    glassDeep: '#D97706',
    halo: '#FBBF24',
    animClass: 'xmas-bulb-champagne',
  },
  pine: {
    glassTop: '#D1FAE5',
    glassMid: '#10B981',
    glassDeep: '#065F46',
    halo: '#10B981',
    animClass: 'xmas-bulb-pine',
  },
};

const VARIANTS: Array<'warm' | 'ruby' | 'champagne' | 'pine'> = [
  'champagne',
  'ruby',
  'warm',
  'pine',
];

const BULB_SPECS: BulbSpec[] = Array.from({ length: 24 }, (_, idx) => {
  const total = 24;
  const spanWidth = 1440 / total;
  const cx = Math.round(idx * spanWidth + spanWidth / 2);
  // Compute natural catenary sag across 4 draped swags across 1440px
  const swagWidth = 1440 / 4;
  const posInSwag = (cx % swagWidth) / swagWidth; // 0..1
  const sag = Math.sin(posInSwag * Math.PI) * 11;
  const cy = Math.round(4 + sag);
  return {
    id: idx,
    cx,
    cy,
    variant: VARIANTS[idx % VARIANTS.length],
    delay: `${(idx * 0.23).toFixed(2)}s`,
  };
});

function FairyLightsGarland() {
  return (
    <div
      className="no-print fixed top-0 left-0 right-0 z-50 h-11 pointer-events-none select-none overflow-hidden"
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 1440 46"
        preserveAspectRatio="none"
        className="w-full h-11 block"
      >
        <defs>
          <radialGradient id="halo-warm" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.58" />
            <stop offset="45%" stopColor="#F59E0B" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="halo-ruby" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#DC2626" stopOpacity="0.52" />
            <stop offset="45%" stopColor="#DC2626" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#DC2626" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="halo-champagne" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FDE68A" stopOpacity="0.65" />
            <stop offset="45%" stopColor="#F59E0B" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="halo-pine" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#10B981" stopOpacity="0.48" />
            <stop offset="45%" stopColor="#059669" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#059669" stopOpacity="0" />
          </radialGradient>

          <linearGradient id="brass-socket" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#292524" />
            <stop offset="45%" stopColor="#786342" />
            <stop offset="100%" stopColor="#1c1917" />
          </linearGradient>

          <radialGradient id="bulb-warm" cx="38%" cy="32%" r="65%">
            <stop offset="0%" stopColor="#FFFBEB" />
            <stop offset="42%" stopColor="#F59E0B" />
            <stop offset="100%" stopColor="#92400E" />
          </radialGradient>
          <radialGradient id="bulb-ruby" cx="38%" cy="32%" r="65%">
            <stop offset="0%" stopColor="#FECACA" />
            <stop offset="42%" stopColor="#DC2626" />
            <stop offset="100%" stopColor="#7F1D1D" />
          </radialGradient>
          <radialGradient id="bulb-champagne" cx="38%" cy="32%" r="65%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="45%" stopColor="#FDE68A" />
            <stop offset="100%" stopColor="#B45309" />
          </radialGradient>
          <radialGradient id="bulb-pine" cx="38%" cy="32%" r="65%">
            <stop offset="0%" stopColor="#D1FAE5" />
            <stop offset="45%" stopColor="#10B981" />
            <stop offset="100%" stopColor="#064E3B" />
          </radialGradient>
        </defs>

        {/* Draped dark evergreen cord in 4 architectural swags */}
        <path
          d="M 0 3 Q 180 25 360 3 Q 540 25 720 3 Q 900 25 1080 3 Q 1260 25 1440 3"
          fill="none"
          stroke="#132a20"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        <path
          d="M 0 4.2 Q 180 26.2 360 4.2 Q 540 26.2 720 4.2 Q 900 26.2 1080 4.2 Q 1260 26.2 1440 4.2"
          fill="none"
          stroke="#264f3d"
          strokeWidth="0.7"
          strokeOpacity="0.65"
        />

        {/* Glass Edison fairy bulbs with metallic sockets and glowing filaments */}
        {BULB_SPECS.map((b) => {
          const palette = BULB_PALETTE[b.variant];
          return (
            <g
              key={b.id}
              transform={`translate(${b.cx}, ${b.cy})`}
            >
              <g
                className={`xmas-bulb-group ${palette.animClass}`}
                style={{ animationDelay: b.delay }}
              >
                {/* Volumetric soft light bloom */}
                <circle cx="0" cy="14" r="18" fill={`url(#halo-${b.variant})`} />

                {/* Short drop lead */}
                <line x1="0" y1="0" x2="0" y2="4" stroke="#182e24" strokeWidth="1.2" />

                {/* Brushed brass socket */}
                <rect x="-2.4" y="3.5" width="4.8" height="4.2" rx="1" fill="url(#brass-socket)" />
                <line x1="-2.2" y1="5.2" x2="2.2" y2="5.2" stroke="#d6b372" strokeWidth="0.45" strokeOpacity="0.7" />

                {/* Teardrop glass bulb body */}
                <path
                  d="M -2.2 7.5 C -4.6 10.5 -4.8 15.5 -2.8 18.2 C -1.4 20.1 1.4 20.1 2.8 18.2 C 4.8 15.5 4.6 10.5 2.2 7.5 Z"
                  fill={`url(#bulb-${b.variant})`}
                  stroke="rgba(255,255,255,0.28)"
                  strokeWidth="0.4"
                />

                {/* Incandescent inner filament */}
                <path
                  d="M -0.8 9.8 L -0.4 14.5 Q 0 15.6 0.4 14.5 L 0.8 9.8"
                  fill="none"
                  stroke="#FFFBEB"
                  strokeWidth="0.65"
                  strokeOpacity="0.88"
                />

                {/* Glass specular highlight crescent */}
                <path
                  d="M -2.1 10.2 C -2.8 12 -2.6 14.4 -1.6 15.9"
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="0.75"
                  strokeLinecap="round"
                  strokeOpacity="0.75"
                />
              </g>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function SleighSilhouetteFlyby({ surfaceTone }: { surfaceTone: 'light' | 'dark' }) {
  return (
    <div
      className="no-print fixed top-11 left-0 z-40 pointer-events-none select-none sleigh-track"
      aria-hidden="true"
    >
      <div className="sleigh-bob">
        <svg
          width="450"
          height="112"
          viewBox="0 0 450 112"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={
            surfaceTone === 'dark'
              ? 'drop-shadow-[0_6px_18px_rgba(251,191,36,0.34)]'
              : 'drop-shadow-[0_6px_14px_rgba(15,23,42,0.22)]'
          }
        >
          <defs>
            {/* Glossy crimson sleigh lacquer */}
            <linearGradient id="sleigh-red" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#EF4444" />
              <stop offset="52%" stopColor="#B91C1C" />
              <stop offset="100%" stopColor="#7F1D1D" />
            </linearGradient>

            {/* Polished Christmas gold runners & trim */}
            <linearGradient id="sleigh-gold" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="45%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#92400E" />
            </linearGradient>

            {/* Santa coat velvet */}
            <linearGradient id="santa-coat" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#DC2626" />
              <stop offset="100%" stopColor="#991B1B" />
            </linearGradient>

            {/* Gift sack burlap */}
            <linearGradient id="gift-sack" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#D97706" />
              <stop offset="60%" stopColor="#92400E" />
              <stop offset="100%" stopColor="#5C2D0C" />
            </linearGradient>

            {/* Reindeer chestnut fur */}
            <linearGradient id="reindeer-fur" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#C27838" />
              <stop offset="58%" stopColor="#8B4A1C" />
              <stop offset="100%" stopColor="#572A0D" />
            </linearGradient>

            {/* Magical golden trail */}
            <linearGradient id="magic-trail" x1="0%" y1="50%" x2="100%" y2="50%">
              <stop offset="0%" stopColor="#FDE047" stopOpacity="0" />
              <stop offset="55%" stopColor="#FBBF24" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#FEF08A" stopOpacity="0.85" />
            </linearGradient>

            {/* Rudolph glowing ruby nose halo */}
            <radialGradient id="rudolph-glow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#FF3B3B" stopOpacity="1" />
              <stop offset="45%" stopColor="#EF4444" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#EF4444" stopOpacity="0" />
            </radialGradient>

            {/* Lantern warm glow */}
            <radialGradient id="lantern-glow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#FFFBEB" stopOpacity="1" />
              <stop offset="42%" stopColor="#FBBF24" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Sweeping Golden Stardust Magic Ribbon */}
          <path
            d="M4 76 C 28 70, 52 84, 84 74 C 102 68, 114 74, 128 73"
            stroke="url(#magic-trail)"
            strokeWidth="3.5"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M14 84 C 40 79, 64 90, 96 81"
            stroke="url(#magic-trail)"
            strokeWidth="1.6"
            strokeLinecap="round"
            fill="none"
            opacity="0.7"
          />

          {/* Shimmering 4-Point Christmas Starlight Sparkles */}
          {[
            { x: 18, y: 69, s: 1.0, d: '0s', c: '#FDE047' },
            { x: 38, y: 82, s: 0.78, d: '0.35s', c: '#FFFBEB' },
            { x: 56, y: 66, s: 1.15, d: '0.7s', c: '#F59E0B' },
            { x: 74, y: 80, s: 0.85, d: '0.2s', c: '#FEF08A' },
            { x: 90, y: 65, s: 0.72, d: '0.9s', c: '#FDE047' },
            { x: 29, y: 74, s: 0.65, d: '0.55s', c: '#FBBF24' },
          ].map((st, i) => (
            <g
              key={i}
              transform={`translate(${st.x}, ${st.y}) scale(${st.s})`}
              className="stardust-dot"
              style={{ animationDelay: st.d }}
            >
              <path
                d="M0 -5 L1.3 -1.3 L5 0 L1.3 1.3 L0 5 L-1.3 1.3 L-5 0 L-1.3 -1.3 Z"
                fill={st.c}
              />
            </g>
          ))}

          {/* ===============================================================
              FULL-COLOR CHRISTMAS SLEIGH, GIFTS & SANTA CLAUS
             =============================================================== */}
          <g transform="translate(86, 10)">
            {/* Overflowing Gift Sack & Wrapped Presents */}
            <path
              d="M20 46 C15 30 23 16 38 16 C49 16 56 26 55 44 Z"
              fill="url(#gift-sack)"
              stroke="#5C2D0C"
              strokeWidth="1.2"
            />
            {/* Emerald Green Present with Gold Ribbon */}
            <rect x="27" y="12" width="14" height="14" rx="2" transform="rotate(-12 27 12)" fill="#15803D" stroke="#064E3B" strokeWidth="1" />
            <path d="M33 11 L36 25 M26 19 L40 16" stroke="#FDE047" strokeWidth="2.2" />
            {/* Royal Blue Present with Silver/Cream Ribbon */}
            <rect x="40" y="16" width="12" height="12" rx="1.8" transform="rotate(10 40 16)" fill="#1D4ED8" stroke="#1E3A8A" strokeWidth="1" />
            <path d="M46 16 L44 28 M39 21 L51 23" stroke="#F8FAFC" strokeWidth="1.8" />
            {/* Crimson & Gold Small Box */}
            <rect x="19" y="23" width="11" height="11" rx="1.5" transform="rotate(-22 19 23)" fill="#DC2626" stroke="#7F1D1D" strokeWidth="0.9" />
            <path d="M23 21 L27 32 M18 28 L29 24" stroke="#FDE047" strokeWidth="1.6" />
            {/* Candy Cane Peeking Out */}
            <path
              d="M52 24 L56 11 C57.2 7.5 62.5 8 62.5 11.5"
              stroke="#FFFFFF"
              strokeWidth="3.2"
              strokeLinecap="round"
              fill="none"
            />
            <path
              d="M52 24 L56 11 C57.2 7.5 62.5 8 62.5 11.5"
              stroke="#DC2626"
              strokeWidth="3.2"
              strokeDasharray="3 3"
              strokeLinecap="round"
              fill="none"
            />

            {/* Santa Claus Seated in Sleigh */}
            {/* Santa Crimson Coat Torso */}
            <path
              d="M55 48 C55 34 62 27 71 27 C79 27 84 33 87 38 L98 34 L100 39 L86 46 L84 52 Z"
              fill="url(#santa-coat)"
              stroke="#7F1D1D"
              strokeWidth="1"
            />
            {/* White fur coat trim & cuff */}
            <path d="M58 45 H83" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" />
            <circle cx="98" cy="36.5" r="2.8" fill="#FFFFFF" />
            {/* Black glove holding reins */}
            <circle cx="101.5" cy="35.5" r="2.3" fill="#1F2937" />
            {/* Black belt with gold buckle */}
            <path d="M59 40.5 H81" stroke="#1C1917" strokeWidth="3.2" />
            <rect x="69" y="38.5" width="5.5" height="4.2" rx="0.8" fill="#FACC15" stroke="#92400E" strokeWidth="0.7" />

            {/* Santa Face & Rosy Cheek */}
            <circle cx="71" cy="20" r="6.8" fill="#FDBA8C" />
            <circle cx="74.5" cy="20.5" r="1.5" fill="#F87171" opacity="0.65" />
            {/* Eye */}
            <circle cx="73.8" cy="18.4" r="0.95" fill="#1F2937" />
            {/* Flowing Snow-White Beard & Mustache */}
            <path
              d="M64.5 21 C64.5 29 69.5 34 75 31.5 C78.5 30 79.5 25 78.2 21.5 C75.5 22.8 70.5 23 64.5 21 Z"
              fill="#FFFFFF"
              stroke="#E2E8F0"
              strokeWidth="0.6"
            />
            <path d="M69 21.5 Q73 20 77.5 22" stroke="#F1F5F9" strokeWidth="1.6" strokeLinecap="round" />
            {/* Santa Crimson Hat with White Fur Band & Pom-Pom */}
            <path
              d="M63.5 16.5 C64 10 70.5 7.5 76.5 10.5 C73 10.5 64 10.5 55.5 15.5 C59.5 16.2 61.5 16.5 63.5 16.5 Z"
              fill="#DC2626"
              stroke="#991B1B"
              strokeWidth="0.8"
            />
            <path d="M63.5 16.5 Q70.5 13.5 77.5 16.8" stroke="#FFFFFF" strokeWidth="3.4" strokeLinecap="round" />
            <circle cx="54.5" cy="15.5" r="2.7" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="0.6" />

            {/* Metallic Gold Sleigh Runners & Struts */}
            <path
              d="M6 76 H98 C113 76 121 67 120 57 C119.3 53 114.5 53 113.5 57 C112.5 63 107 70 97 70 H6 C1.5 70 1.5 76 6 76 Z"
              fill="url(#sleigh-gold)"
              stroke="#78350F"
              strokeWidth="1.1"
            />
            <rect x="27" y="60" width="4.2" height="12" rx="1" fill="url(#sleigh-gold)" stroke="#78350F" strokeWidth="0.8" />
            <rect x="58" y="60" width="4.2" height="12" rx="1" fill="url(#sleigh-gold)" stroke="#78350F" strokeWidth="0.8" />
            <rect x="87" y="59" width="4.2" height="13" rx="1" fill="url(#sleigh-gold)" stroke="#78350F" strokeWidth="0.8" />

            {/* Glossy Crimson Sleigh Body */}
            <path
              d="M10 38 C8 54 18 65 36 65 H91 C104 65 112 56 112 43 C103 47 93 46 84 39 L77 33 C73 44 55 47 41 42 C28 37 22 29 14 27 C10 26.5 11 33 10 38 Z"
              fill="url(#sleigh-red)"
              stroke="#7F1D1D"
              strokeWidth="1.4"
            />
            {/* Gold Ornamental Top Rim & Filigree Scroll */}
            <path
              d="M12 28 C21 30 27 38 41 43 C55 48 73 45 77.5 34.5 L84.5 40 C93 47 103 48 111.5 44"
              stroke="#FDE047"
              strokeWidth="2.4"
              strokeLinecap="round"
              fill="none"
            />
            <path
              d="M24 53 C36 60 56 59 74 54 C84 51 94 53 101 51"
              stroke="#FDE047"
              strokeWidth="1.6"
              strokeLinecap="round"
              fill="none"
              opacity="0.9"
            />
            {/* Festive Evergreen Holly & Red Berries on Sleigh Side */}
            <g transform="translate(56, 51)">
              <path d="M0 0 C-5 -4 -10 -3 -12 1 C-8 3 -4 3 0 0 Z" fill="#15803D" stroke="#052E16" strokeWidth="0.7" />
              <path d="M0 0 C5 -4 10 -3 12 1 C8 3 4 3 0 0 Z" fill="#16A34A" stroke="#052E16" strokeWidth="0.7" />
              <circle cx="0" cy="0.5" r="2.2" fill="#EF4444" stroke="#7F1D1D" strokeWidth="0.5" />
              <circle cx="-2.4" cy="2.2" r="1.7" fill="#DC2626" />
              <circle cx="2.4" cy="2.2" r="1.7" fill="#DC2626" />
            </g>

            {/* Warm Glowing Brass Lantern on Front of Sleigh */}
            <circle cx="111" cy="40" r="11" fill="url(#lantern-glow)" />
            <rect x="108.5" y="36.5" width="5" height="6.5" rx="1.2" fill="#FEF08A" stroke="#92400E" strokeWidth="1" />
            <path d="M108 36.5 L111 33.8 L114 36.5 Z" fill="#B45309" />
          </g>

          {/* ===============================================================
              SHIMMERING GOLDEN REINS CONNECTING SANTA TO ALL 3 REINDEER
             =============================================================== */}
          <path
            d="M188 46 C 224 56, 260 56, 294 47 C 328 52, 360 48, 394 40"
            stroke="#FBBF24"
            strokeWidth="1.8"
            fill="none"
          />
          <path
            d="M188 46 C 222 61, 256 61, 290 52 C 322 57, 355 52, 390 44"
            stroke="#DC2626"
            strokeWidth="1.1"
            strokeOpacity="0.85"
            fill="none"
          />

          {/* ===============================================================
              THREE RICHLY COLORED LEAPING REINDEER WITH HARNESS & BELLS
             =============================================================== */}
          {[
            { tx: 222, ty: 27, scale: 0.96, harness: '#15803D', isRudolph: false },
            { tx: 294, ty: 20, scale: 1.0, harness: '#DC2626', isRudolph: false },
            { tx: 366, ty: 13, scale: 1.04, harness: '#15803D', isRudolph: true },
          ].map((r, idx) => (
            <g key={idx} transform={`translate(${r.tx}, ${r.ty}) scale(${r.scale})`}>
              {/* Back legs kicking */}
              <path
                d="M16 39 L6 52 L1 51"
                stroke="#6D3814"
                strokeWidth="3.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M20 41 L11 55 L7 55"
                stroke="#8B4A1C"
                strokeWidth="3.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Front legs leaping */}
              <path
                d="M42 39 L53 50 L60 48"
                stroke="#6D3814"
                strokeWidth="3.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M46 37 L57 42 L64 38"
                stroke="#8B4A1C"
                strokeWidth="3.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Dark Hooves */}
              <circle cx="1" cy="51" r="1.7" fill="#1C1917" />
              <circle cx="7" cy="55" r="1.6" fill="#1C1917" />
              <circle cx="60" cy="48" r="1.7" fill="#1C1917" />
              <circle cx="64" cy="38" r="1.6" fill="#1C1917" />

              {/* Reindeer Torso, Neck & Head */}
              <path
                d="M11 37 C17 30 33 29 44 31 C49 23 53 18 57 14 C61 13 67 15 69 18 C66 21 61 22 57 23 C54 31 50 39 42 42 C31 44 19 43 11 37 Z"
                fill="url(#reindeer-fur)"
                stroke="#451A03"
                strokeWidth="1.1"
              />
              {/* Soft Cream Belly & Chest Fluff */}
              <path
                d="M18 39 C27 42 37 42 44 39 C47 36 50 31 52 26 C49 29 46 33 42 36 C34 38 25 38 18 39 Z"
                fill="#FEF3C7"
                opacity="0.88"
              />
              {/* White Fluffy Tail */}
              <path d="M12 36 L6 32 L10 39 Z" fill="#FEF3C7" />

              {/* Branched Antlers */}
              <path
                d="M57 14 L55 4 M55 8 L50 6 M56 6 L59 3 M58 14 L63 5 M61 9 L67 7"
                stroke="#D6A96C"
                strokeWidth="2.1"
                strokeLinecap="round"
              />
              {/* Ear & Eye */}
              <ellipse cx="55.5" cy="15.5" rx="2.4" ry="1.4" transform="rotate(-25 55.5 15.5)" fill="#78350F" />
              <circle cx="62" cy="16.8" r="1.1" fill="#1C1917" />

              {/* Festive Red/Green Collar & Harness with Golden Jingle Bells */}
              <path
                d="M46 27 L55 31"
                stroke={r.harness}
                strokeWidth="3.8"
                strokeLinecap="round"
              />
              <path
                d="M28 31 C30 36 30 40 28 42"
                stroke="#DC2626"
                strokeWidth="2.6"
                strokeLinecap="round"
                fill="none"
              />
              <circle cx="48" cy="29.5" r="2.1" fill="#FDE047" stroke="#92400E" strokeWidth="0.6" />
              <circle cx="53.5" cy="31.5" r="2.1" fill="#FDE047" stroke="#92400E" strokeWidth="0.6" />
              <circle cx="29.5" cy="37" r="1.7" fill="#FDE047" stroke="#92400E" strokeWidth="0.5" />

              {/* Rudolph's Glowing Ruby Red Nose (Lead Reindeer) */}
              {r.isRudolph ? (
                <g>
                  <circle cx="69.5" cy="18.2" r="8.5" fill="url(#rudolph-glow)" />
                  <circle cx="69.5" cy="18.2" r="2.6" fill="#EF4444" stroke="#991B1B" strokeWidth="0.6" />
                  <circle cx="68.8" cy="17.4" r="0.8" fill="#FFFFFF" opacity="0.9" />
                </g>
              ) : (
                <circle cx="69" cy="18.2" r="1.8" fill="#1C1917" />
              )}
            </g>
          ))}
        </svg>
      </div>
    </div>
  );
}

function WinterPineHorizon() {
  return (
    <div
      className="no-print fixed bottom-0 left-0 right-0 z-20 h-7 pointer-events-none select-none overflow-hidden"
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 1440 36"
        preserveAspectRatio="none"
        className="w-full h-full block"
      >
        <defs>
          <linearGradient id="snow-mist" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0f2a22" stopOpacity="0" />
            <stop offset="70%" stopColor="#0f2a22" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#0f2a22" stopOpacity="0.14" />
          </linearGradient>
        </defs>
        <rect x="0" y="0" width="1440" height="36" fill="url(#snow-mist)" />
        {/* Soft snow-drifted contour */}
        <path
          d="M0 36 L0 26 Q 180 18 360 25 T 720 23 T 1080 26 T 1440 22 L1440 36 Z"
          fill="#ffffff"
          fillOpacity="0.72"
        />
        <path
          d="M0 36 L0 30 Q 240 24 480 29 T 960 28 T 1440 29 L1440 36 Z"
          fill="#0f2a22"
          fillOpacity="0.09"
        />
      </svg>
    </div>
  );
}

export function ChristmasAtmosphere({
  enabled,
  surfaceTone = 'light',
  showHorizon = true,
}: ChristmasAtmosphereProps) {
  useEffect(() => {
    if (enabled) {
      document.body.classList.add('christmas-active');
    } else {
      document.body.classList.remove('christmas-active');
    }
    return () => document.body.classList.remove('christmas-active');
  }, [enabled]);

  if (!enabled) return null;

  return (
    <>
      <FairyLightsGarland />
      <SnowfallCanvas surfaceTone={surfaceTone} />
      <SleighSilhouetteFlyby surfaceTone={surfaceTone} />
      {showHorizon && <WinterPineHorizon />}
    </>
  );
}
