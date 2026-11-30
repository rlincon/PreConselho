import { useState } from 'react';
import { Check, CheckCircle2, FileDown, Printer, Share2, X } from 'lucide-react';
import type {
  PreCouncilReport,
  Question,
  QuestionSection,
  Student,
  User,
} from '../types';
import {
  EVALUATION_DIMENSIONS,
  isStudentTransferred,
  normalizeEventLabel,
  sameClassGroup,
} from '../data/constants';
import {
  buildReportPdfBaseName,
  downloadReportPdf,
  shareOrDownloadReportPdf,
} from '../lib/exportReportPdf';

interface ReportViewModalProps {
  report: PreCouncilReport;
  questions: Question[];
  sections: QuestionSection[];
  students: Student[];
  currentUser: User;
  onClose: () => void;
  onSignReport: (reportId: string) => Promise<void> | void;
}

export function ReportViewModal({
  report,
  questions,
  sections,
  students,
  currentUser,
  onClose,
  onSignReport,
}: ReportViewModalProps) {
  const sortedSections = [...sections].sort((a, b) => a.order - b.order);
  const eventDisplay = normalizeEventLabel(report.trimester);

  const ratedIds = report.studentRatings ? Object.keys(report.studentRatings) : [];
  const currentClassStudents = students.filter((s) =>
    sameClassGroup(s.classGroup, report.classGroup)
  );

  const goodStudents: Array<{ student: Student; rating: string; notes: string }> = [];
  const badStudents: Array<{ student: Student; rating: string; notes: string }> = [];
  const transferredStudents = currentClassStudents.filter((s) => isStudentTransferred(s));

  if (ratedIds.length > 0) {
    ratedIds.forEach((stdId) => {
      const sr = report.studentRatings[stdId];
      if (!sr) return;
      const foundStd = students.find((s) => s.id === stdId);
      if (foundStd && isStudentTransferred(foundStd)) return;
      const studentObj: Student = foundStd || {
        id: stdId,
        name: sr.studentName || 'Estudante',
        rollNumber: sr.rollNumber || '',
        classGroup: report.classGroup,
        status: 'ativo',
        notes: '',
      };
      if (sr.rating === 'bom' || sr.rating === 'otimo') {
        goodStudents.push({ student: studentObj, rating: sr.rating, notes: sr.notes || '' });
      } else {
        badStudents.push({ student: studentObj, rating: sr.rating, notes: sr.notes || '' });
      }
    });
  }

  const formatConceptLabel = (rating?: string) => {
    if (rating === 'otimo') return 'ÓTIMO';
    if (rating === 'bom') return 'BOM';
    if (rating === 'regular') return 'REGULAR';
    if (rating === 'ruim') return 'RUIM';
    return rating?.toUpperCase() || '';
  };

  const [pdfFeedback, setPdfFeedback] = useState<string | null>(null);
  const [exportingPdf, setExportingPdf] = useState(false);

  const showPdfFeedback = (msg: string) => {
    setPdfFeedback(msg);
    setTimeout(() => setPdfFeedback(null), 3500);
  };

  const handleDownloadPdf = () => {
    setExportingPdf(true);
    try {
      downloadReportPdf({ report, questions, sections, students });
      showPdfFeedback('PDF baixado');
    } catch (err) {
      console.error('Erro ao gerar PDF:', err);
      showPdfFeedback('Erro ao gerar PDF');
    } finally {
      setExportingPdf(false);
    }
  };

  const handleSharePdf = async () => {
    setExportingPdf(true);
    try {
      const outcome = await shareOrDownloadReportPdf({ report, questions, sections, students });
      showPdfFeedback(outcome === 'shared' ? 'Compartilhamento aberto' : 'PDF baixado');
    } catch (err) {
      console.error('Erro ao compartilhar PDF:', err);
      showPdfFeedback('Erro ao exportar PDF');
    } finally {
      setExportingPdf(false);
    }
  };

  const handlePrint = () => {
    const originalTitle = document.title;
    document.title = buildReportPdfBaseName(report);
    window.print();
    setTimeout(() => {
      document.title = originalTitle;
    }, 500);
  };

  return (
    <div
      id="report-modal-overlay"
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/75 backdrop-blur-[2px] flex justify-center items-start p-4"
      role="dialog"
      aria-modal="true"
    >
      <div
        id="report-modal-card"
        className="bg-white w-full max-w-4xl rounded-2xl shadow-2xl overflow-hidden my-4"
      >
        <div className="no-print bg-[#0F2A22] text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs font-medium text-amber-200/95">
            Documento Oficial · {report.classGroup} · {report.component} · {eventDisplay}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {currentUser.role === 'diretora' && !report.diretoraSignature?.signed && (
              <button
                type="button"
                onClick={() => onSignReport(report.id)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Homologar Visto da Direção</span>
              </button>
            )}
            {pdfFeedback && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-emerald-200 bg-emerald-900/50 border border-emerald-500/30 rounded-lg whitespace-nowrap">
                <Check className="w-3.5 h-3.5" />
                <span>{pdfFeedback}</span>
              </span>
            )}
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={exportingPdf}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-red-700 hover:bg-red-800 disabled:opacity-60 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              title="Gerar e baixar arquivo PDF oficial A4"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>Exportar PDF</span>
            </button>
            <button
              type="button"
              onClick={handleSharePdf}
              disabled={exportingPdf}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/10 hover:bg-white/20 disabled:opacity-60 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              title="Compartilhar arquivo PDF (ou baixar se não suportado)"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Compartilhar</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              title="Abrir diálogo de impressão do navegador"
            >
              <Printer className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Imprimir</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar visualização"
              className="p-1.5 text-emerald-100/70 hover:text-white rounded-lg cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div id="printable-report-sheet" className="p-6 sm:p-8 bg-white text-slate-900 space-y-6">
          {/* Institutional Header Box */}
          <div className="print-avoid-break border-2 border-slate-900 rounded-xl p-5 text-center">
            <h1 className="text-base font-bold uppercase font-serif text-slate-900">
              {report.schoolName}
            </h1>
            <p className="text-xs font-semibold uppercase text-slate-600 mt-0.5">
              {report.schoolSubtitle}
            </p>
            <div className="my-2.5 mx-auto w-28 h-0.5 bg-slate-900" />
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-900">
              {report.title}
            </h2>

            <div className="mt-4 pt-4 border-t border-slate-300 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-left text-xs">
              <div>
                <strong>Componente:</strong> {report.component}
              </div>
              <div className="tabular-nums">
                <strong>Evento / Data:</strong> {eventDisplay} ({report.date})
              </div>
              <div>
                <strong>Professor(a):</strong> {report.teacherName}
              </div>
              <div>
                <strong>Turma:</strong> {report.classGroup}
              </div>
            </div>
          </div>

          {/* Conceptual Ratings Summary */}
          {report.dimensionRatings && Object.keys(report.dimensionRatings).length > 0 && (
            <div className="print-avoid-break border border-slate-300 rounded-xl p-4">
              <h3 className="text-xs font-bold uppercase font-serif border-b border-slate-200 pb-2 mb-3">
                Avaliação Conceitual da Turma
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {EVALUATION_DIMENSIONS.map((d) => {
                  const val = report.dimensionRatings[d.id];
                  if (!val) return null;
                  return (
                    <div
                      key={d.id}
                      className="flex justify-between items-center px-3 py-2 bg-slate-50 rounded-lg border border-slate-200"
                    >
                      <span className="font-medium text-slate-800">{d.name}</span>
                      <span className="font-bold text-slate-900">
                        {formatConceptLabel(val)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Essay Sections */}
          {sortedSections.map((sec) => {
            const secQs = questions
              .filter((q) => q.sectionId === sec.id)
              .sort((a, b) => a.order - b.order);
            if (secQs.length === 0) return null;
            return (
              <div key={sec.id} className="border border-slate-300 rounded-xl p-4 space-y-3">
                <h3 className="text-xs font-bold uppercase font-serif border-b border-slate-200 pb-2">
                  {sec.title}
                </h3>
                {secQs.map((q, idx) => (
                  <div key={q.id} className="print-avoid-break text-xs">
                    <p className="font-semibold text-slate-900 mb-1">
                      {idx + 1}. {q.prompt}
                    </p>
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg whitespace-pre-wrap leading-relaxed text-slate-800">
                      {report.answers?.[q.id] || (
                        <span className="italic text-slate-400">Sem registro.</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            );
          })}

          {/* Individual Comparative Grid */}
          {(goodStudents.length > 0 ||
            badStudents.length > 0 ||
            transferredStudents.length > 0) && (
            <div className="border border-slate-300 rounded-xl p-4 space-y-4">
              <h3 className="text-xs font-bold uppercase font-serif border-b border-slate-200 pb-2">
                Avaliação Conceitual Individual dos Estudantes — Quadro Comparativo ({report.classGroup})
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
                <div className="border border-emerald-300 bg-emerald-50/40 rounded-xl overflow-hidden">
                  <div className="bg-emerald-800 text-white px-3.5 py-2 flex items-center justify-between text-xs font-bold">
                    <span>Desempenho Satisfatório (Bom / Ótimo)</span>
                    <span className="font-mono tabular-nums">{goodStudents.length}</span>
                  </div>
                  {goodStudents.length === 0 ? (
                    <div className="p-4 text-xs text-emerald-900/70 italic text-center">
                      Nenhum estudante classificado nesta coluna.
                    </div>
                  ) : (
                    <div className="divide-y divide-emerald-200/70">
                      {goodStudents.map(({ student, rating, notes }) => (
                        <div key={student.id} className="print-avoid-break p-3 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-slate-900">
                              {student.rollNumber ? `${student.rollNumber}. ` : ''}
                              {student.name}
                            </span>
                            <span className="font-bold text-emerald-800 shrink-0">
                              {formatConceptLabel(rating)}
                            </span>
                          </div>
                          {notes && (
                            <p className="text-[11px] text-slate-700 mt-1">
                              <strong>Obs:</strong> {notes}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="border border-rose-300 bg-rose-50/40 rounded-xl overflow-hidden">
                  <div className="bg-rose-800 text-white px-3.5 py-2 flex items-center justify-between text-xs font-bold">
                    <span>Atenção / Dificuldade (Ruim / Regular)</span>
                    <span className="font-mono tabular-nums">{badStudents.length}</span>
                  </div>
                  {badStudents.length === 0 ? (
                    <div className="p-4 text-xs text-rose-900/70 italic text-center">
                      Nenhum estudante classificado nesta coluna.
                    </div>
                  ) : (
                    <div className="divide-y divide-rose-200/70">
                      {badStudents.map(({ student, rating, notes }) => (
                        <div key={student.id} className="print-avoid-break p-3 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-slate-900">
                              {student.rollNumber ? `${student.rollNumber}. ` : ''}
                              {student.name}
                            </span>
                            <span className="font-bold text-rose-800 shrink-0">
                              {formatConceptLabel(rating)}
                            </span>
                          </div>
                          {notes && (
                            <p className="text-[11px] text-slate-700 mt-1">
                              <strong>Obs:</strong> {notes}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {transferredStudents.length > 0 && (
                <div className="print-avoid-break p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-600">
                  <strong>Estudantes Transferidos (sem avaliação conceitual):</strong>{' '}
                  {transferredStudents
                    .map((s) => `${s.rollNumber ? `${s.rollNumber}. ` : ''}${s.name}`)
                    .join(', ')}
                  .
                </div>
              )}
            </div>
          )}

          {/* Official Signature Lines */}
          <div className="print-avoid-break pt-10 border-t border-slate-300 grid grid-cols-1 sm:grid-cols-3 gap-8 text-center text-xs">
            <div>
              <div className="border-b border-slate-500 pb-1.5 font-semibold text-slate-900">
                {report.teacherName}
              </div>
              <p className="text-[11px] text-slate-500 mt-1.5">Professor(a)</p>
            </div>
            <div>
              <div className="border-b border-slate-500 pb-1.5 font-semibold text-slate-900">
                {report.pedagogaSignature?.signed
                  ? 'Coordenação Pedagógica'
                  : '__________________________'}
              </div>
              <p className="text-[11px] text-slate-500 mt-1.5">Equipe Pedagógica</p>
            </div>
            <div>
              <div className="border-b border-slate-500 pb-1.5 font-semibold text-slate-900">
                {report.diretoraSignature?.signed
                  ? 'Direção Escolar (Homologado)'
                  : '__________________________'}
              </div>
              <p className="text-[11px] text-slate-500 mt-1.5">Diretora</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
