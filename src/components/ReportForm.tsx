import { useMemo, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Copy,
  CopyCheck,
  RotateCcw,
  Save,
  Send,
} from 'lucide-react';
import type {
  ConceptRating,
  PreCouncilReport,
  Question,
  QuestionSection,
  Student,
  StudentRatingEntry,
  User,
} from '../types';
import {
  EVALUATION_DIMENSIONS,
  REPORT_TITLE,
  SCHOOL_NAME,
  isStudentTransferred,
  normalizeEventLabel,
  sameClassGroup,
  sameText,
} from '../data/constants';

interface ReportFormProps {
  currentUser: User;
  questions: Question[];
  sections: QuestionSection[];
  report: PreCouncilReport;
  sameClassReports?: PreCouncilReport[];
  students: Student[];
  subjects: string[];
  onSaveReport: (
    updated: PreCouncilReport,
    options?: { keepOpen?: boolean }
  ) => Promise<void> | void;
  onCancel: () => void;
}

const DIMENSION_OPTIONS: Array<{ id: ConceptRating; label: string; active: string }> = [
  { id: 'ruim', label: 'Ruim', active: 'bg-rose-700 text-white border-rose-700' },
  { id: 'regular', label: 'Regular', active: 'bg-amber-600 text-white border-amber-600' },
  { id: 'bom', label: 'Bom', active: 'bg-blue-700 text-white border-blue-700' },
  { id: 'otimo', label: 'Ótimo', active: 'bg-emerald-700 text-white border-emerald-700' },
];

const STATUS_SHORT_LABEL: Record<PreCouncilReport['status'], string> = {
  pendente: 'Pendente',
  rascunho: 'Rascunho',
  enviado: 'Enviada',
  visto: 'Homologada',
};

function hasReportContent(r: PreCouncilReport): boolean {
  const hasAnswer = Object.values(r.answers || {}).some((v) => String(v || '').trim().length > 0);
  const hasDim = Object.keys(r.dimensionRatings || {}).length > 0;
  const hasStudentNoteOrRating = Object.values(r.studentRatings || {}).some(
    (entry) => Boolean(entry?.rating) || String(entry?.notes || '').trim().length > 0
  );
  return hasAnswer || hasDim || hasStudentNoteOrRating || r.status !== 'pendente';
}

