import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CalendarClock,
  Check,
  Clock,
  Eye,
  Filter,
  RotateCcw,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import type { EventDeadlineMap, PreCouncilReport, SchoolClass, User } from '../types';
import {
  CURRENT_YEAR,
  REPORT_TITLE,
  SCHOOL_NAME,
  SCHOOL_SUBTITLE,
  SCHOOL_YEARS,
  TRIMESTERS,
  collectAllClassNames,
  extractTeacherClasses,
  extractTeacherSubjects,
  formatDeadlineDate,
  formatEventLabel,
  getDeadlineCountdown,
  normalizeEventLabel,
  sameClassGroup,
  sameText,
  toDatetimeLocalValue,
} from '../data/constants';
import { ConfirmDialog } from './ConfirmDialog';

interface ReleaseReportManagementProps {
  teachers: User[];
  reports: PreCouncilReport[];
  classes: SchoolClass[];
  subjects: string[];
  eventDeadlines: EventDeadlineMap;
  onSetEventDeadline: (eventLabel: string, deadlineIso: string | null) => Promise<void> | void;
  onReleaseReports: (newReports: PreCouncilReport[]) => Promise<void> | void;
  onDeleteReport: (id: string) => Promise<void> | void;
  onReopenReport: (id: string) => Promise<void> | void;
  onOpenReport: (report: PreCouncilReport) => void;
}

const STATUS_META: Record<
  PreCouncilReport['status'],
  { label: string; colorClass: string }
> = {
  pendente: { label: 'Pendente', colorClass: 'text-amber-700' },
  rascunho: { label: 'Rascunho', colorClass: 'text-blue-700' },
  enviado: { label: 'Enviado', colorClass: 'text-emerald-700' },
  visto: { label: 'Homologado (Visto)', colorClass: 'text-slate-900 font-bold' },
};

