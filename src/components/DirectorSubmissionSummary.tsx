import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  CalendarClock,
  CheckCircle2,
  Clock,
  FileText,
  GraduationCap,
  Megaphone,
} from 'lucide-react';
import type {
  DirectorTabId,
  EventDeadlineMap,
  InPersonMeetingSchedule,
  PreCouncilReport,
  ReminderSchedule,
  SchoolClass,
  Student,
  TeacherVisualReminder,
  User,
} from '../types';
import {
  collectAllClassNames,
  normalizeEventLabel,
  sameClassGroup,
} from '../data/constants';
import { ProductivityBarChartCard } from './ProductivityBarChartCard';
import {
  PendingTeachersReminderCard,
  type SendVisualReminderPayload,
} from './PendingTeachersReminderCard';
import { PriorityPendingClassesCard } from './PriorityPendingClassesCard';
import {
  ReminderSchedulerCard,
  type CreateInPersonMeetingPayload,
  type CreateReminderSchedulePayload,
} from './ReminderSchedulerCard';

interface DirectorSubmissionSummaryProps {
  reports: PreCouncilReport[];
  classes: SchoolClass[];
  teachers: User[];
  students: Student[];
  reminders: TeacherVisualReminder[];
  reminderSchedules: ReminderSchedule[];
  meetingSchedules: InPersonMeetingSchedule[];
  eventDeadlines: EventDeadlineMap;
  onSendReminder: (payload: SendVisualReminderPayload) => void;
  onSendRemindersBatch: (payloads: SendVisualReminderPayload[]) => void;
  onCreateSchedule: (payload: CreateReminderSchedulePayload) => void;
  onToggleSchedule: (scheduleId: string) => void;
  onDeleteSchedule: (scheduleId: string) => void;
  onRunScheduleNow: (scheduleId: string) => number;
  onCreateMeetingSchedule: (payload: CreateInPersonMeetingPayload) => number;
  onResendMeetingSchedule: (meetingId: string) => number;
  onDeleteMeetingSchedule: (meetingId: string) => void;
  onNavigate: (tab: DirectorTabId) => void;
}

interface ClassSubmissionStat {
  className: string;
  total: number;
  sent: number;
  signed: number;
  submitted: number; // enviado + visto
  draft: number;
  pendingOnly: number;
  pending: number; // pendente + rascunho
  completionRate: number;
}

