import {
  AlertTriangle,
  BellRing,
  CalendarDays,
  CheckCircle2,
  Clock,
  FileEdit,
  GraduationCap,
  MapPin,
} from 'lucide-react';
import type { TeacherVisualReminder } from '../types';
import { formatNoticeDate } from '../data/constants';
import { formatMeetingDatePtBr } from '../lib/reminderScheduler';

interface TeacherUrgentAlertModalProps {
  alerts: TeacherVisualReminder[];
  teacherName: string;
  onAcknowledgeAll: (alertIds: string[]) => void;
  onOpenPendingForClass?: (alert: TeacherVisualReminder) => void;
  hasPendingReportForAlert?: (alert: TeacherVisualReminder) => boolean;
}

export function TeacherUrgentAlertModal({
  alerts,
  teacherName,
  onAcknowledgeAll,
  onOpenPendingForClass,
  hasPendingReportForAlert,
}: TeacherUrgentAlertModalProps) {
  if (alerts.length === 0) return null;

  const primaryAlert = alerts[0];
  const allInPersonMeetings = alerts.every((a) => a.reminderKind === 'in_person_meeting');
  const firstPendingAlert = alerts.find((a) => a.reminderKind !== 'in_person_meeting');
  const canJumpToReport = Boolean(
    firstPendingAlert &&
      onOpenPendingForClass &&
      hasPendingReportForAlert &&
      hasPendingReportForAlert(firstPendingAlert)
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="teacher-urgent-alert-title"
    >
      <div className="bg-white w-full max-w-xl rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[88vh]">
        {/* Header */}
        <div
          className={`text-white px-6 py-4 border-b border-amber-400/35 flex items-center gap-3.5 shrink-0 ${
            allInPersonMeetings ? 'bg-[#0F2A22]' : 'bg-red-900'
          }`}
        >
          <span className="p-2.5 rounded-xl bg-white/15 text-amber-200 border border-amber-300/35 shrink-0">
            {allInPersonMeetings ? (
              <MapPin className="w-5 h-5" />
            ) : (
              <BellRing className="w-5 h-5" />
            )}
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-200">
              {allInPersonMeetings
                ? 'Convocação Logística da Direção'
                : 'Aviso Imediato da Direção · Ação Necessária'}
            </p>
            <h2
              id="teacher-urgent-alert-title"
              className="font-serif text-lg font-bold text-white leading-tight mt-0.5"
            >
              {allInPersonMeetings
                ? alerts.length === 1 && primaryAlert.classGroup
                  ? `Reunião Presencial — ${primaryAlert.classGroup}`
                  : `${alerts.length} reuniões presenciais agendadas`
                : alerts.length === 1
                ? primaryAlert.classGroup
                  ? `Conclusão de Ficha — ${primaryAlert.classGroup}`
                  : 'Solicitação Imediata de Conclusão de Ficha'
                : `${alerts.length} notificações prioritárias da Direção`}
            </h2>
          </div>
        </div>

        {/* Alerts Body */}
        <div className="overflow-y-auto divide-y divide-slate-200">
          {alerts.map((alert) => {
            const isMeeting = alert.reminderKind === 'in_person_meeting';

            return (
              <article
                key={alert.id}
                className={`px-6 py-5 border-l-4 space-y-3 ${
                  isMeeting
                    ? 'bg-gradient-to-br from-emerald-50/55 via-white to-amber-50/40 border-l-[#0F2A22]'
                    : 'bg-gradient-to-br from-red-50/55 via-white to-amber-50/40 border-l-red-800'
                }`}
              >
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {alert.classGroup && (
                    <span
                      className={`inline-flex items-center gap-1.5 font-bold px-2.5 py-0.5 rounded-md border ${
                        isMeeting
                          ? 'text-white bg-[#0F2A22] border-[#0F2A22]'
                          : 'text-red-900 bg-red-100/90 border-red-200'
                      }`}
                    >
                      <GraduationCap className="w-3.5 h-3.5" />
                      {alert.classGroup}
                    </span>
                  )}
                  <span className="font-mono font-semibold text-[#0F2A22] bg-emerald-50 border border-emerald-200/80 px-2 py-0.5 rounded-md tabular-nums">
                    {alert.eventLabel}
                  </span>
                  {isMeeting ? (
                    <span className="inline-flex items-center gap-1 font-bold text-[#0F2A22] uppercase tracking-wider text-[11px]">
                      <CalendarDays className="w-3.5 h-3.5 text-amber-700" />
                      Reunião Presencial
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 font-bold text-amber-800 uppercase tracking-wider text-[11px]">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      {alert.pendingCount} pendente{alert.pendingCount === 1 ? '' : 's'}
                    </span>
                  )}
                </div>

                {/* Structured In-Person Meeting Logistics Grid */}
                {isMeeting && (alert.meetingDate || alert.meetingTime || alert.meetingLocation) && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 p-3.5 rounded-xl bg-white border border-emerald-200/80">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        Data
                      </p>
                      <p className="text-xs font-bold text-slate-900 mt-0.5 inline-flex items-center gap-1.5 tabular-nums">
                        <CalendarDays className="w-3.5 h-3.5 text-red-800 shrink-0" />
                        <span>{formatMeetingDatePtBr(alert.meetingDate)}</span>
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        Horário
                      </p>
                      <p className="text-xs font-mono font-bold text-[#0F2A22] mt-0.5 inline-flex items-center gap-1.5 tabular-nums">
                        <Clock className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                        <span>{alert.meetingTime || '—'}</span>
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        Local
                      </p>
                      <p className="text-xs font-bold text-slate-900 mt-0.5 inline-flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                        <span>{alert.meetingLocation || '—'}</span>
                      </p>
                    </div>
                  </div>
                )}

                {!isMeeting && alert.components && alert.components.length > 0 && (
                  <p className="text-xs text-slate-700">
                    <strong className="text-slate-900">Componente(s):</strong>{' '}
                    {alert.components.join(', ')}
                  </p>
                )}

                <p className="text-sm text-slate-900 leading-relaxed whitespace-pre-line font-medium">
                  {alert.message}
                </p>

                <p className="text-xs text-slate-500 tabular-nums pt-0.5">
                  Enviado por <strong className="text-slate-700">{alert.sentBy}</strong> ·{' '}
                  {formatNoticeDate(alert.sentAt)}
                </p>
              </article>
            );
          })}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <p className="text-xs text-slate-600">
            Destinatário: <strong className="text-slate-900">{teacherName}</strong>
          </p>
          <div className="flex flex-wrap items-center justify-end gap-2">
            {canJumpToReport && firstPendingAlert && onOpenPendingForClass && (
              <button
                type="button"
                onClick={() => onOpenPendingForClass(firstPendingAlert)}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-red-800 hover:bg-red-900 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <FileEdit className="w-4 h-4" />
                <span>Preencher Ficha Agora</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onAcknowledgeAll(alerts.map((a) => a.id))}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-[#0F2A22] hover:bg-[#163a2f] text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-300" />
              <span>OK, Estou Ciente</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
