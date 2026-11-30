import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  GraduationCap,
  Megaphone,
  Pin,
} from 'lucide-react';
import type { DirectorNotice } from '../types';
import { formatNoticeDate } from '../data/constants';

interface TeacherNoticesCardProps {
  notices: DirectorNotice[];
  acknowledgedVersions?: Record<string, string>;
}

export function TeacherNoticesCard({
  notices,
  acknowledgedVersions = {},
}: TeacherNoticesCardProps) {
  const [showRegularNotices, setShowRegularNotices] = useState(true);

  const sortByDateDesc = (a: DirectorNotice, b: DirectorNotice) =>
    String(b.updatedAt || b.createdAt || '').localeCompare(
      String(a.updatedAt || a.createdAt || '')
    );

  const isAcknowledged = (notice: DirectorNotice) => {
    const version = notice.updatedAt || notice.createdAt;
    return Boolean(version && acknowledgedVersions[notice.id] === version);
  };

  const highlightedNotices = notices
    .filter((n) => Boolean(n.important || n.pinned))
    .sort((a, b) => {
      const aWeight = (a.important ? 2 : 0) + (a.pinned ? 1 : 0);
      const bWeight = (b.important ? 2 : 0) + (b.pinned ? 1 : 0);
      if (aWeight !== bWeight) return bWeight - aWeight;
      return sortByDateDesc(a, b);
    });

  const regularNotices = notices
    .filter((n) => !n.important && !n.pinned)
    .sort(sortByDateDesc);

  if (notices.length === 0) {
    return (
      <section
        aria-label="Avisos da Direção"
        className="bg-white rounded-xl border border-slate-200 overflow-hidden"
      >
        <div className="px-5 py-3.5 bg-slate-50/80 border-b border-slate-200 flex items-center gap-2.5">
          <span className="p-1.5 rounded-lg bg-slate-100 text-slate-600 shrink-0">
            <Megaphone className="w-4 h-4" />
          </span>
          <div>
            <h2 className="font-serif text-base font-bold text-slate-900 leading-tight">
              Avisos da Direção
            </h2>
            <p className="text-xs text-slate-500">
              Nenhum comunicado publicado pela Direção no momento.
            </p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-4">
      {/* Differentiated Highlight Card for Important / Pinned Notices */}
      {highlightedNotices.length > 0 && (
        <section
          aria-label="Avisos Importantes e Fixados da Direção"
          className="rounded-xl border border-amber-300/90 bg-gradient-to-br from-amber-50/90 via-white to-red-50/45 shadow-sm overflow-hidden"
        >
          <div className="px-5 py-3.5 bg-[#0F2A22] text-white border-b border-amber-400/30 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="p-1.5 rounded-lg bg-red-800 text-amber-200 border border-amber-300/30 shrink-0">
                <AlertTriangle className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <h2 className="font-serif text-base font-bold text-white leading-tight">
                  Avisos em Destaque da Direção
                </h2>
                <p className="text-xs text-amber-200/90 tabular-nums">
                  {highlightedNotices.length === 1
                    ? '1 comunicado importante ou fixado'
                    : `${highlightedNotices.length} comunicados importantes ou fixados`}
                </p>
              </div>
            </div>
          </div>

          <div className="divide-y divide-amber-200/70">
            {highlightedNotices.map((notice) => (
              <article
                key={notice.id}
                className="px-5 py-4 border-l-4 border-l-red-800 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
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
                    {notice.targetClasses && notice.targetClasses.length > 0 && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-white bg-[#0F2A22] px-2 py-0.5 rounded-md">
                        <GraduationCap className="w-3 h-3 text-amber-200" />
                        <span>Exclusivo: {notice.targetClasses.join(', ')}</span>
                      </span>
                    )}
                  </div>

                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-800">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    Alerta prioritário ativo
                  </span>
                </div>

                {notice.title && (
                  <h3 className="font-serif text-base font-bold text-slate-900 leading-snug">
                    {notice.title}
                  </h3>
                )}

                <p className="text-sm text-slate-800 leading-relaxed whitespace-pre-line">
                  {notice.message}
                </p>

                <p className="text-xs text-slate-600 tabular-nums pt-0.5">
                  Publicado por <span className="font-semibold text-slate-800">{notice.authorName}</span>
                  {notice.createdAt ? ` · ${formatNoticeDate(notice.createdAt)}` : ''}
                  {notice.updatedAt ? (
                    <span className="text-red-800 font-semibold">
                      {' '}
                      · Atualizado em {formatNoticeDate(notice.updatedAt)}
                    </span>
                  ) : null}
                </p>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Standard Notices Card */}
      {regularNotices.length > 0 && (
        <section
          aria-label="Avisos da Direção"
          className="bg-white rounded-xl border border-slate-200 overflow-hidden"
        >
          <div className="px-5 py-3.5 bg-slate-50/80 border-b border-slate-200 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="p-1.5 rounded-lg bg-slate-100 text-slate-700 shrink-0">
                <Megaphone className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <h2 className="font-serif text-base font-bold text-slate-900 leading-tight">
                  {highlightedNotices.length > 0
                    ? 'Demais Comunicados da Direção'
                    : 'Avisos da Direção'}
                </h2>
                <p className="text-xs text-slate-500 tabular-nums">
                  {regularNotices.length === 1
                    ? '1 comunicado geral'
                    : `${regularNotices.length} comunicados gerais`}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowRegularNotices((prev) => !prev)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200/70 rounded-lg transition-colors cursor-pointer shrink-0"
              aria-expanded={showRegularNotices}
            >
              <span>{showRegularNotices ? 'Recolher' : 'Ver avisos'}</span>
              {showRegularNotices ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          </div>

          {showRegularNotices && (
            <div className="divide-y divide-slate-100">
              {regularNotices.map((notice) => {
                const isClassExclusive = Boolean(
                  notice.targetClasses && notice.targetClasses.length > 0
                );
                return (
                  <article
                    key={notice.id}
                    className={`px-5 py-4 space-y-1.5 ${
                      isClassExclusive ? 'border-l-4 border-l-[#0F2A22] bg-emerald-50/20' : ''
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        {isClassExclusive && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-white bg-[#0F2A22] px-2 py-0.5 rounded-md">
                            <GraduationCap className="w-3 h-3 text-amber-200" />
                            <span>Exclusivo: {notice.targetClasses!.join(', ')}</span>
                          </span>
                        )}
                        {notice.title && (
                          <h3 className="text-sm font-semibold text-slate-900">{notice.title}</h3>
                        )}
                      </div>
                      {isAcknowledged(notice) && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Lido
                        </span>
                      )}
                    </div>
                  <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                    {notice.message}
                  </p>
                  <p className="text-xs text-slate-500 tabular-nums">
                    Publicado por <span className="font-medium text-slate-700">{notice.authorName}</span>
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
          )}
        </section>
      )}
    </div>
  );
}
