import { useEffect, useState } from 'react';

interface SchoolCrestProps {
  size?: 'sm' | 'md' | 'lg';
  christmasMode?: boolean;
  darkSurface?: boolean;
  customLogoUrl?: string | null;
}

// Automatically detects frei_logo (or legacy logo_frei) in root or src/assets at build/dev time with zero 404 requests.
const BUNDLED_LOGO_MODULES = import.meta.glob<string>(
  [
    '/frei_logo.{png,jpg,jpeg,webp,svg,PNG,JPG,JPEG,WEBP,SVG}',
    '/src/assets/frei_logo.{png,jpg,jpeg,webp,svg,PNG,JPG,JPEG,WEBP,SVG}',
    '/logo_frei.{png,jpg,jpeg,webp,svg,PNG,JPG,JPEG,WEBP,SVG}',
    '/src/assets/logo_frei.{png,jpg,jpeg,webp,svg,PNG,JPG,JPEG,WEBP,SVG}',
  ],
  { eager: true, query: '?url', import: 'default' }
);

const DETECTED_LOGO_URL = Object.values(BUNDLED_LOGO_MODULES)[0] || null;

export const CUSTOM_LOGO_STORAGE_KEY = 'pre_conselho_custom_logo_dataurl';

export function SchoolCrest({
  size = 'md',
  christmasMode = true,
  darkSurface = false,
  customLogoUrl = null,
}: SchoolCrestProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const activeLogoUrl = customLogoUrl || DETECTED_LOGO_URL || '/logo_frei.jpg';

  useEffect(() => {
    setImgFailed(false);
  }, [activeLogoUrl]);

  const boxSize =
    size === 'lg' ? 'w-16 h-16' : size === 'sm' ? 'w-9 h-9' : 'w-11 h-11';

  const borderClass = darkSurface
    ? christmasMode
      ? 'border-amber-400/40 bg-white/95'
      : 'border-white/15 bg-white/95'
    : christmasMode
    ? 'border-amber-700/25 bg-white'
    : 'border-slate-200 bg-white';

  return (
    <div
      className={`${boxSize} relative shrink-0 rounded-xl border ${borderClass} flex items-center justify-center overflow-hidden shadow-xs`}
    >
      {activeLogoUrl && !imgFailed ? (
        <img
          src={activeLogoUrl}
          alt="Logomarca E.E.C. Frei Graciano Droessler"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-contain p-0.5"
        />
      ) : (
        <svg
          viewBox="0 0 64 64"
          className="w-full h-full p-1.5"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-label="Brasão Institucional E.E.C. Frei Graciano Droessler"
        >
          {/* Institutional shield */}
          <path
            d="M32 5 L53 12 V30 C53 43.5 43.8 53.6 32 58.5 C20.2 53.6 11 43.5 11 30 V12 L32 5 Z"
            fill="#0F2A22"
            stroke={christmasMode ? '#D99B38' : '#334155'}
            strokeWidth="2.2"
          />
          {/* Inner hairline border */}
          <path
            d="M32 9.5 L48.5 15 V30 C48.5 40.8 41.2 49.1 32 53.4 C22.8 49.1 15.5 40.8 15.5 30 V15 L32 9.5 Z"
            stroke="#F5F3EE"
            strokeOpacity="0.28"
            strokeWidth="1"
          />
          {/* Open book emblem */}
          <path
            d="M20 26 C24.5 24.5 29 25.5 32 28 C35 25.5 39.5 24.5 44 26 V40 C39.5 38.5 35 39.5 32 42 C29 39.5 24.5 38.5 20 40 V26 Z"
            fill="#FAF9F6"
            fillOpacity="0.94"
          />
          <line x1="32" y1="28" x2="32" y2="42" stroke="#0F2A22" strokeWidth="1.5" />
          {/* Subtle gold star / laurel crest */}
          <path
            d="M32 13.5 L33.4 17.2 L37.3 17.4 L34.2 19.8 L35.2 23.5 L32 21.4 L28.8 23.5 L29.8 19.8 L26.7 17.4 L30.6 17.2 Z"
            fill={christmasMode ? '#F5C451' : '#E2E8F0'}
          />
          {/* Subtle evergreen bough flourish at base */}
          <path
            d="M23 46.5 Q32 50 41 46.5"
            stroke={christmasMode ? '#D99B38' : '#94A3B8'}
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      )}
    </div>
  );
}
