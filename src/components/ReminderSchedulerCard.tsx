import { useMemo, useState, type FormEvent } from 'react';
import {
  Bell,
  CalendarClock,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  GraduationCap,
  MapPin,
  Pause,
  Play,
  Plus,
  Repeat,
  Send,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type {
  DirectorTabId,
  EventDeadlineMap,
  InPersonMeetingSchedule,
  PreCouncilReport,
  ReminderRecurrence,
  ReminderSchedule,
  TeacherVisualReminder,
  User,
} from '../types';
import {
  CURRENT_YEAR,
  extractTeacherClasses,
  formatDeadlineDate,
  formatNoticeDate,
  normalizeEventLabel,
  sameClassGroup,
} from '../data/constants';
import {
  getBrowserNotificationPermission,
  isBrowserNotificationSupported,
  requestBrowserNotificationPermission,
} from '../lib/browserNotifications';
import {
  WEEKDAY_LABELS,
  computeNextRunDate,
  formatMeetingDatePtBr,
  formatScheduleCadence,
  formatShortDateTime,
  getLocalDateKey,
  isDeadlinePassed,
} from '../lib/reminderScheduler';

export interface CreateReminderSchedulePayload {
  eventLabel: string;
  recurrence: ReminderRecurrence;
  dayOfWeek?: number;
  timeOfDay: string;
  message: string;
  urgentModal: boolean;
  enablePush: boolean;
}

export interface CreateInPersonMeetingPayload {
  classGroup: string;
  eventLabel: string;
  meetingDate: string;
  meetingTime: string;
  location: string;
  notes?: string;
  recipientTeacherIds: string[];
  recipientTeacherNames: string[];
  urgentModal: boolean;
  enablePush: boolean;
}

interface ReminderSchedulerCardProps {
  schedules: ReminderSchedule[];
  meetingSchedules: InPersonMeetingSchedule[];
  reminders: TeacherVisualReminder[];
  availableEvents: string[];
  selectedEvent: string;
  classNames: string[];
  teachers: User[];
  reports: PreCouncilReport[];
  eventDeadlines: EventDeadlineMap;
  onCreateSchedule: (payload: CreateReminderSchedulePayload) => void;
  onToggleSchedule: (scheduleId: string) => void;
  onDeleteSchedule: (scheduleId: string) => void;
  onRunScheduleNow: (scheduleId: string) => number;
  onCreateMeetingSchedule: (payload: CreateInPersonMeetingPayload) => number;
  onResendMeetingSchedule: (meetingId: string) => number;
  onDeleteMeetingSchedule: (meetingId: string) => void;
  onNavigate: (tab: DirectorTabId) => void;
}

function buildDefaultScheduledMessage(eventLabel: string, deadlineIso?: string): string {
  const deadlineClause = deadlineIso
    ? ` até o prazo de ${formatDeadlineDate(deadlineIso)}`
    : '';
  return `Lembrete automático da Direção (${eventLabel}): há fichas de Pré-Conselho pendentes sob sua responsabilidade. Por favor, finalize e envie suas fichas${deadlineClause}.`;
}

export function ReminderSchedulerCard({
  schedules,
  meetingSchedules,
  reminders,
  availableEvents,
  selectedEvent,
  classNames,
  teachers,
  reports,
  eventDeadlines,
  onCreateSchedule,
  onToggleSchedule,
  onDeleteSchedule,
  onRunScheduleNow,
  onCreateMeetingSchedule,
  onResendMeetingSchedule,
  onDeleteMeetingSchedule,
  onNavigate,
}: ReminderSchedulerCardProps) {
  const defaultEvent =
    selectedEvent !== 'all' && availableEvents.includes(selectedEvent)
      ? selectedEvent
      : availableEvents[0] || `${CURRENT_YEAR} • Conselho de Classe`;

  const [activeMode, setActiveMode] = useState<'recurring' | 'meeting'>('recurring');

  // Recurring reminder form state
  const [showRecurringForm, setShowRecurringForm] = useState(false);
  const [formEvent, setFormEvent] = useState(defaultEvent);
  const [recurrence, setRecurrence] = useState<ReminderRecurrence>('daily');
  const [dayOfWeek, setDayOfWeek] = useState<number>(1);
  const [timeOfDay, setTimeOfDay] = useState('08:00');
  const [urgentModal, setUrgentModal] = useState(true);
  const [enablePush, setEnablePush] = useState(true);
  const [message, setMessage] = useState(() =>
    buildDefaultScheduledMessage(defaultEvent, eventDeadlines[defaultEvent])
  );

  // In-person meeting form state
  const [showMeetingForm, setShowMeetingForm] = useState(false);
  const [meetingClass, setMeetingClass] = useState(classNames[0] || '');
  const [meetingEvent, setMeetingEvent] = useState(defaultEvent);
  const [meetingDate, setMeetingDate] = useState(() => getLocalDateKey(new Date()));
  const [meetingTime, setMeetingTime] = useState('14:00');
  const [meetingLocation, setMeetingLocation] = useState('Sala dos Professores');
  const [meetingNotes, setMeetingNotes] = useState('');
  const [meetingUrgentModal, setMeetingUrgentModal] = useState(true);
  const [meetingEnablePush, setMeetingEnablePush] = useState(true);

  const [notificationPermission, setNotificationPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() => getBrowserNotificationPermission());
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);
  const [justRanId, setJustRanId] = useState<string | null>(null);

  const effectiveFormEvent =
    formEvent && availableEvents.includes(formEvent) ? formEvent : availableEvents[0] || '';
  const effectiveMeetingClass =
    meetingClass && classNames.includes(meetingClass) ? meetingClass : classNames[0] || '';
  const effectiveMeetingEvent =
    meetingEvent && (availableEvents.length === 0 || availableEvents.includes(meetingEvent))
      ? meetingEvent
      : defaultEvent;

  const pendingTeachersByEvent = useMemo(() => {
    const map = new Map<string, Set<string>>();
    reports.forEach((r) => {
      if (r.status !== 'pendente' && r.status !== 'rascunho') return;
      const ev = normalizeEventLabel(r.trimester);
      const set = map.get(ev) || new Set<string>();
      set.add(r.teacherId);
      map.set(ev, set);
    });
    return map;
  }, [reports]);

  // Teachers assigned to the currently selected class in the in-person meeting form
  const teachersForSelectedMeetingClass = useMemo(() => {
    if (!effectiveMeetingClass) return [];
    const matchedIds = new Set<string>();
    const list: Array<{ id: string; name: string }> = [];

    teachers.forEach((t) => {
      const assignedClasses = extractTeacherClasses(t);
      const teachesClass = assignedClasses.some((c) => sameClassGroup(c, effectiveMeetingClass));
      const hasReportInClass = reports.some(
        (r) => r.teacherId === t.id && sameClassGroup(r.classGroup, effectiveMeetingClass)
      );
      if (teachesClass || hasReportInClass) {
        matchedIds.add(t.id);
        list.push({ id: t.id, name: t.name });
      }
    });

    // Fallback: include any teacher referenced in reports for this class even if removed from users list
    reports.forEach((r) => {
      if (sameClassGroup(r.classGroup, effectiveMeetingClass) && !matchedIds.has(r.teacherId)) {
        matchedIds.add(r.teacherId);
        list.push({ id: r.teacherId, name: r.teacherName || 'Professor' });
      }
    });

    return list.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  }, [effectiveMeetingClass, teachers, reports]);

  const activeRecurringCount = useMemo(
    () =>
      schedules.filter(
        (s) => s.active && !isDeadlinePassed(eventDeadlines[normalizeEventLabel(s.eventLabel)])
      ).length,
    [schedules, eventDeadlines]
  );

  const showTimedFeedback = (text: string) => {
    setFeedbackBanner(text);
    window.setTimeout(() => {
      setFeedbackBanner((cur) => (cur === text ? null : cur));
    }, 5000);
  };

  const handleOpenRecurringForm = () => {
    const targetEv = availableEvents.includes(defaultEvent) ? defaultEvent : availableEvents[0] || '';
    setActiveMode('recurring');
    setShowMeetingForm(false);
    setFormEvent(targetEv);
    setRecurrence('daily');
    setDayOfWeek(1);
    setTimeOfDay('08:00');
    setUrgentModal(true);
    setEnablePush(isBrowserNotificationSupported());
    setNotificationPermission(getBrowserNotificationPermission());
    setMessage(buildDefaultScheduledMessage(targetEv, eventDeadlines[targetEv]));
    setShowRecurringForm(true);
  };

  const handleOpenMeetingForm = () => {
    setActiveMode('meeting');
    setShowRecurringForm(false);
    setMeetingClass(classNames[0] || '');
    setMeetingEvent(defaultEvent);
    setMeetingDate(getLocalDateKey(new Date()));
    setMeetingTime('14:00');
    setMeetingLocation('Sala dos Professores');
    setMeetingNotes('');
    setMeetingUrgentModal(true);
    setMeetingEnablePush(isBrowserNotificationSupported());
    setNotificationPermission(getBrowserNotificationPermission());
    setShowMeetingForm(true);
  };

  const handleChangeFormEvent = (nextEvent: string) => {
    setFormEvent(nextEvent);
    setMessage(buildDefaultScheduledMessage(nextEvent, eventDeadlines[nextEvent]));
  };

  const handleRequestPushOnCheck = async (checked: boolean, setter: (v: boolean) => void) => {
    setter(checked);
    if (checked && getBrowserNotificationPermission() === 'default') {
      const perm = await requestBrowserNotificationPermission();
      setNotificationPermission(perm);
    }
  };

  const handleSubmitRecurring = async (e: FormEvent) => {
    e.preventDefault();
    if (!effectiveFormEvent || !message.trim()) return;

    if (enablePush && getBrowserNotificationPermission() === 'default') {
      const perm = await requestBrowserNotificationPermission();
      setNotificationPermission(perm);
    }

    onCreateSchedule({
      eventLabel: effectiveFormEvent,
      recurrence,
      dayOfWeek: recurrence === 'weekly' ? dayOfWeek : undefined,
      timeOfDay,
      message: message.trim(),
      urgentModal,
      enablePush,
    });

    setShowRecurringForm(false);
    showTimedFeedback(
      `Agendamento ${recurrence === 'daily' ? 'diário' : 'semanal'} criado para ${effectiveFormEvent} às ${timeOfDay}.`
    );
  };

  const handleSubmitMeeting = async (e: FormEvent) => {
    e.preventDefault();
    if (!effectiveMeetingClass || !meetingDate || !meetingTime || !meetingLocation.trim()) return;
    if (teachersForSelectedMeetingClass.length === 0) return;

    if (meetingEnablePush && getBrowserNotificationPermission() === 'default') {
      const perm = await requestBrowserNotificationPermission();
      setNotificationPermission(perm);
    }

    const notifiedCount = onCreateMeetingSchedule({
      classGroup: effectiveMeetingClass,
      eventLabel: effectiveMeetingEvent,
      meetingDate,
      meetingTime,
      location: meetingLocation.trim(),
      notes: meetingNotes.trim() || undefined,
      recipientTeacherIds: teachersForSelectedMeetingClass.map((t) => t.id),
      recipientTeacherNames: teachersForSelectedMeetingClass.map((t) => t.name),
      urgentModal: meetingUrgentModal,
      enablePush: meetingEnablePush,
    });

    setShowMeetingForm(false);
    showTimedFeedback(
      `Reunião presencial agendada para ${effectiveMeetingClass} (${formatMeetingDatePtBr(
        meetingDate
      )} às ${meetingTime}) · ${notifiedCount} docente${
        notifiedCount === 1 ? '' : 's'
      } notificado${notifiedCount === 1 ? '' : 's'}.`
    );
  };

  const handleRunNow = (schedule: ReminderSchedule) => {
    const count = onRunScheduleNow(schedule.id);
    setJustRanId(schedule.id);
    showTimedFeedback(
      count > 0
        ? `Disparo executado para ${count} professor${count === 1 ? '' : 'es'} com pendências em ${schedule.eventLabel}.`
        : `Nenhum professor com fichas pendentes em ${schedule.eventLabel} no momento.`
    );
    window.setTimeout(() => setJustRanId((cur) => (cur === schedule.id ? null : cur)), 3000);
  };

  const handleResendMeeting = (meeting: InPersonMeetingSchedule) => {
    const count = onResendMeetingSchedule(meeting.id);
    setJustRanId(meeting.id);
    showTimedFeedback(
      `Notificação logística da reunião de ${meeting.classGroup} reenviada para ${count} docente${
        count === 1 ? '' : 's'
      }.`
    );
    window.setTimeout(() => setJustRanId((cur) => (cur === meeting.id ? null : cur)), 3000);
  };

  if (availableEvents.length === 0 && schedules.length === 0 && classNames.length === 0) {
    return null;
  }

  return (
    <section
      aria-label="Central de Agendamento de Lembretes e Reuniões Presenciais"
      className="bg-white rounded-xl border border-slate-200 overflow-hidden"
    >
      {/* Header */}
      <div className="px-5 py-4 bg-slate-50/90 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-[#0F2A22] text-amber-200 flex items-center justify-center shrink-0 mt-0.5">
            {activeMode === 'meeting' ? (
              <MapPin className="w-4 h-4" />
            ) : (
              <Repeat className="w-4 h-4" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <h3 className="font-serif text-base font-bold text-slate-900">
                Agendamento de Lembretes e Reuniões
              </h3>
              {activeRecurringCount > 0 && (
                <span className="text-xs font-mono font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200/80 px-2 py-0.5 rounded-md tabular-nums">
                  {activeRecurringCount} recorrente{activeRecurringCount === 1 ? '' : 's'}
                </span>
              )}
              {meetingSchedules.length > 0 && (
                <span className="text-xs font-mono font-semibold text-amber-900 bg-amber-50 border border-amber-200/80 px-2 py-0.5 rounded-md tabular-nums">
                  {meetingSchedules.length} reuni{meetingSchedules.length === 1 ? 'ão' : 'ões'}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-600 mt-1">
              {activeMode === 'meeting'
                ? 'Agende a reunião presencial do conselho por turma com data, horário e local, notificando automaticamente todos os docentes da turma.'
                : 'Configure lembretes diários ou semanais que disparam automaticamente para professores com fichas pendentes até o prazo do evento.'}
            </p>
          </div>
        </div>

        {/* Mode Switcher + Primary Action */}
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs font-semibold">
            <button
              type="button"
              onClick={() => {
                setActiveMode('recurring');
                setShowMeetingForm(false);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                activeMode === 'recurring'
                  ? 'bg-[#0F2A22] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Repeat className="w-3.5 h-3.5" />
              <span>Recorrentes</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveMode('meeting');
                setShowRecurringForm(false);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                activeMode === 'meeting'
                  ? 'bg-[#0F2A22] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>Reunião Presencial</span>
            </button>
          </div>

          {activeMode === 'recurring' && availableEvents.length > 0 && (
            <button
              type="button"
              onClick={() =>
                showRecurringForm ? setShowRecurringForm(false) : handleOpenRecurringForm()
              }
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                showRecurringForm
                  ? 'bg-slate-200 hover:bg-slate-300 text-slate-800'
                  : 'bg-red-800 hover:bg-red-900 text-white'
              }`}
            >
              {showRecurringForm ? (
                <>
                  <X className="w-3.5 h-3.5" />
                  <span>Cancelar</span>
                </>
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5" />
                  <span>Novo Lembrete</span>
                </>
              )}
            </button>
          )}

          {activeMode === 'meeting' && classNames.length > 0 && (
            <button
              type="button"
              onClick={() => (showMeetingForm ? setShowMeetingForm(false) : handleOpenMeetingForm())}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                showMeetingForm
                  ? 'bg-slate-200 hover:bg-slate-300 text-slate-800'
                  : 'bg-red-800 hover:bg-red-900 text-white'
              }`}
            >
              {showMeetingForm ? (
                <>
                  <X className="w-3.5 h-3.5" />
                  <span>Cancelar</span>
                </>
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5" />
                  <span>Agendar Reunião Presencial</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {feedbackBanner && (
        <div
          role="status"
          className="px-5 py-2.5 bg-emerald-50 border-b border-emerald-200 text-emerald-900 text-xs font-semibold flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{feedbackBanner}</span>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 1: RECURRING REMINDERS                                        */}
      {/* ================================================================= */}
      {activeMode === 'recurring' && (
        <>
          {showRecurringForm && availableEvents.length > 0 && (
            <form
              onSubmit={(e) => void handleSubmitRecurring(e)}
              className="p-5 bg-slate-50/50 border-b border-slate-200 space-y-4"
            >
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                <div className="md:col-span-5">
                  <label
                    htmlFor="schedule-event-select"
                    className="block text-xs font-semibold text-slate-800 mb-1.5"
                  >
                    Evento Monitorado
                  </label>
                  <select
                    id="schedule-event-select"
                    value={effectiveFormEvent}
                    onChange={(e) => handleChangeFormEvent(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-[#0F2A22]"
                  >
                    {availableEvents.map((ev) => (
                      <option key={ev} value={ev}>
                        {ev}
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-slate-500 mt-1.5 tabular-nums">
                    {eventDeadlines[effectiveFormEvent] ? (
                      <>
                        Ativo até o prazo:{' '}
                        <strong className="text-slate-800">
                          {formatDeadlineDate(eventDeadlines[effectiveFormEvent])}
                        </strong>
                      </>
                    ) : (
                      <>
                        Sem data limite definida.{' '}
                        <button
                          type="button"
                          onClick={() => onNavigate('release')}
                          className="text-red-800 font-semibold underline cursor-pointer"
                        >
                          Definir em Eventos e Fichas
                        </button>
                      </>
                    )}
                  </p>
                </div>

                <div className="md:col-span-3">
                  <span className="block text-xs font-semibold text-slate-800 mb-1.5">
                    Recorrência
                  </span>
                  <div className="grid grid-cols-2 rounded-lg border border-slate-300 bg-white p-0.5 text-xs font-semibold">
                    <button
                      type="button"
                      onClick={() => setRecurrence('daily')}
                      className={`py-1.5 rounded-md transition-colors cursor-pointer ${
                        recurrence === 'daily'
                          ? 'bg-[#0F2A22] text-white'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Diário
                    </button>
                    <button
                      type="button"
                      onClick={() => setRecurrence('weekly')}
                      className={`py-1.5 rounded-md transition-colors cursor-pointer ${
                        recurrence === 'weekly'
                          ? 'bg-[#0F2A22] text-white'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Semanal
                    </button>
                  </div>
                </div>

                {recurrence === 'weekly' && (
                  <div className="md:col-span-2">
                    <label
                      htmlFor="schedule-weekday-select"
                      className="block text-xs font-semibold text-slate-800 mb-1.5"
                    >
                      Dia da Semana
                    </label>
                    <select
                      id="schedule-weekday-select"
                      value={dayOfWeek}
                      onChange={(e) => setDayOfWeek(Number(e.target.value))}
                      className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-[#0F2A22]"
                    >
                      {WEEKDAY_LABELS.map((label, idx) => (
                        <option key={label} value={idx}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className={recurrence === 'weekly' ? 'md:col-span-2' : 'md:col-span-4'}>
                  <label
                    htmlFor="schedule-time-input"
                    className="block text-xs font-semibold text-slate-800 mb-1.5"
                  >
                    Horário do Disparo
                  </label>
                  <input
                    id="schedule-time-input"
                    type="time"
                    required
                    value={timeOfDay}
                    onChange={(e) => setTimeOfDay(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs font-mono font-semibold text-slate-900 outline-none focus:border-[#0F2A22]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="schedule-message-textarea"
                  className="block text-xs font-semibold text-slate-800 mb-1.5"
                >
                  Mensagem Automática para Professores Pendentes
                </label>
                <textarea
                  id="schedule-message-textarea"
                  rows={3}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#0F2A22] resize-y"
                  placeholder="Mensagem enviada automaticamente aos docentes com fichas pendentes..."
                />
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-700">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={urgentModal}
                      onChange={(e) => setUrgentModal(e.target.checked)}
                      className="rounded border-slate-300 text-[#0F2A22] focus:ring-[#0F2A22]"
                    />
                    <span className="font-medium">Abrir modal prioritário na tela do professor</span>
                  </label>

                  {isBrowserNotificationSupported() && (
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={enablePush}
                        onChange={(e) => void handleRequestPushOnCheck(e.target.checked, setEnablePush)}
                        className="rounded border-slate-300 text-[#0F2A22] focus:ring-[#0F2A22]"
                      />
                      <span className="inline-flex items-center gap-1 font-medium">
                        <Bell className="w-3.5 h-3.5 text-amber-600" />
                        Notificação Push
                        {notificationPermission === 'denied' && (
                          <span className="text-[11px] text-slate-400">(bloqueada)</span>
                        )}
                      </span>
                    </label>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={!effectiveFormEvent || !message.trim()}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-red-800 hover:bg-red-900 disabled:opacity-50 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  <CalendarClock className="w-3.5 h-3.5" />
                  <span>Ativar Agendamento</span>
                </button>
              </div>
            </form>
          )}

          {schedules.length === 0 ? (
            <div className="px-6 py-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <Clock className="w-5 h-5 text-slate-400 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-slate-800">
                    Nenhum lembrete recorrente agendado
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Crie um agendamento diário ou semanal para notificar automaticamente os professores com fichas pendentes até o prazo do evento, ou alterne para <strong>Reunião Presencial</strong> para convocar uma turma.
                  </p>
                </div>
              </div>

              {availableEvents.length > 0 && !showRecurringForm && (
                <button
                  type="button"
                  onClick={handleOpenRecurringForm}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 transition-colors cursor-pointer shrink-0 self-start sm:self-center"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Criar Primeiro Lembrete</span>
                </button>
              )}
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {schedules.map((schedule) => {
                const evLabel = normalizeEventLabel(schedule.eventLabel);
                const deadlineIso = eventDeadlines[evLabel];
                const expired = isDeadlinePassed(deadlineIso);
                const pendingCount = pendingTeachersByEvent.get(evLabel)?.size || 0;
                const nextRun = computeNextRunDate(schedule, deadlineIso);
                const justRan = justRanId === schedule.id;

                const statusMeta = expired
                  ? { label: 'Prazo encerrado', tone: 'text-red-800', border: 'border-l-red-800' }
                  : !schedule.active
                  ? { label: 'Pausado', tone: 'text-slate-500', border: 'border-l-slate-300' }
                  : pendingCount === 0
                  ? {
                      label: 'Ativo · Sem pendências',
                      tone: 'text-emerald-700',
                      border: 'border-l-emerald-600',
                    }
                  : { label: 'Ativo', tone: 'text-emerald-800', border: 'border-l-emerald-700' };

                return (
                  <div
                    key={schedule.id}
                    className={`px-5 py-4 border-l-4 ${statusMeta.border} flex flex-col lg:flex-row lg:items-center justify-between gap-4`}
                  >
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                        <span className="font-mono text-xs font-bold text-[#0F2A22] bg-emerald-50 border border-emerald-200/80 px-2 py-0.5 rounded-md tabular-nums">
                          {evLabel}
                        </span>
                        <span className="text-xs font-semibold text-slate-900">
                          {formatScheduleCadence(schedule)}
                        </span>
                        <span className={`text-[11px] font-bold uppercase tracking-wider ${statusMeta.tone}`}>
                          · {statusMeta.label}
                        </span>
                      </div>

                      <p className="text-xs text-slate-700 leading-relaxed line-clamp-2">
                        {schedule.message}
                      </p>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 tabular-nums pt-0.5">
                        <span>
                          Próximo disparo:{' '}
                          <strong className="text-slate-800">
                            {nextRun ? formatShortDateTime(nextRun) : 'Inativo'}
                          </strong>
                        </span>
                        <span className="text-slate-300">·</span>
                        <span>
                          Pendentes agora:{' '}
                          <strong className={pendingCount > 0 ? 'text-amber-800' : 'text-emerald-700'}>
                            {pendingCount} docente{pendingCount === 1 ? '' : 's'}
                          </strong>
                        </span>
                        {deadlineIso && (
                          <>
                            <span className="text-slate-300">·</span>
                            <span>
                              Até{' '}
                              <strong className="text-slate-700">
                                {formatDeadlineDate(deadlineIso)}
                              </strong>
                            </span>
                          </>
                        )}
                        {schedule.lastRunAt && (
                          <>
                            <span className="text-slate-300">·</span>
                            <span>
                              Último envio: {formatNoticeDate(schedule.lastRunAt)} (
                              {schedule.lastRecipientCount ?? 0} docente
                              {schedule.lastRecipientCount === 1 ? '' : 's'})
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={expired || pendingCount === 0}
                        onClick={() => handleRunNow(schedule)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap ${
                          justRan
                            ? 'bg-emerald-700 text-white'
                            : 'bg-[#0F2A22] hover:bg-[#163a2f] text-white'
                        }`}
                      >
                        {justRan ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>Disparado</span>
                          </>
                        ) : (
                          <>
                            <Send className="w-3.5 h-3.5" />
                            <span>Executar Agora</span>
                          </>
                        )}
                      </button>

                      {!expired && (
                        <button
                          type="button"
                          onClick={() => onToggleSchedule(schedule.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          {schedule.active ? (
                            <>
                              <Pause className="w-3.5 h-3.5" />
                              <span>Pausar</span>
                            </>
                          ) : (
                            <>
                              <Play className="w-3.5 h-3.5" />
                              <span>Retomar</span>
                            </>
                          )}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => onDeleteSchedule(schedule.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-800 hover:bg-red-50 transition-colors cursor-pointer"
                        aria-label={`Excluir agendamento de ${evLabel}`}
                        title="Excluir agendamento"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* ================================================================= */}
      {/* TAB 2: IN-PERSON COUNCIL MEETING SCHEDULER                        */}
      {/* ================================================================= */}
      {activeMode === 'meeting' && (
        <>
          {showMeetingForm && classNames.length > 0 && (
            <form
              onSubmit={(e) => void handleSubmitMeeting(e)}
              className="p-5 bg-amber-50/35 border-b border-slate-200 space-y-4"
            >
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                {/* Class Selector */}
                <div className="md:col-span-4">
                  <label
                    htmlFor="meeting-class-select"
                    className="block text-xs font-semibold text-slate-800 mb-1.5"
                  >
                    Turma do Conselho *
                  </label>
                  <select
                    id="meeting-class-select"
                    required
                    value={effectiveMeetingClass}
                    onChange={(e) => setMeetingClass(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-[#0F2A22]"
                  >
                    {classNames.map((cls) => (
                      <option key={cls} value={cls}>
                        {cls}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Meeting Date */}
                <div className="md:col-span-3">
                  <label
                    htmlFor="meeting-date-input"
                    className="block text-xs font-semibold text-slate-800 mb-1.5"
                  >
                    Data da Reunião *
                  </label>
                  <input
                    id="meeting-date-input"
                    type="date"
                    required
                    value={meetingDate}
                    onChange={(e) => setMeetingDate(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs font-mono font-semibold text-slate-900 outline-none focus:border-[#0F2A22]"
                  />
                </div>

                {/* Meeting Time */}
                <div className="md:col-span-2">
                  <label
                    htmlFor="meeting-time-input"
                    className="block text-xs font-semibold text-slate-800 mb-1.5"
                  >
                    Horário *
                  </label>
                  <input
                    id="meeting-time-input"
                    type="time"
                    required
                    value={meetingTime}
                    onChange={(e) => setMeetingTime(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs font-mono font-semibold text-slate-900 outline-none focus:border-[#0F2A22]"
                  />
                </div>

                {/* Location */}
                <div className="md:col-span-3">
                  <label
                    htmlFor="meeting-location-input"
                    className="block text-xs font-semibold text-slate-800 mb-1.5"
                  >
                    Local da Reunião *
                  </label>
                  <input
                    id="meeting-location-input"
                    type="text"
                    required
                    value={meetingLocation}
                    onChange={(e) => setMeetingLocation(e.target.value)}
                    placeholder="Ex: Sala dos Professores"
                    className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs font-medium text-slate-900 outline-none focus:border-[#0F2A22]"
                  />
                </div>
              </div>

              {/* Recipient Teachers Preview */}
              <div className="rounded-xl bg-white border border-slate-200 p-3.5 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-[#0F2A22]" />
                    <span>
                      Docentes da turma {effectiveMeetingClass} que receberão a convocação (
                      {teachersForSelectedMeetingClass.length})
                    </span>
                  </p>
                  {availableEvents.length > 0 && (
                    <div className="flex items-center gap-2">
                      <label htmlFor="meeting-event-select" className="text-[11px] font-semibold text-slate-500">
                        Evento:
                      </label>
                      <select
                        id="meeting-event-select"
                        value={effectiveMeetingEvent}
                        onChange={(e) => setMeetingEvent(e.target.value)}
                        className="bg-slate-50 border border-slate-200 rounded-md px-2 py-1 text-[11px] font-semibold text-slate-800 outline-none focus:border-[#0F2A22]"
                      >
                        {availableEvents.map((ev) => (
                          <option key={ev} value={ev}>
                            {ev}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                {teachersForSelectedMeetingClass.length === 0 ? (
                  <p className="text-xs text-amber-800">
                    Nenhum professor vinculado à turma <strong>{effectiveMeetingClass}</strong>. Vincule professores na aba{' '}
                    <button
                      type="button"
                      onClick={() => onNavigate('teachers')}
                      className="underline font-semibold cursor-pointer"
                    >
                      03. Professores
                    </button>{' '}
                    antes de agendar.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {teachersForSelectedMeetingClass.map((t) => (
                      <span
                        key={t.id}
                        className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200/80 text-[11px] font-semibold text-[#0F2A22]"
                      >
                        {t.name}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Optional Logistical Notes */}
              <div>
                <label
                  htmlFor="meeting-notes-textarea"
                  className="block text-xs font-semibold text-slate-800 mb-1.5"
                >
                  Pauta / Observações Logísticas (opcional)
                </label>
                <textarea
                  id="meeting-notes-textarea"
                  rows={2}
                  value={meetingNotes}
                  onChange={(e) => setMeetingNotes(e.target.value)}
                  placeholder="Ex: Trazer registro de frequência e encaminhamentos pedagógicos dos alunos abaixo da média."
                  className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#0F2A22] resize-y"
                />
              </div>

              {/* Delivery options + Submit */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-700">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={meetingUrgentModal}
                      onChange={(e) => setMeetingUrgentModal(e.target.checked)}
                      className="rounded border-slate-300 text-[#0F2A22] focus:ring-[#0F2A22]"
                    />
                    <span className="font-medium">
                      Exibir convocação em modal imediato na tela do professor
                    </span>
                  </label>

                  {isBrowserNotificationSupported() && (
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={meetingEnablePush}
                        onChange={(e) =>
                          void handleRequestPushOnCheck(e.target.checked, setMeetingEnablePush)
                        }
                        className="rounded border-slate-300 text-[#0F2A22] focus:ring-[#0F2A22]"
                      />
                      <span className="inline-flex items-center gap-1 font-medium">
                        <Bell className="w-3.5 h-3.5 text-amber-600" />
                        Notificação Push
                      </span>
                    </label>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={
                    !effectiveMeetingClass ||
                    !meetingDate ||
                    !meetingTime ||
                    !meetingLocation.trim() ||
                    teachersForSelectedMeetingClass.length === 0
                  }
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-[#0F2A22] hover:bg-[#163a2f] disabled:opacity-45 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Send className="w-3.5 h-3.5 text-amber-200" />
                  <span>Agendar e Notificar Turma ({teachersForSelectedMeetingClass.length})</span>
                </button>
              </div>
            </form>
          )}

          {meetingSchedules.length === 0 ? (
            <div className="px-6 py-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <MapPin className="w-5 h-5 text-slate-400 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-slate-800">
                    Nenhuma reunião presencial agendada ainda
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Defina a turma, data, horário e local do Conselho de Classe para enviar uma convocação logística automática aos professores daquela turma.
                  </p>
                </div>
              </div>

              {classNames.length > 0 && !showMeetingForm && (
                <button
                  type="button"
                  onClick={handleOpenMeetingForm}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 transition-colors cursor-pointer shrink-0 self-start sm:self-center"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Agendar Primeira Reunião</span>
                </button>
              )}
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {meetingSchedules.map((meeting) => {
                const justSent = justRanId === meeting.id;
                const relatedReminders = reminders.filter(
                  (r) =>
                    r.reminderKind === 'in_person_meeting' &&
                    sameClassGroup(r.classGroup, meeting.classGroup) &&
                    r.meetingDate === meeting.meetingDate &&
                    r.meetingTime === meeting.meetingTime
                );
                const acknowledgedCount = relatedReminders.filter((r) => Boolean(r.acknowledgedAt)).length;
                const totalRecipients = meeting.recipientTeacherIds.length;

                return (
                  <div
                    key={meeting.id}
                    className="px-5 py-4 border-l-4 border-l-[#0F2A22] flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 font-bold text-xs text-white bg-[#0F2A22] px-2.5 py-0.5 rounded-md">
                          <GraduationCap className="w-3.5 h-3.5 text-amber-200" />
                          {meeting.classGroup}
                        </span>
                        <span className="font-mono text-xs font-semibold text-slate-700 bg-slate-100 px-2 py-0.5 rounded-md tabular-nums">
                          {meeting.eventLabel}
                        </span>
                        <span className="text-[11px] font-semibold text-emerald-800 tabular-nums">
                          · {acknowledgedCount}/{totalRecipients} docente
                          {totalRecipients === 1 ? '' : 's'} ciente{acknowledgedCount === 1 ? '' : 's'}
                        </span>
                      </div>

                      {/* Logistics Strip */}
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-800">
                        <span className="inline-flex items-center gap-1.5 font-semibold tabular-nums">
                          <CalendarDays className="w-3.5 h-3.5 text-red-800 shrink-0" />
                          {formatMeetingDatePtBr(meeting.meetingDate)}
                        </span>
                        <span className="inline-flex items-center gap-1.5 font-mono font-bold text-[#0F2A22] tabular-nums">
                          <Clock className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                          {meeting.meetingTime}
                        </span>
                        <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900">
                          <MapPin className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                          {meeting.location}
                        </span>
                      </div>

                      {meeting.notes && (
                        <p className="text-xs text-slate-600 leading-relaxed">
                          {meeting.notes}
                        </p>
                      )}

                      <p className="text-[11px] text-slate-500 tabular-nums">
                        Notificados ({totalRecipients}):{' '}
                        <span className="text-slate-700 font-medium">
                          {meeting.recipientTeacherNames.slice(0, 4).join(', ')}
                          {meeting.recipientTeacherNames.length > 4
                            ? ` e mais ${meeting.recipientTeacherNames.length - 4}`
                            : ''}
                        </span>
                        {meeting.lastDispatchedAt && (
                          <span> · Enviado em {formatNoticeDate(meeting.lastDispatchedAt)}</span>
                        )}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleResendMeeting(meeting)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                          justSent
                            ? 'bg-emerald-700 text-white'
                            : 'bg-[#0F2A22] hover:bg-[#163a2f] text-white'
                        }`}
                      >
                        {justSent ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>Reenviado</span>
                          </>
                        ) : (
                          <>
                            <Send className="w-3.5 h-3.5" />
                            <span>Reenviar Aviso</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => onDeleteMeetingSchedule(meeting.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-800 hover:bg-red-50 transition-colors cursor-pointer"
                        aria-label={`Excluir reunião presencial da turma ${meeting.classGroup}`}
                        title="Excluir agendamento de reunião"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </section>
  );
}
