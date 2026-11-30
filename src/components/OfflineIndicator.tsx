import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="no-print fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 z-50 max-w-sm rounded-xl bg-[#0F2A22] text-amber-100 border border-amber-400/40 shadow-lg px-4 py-3 flex items-center gap-3 text-xs"
    >
      <WifiOff className="w-4 h-4 text-amber-300 shrink-0" />
      <p className="leading-snug">
        <strong className="font-semibold text-white">Sem conexão com a internet.</strong>{' '}
        Exibindo dados salvos localmente neste dispositivo.
      </p>
    </div>
  );
}