export function ReleaseReportManagement({
  teachers,
  reports,
  classes,
  subjects,
  eventDeadlines,
  onSetEventDeadline,
  onReleaseReports,
  onDeleteReport,
  onReopenReport,
  onOpenReport,
}: ReleaseReportManagementProps) {
  const [eventYear, setEventYear] = useState<number>(CURRENT_YEAR);
  const [trimesterPreset, setTrimesterPreset] = useState<string>('1º Trimestre');
  const [customEventName, setCustomEventName] = useState<string>('');
  const [deadlineInput, setDeadlineInput] = useState<string>('');
  const [releaseMode, setReleaseMode] = useState<'all' | 'specific'>('all');
  const [selectedTeacherId, setSelectedTeacherId] = useState<string>(teachers[0]?.id || '');
  const [selectedTeacherSubjects, setSelectedTeacherSubjects] = useState<string[]>([]);
  const [selectedTeacherClasses, setSelectedTeacherClasses] = useState<string[]>([]);

  const [filterEvent, setFilterEvent] = useState<string>('all');
  const [filterClass, setFilterClass] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<
    'all' | 'pending_or_draft' | PreCouncilReport['status']
  >('all');
  const [reportToDelete, setReportToDelete] = useState<PreCouncilReport | null>(null);
  const [reportToReopen, setReportToReopen] = useState<PreCouncilReport | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (teachers.length > 0 && !teachers.some((t) => t.id === selectedTeacherId)) {
      setSelectedTeacherId(teachers[0].id);
    }
  }, [teachers, selectedTeacherId]);

  const activeTeacher = teachers.find((t) => t.id === selectedTeacherId) || teachers[0];

  useEffect(() => {
    if (!activeTeacher) return;
    const tSubjs = extractTeacherSubjects(activeTeacher, subjects);
    const tClasses = extractTeacherClasses(activeTeacher);
    const initialClasses = tClasses.length > 0 ? tClasses : [classes[0]?.name || '6º Ano A'];

    setSelectedTeacherSubjects(tSubjs);
    setSelectedTeacherClasses(initialClasses);
  }, [selectedTeacherId, teachers, subjects, classes]);

  const notify = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 5000);
  };

  const targetEventLabel = formatEventLabel(
    eventYear,
    trimesterPreset === 'custom'
      ? customEventName || 'Conselho Extraordinário'
      : trimesterPreset
  );

  useEffect(() => {
    setDeadlineInput(toDatetimeLocalValue(eventDeadlines[targetEventLabel]));
  }, [targetEventLabel, eventDeadlines]);

  const handleSaveTargetDeadline = async () => {
    if (!deadlineInput.trim()) {
      await onSetEventDeadline(targetEventLabel, null);
      notify(`Data limite removida para o evento "${targetEventLabel}".`);
      return;
    }
    const parsed = new Date(deadlineInput);
    if (Number.isNaN(parsed.getTime())) {
      notify('Informe uma data e horário válidos para a data limite.');
      return;
    }
    const iso = parsed.toISOString();
    await onSetEventDeadline(targetEventLabel, iso);
    notify(
      `Data limite do evento "${targetEventLabel}" definida para ${formatDeadlineDate(iso)}.`
    );
  };

  const allEvents = Array.from(
    new Set([
      targetEventLabel,
      ...Object.keys(eventDeadlines),
      ...reports.map((r) => normalizeEventLabel(r.trimester)),
    ])
  ).sort((a, b) => b.localeCompare(a, 'pt-BR'));

  const configuredDeadlines = Object.entries(eventDeadlines)
    .filter(([, iso]) => Boolean(iso && !Number.isNaN(new Date(iso).getTime())))
    .sort((a, b) => b[0].localeCompare(a[0], 'pt-BR'));

  const specificCombinationsCount =
    releaseMode === 'specific'
      ? selectedTeacherSubjects.length * selectedTeacherClasses.length
      : 0;

  const handleRelease = async (e: FormEvent) => {
    e.preventDefault();
    if (trimesterPreset === 'custom' && !customEventName.trim()) {
      notify('Digite o nome do Evento de Conselho personalizado antes de liberar.');
      return;
    }

    const todayStr = new Date().toISOString().split('T')[0];
    const created: PreCouncilReport[] = [];

    if (releaseMode === 'all') {
      teachers.forEach((teacher) => {
        const tClasses = extractTeacherClasses(teacher);
        const targetClasses = tClasses.length ? tClasses : [classes[0]?.name || '6º Ano A'];
        const targetSubjects = extractTeacherSubjects(teacher, subjects);

        targetClasses.forEach((cls) => {
          targetSubjects.forEach((subj) => {
            const exists = reports.some(
              (r) =>
                r.teacherId === teacher.id &&
                sameClassGroup(r.classGroup, cls) &&
                sameText(r.component, subj) &&
                normalizeEventLabel(r.trimester) === targetEventLabel
            );
            if (!exists) {
              created.push({
                id: `rep-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                schoolName: SCHOOL_NAME,
                schoolSubtitle: SCHOOL_SUBTITLE,
                title: REPORT_TITLE,
                teacherId: teacher.id,
                teacherName: teacher.name,
                component: subj,
                classGroup: cls.trim(),
                date: todayStr,
                trimester: targetEventLabel,
                answers: {},
                dimensionRatings: {},
                studentRatings: {},
                status: 'pendente',
                pedagogaSignature: { signed: false },
                diretoraSignature: { signed: false },
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
              });
            }
          });
        });
      });
    } else {
      if (!activeTeacher) return;
      if (selectedTeacherSubjects.length === 0 || selectedTeacherClasses.length === 0) {
        notify('Selecione pelo menos uma matéria e uma turma do professor antes de liberar.');
        return;
      }

      selectedTeacherClasses.forEach((cls) => {
        selectedTeacherSubjects.forEach((subj) => {
          const exists = reports.some(
            (r) =>
              r.teacherId === activeTeacher.id &&
              sameClassGroup(r.classGroup, cls) &&
              sameText(r.component, subj) &&
              normalizeEventLabel(r.trimester) === targetEventLabel
          );
          if (!exists) {
            created.push({
              id: `rep-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
              schoolName: SCHOOL_NAME,
              schoolSubtitle: SCHOOL_SUBTITLE,
              title: REPORT_TITLE,
              teacherId: activeTeacher.id,
              teacherName: activeTeacher.name,
              component: subj,
              classGroup: cls.trim(),
              date: todayStr,
              trimester: targetEventLabel,
              answers: {},
              dimensionRatings: {},
              studentRatings: {},
              status: 'pendente',
              pedagogaSignature: { signed: false },
              diretoraSignature: { signed: false },
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            });
          }
        });
      });
    }

    if (deadlineInput.trim()) {
      const parsedDeadline = new Date(deadlineInput);
      if (!Number.isNaN(parsedDeadline.getTime())) {
        await onSetEventDeadline(targetEventLabel, parsedDeadline.toISOString());
      }
    }

    if (created.length === 0) {
      notify(
        `Todas as fichas selecionadas para o evento "${targetEventLabel}" já foram liberadas anteriormente.`
      );
    } else {
      await onReleaseReports(created);
      setFilterEvent(targetEventLabel);
      notify(`${created.length} ficha(s) disponibilizada(s) para o evento "${targetEventLabel}".`);
    }
  };

  const scopedReports = reports.filter((r) => {
    if (filterEvent !== 'all' && normalizeEventLabel(r.trimester) !== filterEvent) return false;
    if (filterClass !== 'all' && !sameClassGroup(r.classGroup, filterClass)) return false;
    return true;
  });

  const pendingOnlyCount = scopedReports.filter((r) => r.status === 'pendente').length;
  const draftOnlyCount = scopedReports.filter((r) => r.status === 'rascunho').length;
  const pendingOrDraftCount = pendingOnlyCount + draftOnlyCount;

  const filteredReports = scopedReports.filter((r) => {
    if (filterStatus === 'all') return true;
    if (filterStatus === 'pending_or_draft') {
      return r.status === 'pendente' || r.status === 'rascunho';
    }
    return r.status === filterStatus;
  });

  const teachersToFollowUpCount = new Set(
    filteredReports
      .filter((r) => r.status === 'pendente' || r.status === 'rascunho')
      .map((r) => r.teacherId || r.teacherName)
  ).size;

  const activeTeacherRegisteredSubjects = activeTeacher
    ? extractTeacherSubjects(activeTeacher, subjects)
    : [];
  const activeTeacherRegisteredClasses = activeTeacher
    ? extractTeacherClasses(activeTeacher)
    : [];

  const allSelectableSubjects: string[] = [];
  [...subjects, ...activeTeacherRegisteredSubjects].forEach((s) => {
    const clean = String(s || '').trim();
    if (clean && !allSelectableSubjects.some((x) => sameText(x, clean))) {
      allSelectableSubjects.push(clean);
    }
  });

  const allSelectableClassNames = collectAllClassNames(classes, teachers, reports, []);

  return (
    <div className="space-y-8">
      <div className="pb-5 border-b border-slate-200">
        <h2 className="font-serif text-2xl font-bold text-slate-900">
          Eventos de Conselho e Liberação de Fichas
        </h2>
        <p className="text-sm text-slate-600 mt-1">
          Vincule cada liberação ao ano letivo e trimestre correspondente, mantendo o histórico escolar organizado e sem duplicidade.
        </p>
      </div>

      {feedback && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 px-4 py-3 rounded-xl text-sm flex items-center gap-2.5">
          <Check className="w-4 h-4 text-emerald-700 shrink-0" />
          <span className="font-medium">{feedback}</span>
        </div>
      )}

      {/* Release Configuration Panel */}
      <form
        onSubmit={handleRelease}
        className="bg-white rounded-xl border border-slate-200 p-6 space-y-6"
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Ano Letivo *
            </label>
            <select
              value={eventYear}
              onChange={(e) => setEventYear(Number(e.target.value))}
              className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3.5 py-2.5 text-sm font-semibold text-slate-900 tabular-nums focus:bg-white focus:border-red-800 outline-none"
            >
              {SCHOOL_YEARS.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Período / Tipo de Evento *
            </label>
            <select
              value={trimesterPreset}
              onChange={(e) => setTrimesterPreset(e.target.value)}
              className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3.5 py-2.5 text-sm font-medium text-slate-900 focus:bg-white focus:border-red-800 outline-none"
            >
              {TRIMESTERS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
              <option value="Conselho Final / Recuperação">Conselho Final / Recuperação</option>
              <option value="custom">Outro Evento Personalizado...</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Identificação do Evento
            </label>
            <div className="w-full bg-[#0F2A22]/5 border border-[#0F2A22]/20 rounded-lg px-3.5 py-2.5 text-sm font-bold text-[#0F2A22] truncate tabular-nums">
              {targetEventLabel}
            </div>
          </div>
        </div>

        {trimesterPreset === 'custom' && (
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Nome do Evento Personalizado *
            </label>
            <input
              type="text"
              required
              placeholder="Ex: Pré-Conselho Diagnóstico, 1º Bimestre, Conselho Extraordinário..."
              value={customEventName}
              onChange={(e) => setCustomEventName(e.target.value)}
              className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-red-800 outline-none"
            />
          </div>
        )}

        {/* Global Event Deadline Configuration */}
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-1 flex-1 min-w-0">
            <label
              htmlFor="event-deadline-input"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800"
            >
              <CalendarClock className="w-3.5 h-3.5 text-red-800" />
              <span>Data Limite Global para &ldquo;{targetEventLabel}&rdquo;</span>
            </label>
            <p className="text-xs text-slate-500">
              Professores com fichas pendentes neste evento visualizarão um contador regressivo ao vivo na tela inicial.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <input
              id="event-deadline-input"
              type="datetime-local"
              value={deadlineInput}
              onChange={(e) => setDeadlineInput(e.target.value)}
              className="bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs font-semibold text-slate-900 tabular-nums focus:border-red-800 outline-none"
            />
            <button
              type="button"
              onClick={handleSaveTargetDeadline}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#0F2A22] hover:bg-[#163a2f] text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Salvar Prazo</span>
            </button>
            {eventDeadlines[targetEventLabel] && (
              <button
                type="button"
                onClick={async () => {
                  setDeadlineInput('');
                  await onSetEventDeadline(targetEventLabel, null);
                  notify(`Data limite removida para "${targetEventLabel}".`);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 border border-red-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                title="Remover data limite deste evento"
              >
                <X className="w-3.5 h-3.5" />
                <span>Remover</span>
              </button>
            )}
          </div>
        </div>

        <div>
          <span className="block text-xs font-semibold text-slate-700 mb-2">
            Modo de Liberação
          </span>
          <div className="inline-flex p-1 bg-slate-100 rounded-lg border border-slate-200 flex-wrap">
            <button
              type="button"
              onClick={() => setReleaseMode('all')}
              className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                releaseMode === 'all'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Todos os Professores (Lote completo)
            </button>
            <button
              type="button"
              onClick={() => setReleaseMode('specific')}
              className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                releaseMode === 'specific'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Apenas um Professor (Selecionar turmas e matérias)
            </button>
          </div>
        </div>

        {releaseMode === 'specific' && (
          <div className="pt-5 border-t border-slate-200 space-y-5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                1. Selecione o Professor *
              </label>
              <select
                value={selectedTeacherId}
                onChange={(e) => setSelectedTeacherId(e.target.value)}
                className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:bg-white focus:border-red-800 outline-none"
              >
                {teachers.map((t) => {
                  const listSubj = extractTeacherSubjects(t, subjects).join(', ');
                  const listCls = extractTeacherClasses(t).join(', ');
                  return (
                    <option key={t.id} value={t.id}>
                      {t.name} — Matérias: [{listSubj}] · Turmas: [{listCls || 'Nenhuma'}]
                    </option>
                  );
                })}
              </select>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-800">
                    2. Matérias ({selectedTeacherSubjects.length} selecionada{selectedTeacherSubjects.length === 1 ? '' : 's'})
                  </span>
                  <div className="flex items-center gap-3 text-xs">
                    <button
                      type="button"
                      onClick={() => setSelectedTeacherSubjects(activeTeacherRegisteredSubjects)}
                      className="font-medium text-red-800 hover:underline cursor-pointer"
                    >
                      Todas do docente ({activeTeacherRegisteredSubjects.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedTeacherSubjects([])}
                      className="text-slate-500 hover:underline cursor-pointer"
                    >
                      Limpar
                    </button>
                  </div>
                </div>

                <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 flex flex-wrap gap-2 max-h-48 overflow-y-auto">
                  {allSelectableSubjects.map((subj) => {
                    const isChecked = selectedTeacherSubjects.some((ss) => sameText(ss, subj));
                    return (
                      <label
                        key={subj}
                        className={`text-xs inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border cursor-pointer transition-colors ${
                          isChecked
                            ? 'bg-[#0F2A22] border-[#0F2A22] text-white font-semibold'
                            : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          className="sr-only"
                          onChange={() =>
                            setSelectedTeacherSubjects((prev) =>
                              prev.some((x) => sameText(x, subj))
                                ? prev.filter((x) => !sameText(x, subj))
                                : [...prev, subj]
                            )
                          }
                        />
                        <span>{subj}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-800">
                    3. Turmas ({selectedTeacherClasses.length} selecionada{selectedTeacherClasses.length === 1 ? '' : 's'})
                  </span>
                  <div className="flex items-center gap-3 text-xs">
                    {activeTeacherRegisteredClasses.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSelectedTeacherClasses(activeTeacherRegisteredClasses)}
                        className="font-medium text-red-800 hover:underline cursor-pointer"
                      >
                        Todas do docente ({activeTeacherRegisteredClasses.length})
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setSelectedTeacherClasses([])}
                      className="text-slate-500 hover:underline cursor-pointer"
                    >
                      Limpar
                    </button>
                  </div>
                </div>

                <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 flex flex-wrap gap-2 max-h-48 overflow-y-auto">
                  {allSelectableClassNames.map((clsName) => {
                    const isChecked = selectedTeacherClasses.some((sc) =>
                      sameClassGroup(sc, clsName)
                    );
                    return (
                      <label
                        key={clsName}
                        className={`text-xs inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border cursor-pointer transition-colors ${
                          isChecked
                            ? 'bg-red-800 border-red-800 text-white font-semibold'
                            : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          className="sr-only"
                          onChange={() =>
                            setSelectedTeacherClasses((prev) =>
                              prev.some((x) => sameClassGroup(x, clsName))
                                ? prev.filter((x) => !sameClassGroup(x, clsName))
                                : [...prev, clsName]
                            )
                          }
                        />
                        <span>{clsName}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>

            <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-4 py-3">
              {specificCombinationsCount > 0 ? (
                <>
                  Resumo da liberação: serão disponibilizadas{' '}
                  <strong className="text-slate-900 tabular-nums">{specificCombinationsCount} ficha(s)</strong>{' '}
                  para <strong className="text-slate-900">{activeTeacher?.name}</strong> —{' '}
                  {selectedTeacherSubjects.join(', ')} ({selectedTeacherClasses.join(', ')}).
                </>
              ) : (
                <span className="text-red-700 font-semibold">
                  Selecione ao menos uma matéria e uma turma para liberar.
                </span>
              )}
            </p>
          </div>
        )}

        <div className="pt-4 border-t border-slate-100 flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-red-800 hover:bg-red-900 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <Send className="w-4 h-4" />
            <span>
              {releaseMode === 'specific'
                ? `Liberar ${specificCombinationsCount} Ficha(s) para ${activeTeacher?.name || 'Professor'}`
                : `Liberar Fichas para "${targetEventLabel}"`}
            </span>
          </button>
        </div>
      </form>

      {/* Configured Event Deadlines Summary */}
      {configuredDeadlines.length > 0 && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-3.5 bg-slate-50/80 border-b border-slate-200 flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900 tabular-nums">
              <CalendarClock className="w-4 h-4 text-red-800" />
              <span>Datas Limite Configuradas por Evento ({configuredDeadlines.length})</span>
            </span>
          </div>
          <div className="divide-y divide-slate-100">
            {configuredDeadlines.map(([evLabel, iso]) => {
              const countdown = getDeadlineCountdown(iso);
              const pendingForEvent = reports.filter(
                (r) =>
                  normalizeEventLabel(r.trimester) === evLabel &&
                  (r.status === 'pendente' || r.status === 'rascunho')
              ).length;
              return (
                <div
                  key={evLabel}
                  className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900">{evLabel}</p>
                    <p className="text-xs text-slate-600 mt-0.5 tabular-nums">
                      Prazo: <strong className="text-slate-900">{formatDeadlineDate(iso)}</strong>
                      {' · '}
                      {countdown?.expired ? (
                        <span className="text-red-700 font-semibold">Prazo encerrado</span>
                      ) : countdown ? (
                        <span className="text-emerald-800 font-semibold">
                          Faltam {countdown.days}d {countdown.hours}h {countdown.minutes}m
                        </span>
                      ) : null}
                      {' · '}
                      <span>
                        {pendingForEvent}{' '}
                        {pendingForEvent === 1 ? 'ficha pendente' : 'fichas pendentes'}
                      </span>
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        const match = evLabel.match(/^(\d{4})\s*[•\-]\s*(.+)$/);
                        if (match) {
                          const parsedYr = Number(match[1]);
                          const period = match[2].trim();
                          if (!Number.isNaN(parsedYr)) setEventYear(parsedYr);
                          if (
                            TRIMESTERS.includes(period) ||
                            period === 'Conselho Final / Recuperação'
                          ) {
                            setTrimesterPreset(period);
                          } else {
                            setTrimesterPreset('custom');
                            setCustomEventName(period);
                          }
                        }
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                    >
                      Alterar Prazo
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await onSetEventDeadline(evLabel, null);
                        notify(`Data limite removida para "${evLabel}".`);
                      }}
                      className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                      title="Remover data limite"
                      aria-label={`Remover data limite de ${evLabel}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Released Reports Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 bg-slate-50/80 border-b border-slate-200 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-serif text-base font-bold text-slate-900 tabular-nums">
              Fichas Liberadas e Avaliações ({filteredReports.length})
            </h3>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={filterEvent}
                onChange={(e) => setFilterEvent(e.target.value)}
                className="bg-white border border-slate-300 text-slate-800 rounded-lg px-3 py-1.5 text-xs font-semibold outline-none focus:border-red-800"
              >
                <option value="all">Todos os Eventos / Anos</option>
                {allEvents.map((ev) => (
                  <option key={ev} value={ev}>
                    {ev}
                  </option>
                ))}
              </select>
              <select
                value={filterClass}
                onChange={(e) => setFilterClass(e.target.value)}
                className="bg-white border border-slate-300 text-slate-800 rounded-lg px-3 py-1.5 text-xs font-medium outline-none focus:border-red-800"
              >
                <option value="all">Todas as Turmas</option>
                {allSelectableClassNames.map((clsName) => (
                  <option key={clsName} value={clsName}>
                    {clsName}
                  </option>
                ))}
              </select>
              <select
                value={filterStatus}
                onChange={(e) =>
                  setFilterStatus(
                    e.target.value as 'all' | 'pending_or_draft' | PreCouncilReport['status']
                  )
                }
                className="bg-white border border-slate-300 text-slate-800 rounded-lg px-3 py-1.5 text-xs font-medium outline-none focus:border-red-800"
              >
                <option value="all">Todos os Status</option>
                <option value="pending_or_draft">Pendente ou Rascunho (Cobrança)</option>
                <option value="pendente">Somente Pendente</option>
                <option value="rascunho">Somente Rascunho</option>
                <option value="enviado">Enviado</option>
                <option value="visto">Homologado (Visto)</option>
              </select>
            </div>
          </div>

          {/* Quick Status Filter Selector for Teacher Follow-up */}
          <div className="pt-3 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 mr-1">
                <Filter className="w-3.5 h-3.5 text-slate-500" />
                <span>Filtro rápido:</span>
              </span>
              <div
                role="group"
                aria-label="Filtragem rápida por situação da ficha"
                className="inline-flex flex-wrap items-center p-1 bg-slate-100 rounded-lg border border-slate-200 gap-1"
              >
                <button
                  type="button"
                  onClick={() => setFilterStatus('all')}
                  aria-pressed={filterStatus === 'all'}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                    filterStatus === 'all'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Todas ({scopedReports.length})
                </button>
                <button
                  type="button"
                  onClick={() => setFilterStatus('pending_or_draft')}
                  aria-pressed={filterStatus === 'pending_or_draft'}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                    filterStatus === 'pending_or_draft'
                      ? 'bg-red-800 text-white shadow-xs'
                      : 'text-red-900 hover:bg-red-50/80'
                  }`}
                >
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>Pendentes e Rascunhos ({pendingOrDraftCount})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFilterStatus('pendente')}
                  aria-pressed={filterStatus === 'pendente'}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                    filterStatus === 'pendente'
                      ? 'bg-amber-700 text-white shadow-xs'
                      : 'text-amber-800 hover:bg-amber-50'
                  }`}
                >
                  Somente Pendentes ({pendingOnlyCount})
                </button>
                <button
                  type="button"
                  onClick={() => setFilterStatus('rascunho')}
                  aria-pressed={filterStatus === 'rascunho'}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                    filterStatus === 'rascunho'
                      ? 'bg-[#0F2A22] text-white shadow-xs'
                      : 'text-slate-700 hover:bg-slate-200/70'
                  }`}
                >
                  Somente Rascunhos ({draftOnlyCount})
                </button>
              </div>
            </div>

            {(filterStatus === 'pending_or_draft' ||
              filterStatus === 'pendente' ||
              filterStatus === 'rascunho') && (
              <div className="flex items-center gap-2.5 text-xs tabular-nums">
                <span className="font-medium text-red-900">
                  {filteredReports.length === 0
                    ? 'Nenhuma pendência neste recorte'
                    : `${filteredReports.length} ${
                        filteredReports.length === 1 ? 'ficha em aberto' : 'fichas em aberto'
                      } · ${teachersToFollowUpCount} ${
                        teachersToFollowUpCount === 1
                          ? 'professor para cobrar'
                          : 'professores para cobrar'
                      }`}
                </span>
                <button
                  type="button"
                  onClick={() => setFilterStatus('all')}
                  className="text-slate-600 hover:text-slate-900 font-semibold underline cursor-pointer whitespace-nowrap"
                >
                  Ver todas
                </button>
              </div>
            )}
          </div>
        </div>

        {filteredReports.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Nenhuma ficha encontrada com os filtros selecionados. Utilize o formulário acima para liberar novas fichas.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 bg-slate-50/40">
                  <th className="py-3 px-5">Turma e Disciplina</th>
                  <th className="py-3 px-4">Evento Letivo</th>
                  <th className="py-3 px-4">Professor(a)</th>
                  <th className="py-3 px-4">Situação</th>
                  <th className="py-3 px-5 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredReports.map((r) => {
                  const eventDisplay = normalizeEventLabel(r.trimester);
                  const statusInfo = STATUS_META[r.status] || {
                    label: r.status,
                    colorClass: 'text-slate-600',
                  };
                  return (
                    <tr key={r.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-5">
                        <p className="font-semibold text-slate-900">{r.classGroup}</p>
                        <p className="text-xs text-slate-500">{r.component}</p>
                      </td>
                      <td className="py-3.5 px-4 text-xs font-medium text-slate-700 tabular-nums whitespace-nowrap">
                        {eventDisplay}
                      </td>
                      <td className="py-3.5 px-4 text-sm text-slate-800">
                        {r.teacherName}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className={`text-xs font-semibold ${statusInfo.colorClass}`}>
                          {statusInfo.label}
                        </span>
                      </td>
                      <td className="py-3.5 px-5">
                        <div className="flex items-center justify-end gap-1.5">
                          {r.status !== 'pendente' && (
                            <button
                              type="button"
                              onClick={() => onOpenReport(r)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Visualizar / Visto</span>
                            </button>
                          )}

                          {(r.status === 'enviado' || r.status === 'visto') && (
                            <button
                              type="button"
                              onClick={() => setReportToReopen(r)}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-amber-800 hover:bg-amber-50 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                              title="Devolver ficha para o professor editar novamente"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>Reabrir</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => setReportToDelete(r)}
                            className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                            title="Excluir avaliação"
                            aria-label="Excluir avaliação"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmDialog
        isOpen={Boolean(reportToDelete)}
        title="Excluir Avaliação"
        message={
          reportToDelete
            ? `Tem certeza que deseja excluir definitivamente a ficha de ${reportToDelete.component} (${reportToDelete.classGroup} — ${normalizeEventLabel(reportToDelete.trimester)}) do(a) Prof. ${reportToDelete.teacherName}?`
            : ''
        }
        confirmText="Sim, Excluir Avaliação"
        onConfirm={async () => {
          if (reportToDelete) {
            await onDeleteReport(reportToDelete.id);
            notify('Avaliação excluída com sucesso.');
            setReportToDelete(null);
          }
        }}
        onCancel={() => setReportToDelete(null)}
      />

      <ConfirmDialog
        isOpen={Boolean(reportToReopen)}
        title="Reabrir Ficha para o Professor"
        variant="warning"
        message={
          reportToReopen
            ? `Deseja devolver a ficha de ${reportToReopen.component} (${reportToReopen.classGroup} — ${normalizeEventLabel(reportToReopen.trimester)}) para o(a) Prof. ${reportToReopen.teacherName} refazer?`
            : ''
        }
        confirmText="Sim, Reabrir Ficha"
        onConfirm={async () => {
          if (reportToReopen) {
            await onReopenReport(reportToReopen.id);
            notify(`Ficha devolvida para Prof. ${reportToReopen.teacherName}.`);
            setReportToReopen(null);
          }
        }}
        onCancel={() => setReportToReopen(null)}
      />
    </div>
  );
}
