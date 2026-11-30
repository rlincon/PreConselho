import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BellRing,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  GraduationCap,
  Send,
  X,
} from 'lucide-react';
import type { PreCouncilReport, User } from '../types';
import { normalizeEventLabel, sameClassGroup } from '../data/constants';
import {
  getBrowserNotificationPermission,
  isBrowserNotificationSupported,
  requestBrowserNotificationPermission,
  sendBrowserNotification,
} from '../lib/browserNotifications';
import type { SendVisualReminderPayload } from './PendingTeachersReminderCard';

interface PriorityPendingClassesCardProps {
  reports: PreCouncilReport[];
  classNames: string[];
  teachers: User[];
  eventLabel: string;
  onSendClassReminders: (payloads: SendVisualReminderPayload[]) => void;
}

interface PriorityClassRow {
  className: string;
  total: number;
  submitted: number;
  pending: number;
  notStarted: number;
  draft: number;
  pendingRate: number;
  severity: 'critical' | 'high' | 'moderate';
  pendingTeachers: Array<{
    teacherId: string;
    teacherName: string;
    notStarted: number;
    draft: number;
    components: string[];
    eventLabel: string;
  }>;
}

const DEFAULT_VISIBLE_COUNT = 5;

function buildDefaultUrgentClassMessage(row: PriorityClassRow, fallbackEvent: string): string {
  const activeEv = row.pendingTeachers[0]?.eventLabel || fallbackEvent;
  return `Aviso imediato da Direção para a turma ${row.className} (${activeEv}): solicitamos a conclusão e o envio imediato das fichas de Pré-Conselho pendentes desta turma para o fechamento do conselho de classe.`;
}

