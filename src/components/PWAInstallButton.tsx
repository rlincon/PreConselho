import { useState } from 'react';
import { Download, PlusSquare, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'sidebar';
}

export function PWAInstallButton({ variant = 'header' }: PWAInstallButtonProps) {
  const { canPromptInstall, isInstalled, isIOS, promptInstall } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled || (!canPromptInstall && !isIOS)) {
    return null;
  }

  const handleClick = async () => {
    if (canPromptInstall) {
      await promptInstall();
      return;
    }
    if (isIOS) {
      setShowIOSGuide(true);
    }
  };

  return (
    <>
      {variant === 'sidebar' ? (
        <button
          type="button"
          onClick={handleClick}
          className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold border bg-white/5 border-white/10 text-emerald-100/90 hover:bg-white/10 transition-colors cursor-pointer"
        >
          <span className="inline-flex items-center gap-2">
            <Download className="w-3.5 h-3.5 text-amber-300" />
            <span>Instalar Aplicativo</span>
          </span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border bg-white text-slate-800 border-slate-300 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5 text-[#0F2A22]" />
          <span>Instalar App</span>
        </button>
      )}

      {showIOSGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ios-pwa-install-title"
          onClick={() => setShowIOSGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white border border-slate-200 shadow-xl p-6 text-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src="/apple-touch-icon.png"
                  alt="Ícone Pré-Conselho Digital"
                  className="w-11 h-11 rounded-xl border border-slate-200 bg-white object-contain p-0.5 shrink-0"
                />
                <div>
                  <h3
                    id="ios-pwa-install-title"
                    className="font-serif text-base font-bold text-slate-900"
                  >
                    Instalar no iPhone / iPad
                  </h3>
                  <p className="text-xs text-slate-500">
                    Atalho com ícone oficial da escola
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
                aria-label="Fechar instruções"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <ol className="mt-5 space-y-3 text-xs text-slate-700 leading-relaxed">
              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-md bg-slate-100 text-slate-900 font-mono font-bold flex items-center justify-center shrink-0">
                  1
                </span>
                <span>
                  Toque no botão{' '}
                  <strong className="inline-flex items-center gap-1 text-slate-900">
                    <Share className="w-3.5 h-3.5 inline" /> Compartilhar
                  </strong>{' '}
                  na barra do navegador Safari.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-md bg-slate-100 text-slate-900 font-mono font-bold flex items-center justify-center shrink-0">
                  2
                </span>
                <span>
                  Selecione{' '}
                  <strong className="inline-flex items-center gap-1 text-slate-900">
                    <PlusSquare className="w-3.5 h-3.5 inline" /> Adicionar à Tela de Início
                  </strong>{' '}
                  e confirme tocando em <strong>Adicionar</strong>.
                </span>
              </li>
            </ol>

            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-6 w-full py-2.5 px-4 bg-[#0F2A22] hover:bg-[#163a2f] text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer"
            >
              Entendi
            </button>
          </div>
        </div>
      )}
    </>
  );
}