export function DirectorSubmissionSummary({
  reports,
  classes,
  teachers,
  students,
  reminders,
  reminderSchedules,
  meetingSchedules,
  eventDeadlines,
  onSendReminder,
  onSendRemindersBatch,
  onCreateSchedule,
  onToggleSchedule,
  onDeleteSchedule,
  onRunScheduleNow,
  onCreateMeetingSchedule,
  onResendMeetingSchedule,
  onDeleteMeetingSchedule,
  onNavigate,
}: DirectorSubmissionSummaryProps) {
  const [selectedEvent, setSelectedEvent] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'name' | 'pending'>('name');

  const availableEvents = useMemo(
    () =>
      Array.from(new Set(reports.map((r) => normalizeEventLabel(r.trimester)))).sort((a, b) =>
        b.localeCompare(a, 'pt-BR')
      ),
    [reports]
  );

  const effectiveEvent =
    selectedEvent === 'all' || availableEvents.includes(selectedEvent) ? selectedEvent : 'all';

  const filteredReports = useMemo(
    () =>
      reports.filter(
        (r) =>
          effectiveEvent === 'all' || normalizeEventLabel(r.trimester) === effectiveEvent
      ),
    [reports, effectiveEvent]
  );

  const allClassNames = useMemo(
    () => collectAllClassNames(classes, teachers, filteredReports, students),
    [classes, teachers, filteredReports, students]
  );

  const classStats = useMemo<ClassSubmissionStat[]>(() => {
    const stats = allClassNames.map((className) => {
      const clsReports = filteredReports.filter((r) => sameClassGroup(r.classGroup, className));
      const signed = clsReports.filter((r) => r.status === 'visto').length;
      const sent = clsReports.filter((r) => r.status === 'enviado').length;
      const draft = clsReports.filter((r) => r.status === 'rascunho').length;
      const pendingOnly = clsReports.filter((r) => r.status === 'pendente').length;
      const submitted = sent + signed;
      const pending = pendingOnly + draft;
      const total = clsReports.length;
      const completionRate = total > 0 ? Math.round((submitted / total) * 100) : 0;

      return {
        className,
        total,
        sent,
        signed,
        submitted,
        draft,
        pendingOnly,
        pending,
        completionRate,
      };
    });

    if (sortBy === 'pending') {
      return [...stats].sort(
        (a, b) =>
          b.pending - a.pending ||
          b.total - a.total ||
          a.className.localeCompare(b.className, 'pt-BR')
      );
    }
    return stats;
  }, [allClassNames, filteredReports, sortBy]);

  const totals = useMemo(() => {
    const total = filteredReports.length;
    const signed = filteredReports.filter((r) => r.status === 'visto').length;
    const sent = filteredReports.filter((r) => r.status === 'enviado').length;
    const draft = filteredReports.filter((r) => r.status === 'rascunho').length;
    const pendingOnly = filteredReports.filter((r) => r.status === 'pendente').length;
    const submitted = sent + signed;
    const pending = pendingOnly + draft;
    const submittedPct = total > 0 ? Math.round((submitted / total) * 100) : 0;
    const pendingPct = total > 0 ? 100 - submittedPct : 0;

    const activeClasses = classStats.filter((c) => c.total > 0);
    const completedClasses = activeClasses.filter((c) => c.pending === 0).length;

    return {
      total,
      signed,
      sent,
      draft,
      pendingOnly,
      submitted,
      pending,
      submittedPct,
      pendingPct,
      activeClassesCount: activeClasses.length,
      completedClasses,
    };
  }, [filteredReports, classStats]);

  // SVG Donut Geometry
  const donutRadius = 56;
  const donutCircumference = 2 * Math.PI * donutRadius;
  const submittedArc =
    totals.total > 0 ? (totals.submitted / totals.total) * donutCircumference : 0;
  const pendingArc =
    totals.total > 0 ? (totals.pending / totals.total) * donutCircumference : 0;

  return (
    <div className="space-y-6">
      {/* Page Header & Event Selector */}
      <div className="pb-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-red-800 uppercase tracking-wider">
            Visão Geral da Gestão
          </p>
          <h2 className="font-serif text-2xl font-bold text-slate-900 mt-1">
            Painel Inicial da Direção
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Acompanhe em tempo real o andamento das fichas de Pré-Conselho enviadas e pendentes por turma.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {availableEvents.length > 0 && (
            <select
              value={effectiveEvent}
              onChange={(e) => setSelectedEvent(e.target.value)}
              aria-label="Filtrar resumo por evento"
              className="bg-white border border-slate-300 text-slate-900 rounded-lg px-3.5 py-2 text-xs font-semibold outline-none focus:border-red-800 tabular-nums"
            >
              <option value="all">Todos os Eventos ({reports.length})</option>
              {availableEvents.map((ev) => (
                <option key={ev} value={ev}>
                  {ev}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={() => onNavigate('release')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#0F2A22] hover:bg-[#163a2f] text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <CalendarClock className="w-3.5 h-3.5" />
            <span>Gerenciar Fichas</span>
          </button>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-xl border border-slate-200">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold">Total de Fichas</span>
            <FileText className="w-4 h-4 text-slate-400" />
          </div>
          <p className="font-serif text-3xl font-bold text-slate-900 mt-2 tabular-nums">
            {totals.total}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {effectiveEvent === 'all' ? 'Todos os eventos liberados' : effectiveEvent}
          </p>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 border-l-4 border-l-emerald-700">
          <div className="flex items-center justify-between text-emerald-800">
            <span className="text-xs font-semibold">Enviadas / Homologadas</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-700" />
          </div>
          <div className="flex items-baseline gap-2 mt-2">
            <p className="font-serif text-3xl font-bold text-emerald-900 tabular-nums">
              {totals.submitted}
            </p>
            <span className="text-xs font-bold text-emerald-700 tabular-nums">
              {totals.submittedPct}%
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            {totals.signed} homologada(s) · {totals.sent} aguardando visto
          </p>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 border-l-4 border-l-amber-500">
          <div className="flex items-center justify-between text-amber-800">
            <span className="text-xs font-semibold">Pendentes / Rascunhos</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <div className="flex items-baseline gap-2 mt-2">
            <p className="font-serif text-3xl font-bold text-amber-900 tabular-nums">
              {totals.pending}
            </p>
            <span className="text-xs font-bold text-amber-700 tabular-nums">
              {totals.pendingPct}%
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            {totals.pendingOnly} pendente(s) · {totals.draft} rascunho(s)
          </p>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200">
          <div className="flex items-center justify-between text-slate-600">
            <span className="text-xs font-semibold">Turmas Concluídas</span>
            <GraduationCap className="w-4 h-4 text-slate-400" />
          </div>
          <p className="font-serif text-3xl font-bold text-slate-900 mt-2 tabular-nums">
            {totals.completedClasses}
            <span className="text-base font-sans font-medium text-slate-400">
              {' '}
              / {totals.activeClassesCount}
            </span>
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            {allClassNames.length} turma(s) cadastrada(s) no sistema
          </p>
        </div>
      </div>

      {/* Automated Recurring Reminder & In-Person Meeting Scheduler Card */}
      <ReminderSchedulerCard
        schedules={reminderSchedules}
        meetingSchedules={meetingSchedules}
        reminders={reminders}
        availableEvents={availableEvents}
        selectedEvent={effectiveEvent}
        classNames={allClassNames}
        teachers={teachers}
        reports={reports}
        eventDeadlines={eventDeadlines}
        onCreateSchedule={onCreateSchedule}
        onToggleSchedule={onToggleSchedule}
        onDeleteSchedule={onDeleteSchedule}
        onRunScheduleNow={onRunScheduleNow}
        onCreateMeetingSchedule={onCreateMeetingSchedule}
        onResendMeetingSchedule={onResendMeetingSchedule}
        onDeleteMeetingSchedule={onDeleteMeetingSchedule}
        onNavigate={onNavigate}
      />

      {/* Consolidated Priority Pending Classes Card */}
      <PriorityPendingClassesCard
        reports={filteredReports}
        classNames={allClassNames}
        teachers={teachers}
        eventLabel={effectiveEvent === 'all' ? 'Todos os Eventos' : effectiveEvent}
        onSendClassReminders={onSendRemindersBatch}
      />

      {/* Pending Teachers & Visual Reminder Card */}
      <PendingTeachersReminderCard
        reports={reports}
        teachers={teachers}
        selectedEvent={effectiveEvent}
        availableEvents={availableEvents}
        reminders={reminders}
        onSendReminder={onSendReminder}
        onSendRemindersBatch={onSendRemindersBatch}
      />

      {/* Recharts Productivity Summary Bar Chart */}
      <ProductivityBarChartCard
        data={classStats.map((cls) => ({
          className: cls.className,
          completionRate: cls.completionRate,
          submitted: cls.submitted,
          pending: cls.pending,
          total: cls.total,
        }))}
        overallPct={totals.submittedPct}
        totalReports={totals.total}
        eventLabel={effectiveEvent === 'all' ? 'Todos os Eventos' : effectiveEvent}
      />

      {/* Main Charts Section */}
      {totals.total === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center space-y-3">
          <div className="w-11 h-11 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
            <BarChart3 className="w-5 h-5" />
          </div>
          <h3 className="font-serif text-lg font-bold text-slate-900">
            Nenhuma ficha liberada ainda
          </h3>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Assim que você liberar as fichas de Pré-Conselho para os professores, os gráficos comparativos de envio por turma aparecerão automaticamente aqui.
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={() => onNavigate('release')}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-red-800 hover:bg-red-900 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
            >
              <span>Liberar Fichas em Eventos e Fichas</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Overall Donut Chart */}
          <section className="lg:col-span-5 bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-3.5 bg-slate-50/80 border-b border-slate-200">
              <h3 className="font-serif text-base font-bold text-slate-900">
                Progresso Geral de Entregas
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Proporção de fichas enviadas versus pendentes
              </p>
            </div>

            <div className="p-6 flex flex-col items-center">
              <div className="relative w-44 h-44 flex items-center justify-center">
                <svg
                  viewBox="0 0 144 144"
                  className="w-full h-full -rotate-90"
                  role="img"
                  aria-label={`Progresso geral: ${totals.submittedPct}% enviadas e ${totals.pendingPct}% pendentes`}
                >
                  {/* Track */}
                  <circle
                    cx="72"
                    cy="72"
                    r={donutRadius}
                    fill="none"
                    stroke="#F1F5F9"
                    strokeWidth="16"
                  />
                  {/* Pending Arc */}
                  {pendingArc > 0 && (
                    <circle
                      cx="72"
                      cy="72"
                      r={donutRadius}
                      fill="none"
                      stroke="#F59E0B"
                      strokeWidth="16"
                      strokeDasharray={`${pendingArc} ${donutCircumference}`}
                      strokeDashoffset={-submittedArc}
                    />
                  )}
                  {/* Submitted Arc */}
                  {submittedArc > 0 && (
                    <circle
                      cx="72"
                      cy="72"
                      r={donutRadius}
                      fill="none"
                      stroke="#047857"
                      strokeWidth="16"
                      strokeDasharray={`${submittedArc} ${donutCircumference}`}
                      strokeDashoffset={0}
                    />
                  )}
                </svg>

                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="font-serif text-3xl font-bold text-slate-900 tabular-nums leading-none">
                    {totals.submittedPct}%
                  </span>
                  <span className="text-[11px] font-semibold text-slate-500 mt-1">
                    concluído
                  </span>
                </div>
              </div>

              {/* Status Breakdown List */}
              <div className="w-full mt-6 pt-5 border-t border-slate-100 space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 text-slate-700 font-medium">
                    <span className="w-2.5 h-2.5 rounded-xs bg-emerald-700 shrink-0" />
                    Enviadas / Homologadas
                  </span>
                  <span className="font-semibold text-slate-900 tabular-nums">
                    {totals.submitted} ({totals.submittedPct}%)
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 text-slate-700 font-medium">
                    <span className="w-2.5 h-2.5 rounded-xs bg-amber-500 shrink-0" />
                    Pendentes / Rascunhos
                  </span>
                  <span className="font-semibold text-slate-900 tabular-nums">
                    {totals.pending} ({totals.pendingPct}%)
                  </span>
                </div>

                <div className="pt-2.5 mt-2.5 border-t border-slate-100 grid grid-cols-2 gap-2 text-[11px] text-slate-500 tabular-nums">
                  <div className="bg-slate-50 rounded-lg px-2.5 py-2 flex justify-between">
                    <span>Homologadas</span>
                    <strong className="text-slate-800">{totals.signed}</strong>
                  </div>
                  <div className="bg-slate-50 rounded-lg px-2.5 py-2 flex justify-between">
                    <span>Enviadas</span>
                    <strong className="text-slate-800">{totals.sent}</strong>
                  </div>
                  <div className="bg-slate-50 rounded-lg px-2.5 py-2 flex justify-between">
                    <span>Rascunhos</span>
                    <strong className="text-slate-800">{totals.draft}</strong>
                  </div>
                  <div className="bg-slate-50 rounded-lg px-2.5 py-2 flex justify-between">
                    <span>Não iniciadas</span>
                    <strong className="text-slate-800">{totals.pendingOnly}</strong>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Right: Horizontal Stacked Bar Chart by Class */}
          <section className="lg:col-span-7 bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-3.5 bg-slate-50/80 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-serif text-base font-bold text-slate-900">
                  Enviadas vs. Pendentes por Turma
                </h3>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1 text-[11px] text-slate-600">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-emerald-700" />
                    Enviadas / Homologadas
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-amber-400" />
                    Pendentes / Rascunhos
                  </span>
                </div>
              </div>

              <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-[11px] font-semibold shrink-0 self-start sm:self-center">
                <button
                  type="button"
                  onClick={() => setSortBy('name')}
                  className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                    sortBy === 'name'
                      ? 'bg-[#0F2A22] text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Por Turma
                </button>
                <button
                  type="button"
                  onClick={() => setSortBy('pending')}
                  className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                    sortBy === 'pending'
                      ? 'bg-[#0F2A22] text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Mais Pendentes
                </button>
              </div>
            </div>

            <div className="divide-y divide-slate-100">
              {classStats.map((cls) => {
                const sentWidth = cls.total > 0 ? (cls.submitted / cls.total) * 100 : 0;
                const pendingWidth = cls.total > 0 ? (cls.pending / cls.total) * 100 : 0;

                return (
                  <div key={cls.className} className="px-5 py-3.5 space-y-2">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div className="flex items-baseline gap-2">
                        <span className="text-sm font-semibold text-slate-900">
                          {cls.className}
                        </span>
                        {cls.total > 0 && (
                          <span
                            className={`text-xs font-bold tabular-nums ${
                              cls.pending === 0 ? 'text-emerald-700' : 'text-slate-600'
                            }`}
                          >
                            {cls.completionRate}%
                          </span>
                        )}
                      </div>

                      {cls.total === 0 ? (
                        <span className="text-xs text-slate-400 italic">
                          Sem fichas liberadas
                        </span>
                      ) : (
                        <div className="flex items-center gap-3 text-xs tabular-nums">
                          <span className="text-emerald-800 font-semibold">
                            {cls.submitted} enviada{cls.submitted === 1 ? '' : 's'}
                          </span>
                          <span className="text-slate-300">·</span>
                          <span
                            className={
                              cls.pending > 0
                                ? 'text-amber-800 font-semibold'
                                : 'text-slate-400'
                            }
                          >
                            {cls.pending} pendente{cls.pending === 1 ? '' : 's'}
                          </span>
                          <span className="text-slate-400">({cls.total})</span>
                        </div>
                      )}
                    </div>

                    {/* Stacked Progress Bar */}
                    <div
                      className="w-full h-3 rounded-full bg-slate-100 overflow-hidden flex"
                      role="img"
                      aria-label={
                        cls.total > 0
                          ? `${cls.className}: ${cls.submitted} enviadas e ${cls.pending} pendentes de ${cls.total} fichas`
                          : `${cls.className}: nenhuma ficha liberada`
                      }
                    >
                      {cls.total > 0 && (
                        <>
                          {sentWidth > 0 && (
                            <div
                              style={{ width: `${sentWidth}%` }}
                              className="h-full bg-emerald-700 transition-all duration-300"
                              title={`Enviadas/Homologadas: ${cls.submitted}`}
                            />
                          )}
                          {pendingWidth > 0 && (
                            <div
                              style={{ width: `${pendingWidth}%` }}
                              className="h-full bg-amber-400 transition-all duration-300"
                              title={`Pendentes/Rascunhos: ${cls.pending}`}
                            />
                          )}
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* Quick Links Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <button
          type="button"
          onClick={() => onNavigate('release')}
          className="bg-white hover:bg-slate-50 border border-slate-200 rounded-xl px-4 py-3.5 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <CalendarClock className="w-4 h-4 text-red-800 shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900 truncate">Eventos e Fichas</p>
              <p className="text-[11px] text-slate-500 truncate">Liberar ou homologar fichas</p>
            </div>
          </div>
          <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('charts')}
          className="bg-white hover:bg-slate-50 border border-slate-200 rounded-xl px-4 py-3.5 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <BarChart3 className="w-4 h-4 text-[#0F2A22] shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900 truncate">Gráfico por Turma</p>
              <p className="text-[11px] text-slate-500 truncate">Desempenho conceitual detalhado</p>
            </div>
          </div>
          <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('notices')}
          className="bg-white hover:bg-slate-50 border border-slate-200 rounded-xl px-4 py-3.5 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <Megaphone className="w-4 h-4 text-amber-700 shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900 truncate">Avisos da Direção</p>
              <p className="text-[11px] text-slate-500 truncate">Publicar comunicados aos docentes</p>
            </div>
          </div>
          <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        </button>
      </div>
    </div>
  );
}
