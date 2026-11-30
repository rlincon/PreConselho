import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, Lock, Sparkles, User as UserIcon } from 'lucide-react';
import type { User } from '../types';
import { SCHOOL_NAME, SCHOOL_SHORT_NAME } from '../data/constants';
import { isSupabaseConfigured } from '../lib/supabase';
import { SchoolCrest } from './SchoolCrest';
import { PWAInstallButton } from './PWAInstallButton';

interface LoginScreenProps {
  users: User[];
  christmasMode: boolean;
  customLogoUrl?: string | null;
  dbError?: string | null;
  onToggleChristmas: () => void;
  onLogin: (user: User) => void;
}

export function LoginScreen({
  users,
  christmasMode,
  customLogoUrl = null,
  dbError = null,
  onToggleChristmas,
  onLogin,
}: LoginScreenProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const cleanUser = username.trim().toLowerCase();
    const cleanPass = password.trim();

    const found = users.find((u) => {
      const uUsername = String(u.username || '').trim().toLowerCase();
      const uName = String(u.name || '').trim().toLowerCase();
      const uEmail = String(u.email || '').trim().toLowerCase();
      const uPass = String(u.password ?? '').trim();
      return (
        (uUsername === cleanUser || uName === cleanUser || uEmail === cleanUser) &&
        uPass === cleanPass
      );
    });

    if (found) {
      onLogin(found);
    } else {
      setError('Usuário ou senha inválidos. Verifique os dados informados.');
    }
  };

  return (
    <div
      className={`min-h-screen relative flex items-stretch overflow-hidden transition-colors duration-500 ${
        christmasMode
          ? 'bg-[#091813]'
          : 'bg-[#F6F7F6]'
      }`}
    >
      {/* Left Atmospheric Editorial Panel (Desktop) */}
      <div
        className={`hidden lg:flex lg:w-[54%] relative flex-col justify-between p-12 xl:p-16 overflow-hidden ${
          christmasMode
            ? 'bg-gradient-to-br from-[#071510] via-[#0E281F] to-[#1A1214] text-stone-100'
            : 'bg-[#0F2A22] text-stone-100'
        }`}
      >
        {/* Layered Realistic Winter Night Bokeh & Pine Forest Backdrop */}
        {christmasMode && (
          <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
            {/* Soft warm distant bokeh glows */}
            <div
              className="winter-bokeh absolute -top-24 -left-16 w-96 h-96 rounded-full"
              style={{
                background:
                  'radial-gradient(circle, rgba(245, 180, 65, 0.2) 0%, rgba(245, 180, 65, 0.04) 48%, transparent 72%)',
              }}
            />
            <div
              className="winter-bokeh absolute top-1/3 right-8 w-80 h-80 rounded-full"
              style={{
                animationDelay: '2.4s',
                background:
                  'radial-gradient(circle, rgba(185, 28, 28, 0.22) 0%, rgba(185, 28, 28, 0.05) 52%, transparent 74%)',
              }}
            />
            <div
              className="winter-bokeh absolute bottom-20 left-1/4 w-72 h-72 rounded-full"
              style={{
                animationDelay: '4.2s',
                background:
                  'radial-gradient(circle, rgba(253, 230, 138, 0.16) 0%, rgba(217, 119, 6, 0.04) 50%, transparent 72%)',
              }}
            />
            {/* Crisp golden ambient light specks */}
            <svg
              className="absolute inset-0 w-full h-full opacity-55"
              viewBox="0 0 800 900"
              preserveAspectRatio="xMidYMid slice"
            >
              <defs>
                <radialGradient id="login-star-glow" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#FFFBEB" stopOpacity="1" />
                  <stop offset="45%" stopColor="#FDE68A" stopOpacity="0.45" />
                  <stop offset="100%" stopColor="#FDE68A" stopOpacity="0" />
                </radialGradient>
              </defs>
              {[
                { cx: 120, cy: 140, r: 22 },
                { cx: 610, cy: 190, r: 30 },
                { cx: 430, cy: 110, r: 16 },
                { cx: 690, cy: 360, r: 24 },
                { cx: 190, cy: 480, r: 28 },
                { cx: 520, cy: 560, r: 20 },
              ].map((orb, idx) => (
                <circle
                  key={idx}
                  cx={orb.cx}
                  cy={orb.cy}
                  r={orb.r}
                  fill="url(#login-star-glow)"
                  opacity={0.42}
                />
              ))}

              {/* Subtle realistic layered pine forest ridge along the bottom */}
              <path
                d="M0 900 L0 770 L32 715 L64 765 L96 690 L132 760 L170 705 L208 770 L255 680 L300 755 L342 708 L385 768 L430 695 L475 760 L520 688 L565 758 L615 702 L660 766 L710 692 L755 758 L800 720 L800 900 Z"
                fill="#071611"
                fillOpacity="0.62"
              />
              <path
                d="M0 900 L0 815 L48 762 L92 818 L146 744 L198 814 L250 768 L302 824 L362 748 L420 818 L480 760 L538 822 L596 746 L654 818 L722 762 L772 816 L800 792 L800 900 Z"
                fill="#040E0B"
                fillOpacity="0.88"
              />
              {/* Delicate frosted moonlight hill highlight */}
              <path
                d="M0 900 Q 220 842 460 864 T 800 848 L800 900 Z"
                fill="#E2ECE8"
                fillOpacity="0.08"
              />
            </svg>
          </div>
        )}

        {/* Top institutional crest */}
        <div className="relative z-10 flex items-center gap-4 pt-6">
          <SchoolCrest
            size="lg"
            christmasMode={christmasMode}
            darkSurface
            customLogoUrl={customLogoUrl}
          />
          <div>
            <p className="text-xs font-medium tracking-wide text-amber-200/85">
              Rede Estadual de Ensino do Paraná
            </p>
            <p className="text-base font-semibold text-white mt-0.5">
              {SCHOOL_SHORT_NAME}
            </p>
          </div>
        </div>

        {/* Central editorial message */}
        <div className="relative z-10 max-w-lg my-auto py-12">
          {christmasMode && (
            <div className="flex items-center gap-3 mb-5 text-amber-300/90">
              <span className="h-px w-8 bg-amber-400/60" />
              <span className="text-xs font-medium tracking-wide">
                Edição Especial de Natal · Encerramento do Ano Letivo
              </span>
            </div>
          )}

          <h1 className="font-serif text-4xl xl:text-[42px] font-semibold leading-[1.15] tracking-tight text-white">
            Sistema Integrado de Pré-Conselho de Classe
          </h1>

          <p className="mt-5 text-[15px] leading-relaxed text-emerald-100/80">
            Ambiente institucional dedicado ao registro pedagógico por ano letivo e trimestre, avaliação conceitual das turmas, acompanhamento individual de estudantes e consolidação gráfica para a equipe diretiva.
          </p>

          <div className="mt-10 pt-8 border-t border-white/10 grid grid-cols-3 gap-6">
            <div>
              <p className="font-serif text-2xl font-semibold text-amber-200 tabular-nums">6</p>
              <p className="text-xs text-emerald-100/70 mt-1">Dimensões Pedagógicas</p>
            </div>
            <div>
              <p className="font-serif text-2xl font-semibold text-amber-200 tabular-nums">A4</p>
              <p className="text-xs text-emerald-100/70 mt-1">Fichas Oficiais & PDF</p>
            </div>
            <div>
              <p className="font-serif text-2xl font-semibold text-amber-200 tabular-nums">XLSX</p>
              <p className="text-xs text-emerald-100/70 mt-1">Importação em Lote</p>
            </div>
          </div>
        </div>

        {/* Quiet atmospheric greeting */}
        <div className="relative z-10 flex items-center justify-between text-xs text-emerald-100/65">
          <span>
            {christmasMode
              ? 'Boas Festas e um Feliz Natal à Comunidade Escolar'
              : SCHOOL_NAME}
          </span>
        </div>
      </div>

      {/* Right Authentication Panel */}
      <div
        className={`flex-1 flex flex-col justify-between px-6 py-10 sm:px-12 lg:px-16 relative z-10 ${
          christmasMode ? 'bg-[#FAF9F6]' : 'bg-white'
        }`}
      >
        {/* Top utility row */}
        <div className="flex items-center justify-between pt-4 lg:pt-2">
          <div className="flex items-center gap-3 lg:hidden">
            <SchoolCrest
              size="sm"
              christmasMode={christmasMode}
              customLogoUrl={customLogoUrl}
            />
            <span className="font-serif font-bold text-slate-900 text-sm">
              Pré-Conselho Digital
            </span>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <PWAInstallButton variant="header" />
            <button
              type="button"
              onClick={onToggleChristmas}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                christmasMode
                  ? 'bg-[#0F2A22] text-amber-100 border-[#0F2A22] hover:bg-[#163a2f]'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              <span>{christmasMode ? 'Clima de Natal: Ativo' : 'Ativar Clima de Natal'}</span>
            </button>
          </div>
        </div>

        {/* Login Form Container */}
        <div className="w-full max-w-md mx-auto my-auto py-8">
          <div className="mb-8">
            <p className="text-xs font-semibold text-red-800 tracking-wide">
              {SCHOOL_SHORT_NAME}
            </p>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-slate-900 mt-1.5">
              Acesso ao Sistema
            </h2>
            <p className="text-sm text-slate-600 mt-2">
              Entre com seu usuário institucional ou nome cadastrado pela Direção.
            </p>
          </div>

          {!isSupabaseConfigured && (
            <div className="mb-5 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 leading-relaxed">
              <strong className="font-semibold">Modo Demonstração Local:</strong> Configure as variáveis do Supabase para sincronização em nuvem.
            </div>
          )}

          {dbError && (
            <div
              role="alert"
              className="mb-5 p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-950 font-medium leading-relaxed"
            >
              {dbError}
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800 font-medium"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label
                htmlFor="login-username"
                className="block text-sm font-semibold text-slate-800 mb-1.5"
              >
                Usuário ou E-mail Institucional
              </label>
              <div className="relative">
                <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="login-username"
                  type="text"
                  required
                  autoComplete="username"
                  placeholder="Ex: Diretora ou Nome do Professor"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-xl pl-10 pr-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-red-800 focus:ring-2 focus:ring-red-800/15 outline-none transition-all"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-sm font-semibold text-slate-800 mb-1.5"
              >
                Senha de Acesso
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  placeholder="Digite sua senha"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-xl pl-10 pr-11 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-red-800 focus:ring-2 focus:ring-red-800/15 outline-none transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className={`w-full py-3 px-5 text-white text-sm font-semibold rounded-xl shadow-sm transition-colors cursor-pointer ${
                christmasMode
                  ? 'bg-red-800 hover:bg-red-900 focus-visible:ring-2 focus-visible:ring-red-800 focus-visible:ring-offset-2'
                  : 'bg-[#0F2A22] hover:bg-[#163a2f] focus-visible:ring-2 focus-visible:ring-[#0F2A22] focus-visible:ring-offset-2'
              }`}
            >
              Entrar no Sistema
            </button>
          </form>
        </div>

        {/* Quiet Institutional Footer */}
        <footer className="pt-6 border-t border-slate-200/80 text-center sm:flex sm:items-center sm:justify-between text-xs text-slate-500">
          <span className="font-semibold text-slate-700">
            Desenvolvido por Robson Serpe
          </span>
          <span className="block sm:inline mt-1 sm:mt-0">
            © 2026 · Todos os direitos reservados
          </span>
        </footer>
      </div>
    </div>
  );
}
