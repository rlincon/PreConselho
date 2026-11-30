import { BellRing, CalendarDays, CheckCircle2, Clock, GraduationCap, MapPin } from 'lucide-react';
import type { TeacherVisualReminder } from '../types';
import { formatNoticeDate } from '../data/constants';
import { formatMeetingDatePtBr } from '../lib/reminderScheduler';

interface TeacherVisualReminderBannerProps {
  reminders: TeacherVisualReminder[];
  onAcknowledgeReminder: (reminderId: string) => void;
}

export function TeacherVisualReminderBanner({
  reminders,
  onAcknowledgeReminder,
}: TeacherVisualReminderBannerProps) {
  const activeReminders = reminders.filter((r) => !r.acknowledgedAt && !r.urgentModal);

  if (activeReminders.length === 0) {
    return null;
  }

  const allMeetings = activeReminders.every((r) => r.reminderKind === 'in_person_meeting');

  return (
    <section
      aria-label="Lembretes visuais da Direção"
      className={`rounded-xl border shadow-sm overflow-hidden ${
        allMeetings
          ? 'border-emerald-300 bg-gradient-to-r from-emerald-50/70 via-white to-amber-50/50'
          : 'border-red-300 bg-gradient-to-r from-red-50 via-white to-amber-50/70'
      }`}
    >
      <div
        className={`px-5 py-3 text-white flex items-center justify-between gap-3 ${
          allMeetings ? 'bg-[#0F2A22]' : 'bg-red-800'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="p-1.5 rounded-lg bg-white/15 text-amber-200 shrink-0">
            {allMeetings ? <MapPin className="w-4 h-4" /> : <BellRing className="w-4 h-4" />}
          </span>
          <div className="min-w-0">
            <h2 className="font-serif text-sm sm:text-base font-bold text-white leading-tight">
              {allMeetings
                ? 'Reunião Presencial do Conselho — Convocação'
                : 'Lembrete da Direção — Fichas e Convocações'}
            </h2>
            <p className="text-[11px] text-white/85 tabular-nums">
              {activeReminders.length === 1
                ? '1 notificação pendente de confirmação'
                : `${activeReminders.length} notificações pendentes de confirmação`}
            </p>
          </div>
        </div>
      </div>

      <div className="divide-y divide-slate-200/80">
        {activeReminders.map((reminder) => {
          const isMeeting = reminder.reminderKind === 'in_person_meeting';

          return (
            <div
              key={reminder.id}
              className={`px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-l-4 ${
                isMeeting ? 'border-l-[#0F2A22]' : 'border-l-red-800'
              }`}
            >
              <div className="space-y-2 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {reminder.classGroup && (
                    <span className="inline-flex items-center gap-1 font-bold text-white bg-[#0F2A22] px-2 py-0.5 rounded-md">
                      <GraduationCap className="w-3.5 h-3.5 text-amber-200" />
                      {reminder.classGroup}
                    </span>
                  )}
                  <span
                    className={`font-mono font-semibold px-2 py-0.5 rounded-md tabular-nums ${
                      isMeeting
                        ? 'text-emerald-900 bg-emerald-100/80'
                        : 'text-red-900 bg-red-100/80'
                    }`}
                  >
                    {reminder.eventLabel}
                  </span>
                  <span className="text-slate-600 tabular-nums">
                    Enviado por <strong className="text-slate-800">{reminder.sentBy}</strong> ·{' '}
                    {formatNoticeDate(reminder.sentAt)}
                  </span>
                </div>

                {isMeeting &&
                  (reminder.meetingDate || reminder.meetingTime || reminder.meetingLocation) && (
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-900 bg-white/90 border border-emerald-200/80 rounded-lg px-3 py-2">
                      <span className="inline-flex items-center gap-1.5 font-semibold tabular-nums">
                        <CalendarDays className="w-3.5 h-3.5 text-red-800" />
                        {formatMeetingDatePtBr(reminder.meetingDate)}
                      </span>
                      <span className="inline-flex items-center gap-1.5 font-mono font-bold text-[#0F2A22] tabular-nums">
                        <Clock className="w-3.5 h-3.5 text-amber-700" />
                        {reminder.meetingTime}
                      </span>
                      <span className="inline-flex items-center gap-1.5 font-semibold">
                        <MapPin className="w-3.5 h-3.5 text-emerald-700" />
                        {reminder.meetingLocation}
                      </span>
                    </div>
                  )}

                <p className="text-sm text-slate-900 leading-relaxed whitespace-pre-line">
                  {reminder.message}
                </p>
              </div>

              <button
                type="button"
                onClick={() => onAcknowledgeReminder(reminder.id)}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-[#0F2A22] hover:bg-[#163a2f] text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer shrink-0 whitespace-nowrap"
              >
                <CheckCircle2 className="w-4 h-4 text-amber-300" />
                <span>Ciente</span>
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