export function ReportForm({
  currentUser,
  questions,
  sections,
  report,
  sameClassReports = [],
  students,
  subjects,
  onSaveReport,
  onCancel,
}: ReportFormProps) {
  const [component, setComponent] = useState(report.component || currentUser.subject || 'Matemática');
  const [answers, setAnswers] = useState<Record<string, string>>(report.answers || {});
  const [dimensionRatings, setDimensionRatings] = useState<Record<string, ConceptRating>>(
    report.dimensionRatings || {}
  );
  const [studentRatings, setStudentRatings] = useState<Record<string, StudentRatingEntry>>(
    report.studentRatings || {}
  );
  const [errors, setErrors] = useState<string[]>([]);

  // Copy-between-subjects state (strictly same teacher, same class, same event, different subject)
  const [selectedSourceId, setSelectedSourceId] = useState('');
  const [selectedTargetId, setSelectedTargetId] = useState('');
  const [copyAnswers, setCopyAnswers] = useState(true);
  const [copyDimensions, setCopyDimensions] = useState(true);
  const [copyStudents, setCopyStudents] = useState(true);
  const [pendingOverwriteSource, setPendingOverwriteSource] = useState<PreCouncilReport | null>(
    null
  );
  const [undoSnapshot, setUndoSnapshot] = useState<{
    answers: Record<string, string>;
    dimensionRatings: Record<string, ConceptRating>;
    studentRatings: Record<string, StudentRatingEntry>;
  } | null>(null);
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);
  const [pushFeedback, setPushFeedback] = useState<string | null>(null);
  const [isPushing, setIsPushing] = useState(false);

  const eventDisplay = normalizeEventLabel(report.trimester);

  // Strict eligibility: SAME teacher, SAME class, SAME event, DIFFERENT subject
  const eligibleSiblingReports = useMemo(
    () =>
      sameClassReports.filter(
        (other) =>
          other.id !== report.id &&
          other.teacherId === currentUser.id &&
          other.teacherId === report.teacherId &&
          sameClassGroup(other.classGroup, report.classGroup) &&
          normalizeEventLabel(other.trimester) === eventDisplay &&
          !sameText(other.component, component)
      ),
    [sameClassReports, report.id, report.teacherId, report.classGroup, currentUser.id, eventDisplay, component]
  );

  // Sibling subjects that already have answers/ratings filled in (pull sources)
  const copyableSources = useMemo(
    () =>
      eligibleSiblingReports
        .filter((other) => hasReportContent(other))
        .sort((a, b) => {
          const score = (s: PreCouncilReport['status']) =>
            s === 'visto' ? 3 : s === 'enviado' ? 2 : s === 'rascunho' ? 1 : 0;
          return score(b.status) - score(a.status) || a.component.localeCompare(b.component, 'pt-BR');
        }),
    [eligibleSiblingReports]
  );

  // Sibling subjects that are still editable (pending/draft) so current answers can be pushed to them
  const copyableTargets = useMemo(
    () =>
      eligibleSiblingReports
        .filter((other) => other.status === 'pendente' || other.status === 'rascunho')
        .sort((a, b) => a.component.localeCompare(b.component, 'pt-BR')),
    [eligibleSiblingReports]
  );

  const effectiveSource =
    copyableSources.find((r) => r.id === selectedSourceId) || copyableSources[0] || null;
  const effectiveTarget =
    copyableTargets.find((r) => r.id === selectedTargetId) || copyableTargets[0] || null;

  const hasCurrentFormContent = useMemo(() => {
    const anyAnswer = Object.values(answers).some((v) => String(v || '').trim().length > 0);
    const anyDim = Object.keys(dimensionRatings).length > 0;
    const anyStudentNotes = Object.values(studentRatings).some(
      (entry) => String(entry?.notes || '').trim().length > 0
    );
    return anyAnswer || anyDim || anyStudentNotes;
  }, [answers, dimensionRatings, studentRatings]);

  const classStudents = students
    .filter((s) => sameClassGroup(s.classGroup, report.classGroup))
    .sort(
      (a, b) =>
        (a.rollNumber || '').localeCompare(b.rollNumber || '') ||
        (a.name || '').localeCompare(b.name || '')
    );

  const sortedSections = [...sections].sort((a, b) => a.order - b.order);

  const buildCleanStudentRatings = (): Record<string, StudentRatingEntry> => {
    const clean: Record<string, StudentRatingEntry> = {};
    classStudents.forEach((std) => {
      if (isStudentTransferred(std)) return;
      clean[std.id] = studentRatings[std.id] || { rating: 'bom', notes: '' };
    });
    return clean;
  };

  const applyCopyFromSource = (source: PreCouncilReport) => {
    setUndoSnapshot({
      answers: { ...answers },
      dimensionRatings: { ...dimensionRatings },
      studentRatings: Object.fromEntries(
        Object.entries(studentRatings).map(([k, v]) => [k, { ...v }])
      ),
    });

    if (copyAnswers) {
      setAnswers({ ...(source.answers || {}) });
    }
    if (copyDimensions) {
      setDimensionRatings({ ...(source.dimensionRatings || {}) });
    }
    if (copyStudents) {
      const clonedStudents: Record<string, StudentRatingEntry> = {};
      Object.entries(source.studentRatings || {}).forEach(([stdId, entry]) => {
        clonedStudents[stdId] = { ...entry };
      });
      setStudentRatings(clonedStudents);
    }

    setErrors([]);
    setPendingOverwriteSource(null);
    setCopyFeedback(
      `Respostas copiadas de ${source.component} (${report.classGroup}). Revise ou ajuste qualquer campo antes de salvar ou enviar.`
    );
  };

  const handleRequestPullCopy = () => {
    if (!effectiveSource) return;
    if (!copyAnswers && !copyDimensions && !copyStudents) return;
    if (hasCurrentFormContent) {
      setPendingOverwriteSource(effectiveSource);
      return;
    }
    applyCopyFromSource(effectiveSource);
  };

  const handleUndoCopy = () => {
    if (!undoSnapshot) return;
    setAnswers(undoSnapshot.answers);
    setDimensionRatings(undoSnapshot.dimensionRatings);
    setStudentRatings(undoSnapshot.studentRatings);
    setUndoSnapshot(null);
    setCopyFeedback(null);
  };

  const handlePushCopyToTarget = async (target: PreCouncilReport) => {
    if (!hasCurrentFormContent) return;
    if (!copyAnswers && !copyDimensions && !copyStudents) return;
    setIsPushing(true);
    try {
      const updatedTarget: PreCouncilReport = {
        ...target,
        answers: copyAnswers ? { ...answers } : { ...(target.answers || {}) },
        dimensionRatings: copyDimensions
          ? { ...dimensionRatings }
          : { ...(target.dimensionRatings || {}) },
        studentRatings: copyStudents
          ? buildCleanStudentRatings()
          : { ...(target.studentRatings || {}) },
        status: 'rascunho',
        updatedAt: new Date().toISOString(),
      };
      await onSaveReport(updatedTarget, { keepOpen: true });
      setPushFeedback(
        `Respostas replicadas como rascunho para ${target.component} (${target.classGroup}).`
      );
      window.setTimeout(() => setPushFeedback(null), 5000);
    } finally {
      setIsPushing(false);
    }
  };

  const handleSaveDraft = async () => {
    await onSaveReport({
      ...report,
      component,
      answers,
      dimensionRatings,
      studentRatings: buildCleanStudentRatings(),
      status: 'rascunho',
      updatedAt: new Date().toISOString(),
    });
  };

  const handleSubmitFinal = async (e: FormEvent) => {
    e.preventDefault();
    const missing: string[] = [];
    questions.forEach((q) => {
      if (q.required && (!answers[q.id] || !answers[q.id].trim())) {
        missing.push(q.prompt);
      }
    });
    if (missing.length > 0) {
      setErrors(missing);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    await onSaveReport({
      ...report,
      component,
      answers,
      dimensionRatings,
      studentRatings: buildCleanStudentRatings(),
      status: 'enviado',
      updatedAt: new Date().toISOString(),
    });
  };

  const anySectionSelected = copyAnswers || copyDimensions || copyStudents;

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <button
        type="button"
        onClick={onCancel}
        className="inline-flex items-center gap-2 px-3.5 py-2 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg text-sm font-medium text-slate-700 transition-colors cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Voltar para Minhas Fichas</span>
      </button>

      {errors.length > 0 && (
        <div role="alert" className="p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-900">
          <p className="font-semibold mb-1.5">Preencha as questões obrigatórias antes de enviar:</p>
          <ul className="list-disc list-inside space-y-1 text-xs">
            {errors.map((err, idx) => (
              <li key={idx}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      <form
        onSubmit={handleSubmitFinal}
        className="bg-white rounded-xl border border-slate-200 overflow-hidden"
      >
        {/* Document Header */}
        <div className="p-6 sm:p-8 bg-slate-50/80 border-b border-slate-200">
          <div className="text-center">
            <p className="text-xs font-semibold text-red-800 tracking-wide">
              {SCHOOL_NAME}
            </p>
            <h2 className="font-serif text-xl sm:text-2xl font-bold text-slate-900 mt-1">
              {REPORT_TITLE}
            </h2>
          </div>

          <div className="mt-6 pt-5 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Componente Curricular
              </label>
              <select
                value={component}
                onChange={(e) => setComponent(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm font-semibold text-slate-900 outline-none focus:border-red-800"
              >
                {subjects.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Professor(a)
              </label>
              <input
                readOnly
                value={currentUser.name}
                className="w-full bg-slate-100 border border-slate-200 rounded-lg px-3 py-2 text-sm font-medium text-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Turma
              </label>
              <input
                readOnly
                value={report.classGroup}
                className="w-full bg-slate-100 border border-slate-200 rounded-lg px-3 py-2 text-sm font-bold text-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Evento / Trimestre
              </label>
              <input
                readOnly
                value={eventDisplay}
                className="w-full bg-[#0F2A22]/5 border border-[#0F2A22]/20 text-[#0F2A22] rounded-lg px-3 py-2 text-sm font-bold tabular-nums"
              />
            </div>
          </div>
        </div>

        {/* Same-Teacher & Same-Class Cross-Subject Copy Panel */}
        {(copyableSources.length > 0 || (copyableTargets.length > 0 && hasCurrentFormContent)) && (
          <div className="px-6 sm:px-8 py-4 bg-emerald-50/55 border-b border-emerald-200/80 space-y-3">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <span className="p-1.5 rounded-lg bg-[#0F2A22] text-amber-200 shrink-0 mt-0.5">
                  <Copy className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#0F2A22] uppercase tracking-wider">
                    Reaproveitamento na Mesma Turma · {report.classGroup}
                  </p>
                  <p className="text-xs text-slate-700 mt-0.5">
                    Você leciona mais de uma matéria na turma <strong>{report.classGroup}</strong> ({eventDisplay}). Copie respostas entre suas matérias desta mesma turma sem precisar redigitar.
                  </p>
                </div>
              </div>
            </div>

            {/* Section toggles */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-700">
              <span className="font-semibold text-slate-800">Incluir na cópia:</span>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={copyAnswers}
                  onChange={(e) => setCopyAnswers(e.target.checked)}
                  className="rounded border-slate-300 text-[#0F2A22] focus:ring-[#0F2A22]"
                />
                <span>Respostas das questões</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={copyDimensions}
                  onChange={(e) => setCopyDimensions(e.target.checked)}
                  className="rounded border-slate-300 text-[#0F2A22] focus:ring-[#0F2A22]"
                />
                <span>Conceitos da turma</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={copyStudents}
                  onChange={(e) => setCopyStudents(e.target.checked)}
                  className="rounded border-slate-300 text-[#0F2A22] focus:ring-[#0F2A22]"
                />
                <span>Avaliação individual dos alunos</span>
              </label>
            </div>

            {/* Pull from filled sibling subject */}
            {copyableSources.length > 0 && effectiveSource && (
              <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 pt-1">
                {copyableSources.length > 1 && (
                  <select
                    value={effectiveSource.id}
                    onChange={(e) => setSelectedSourceId(e.target.value)}
                    aria-label="Selecionar matéria de origem na mesma turma"
                    className="bg-white border border-emerald-300 rounded-lg px-3 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-[#0F2A22]"
                  >
                    {copyableSources.map((src) => (
                      <option key={src.id} value={src.id}>
                        {src.component} ({STATUS_SHORT_LABEL[src.status]})
                      </option>
                    ))}
                  </select>
                )}

                <button
                  type="button"
                  disabled={!anySectionSelected}
                  onClick={handleRequestPullCopy}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-[#0F2A22] hover:bg-[#163a2f] disabled:opacity-45 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Copy className="w-3.5 h-3.5 text-amber-200" />
                  <span>
                    Copiar respostas de {effectiveSource.component} ({STATUS_SHORT_LABEL[effectiveSource.status]})
                  </span>
                </button>
              </div>
            )}

            {/* Inline overwrite confirmation */}
            {pendingOverwriteSource && (
              <div className="p-3 rounded-lg bg-amber-50 border border-amber-300 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs text-amber-950">
                <span>
                  Esta ficha já possui campos preenchidos. Substituir pelos dados de{' '}
                  <strong>{pendingOverwriteSource.component}</strong>?
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setPendingOverwriteSource(null)}
                    className="px-3 py-1.5 rounded-md bg-white border border-amber-300 text-amber-900 font-semibold hover:bg-amber-100 cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={() => applyCopyFromSource(pendingOverwriteSource)}
                    className="px-3 py-1.5 rounded-md bg-red-800 hover:bg-red-900 text-white font-semibold cursor-pointer"
                  >
                    Confirmar Cópia
                  </button>
                </div>
              </div>
            )}

            {/* Pull confirmation + Undo */}
            {copyFeedback && (
              <div
                role="status"
                className="p-3 rounded-lg bg-white border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-emerald-900"
              >
                <span className="inline-flex items-center gap-2 font-medium">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span>{copyFeedback}</span>
                </span>
                {undoSnapshot && (
                  <button
                    type="button"
                    onClick={handleUndoCopy}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer shrink-0 self-start sm:self-center"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Desfazer</span>
                  </button>
                )}
              </div>
            )}

            {/* Push current answers to another pending/draft subject in the same class */}
            {copyableTargets.length > 0 && effectiveTarget && hasCurrentFormContent && (
              <div className="pt-2.5 border-t border-emerald-200/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <span className="text-xs text-slate-700">
                  Ou replique o que você preencheu aqui como rascunho para outra matéria desta turma:
                </span>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {copyableTargets.length > 1 && (
                    <select
                      value={effectiveTarget.id}
                      onChange={(e) => setSelectedTargetId(e.target.value)}
                      aria-label="Selecionar matéria de destino na mesma turma"
                      className="bg-white border border-emerald-300 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-900 outline-none focus:border-[#0F2A22]"
                    >
                      {copyableTargets.map((tgt) => (
                        <option key={tgt.id} value={tgt.id}>
                          {tgt.component} ({STATUS_SHORT_LABEL[tgt.status]})
                        </option>
                      ))}
                    </select>
                  )}

                  <button
                    type="button"
                    disabled={isPushing || !anySectionSelected}
                    onClick={() => void handlePushCopyToTarget(effectiveTarget)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-[#0F2A22]/30 bg-white hover:bg-[#0F2A22] hover:text-white text-[#0F2A22] disabled:opacity-45 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <CopyCheck className="w-3.5 h-3.5" />
                    <span>
                      {isPushing
                        ? 'Copiando...'
                        : `Copiar para ${effectiveTarget.component}`}
                    </span>
                  </button>
                </div>
              </div>
            )}

            {pushFeedback && (
              <div
                role="status"
                className="p-2.5 rounded-lg bg-white border border-emerald-200 text-xs font-semibold text-emerald-900 inline-flex items-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>{pushFeedback}</span>
              </div>
            )}
          </div>
        )}

        <div className="p-6 sm:p-8 space-y-8">
          {/* Conceptual Class Evaluation */}
          <section className="space-y-4">
            <div className="pb-2 border-b border-slate-200">
              <h3 className="font-serif text-base font-bold text-slate-900">
                Avaliação Conceitual da Turma por Critérios Pedagógicos
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Selecione o conceito predominante da turma em cada dimensão observada no período.
              </p>
            </div>

            <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
              {EVALUATION_DIMENSIONS.map((dim) => (
                <div
                  key={dim.id}
                  className="p-4 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{dim.name}</p>
                    <p className="text-xs text-slate-500 mt-0.5">{dim.description}</p>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5 shrink-0">
                    {DIMENSION_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          setDimensionRatings((prev) => ({ ...prev, [dim.id]: opt.id }))
                        }
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                          dimensionRatings[dim.id] === opt.id
                            ? opt.active
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Individual Student Evaluation */}
          <section className="space-y-4">
            <div className="pb-2 border-b border-slate-200 flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-serif text-base font-bold text-slate-900 tabular-nums">
                Avaliação Individual dos Estudantes — {report.classGroup} ({classStudents.length})
              </h3>
              <span className="text-xs text-slate-500">
                Estudantes transferidos não recebem conceitos avaliativos.
              </span>
            </div>

            {classStudents.length > 0 ? (
              <div className="border border-slate-200 rounded-xl divide-y divide-slate-100 overflow-hidden">
                {classStudents.map((std) => {
                  const transferred = isStudentTransferred(std);
                  const cur = studentRatings[std.id] || { rating: 'bom', notes: '' };
                  return (
                    <div
                      key={std.id}
                      className={`p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3 ${
                        transferred ? 'bg-slate-50' : 'bg-white'
                      }`}
                    >
                      <div className="md:w-1/3 min-w-0">
                        <p
                          className={`text-sm font-semibold truncate ${
                            transferred ? 'text-slate-400 line-through' : 'text-slate-900'
                          }`}
                        >
                          {std.rollNumber && (
                            <span className="font-mono text-xs text-slate-500 mr-1.5 tabular-nums">
                              {std.rollNumber}.
                            </span>
                          )}
                          {std.name}
                        </p>
                        {std.notes && (
                          <p
                            className={`text-xs mt-0.5 ${
                              transferred ? 'text-red-700 font-medium' : 'text-amber-700'
                            }`}
                          >
                            {std.notes}
                          </p>
                        )}
                      </div>

                      {transferred ? (
                        <div className="flex-1 flex items-center justify-between gap-3">
                          <span className="text-xs font-semibold text-red-700">
                            Transferido — Sem Avaliação
                          </span>
                          <span className="text-xs text-slate-400 italic">
                            Aluno transferido (não avaliado)
                          </span>
                        </div>
                      ) : (
                        <>
                          <div className="flex gap-1.5 shrink-0">
                            {DIMENSION_OPTIONS.map((opt) => (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() =>
                                  setStudentRatings((prev) => ({
                                    ...prev,
                                    [std.id]: { ...cur, rating: opt.id },
                                  }))
                                }
                                className={`px-2.5 py-1.5 rounded-md text-xs font-semibold border cursor-pointer transition-colors ${
                                  cur.rating === opt.id
                                    ? opt.active
                                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                                }`}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                          <input
                            type="text"
                            placeholder="Observação individual..."
                            value={cur.notes || ''}
                            onChange={(e) =>
                              setStudentRatings((prev) => ({
                                ...prev,
                                [std.id]: { ...cur, notes: e.target.value },
                              }))
                            }
                            className="md:w-1/3 bg-slate-50 border border-slate-300 rounded-lg px-3 py-1.5 text-xs text-slate-900 focus:bg-white focus:border-red-800 outline-none"
                          />
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-sm text-amber-900">
                Nenhum estudante cadastrado ainda para a turma <strong>{report.classGroup}</strong>. A Direção pode importar a lista desta turma na aba "Alunos (Excel)".
              </div>
            )}
          </section>

          {/* Dynamic Questionnaire Sections */}
          {sortedSections.map((sec) => {
            const secQuestions = questions
              .filter((q) => q.sectionId === sec.id)
              .sort((a, b) => a.order - b.order);
            if (secQuestions.length === 0) return null;

            return (
              <section key={sec.id} className="space-y-4">
                <h3 className="font-serif text-base font-bold text-slate-900 pb-2 border-b border-slate-200">
                  {sec.title}
                </h3>
                <div className="space-y-4">
                  {secQuestions.map((q, idx) => (
                    <div key={q.id}>
                      <label className="block text-sm font-semibold text-slate-800 mb-1.5 leading-snug">
                        <span className="font-mono text-xs text-slate-500 mr-1.5 tabular-nums">
                          {idx + 1}.
                        </span>
                        {q.prompt}
                        {q.required && <span className="text-red-700 ml-1">*</span>}
                      </label>
                      <textarea
                        rows={3}
                        value={answers[q.id] || ''}
                        onChange={(e) =>
                          setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                        }
                        placeholder={q.placeholder || 'Digite sua resposta pedagógica...'}
                        className="w-full bg-slate-50 border border-slate-300 rounded-lg p-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-red-800 focus:ring-2 focus:ring-red-800/15 outline-none"
                      />
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>

        {/* Sticky / Bottom Action Bar */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-wrap justify-end gap-3">
          <button
            type="button"
            onClick={handleSaveDraft}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <Save className="w-4 h-4" />
            <span>Salvar Rascunho</span>
          </button>
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#0F2A22] hover:bg-[#163a2f] text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <Send className="w-4 h-4" />
            <span>Enviar à Direção</span>
          </button>
        </div>
      </form>
    </div>
  );
}