export function PriorityPendingClassesCard({
  reports,
  classNames,
  teachers,
  eventLabel,
  onSendClassReminders,
}: PriorityPendingClassesCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [sentClassNames, setSentClassNames] = useState<Record<string, boolean>>({});
  const [dispatchFeedback, setDispatchFeedback] = useState<string | null>(null);

  // Immediate alert modal state
  const [alertTargetClass, setAlertTargetClass] = useState<PriorityClassRow | null>(null);
  const [alertMessage, setAlertMessage] = useState('');
  const [includePush, setIncludePush] = useState(true);
  const [notificationPermission, setNotificationPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() => getBrowserNotificationPermission());

  const priorityClasses = useMemo<PriorityClassRow[]>(() => {
    const teacherById = new Map(teachers.map((t) => [t.id, t]));
    const rows: PriorityClassRow[] = [];

    classNames.forEach((className) => {
      const clsReports = reports.filter((r) => sameClassGroup(r.classGroup, className));
      if (clsReports.length === 0) return;

      const notStartedReports = clsReports.filter((r) => r.status === 'pendente');
      const draftReports = clsReports.filter((r) => r.status === 'rascunho');
      const pendingReports = [...notStartedReports, ...draftReports];
      const pending = pendingReports.length;

      if (pending === 0) return;

      const total = clsReports.length;
      const submitted = total - pending;
      const pendingRate = Math.round((pending / total) * 100);
      const severity: PriorityClassRow['severity'] =
        pendingRate >= 70 ? 'critical' : pendingRate >= 40 ? 'high' : 'moderate';

      const teacherMap = new Map<
        string,
        {
          teacherId: string;
          teacherName: string;
          notStarted: number;
          draft: number;
          components: string[];
          eventLabel: string;
        }
      >();

      pendingReports.forEach((r) => {
        const userRecord = teacherById.get(r.teacherId);
        const teacherName = userRecord?.name || r.teacherName || 'Professor';
        const existing = teacherMap.get(r.teacherId) || {
          teacherId: r.teacherId,
          teacherName,
          notStarted: 0,
          draft: 0,
          components: [],
          eventLabel: normalizeEventLabel(r.trimester),
        };
        if (r.status === 'pendente') existing.notStarted += 1;
        if (r.status === 'rascunho') existing.draft += 1;
        if (r.component && !existing.components.includes(r.component)) {
          existing.components.push(r.component);
        }
        teacherMap.set(r.teacherId, existing);
      });

      rows.push({
        className,
        total,
        submitted,
        pending,
        notStarted: notStartedReports.length,
        draft: draftReports.length,
        pendingRate,
        severity,
        pendingTeachers: Array.from(teacherMap.values()).sort((a, b) =>
          a.teacherName.localeCompare(b.teacherName, 'pt-BR')
        ),
      });
    });

    return rows.sort(
      (a, b) =>
        b.pendingRate - a.pendingRate ||
        b.pending - a.pending ||
        a.className.localeCompare(b.className, 'pt-BR')
    );
  }, [reports, classNames, teachers]);

  const criticalCount = useMemo(
    () => priorityClasses.filter((c) => c.severity === 'critical').length,
    [priorityClasses]
  );

  const visibleClasses = expanded
    ? priorityClasses
    : priorityClasses.slice(0, DEFAULT_VISIBLE_COUNT);

  const markClassSent = (className: string, feedbackText: string) => {
    setSentClassNames((prev) => ({ ...prev, [className]: true }));
    setDispatchFeedback(feedbackText);
    window.setTimeout(() => {
      setSentClassNames((prev) => {
        const next = { ...prev };
        delete next[className];
        return next;
      });
    }, 4000);
    window.setTimeout(() => {
      setDispatchFeedback((current) => (current === feedbackText ? null : current));
    }, 5500);
  };

  const handleOpenImmediateAlertModal = (row: PriorityClassRow) => {
    setAlertTargetClass(row);
    setAlertMessage(buildDefaultUrgentClassMessage(row, eventLabel));
    setNotificationPermission(getBrowserNotificationPermission());
    setIncludePush(isBrowserNotificationSupported());
  };

  const handleTogglePush = async (checked: boolean) => {
    setIncludePush(checked);
    if (checked && getBrowserNotificationPermission() === 'default') {
      const nextPerm = await requestBrowserNotificationPermission();
      setNotificationPermission(nextPerm);
    }
  };

  const handleConfirmImmediateAlert = async () => {
    if (!alertTargetClass) return;
    const trimmedMessage = alertMessage.trim();
    if (!trimmedMessage) return;

    const targetRow = alertTargetClass;
    const payloads: SendVisualReminderPayload[] = targetRow.pendingTeachers.map((t) => {
      const pendingCount = t.notStarted + t.draft;
      return {
        teacherId: t.teacherId,
        teacherName: t.teacherName,
        eventLabel: t.eventLabel,
        classGroup: targetRow.className,
        components: t.components,
        urgentModal: true,
        message: trimmedMessage,
        pendingCount,
        notStartedCount: t.notStarted,
        draftCount: t.draft,
      };
    });

    if (payloads.length === 0) return;

    onSendClassReminders(payloads);

    let pushSent = false;
    if (includePush && isBrowserNotificationSupported()) {
      let perm = getBrowserNotificationPermission();
      if (perm === 'default') {
        perm = await requestBrowserNotificationPermission();
        setNotificationPermission(perm);
      }
      if (perm === 'granted') {
        pushSent = await sendBrowserNotification({
          title: `Aviso Imediato — ${targetRow.className}`,
          body: `${targetRow.pendingTeachers.length} docente(s) notificado(s): ${trimmedMessage}`,
          tag: `class-urgent-${targetRow.className}`,
        });
      }
    }

    const teacherCount = targetRow.pendingTeachers.length;
    markClassSent(
      targetRow.className,
      `Aviso imediato disparado para ${teacherCount} professor${
        teacherCount === 1 ? '' : 'es'
      } da turma ${targetRow.className} (modal prioritário ativo${
        pushSent ? ' + notificação push enviada' : ''
      }).`
    );

    setAlertTargetClass(null);
    setAlertMessage('');
  };

  if (reports.length === 0) {
    return null;
  }

  return (
    <section
      aria-label="Turmas com maior índice de pendências de fichas"
      className="bg-white rounded-xl border border-slate-200 overflow-hidden"
    >
      {/* Header */}
      <div className="px-5 py-4 bg-slate-50/90 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div
            className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
              priorityClasses.length > 0
                ? 'bg-amber-600 text-white'
                : 'bg-emerald-700 text-white'
            }`}
          >
            {priorityClasses.length > 0 ? (
              <AlertTriangle className="w-4 h-4" />
            ) : (
              <CheckCircle2 className="w-4 h-4" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <h3 className="font-serif text-base font-bold text-slate-900">
                Turmas Prioritárias — Maior Índice de Pendências
              </h3>
              <span className="text-xs font-mono font-semibold text-slate-700 bg-white border border-slate-200 px-2 py-0.5 rounded-md tabular-nums">
                {eventLabel}
              </span>
            </div>
            <p className="text-xs text-slate-600 mt-1">
              {priorityClasses.length === 0
                ? 'Todas as turmas com fichas liberadas estão 100% entregues neste recorte.'
                : `${priorityClasses.length} turma${
                    priorityClasses.length === 1 ? '' : 's'
                  } com pendências ordenadas por prioridade. Dispare um aviso imediato (modal e push) para os professores da turma.${
                    criticalCount > 0
                      ? ` ${criticalCount} em nível crítico (≥ 70% pendente).`
                      : ''
                  }`}
            </p>
          </div>
        </div>

        {priorityClasses.length > 0 && (
          <div className="flex items-center gap-3 text-[11px] font-semibold text-slate-600 shrink-0">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-red-800" />
              Crítico (≥ 70%)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-amber-500" />
              Atenção (40–69%)
            </span>
          </div>
        )}
      </div>

      {dispatchFeedback && (
        <div
          role="status"
          className="px-5 py-2.5 bg-emerald-50 border-b border-emerald-200 text-emerald-900 text-xs font-semibold flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{dispatchFeedback}</span>
        </div>
      )}

      {/* Body */}
      {priorityClasses.length === 0 ? (
        <div className="px-6 py-7 flex items-center gap-3 bg-emerald-50/35">
          <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
          <div>
            <p className="text-sm font-semibold text-emerald-950">
              Nenhuma turma com fichas pendentes
            </p>
            <p className="text-xs text-slate-600 mt-0.5">
              Todas as turmas já concluíram a entrega das fichas liberadas em {eventLabel}.
            </p>
          </div>
        </div>
      ) : (
        <>
          <div className="divide-y divide-slate-100">
            {visibleClasses.map((row, index) => {
              const isCritical = row.severity === 'critical';
              const isHigh = row.severity === 'high';
              const justSent = Boolean(sentClassNames[row.className]);

              const borderAccent = isCritical
                ? 'border-l-red-800'
                : isHigh
                ? 'border-l-amber-500'
                : 'border-l-slate-400';

              const rateColor = isCritical
                ? 'text-red-800'
                : isHigh
                ? 'text-amber-700'
                : 'text-slate-700';

              const barColor = isCritical
                ? 'bg-red-800'
                : isHigh
                ? 'bg-amber-500'
                : 'bg-slate-500';

              const teacherNamesPreview = row.pendingTeachers
                .slice(0, 3)
                .map((t) => t.teacherName)
                .join(', ');
              const extraTeachersCount = Math.max(0, row.pendingTeachers.length - 3);

              return (
                <div
                  key={row.className}
                  className={`px-5 py-4 border-l-4 ${borderAccent} flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors`}
                >
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="font-mono text-xs font-bold text-slate-400 tabular-nums w-5 shrink-0">
                          #{index + 1}
                        </span>
                        <GraduationCap className="w-4 h-4 text-slate-400 shrink-0" />
                        <span className="text-sm font-bold text-slate-900 truncate">
                          {row.className}
                        </span>
                        <span className={`text-xs font-bold tabular-nums ${rateColor}`}>
                          {row.pendingRate}% pendente
                        </span>
                      </div>

                      <span className="text-xs font-medium text-slate-600 tabular-nums">
                        <strong className="text-slate-900">{row.pending}</strong> de {row.total}{' '}
                        ficha{row.total === 1 ? '' : 's'} pendente{row.pending === 1 ? '' : 's'}
                        <span className="text-slate-400"> · </span>
                        {row.notStarted} não iniciada{row.notStarted === 1 ? '' : 's'}
                        {row.draft > 0 ? ` · ${row.draft} rascunho${row.draft === 1 ? '' : 's'}` : ''}
                      </span>
                    </div>

                    {/* Pending Index Bar */}
                    <div
                      className="w-full h-2 rounded-full bg-slate-100 overflow-hidden"
                      role="img"
                      aria-label={`${row.className}: ${row.pendingRate}% das fichas pendentes (${row.pending} de ${row.total})`}
                    >
                      <div
                        style={{ width: `${row.pendingRate}%` }}
                        className={`h-full ${barColor} transition-all duration-300`}
                      />
                    </div>

                    {/* Pending Teachers Summary */}
                    <p className="text-xs text-slate-600 leading-snug">
                      <span className="font-semibold text-slate-700 tabular-nums">
                        Docentes pendentes ({row.pendingTeachers.length}):
                      </span>{' '}
                      {teacherNamesPreview}
                      {extraTeachersCount > 0 ? ` e mais ${extraTeachersCount}` : ''}
                    </p>
                  </div>

                  {/* Immediate Alert Action */}
                  <div className="shrink-0">
                    <button
                      type="button"
                      onClick={() => handleOpenImmediateAlertModal(row)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        justSent
                          ? 'bg-emerald-700 text-white'
                          : isCritical
                          ? 'bg-red-800 hover:bg-red-900 text-white shadow-xs'
                          : 'bg-[#0F2A22] hover:bg-[#163a2f] text-white'
                      }`}
                    >
                      {justSent ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Aviso Disparado</span>
                        </>
                      ) : (
                        <>
                          <BellRing className="w-3.5 h-3.5" />
                          <span>Aviso Imediato ({row.pendingTeachers.length})</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {priorityClasses.length > DEFAULT_VISIBLE_COUNT && (
            <div className="px-5 py-2.5 bg-slate-50/70 border-t border-slate-100 flex justify-center">
              <button
                type="button"
                onClick={() => setExpanded((prev) => !prev)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900 py-1 px-3 rounded-lg hover:bg-slate-200/60 transition-colors cursor-pointer"
              >
                {expanded ? (
                  <>
                    <span>Mostrar apenas as {DEFAULT_VISIBLE_COUNT} turmas prioritárias</span>
                    <ChevronUp className="w-3.5 h-3.5" />
                  </>
                ) : (
                  <>
                    <span>Ver todas as {priorityClasses.length} turmas com pendências</span>
                    <ChevronDown className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            </div>
          )}
        </>
      )}

      {/* Immediate Class Alert Dispatch Modal */}
      {alertTargetClass && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="class-immediate-alert-title"
          onClick={() => setAlertTargetClass(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 bg-red-900 text-white flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="p-2 rounded-xl bg-white/15 text-amber-200 border border-amber-300/35 shrink-0">
                  <BellRing className="w-4 h-4" />
                </span>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-amber-200">
                    Disparo Direcionado por Turma
                  </p>
                  <h4
                    id="class-immediate-alert-title"
                    className="font-serif text-base font-bold text-white leading-tight mt-0.5"
                  >
                    Aviso Imediato — {alertTargetClass.className}
                  </h4>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAlertTargetClass(null)}
                className="p-1 text-red-100 hover:text-white rounded-lg cursor-pointer"
                aria-label="Fechar janela de aviso imediato"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {/* Recipient teachers summary */}
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2">
                <p className="text-xs font-semibold text-slate-800 tabular-nums">
                  Professores notificados ({alertTargetClass.pendingTeachers.length}) ·{' '}
                  {alertTargetClass.pending} ficha{alertTargetClass.pending === 1 ? '' : 's'}{' '}
                  pendente{alertTargetClass.pending === 1 ? '' : 's'}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {alertTargetClass.pendingTeachers.map((t) => (
                    <span
                      key={t.teacherId}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[11px] text-slate-700"
                    >
                      <strong className="text-slate-900">{t.teacherName}</strong>
                      <span className="text-slate-400">·</span>
                      <span>{t.components.join(', ')}</span>
                    </span>
                  ))}
                </div>
              </div>

              {/* Editable urgent message */}
              <div>
                <label
                  htmlFor="class-immediate-alert-message"
                  className="block text-xs font-semibold text-slate-800 mb-1.5"
                >
                  Mensagem de Solicitação de Conclusão
                </label>
                <textarea
                  id="class-immediate-alert-message"
                  rows={4}
                  value={alertMessage}
                  onChange={(e) => setAlertMessage(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-red-800 focus:ring-2 focus:ring-red-800/15 outline-none resize-y"
                  placeholder="Digite o aviso imediato para os docentes desta turma..."
                />
              </div>

              {/* Delivery channels */}
              <div className="rounded-xl border border-slate-200 p-3.5 space-y-2.5 bg-white">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Canais de Entrega Imediata
                </p>

                <div className="flex items-start gap-2.5 text-xs text-slate-700">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-slate-900">
                      Modal Imediato na Tela do Professor (Ativo)
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Exibe um pop-up prioritário solicitando a conclusão da ficha com botão direto para preencher agora.
                    </p>
                  </div>
                </div>

                {isBrowserNotificationSupported() && (
                  <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer pt-1 border-t border-slate-100">
                    <input
                      type="checkbox"
                      checked={includePush}
                      onChange={(e) => void handleTogglePush(e.target.checked)}
                      className="mt-0.5 rounded border-slate-300 text-red-800 focus:ring-red-800"
                    />
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 inline-flex items-center gap-1.5">
                        <Bell className="w-3.5 h-3.5 text-amber-600" />
                        <span>Notificação Push do Navegador</span>
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {notificationPermission === 'granted'
                          ? 'Permissão ativa neste dispositivo — alerta nativo será disparado imediatamente.'
                          : notificationPermission === 'denied'
                          ? 'Notificações bloqueadas nas configurações do navegador (o modal imediato continuará funcionando normalmente).'
                          : 'Ao disparar, o navegador solicitará permissão para exibir notificações na área de trabalho/celular.'}
                      </p>
                    </div>
                  </label>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setAlertTargetClass(null)}
                  className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={!alertMessage.trim()}
                  onClick={() => void handleConfirmImmediateAlert()}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-xs font-semibold bg-red-800 hover:bg-red-900 disabled:opacity-50 text-white transition-colors cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Disparar Aviso Imediato</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
