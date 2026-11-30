import { AlertTriangle, CheckCircle2, GraduationCap, Megaphone, Pin } from 'lucide-react';
import type { DirectorNotice } from '../types';
import { formatNoticeDate } from '../data/constants';

interface TeacherNoticePopupModalProps {
  notices: DirectorNotice[];
  teacherName: string;
  onAcknowledgeAll: (notices: DirectorNotice[]) => void;
}

export function TeacherNoticePopupModal({
  notices,
  teacherName,
  onAcknowledgeAll,
}: TeacherNoticePopupModalProps) {
  if (notices.length === 0) return null;

  const sortedUnread = [...notices].sort((a, b) => {
    const aWeight = (a.important ? 2 : 0) + (a.pinned ? 1 : 0);
    const bWeight = (b.important ? 2 : 0) + (b.pinned ? 1 : 0);
    if (aWeight !== bWeight) return bWeight - aWeight;
    return String(b.updatedAt || b.createdAt || '').localeCompare(
      String(a.updatedAt || a.createdAt || '')
    );
  });

  const hasHighlighted = sortedUnread.some((n) => Boolean(n.important || n.pinned));

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="teacher-notice-popup-title"
    >
      <div className="bg-white w-full max-w-xl rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[88vh]">
        {/* Modal Header */}
        <div className="bg-[#0F2A22] text-white px-6 py-4 border-b border-amber-400/30 flex items-center gap-3.5 shrink-0">
          <span
            className={`p-2 rounded-xl shrink-0 border ${
              hasHighlighted
                ? 'bg-red-800 text-amber-200 border-amber-300/35'
                : 'bg-white/10 text-emerald-100 border-white/15'
            }`}
          >
            {hasHighlighted ? (
              <AlertTriangle className="w-5 h-5" />
            ) : (
              <Megaphone className="w-5 h-5" />
            )}
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-200/90">
              Comunicado Oficial da Direção
            </p>
            <h2
              id="teacher-notice-popup-title"
              className="font-serif text-lg font-bold text-white leading-tight mt-0.5"
            >
              {sortedUnread.length === 1
                ? 'Novo aviso para leitura'
                : `${sortedUnread.length} avisos pendentes de leitura`}
            </h2>
          </div>
        </div>

        {/* Notices Scrollable Body */}
        <div className="overflow-y-auto divide-y divide-slate-200/80">
          {sortedUnread.map((notice) => {
            const isHighlighted = Boolean(notice.important || notice.pinned);
            const isClassExclusive = Boolean(
              notice.targetClasses && notice.targetClasses.length > 0
            );
            return (
              <article
                key={notice.id}
                className={`px-6 py-5 space-y-2.5 ${
                  isHighlighted
                    ? 'bg-gradient-to-br from-amber-50/75 via-white to-red-50/35 border-l-4 border-l-red-800'
                    : isClassExclusive
                    ? 'bg-emerald-50/25 border-l-4 border-l-[#0F2A22]'
                    : 'bg-white'
                }`}
              >
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                  {notice.important && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-red-800 uppercase tracking-wider">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      Importante
                    </span>
                  )}
                  {notice.pinned && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-800 uppercase tracking-wider">
                      <Pin className="w-3.5 h-3.5" />
                      Fixado
                    </span>
                  )}
                  {isClassExclusive && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-white bg-[#0F2A22] px-2 py-0.5 rounded-md">
                      <GraduationCap className="w-3 h-3 text-amber-200" />
                      <span>Exclusivo: {notice.targetClasses!.join(', ')}</span>
                    </span>
                  )}
                  {notice.updatedAt && (
                    <span className="text-[11px] font-bold text-[#0F2A22] uppercase tracking-wider">
                      · Aviso Atualizado
                    </span>
                  )}
                </div>

                {notice.title && (
                  <h3 className="font-serif text-base font-bold text-slate-900 leading-snug">
                    {notice.title}
                  </h3>
                )}

                <p className="text-sm text-slate-800 leading-relaxed whitespace-pre-line">
                  {notice.message}
                </p>

                <p className="text-xs text-slate-500 tabular-nums pt-0.5">
                  Publicado por <strong className="text-slate-700">{notice.authorName}</strong>
                  {notice.createdAt ? ` · ${formatNoticeDate(notice.createdAt)}` : ''}
                  {notice.updatedAt ? (
                    <span className="text-red-800 font-medium">
                      {' '}
                      · Atualizado em {formatNoticeDate(notice.updatedAt)}
                    </span>
                  ) : null}
                </p>
              </article>
            );
          })}
        </div>

        {/* Footer Acknowledgement Action */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <div className="space-y-0.5">
            <p className="text-xs text-slate-600">
              Confirme a ciência em nome de <strong className="text-slate-900">{teacherName}</strong> para acessar suas fichas.
            </p>
            {hasHighlighted && (
              <p className="text-[11px] font-medium text-red-800">
                Comunicados prioritários continuam sendo exibidos a cada acesso até a Direção retirar a prioridade.
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => onAcknowledgeAll(sortedUnread)}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#0F2A22] hover:bg-[#163a2f] text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shadow-xs"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-300" />
            <span>OK, Li e Estou Ciente</span>
          </button>
        </div>
      </div>
    </div>
  );
}
