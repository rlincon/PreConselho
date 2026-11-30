import { useMemo, useState } from 'react';
import {
  AlertCircle,
  BellRing,
  Check,
  CheckCircle2,
  Clock,
  Edit3,
  Send,
  Users,
  X,
} from 'lucide-react';
import type {
  PreCouncilReport,
  TeacherVisualReminder,
  User,
} from '../types';
import {
  formatNoticeDate,
  normalizeEventLabel,
} from '../data/constants';

export interface SendVisualReminderPayload {
  teacherId: string;
  teacherName: string;
  eventLabel: string;
  classGroup?: string;
  components?: string[];
  urgentModal?: boolean;
  reminderKind?: 'pending' | 'in_person_meeting';
  meetingDate?: string;
  meetingTime?: string;
  meetingLocation?: string;
  message: string;
  pendingCount: number;
  notStartedCount: number;
  draftCount: number;
}

interface PendingTeachersReminderCardProps {
  reports: PreCouncilReport[];
  teachers: User[];
  selectedEvent: string;
  availableEvents: string[];
  reminders: TeacherVisualReminder[];
  onSendReminder: (payload: SendVisualReminderPayload) => void;
  onSendRemindersBatch: (payloads: SendVisualReminderPayload[]) => void;
}

interface PendingTeacherRow {
  teacherId: string;
  teacherName: string;
  email?: string;
  total: number;
  submitted: number;
  notStarted: number;
  draft: number;
  unsent: number;
  statusType: 'not_started' | 'unsent';
  pendingDetails: Array<{ classGroup: string; component: string; status: 'pendente' | 'rascunho' }>;
  latestReminder: TeacherVisualReminder | null;
}

function buildDefaultReminderMessage(row: PendingTeacherRow, eventLabel: string): string {
  const summaryParts: string[] = [];
  if (row.notStarted > 0) {
    summaryParts.push(
      `${row.notStarted} ficha${row.notStarted === 1 ? '' : 's'} não iniciada${row.notStarted === 1 ? '' : 's'}`
    );
  }
  if (row.draft > 0) {
    summaryParts.push(
      `${row.draft} em rascunho`
    );
  }
  const pendingClasses = Array.from(
    new Set(row.pendingDetails.map((d) => `${d.classGroup} (${d.component})`))
  );
  const previewClasses =
    pendingClasses.length > 3
      ? `${pendingClasses.slice(0, 3).join(', ')} e mais ${pendingClasses.length - 3}`
      : pendingClasses.join(', ');

  return `Lembrete da Direção para o evento "${eventLabel}": há ${summaryParts.join(' e ')} aguardando envio (${previewClasses}). Por favor, finalize e envie sua ficha de Pré-Conselho assim que possível.`;
}

export function PendingTeachersReminderCard({
  reports,
  teachers,
  selectedEvent,
  availableEvents,
  reminders,
  onSendReminder,
  onSendRemindersBatch,
}: PendingTeachersReminderCardProps) {
  const [filterMode, setFilterMode] = useState<'all' | 'not_started' | 'unsent'>('all');
  const [composerTarget, setComposerTarget] = useState<PendingTeacherRow | null>(null);
  const [customMessage, setCustomMessage] = useState('');
  const [recentSentIds, setRecentSentIds] = useState<Record<string, boolean>>({});
  const [batchFeedback, setBatchFeedback] = useState<string | null>(null);

  const currentEventLabel = useMemo(() => {
    if (selectedEvent !== 'all' && availableEvents.includes(selectedEvent)) {
      return selectedEvent;
    }
    return availableEvents[0] || '';
  }, [selectedEvent, availableEvents]);

  const currentEventReports = useMemo(() => {
    if (!currentEventLabel) return [];
    return reports.filter((r) => normalizeEventLabel(r.trimester) === currentEventLabel);
  }, [reports, currentEventLabel]);

  const pendingTeacherRows = useMemo<PendingTeacherRow[]>(() => {
    if (!currentEventLabel || currentEventReports.length === 0) return [];

    const teacherById = new Map(teachers.map((t) => [t.id, t]));
    const grouped = new Map<string, PreCouncilReport[]>();

    currentEventReports.forEach((r) => {
      const existing = grouped.get(r.teacherId) || [];
      existing.push(r);
      grouped.set(r.teacherId, existing);
    });

    const rows: PendingTeacherRow[] = [];

    grouped.forEach((teacherReports, teacherId) => {
      const notStartedReports = teacherReports.filter((r) => r.status === 'pendente');
      const draftReports = teacherReports.filter((r) => r.status === 'rascunho');
      const submittedReports = teacherReports.filter(
        (r) => r.status === 'enviado' || r.status === 'visto'
      );
      const unsentCount = notStartedReports.length + draftReports.length;

      if (unsentCount === 0) return;

      const userRecord = teacherById.get(teacherId);
      const teacherName = userRecord?.name || teacherReports[0]?.teacherName || 'Professor';
      const statusType: PendingTeacherRow['statusType'] =
        submittedReports.length === 0 && draftReports.length === 0 ? 'not_started' : 'unsent';

      const matchingReminders = reminders
        .filter((rem) => rem.teacherId === teacherId && rem.eventLabel === currentEventLabel)
        .sort((a, b) => String(b.sentAt || '').localeCompare(String(a.sentAt || '')));

      rows.push({
        teacherId,
        teacherName,
        email: userRecord?.email,
        total: teacherReports.length,
        submitted: submittedReports.length,
        notStarted: notStartedReports.length,
        draft: draftReports.length,
        unsent: unsentCount,
        statusType,
        pendingDetails: [...notStartedReports, ...draftReports].map((r) => ({
          classGroup: r.classGroup,
          component: r.component,
          status: r.status === 'rascunho' ? 'rascunho' : 'pendente',
        })),
        latestReminder: matchingReminders[0] || null,
      });
    });

    return rows.sort((a, b) => {
      if (a.statusType !== b.statusType) {
        return a.statusType === 'not_started' ? -1 : 1;
      }
      if (b.unsent !== a.unsent) return b.unsent - a.unsent;
      return a.teacherName.localeCompare(b.teacherName, 'pt-BR');
    });
  }, [currentEventLabel, currentEventReports, teachers, reminders]);

  const notStartedCount = useMemo(
    () => pendingTeacherRows.filter((r) => r.statusType === 'not_started').length,
    [pendingTeacherRows]
  );

  const partialUnsentCount = useMemo(
    () => pendingTeacherRows.filter((r) => r.statusType === 'unsent').length,
    [pendingTeacherRows]
  );

  const visibleRows = useMemo(() => {
    if (filterMode === 'all') return pendingTeacherRows;
    return pendingTeacherRows.filter((r) => r.statusType === filterMode);
  }, [pendingTeacherRows, filterMode]);

  const markRecentlySent = (teacherIds: string[]) => {
    setRecentSentIds((prev) => {
      const next = { ...prev };
      teacherIds.forEach((id) => {
        next[id] = true;
      });
      return next;
    });
    window.setTimeout(() => {
      setRecentSentIds((prev) => {
        const next = { ...prev };
        teacherIds.forEach((id) => {
          delete next[id];
        });
        return next;
      });
    }, 3500);
  };

  const handleQuickSend = (row: PendingTeacherRow) => {
    if (!currentEventLabel) return;
    onSendReminder({
      teacherId: row.teacherId,
      teacherName: row.teacherName,
      eventLabel: currentEventLabel,
      message: buildDefaultReminderMessage(row, currentEventLabel),
      pendingCount: row.unsent,
      notStartedCount: row.notStarted,
      draftCount: row.draft,
    });
    markRecentlySent([row.teacherId]);
  };

  const handleOpenComposer = (row: PendingTeacherRow) => {
    setComposerTarget(row);
    setCustomMessage(buildDefaultReminderMessage(row, currentEventLabel));
  };

  const handleConfirmCustomSend = () => {
    if (!composerTarget || !currentEventLabel) return;
    const trimmed = customMessage.trim();
    if (!trimmed) return;
    onSendReminder({
      teacherId: composerTarget.teacherId,
      teacherName: composerTarget.teacherName,
      eventLabel: currentEventLabel,
      message: trimmed,
      pendingCount: composerTarget.unsent,
      notStartedCount: composerTarget.notStarted,
      draftCount: composerTarget.draft,
    });
    markRecentlySent([composerTarget.teacherId]);
    setComposerTarget(null);
    setCustomMessage('');
  };

  const handleSendAll = () => {
    if (!currentEventLabel || visibleRows.length === 0) return;
    const payloads: SendVisualReminderPayload[] = visibleRows.map((row) => ({
      teacherId: row.teacherId,
      teacherName: row.teacherName,
      eventLabel: currentEventLabel,
      message: buildDefaultReminderMessage(row, currentEventLabel),
      pendingCount: row.unsent,
      notStartedCount: row.notStarted,
      draftCount: row.draft,
    }));
    onSendRemindersBatch(payloads);
    markRecentlySent(visibleRows.map((r) => r.teacherId));
    setBatchFeedback(
      `Lembrete visual enviado para ${visibleRows.length} docente${visibleRows.length === 1 ? '' : 's'}.`
    );
    window.setTimeout(() => setBatchFeedback(null), 4000);
  };

  if (!currentEventLabel || currentEventReports.length === 0) {
    return null;
  }

  return (
    <section
      aria-label="Professores com fichas pendentes no evento atual"
      className="bg-white rounded-xl border border-slate-200 overflow-hidden"
    >
      {/* Header */}
      <div className="px-5 py-4 bg-slate-50/90 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0">
          <div
            className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
              pendingTeacherRows.length > 0
                ? 'bg-red-800 text-amber-100'
                : 'bg-emerald-800 text-emerald-50'
            }`}
          >
            {pendingTeacherRows.length > 0 ? (
              <BellRing className="w-4 h-4" />
            ) : (
              <CheckCircle2 className="w-4 h-4" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <h3 className="font-serif text-base font-bold text-slate-900">
                Acompanhamento Docente — Pendências do Evento Atual
              </h3>
              <span className="text-xs font-mono font-semibold text-[#0F2A22] bg-emerald-50 border border-emerald-200/80 px-2 py-0.5 rounded-md tabular-nums">
                {currentEventLabel}
              </span>
            </div>
            <p className="text-xs text-slate-600 mt-1">
              {pendingTeacherRows.length === 0
                ? 'Todos os docentes com fichas liberadas já concluíram o envio para este evento.'
                : `${pendingTeacherRows.length} professor${pendingTeacherRows.length === 1 ? '' : 'es'} ainda não iniciou ou possui fichas sem envio. Dispare um lembrete visual direto na tela inicial do docente.`}
            </p>
          </div>
        </div>

        {pendingTeacherRows.length > 0 && (
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setFilterMode('all')}
                className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer tabular-nums ${
                  filterMode === 'all'
                    ? 'bg-[#0F2A22] text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Todos ({pendingTeacherRows.length})
              </button>
              <button
                type="button"
                onClick={() => setFilterMode('not_started')}
                className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer tabular-nums ${
                  filterMode === 'not_started'
                    ? 'bg-red-800 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Não iniciaram ({notStartedCount})
              </button>
              <button
                type="button"
                onClick={() => setFilterMode('unsent')}
                className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer tabular-nums ${
                  filterMode === 'unsent'
                    ? 'bg-amber-600 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Não enviaram ({partialUnsentCount})
              </button>
            </div>

            {visibleRows.length > 0 && (
              <button
                type="button"
                onClick={handleSendAll}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-red-800 hover:bg-red-900 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Lembrar Todos ({visibleRows.length})</span>
              </button>
            )}
          </div>
        )}
      </div>

      {batchFeedback && (
        <div
          role="status"
          className="px-5 py-2.5 bg-emerald-50 border-b border-emerald-200 text-emerald-900 text-xs font-semibold flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{batchFeedback}</span>
        </div>
      )}

      {/* Body */}
      {pendingTeacherRows.length === 0 ? (
        <div className="px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 bg-emerald-50/35">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
            <div>
              <p className="text-sm font-semibold text-emerald-950">
                100% dos docentes entregaram suas fichas neste evento
              </p>
              <p className="text-xs text-slate-600 mt-0.5">
                Nenhuma pendência docente localizada para {currentEventLabel}.
              </p>
            </div>
          </div>
        </div>
      ) : visibleRows.length === 0 ? (
        <div className="px-6 py-7 text-center text-xs text-slate-500">
          Nenhum professor encontrado neste filtro para o evento atual.
        </div>
      ) : (
        <div className="divide-y divide-slate-100">
          {visibleRows.map((row) => {
            const isNotStarted = row.statusType === 'not_started';
            const justSent = Boolean(recentSentIds[row.teacherId]);
            const latestRem = row.latestReminder;

            return (
              <div
                key={row.teacherId}
                className={`px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 border-l-4 transition-colors ${
                  isNotStarted
                    ? 'border-l-red-800 bg-red-50/15 hover:bg-red-50/30'
                    : 'border-l-amber-500 bg-amber-50/10 hover:bg-amber-50/25'
                }`}
              >
                {/* Teacher Info & Pending Details */}
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900">
                      <Users className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      {row.teacherName}
                    </span>

                    <span
                      className={`inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider ${
                        isNotStarted ? 'text-red-800' : 'text-amber-800'
                      }`}
                    >
                      {isNotStarted ? (
                        <>
                          <AlertCircle className="w-3.5 h-3.5" />
                          Não iniciou
                        </>
                      ) : (
                        <>
                          <Clock className="w-3.5 h-3.5" />
                          Não enviou todas
                        </>
                      )}
                    </span>

                    <span className="text-xs font-mono font-semibold text-slate-600 tabular-nums">
                      {row.submitted}/{row.total} enviada{row.submitted === 1 ? '' : 's'}
                    </span>
                  </div>

                  {/* Pending classes / components breakdown */}
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600">
                    <span className="font-semibold text-slate-700 tabular-nums">
                      Pendentes ({row.unsent}):
                    </span>
                    {row.pendingDetails.slice(0, 4).map((item, idx) => (
                      <span
                        key={`${item.classGroup}-${item.component}-${idx}`}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[11px] text-slate-700"
                      >
                        <span className="font-semibold text-slate-900">{item.classGroup}</span>
                        <span className="text-slate-400">·</span>
                        <span>{item.component}</span>
                        {item.status === 'rascunho' && (
                          <span className="text-blue-700 font-semibold">(rascunho)</span>
                        )}
                      </span>
                    ))}
                    {row.pendingDetails.length > 4 && (
                      <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
                        +{row.pendingDetails.length - 4} ficha(s)
                      </span>
                    )}
                  </div>

                  {/* Visual reminder status line */}
                  {latestRem && (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] pt-0.5 tabular-nums">
                      <span className="inline-flex items-center gap-1 font-semibold text-[#0F2A22]">
                        <BellRing className="w-3 h-3 text-amber-600" />
                        Lembrete visual ativo · enviado em {formatNoticeDate(latestRem.sentAt)}
                      </span>
                      {latestRem.acknowledgedAt ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                          <CheckCircle2 className="w-3 h-3" />
                          Ciente em {formatNoticeDate(latestRem.acknowledgedAt)}
                        </span>
                      ) : (
                        <span className="text-slate-500">
                          Aguardando visualização do professor
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Action buttons */}
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleOpenComposer(row)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer whitespace-nowrap"
                    title="Personalizar mensagem do lembrete visual"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Personalizar</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleQuickSend(row)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      justSent
                        ? 'bg-emerald-700 text-white'
                        : latestRem
                        ? 'bg-[#0F2A22] hover:bg-[#163a2f] text-white'
                        : 'bg-red-800 hover:bg-red-900 text-white'
                    }`}
                  >
                    {justSent ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Lembrete Enviado</span>
                      </>
                    ) : (
                      <>
                        <BellRing className="w-3.5 h-3.5" />
                        <span>{latestRem ? 'Reenviar Lembrete' : 'Enviar Lembrete'}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Custom Visual Reminder Modal */}
      {composerTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="custom-reminder-modal-title"
          onClick={() => setComposerTarget(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 bg-[#0F2A22] text-white flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="p-1.5 rounded-lg bg-red-800 text-amber-200 shrink-0">
                  <BellRing className="w-4 h-4" />
                </span>
                <div>
                  <h4
                    id="custom-reminder-modal-title"
                    className="font-serif text-base font-bold text-white leading-tight"
                  >
                    Enviar Lembrete Visual
                  </h4>
                  <p className="text-xs text-emerald-100/85 mt-0.5">
                    Destinatário: <strong className="text-white">{composerTarget.teacherName}</strong> · {currentEventLabel}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setComposerTarget(null)}
                className="p-1 text-emerald-200 hover:text-white rounded-lg cursor-pointer"
                aria-label="Fechar janela de lembrete"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <p className="text-xs text-slate-600 leading-relaxed">
                Este lembrete aparecerá em destaque visual no topo da tela inicial do professor assim que ele acessar o sistema.
              </p>

              <div>
                <label
                  htmlFor="custom-reminder-message"
                  className="block text-xs font-semibold text-slate-800 mb-1.5"
                >
                  Mensagem do Lembrete
                </label>
                <textarea
                  id="custom-reminder-message"
                  rows={4}
                  value={customMessage}
                  onChange={(e) => setCustomMessage(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-red-800 focus:ring-2 focus:ring-red-800/15 outline-none resize-y"
                  placeholder="Escreva o lembrete para o professor..."
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setComposerTarget(null)}
                  className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={!customMessage.trim()}
                  onClick={handleConfirmCustomSend}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-red-800 hover:bg-red-900 disabled:opacity-50 text-white transition-colors cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Enviar Lembrete Visual</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
