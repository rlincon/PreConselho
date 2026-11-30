import { useEffect, useMemo, useState } from 'react';
import { Printer } from 'lucide-react';
import type { PreCouncilReport, SchoolClass, Student, User } from '../types';
import {
  CURRENT_YEAR,
  EVALUATION_DIMENSIONS,
  SCHOOL_NAME,
  collectAllClassNames,
  normalizeEventLabel,
  sameClassGroup,
} from '../data/constants';

interface ClassChartsDashboardProps {
  classes: SchoolClass[];
  teachers?: User[];
  students?: Student[];
  reports: PreCouncilReport[];
}

export function ClassChartsDashboard({
  classes,
  teachers = [],
  students = [],
  reports,
}: ClassChartsDashboardProps) {
  const availableClasses = useMemo(
    () => collectAllClassNames(classes, teachers, reports, students),
    [classes, teachers, reports, students]
  );

  const availableEvents = useMemo(
    () =>
      Array.from(
        new Set([
          `${CURRENT_YEAR} • 1º Trimestre`,
          `${CURRENT_YEAR} • 2º Trimestre`,
          `${CURRENT_YEAR} • 3º Trimestre`,
          ...reports.map((r) => normalizeEventLabel(r.trimester)),
        ])
      ).sort((a, b) => b.localeCompare(a, 'pt-BR')),
    [reports]
  );

  const [selectedClass, setSelectedClass] = useState(availableClasses[0] || '6º Ano A');
  const [selectedEvent, setSelectedEvent] = useState(
    availableEvents[0] || `${CURRENT_YEAR} • 1º Trimestre`
  );

  useEffect(() => {
    if (
      availableClasses.length > 0 &&
      !availableClasses.some((c) => sameClassGroup(c, selectedClass))
    ) {
      setSelectedClass(availableClasses[0]);
    }
  }, [availableClasses, selectedClass]);

  useEffect(() => {
    if (availableEvents.length > 0 && !availableEvents.includes(selectedEvent)) {
      setSelectedEvent(availableEvents[0]);
    }
  }, [availableEvents, selectedEvent]);

  const classReports = reports.filter(
    (r) =>
      sameClassGroup(r.classGroup, selectedClass) &&
      normalizeEventLabel(r.trimester) === selectedEvent &&
      r.dimensionRatings &&
      Object.keys(r.dimensionRatings).length > 0
  );

  const calcPct = (count: number, total: number) =>
    total > 0 ? Math.round((count / total) * 100) : 0;

  const dimensionStats = EVALUATION_DIMENSIONS.map((dim) => {
    const counts = { otimo: 0, bom: 0, regular: 0, ruim: 0 };
    classReports.forEach((rep) => {
      const val = rep.dimensionRatings?.[dim.id];
      if (val && Object.prototype.hasOwnProperty.call(counts, val)) {
        counts[val] += 1;
      }
    });
    const total = counts.otimo + counts.bom + counts.regular + counts.ruim;
    return {
      ...dim,
      counts,
      total,
      pct: {
        otimo: calcPct(counts.otimo, total),
        bom: calcPct(counts.bom, total),
        regular: calcPct(counts.regular, total),
        ruim: calcPct(counts.ruim, total),
      },
    };
  });

  const overallCounts = dimensionStats.reduce(
    (acc, d) => ({
      otimo: acc.otimo + d.counts.otimo,
      bom: acc.bom + d.counts.bom,
      regular: acc.regular + d.counts.regular,
      ruim: acc.ruim + d.counts.ruim,
    }),
    { otimo: 0, bom: 0, regular: 0, ruim: 0 }
  );

  const overallTotal =
    overallCounts.otimo +
    overallCounts.bom +
    overallCounts.regular +
    overallCounts.ruim;

  const overallPct = {
    otimo: calcPct(overallCounts.otimo, overallTotal),
    bom: calcPct(overallCounts.bom, overallTotal),
    regular: calcPct(overallCounts.regular, overallTotal),
    ruim: calcPct(overallCounts.ruim, overallTotal),
  };

  const labelConcept = (v?: string) => {
    if (v === 'otimo') return { text: 'Ótimo', textClass: 'text-emerald-800 font-semibold' };
    if (v === 'bom') return { text: 'Bom', textClass: 'text-blue-800 font-semibold' };
    if (v === 'regular') return { text: 'Regular', textClass: 'text-amber-700 font-semibold' };
    if (v === 'ruim') return { text: 'Ruim', textClass: 'text-rose-700 font-semibold' };
    return { text: '—', textClass: 'text-slate-400' };
  };

  const handlePrint = () => {
    const originalTitle = document.title;
    const clean = (s: string) =>
      String(s || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9_-]+/g, '_');
    document.title = `Grafico_Consolidado_${clean(selectedEvent)}_${clean(selectedClass)}`;
    window.print();
    setTimeout(() => {
      document.title = originalTitle;
    }, 500);
  };

  return (
    <div className="space-y-6">
      {/* Control Bar */}
      <div className="no-print pb-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl font-bold text-slate-900">
            Gráfico Consolidado por Turma
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Análise percentual dos seis critérios pedagógicos reunindo todas as avaliações lançadas pelos docentes.
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Turma</label>
            <select
              value={selectedClass}
              onChange={(e) => setSelectedClass(e.target.value)}
              className="bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm font-semibold text-slate-900 outline-none focus:border-red-800"
            >
              {availableClasses.map((clsName) => (
                <option key={clsName} value={clsName}>
                  {clsName}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Ano Letivo / Evento
            </label>
            <select
              value={selectedEvent}
              onChange={(e) => setSelectedEvent(e.target.value)}
              className="bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm font-semibold text-slate-900 outline-none focus:border-red-800 tabular-nums"
            >
              {availableEvents.map((ev) => (
                <option key={ev} value={ev}>
                  {ev}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-2 px-4 py-2 bg-red-800 hover:bg-red-900 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            <span>Imprimir / PDF</span>
          </button>
        </div>
      </div>

      {/* Printable Chart Content */}
      <div id="printable-chart-sheet" className="space-y-6">
        <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-5">
          <div className="border-b border-slate-200 pb-4">
            <p className="text-xs font-semibold text-red-800">{SCHOOL_NAME}</p>
            <h3 className="font-serif text-xl font-bold text-slate-900 mt-1">
              Síntese da Turma: {selectedClass} · {selectedEvent}
            </h3>
            <p className="text-xs text-slate-500 mt-1 tabular-nums">
              {classReports.length}{' '}
              {classReports.length === 1
                ? 'ficha docente considerada'
                : 'fichas docentes consideradas'}
            </p>
          </div>

          {classReports.length === 0 ? (
            <div className="p-6 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-600">
              Nenhuma ficha com avaliação conceitual da turma foi preenchida ainda para{' '}
              <strong className="text-slate-900">{selectedClass}</strong> no evento{' '}
              <strong className="text-slate-900">{selectedEvent}</strong>.
            </div>
          ) : (
            <>
              <div className="text-xs text-slate-600 leading-relaxed">
                <span className="font-semibold text-slate-800">Docentes incluídos: </span>
                {classReports.map((r, i) => (
                  <span key={r.id}>
                    {i > 0 && ' · '}
                    {r.teacherName} ({r.component})
                  </span>
                ))}
              </div>

              {/* 4-column KPI strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <p className="text-xs font-semibold text-emerald-800">Ótimo</p>
                  <p className="font-mono text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                    {overallPct.otimo}%
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                    {overallCounts.otimo} de {overallTotal} registros
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <p className="text-xs font-semibold text-blue-800">Bom</p>
                  <p className="font-mono text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                    {overallPct.bom}%
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                    {overallCounts.bom} de {overallTotal} registros
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <p className="text-xs font-semibold text-amber-700">Regular</p>
                  <p className="font-mono text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                    {overallPct.regular}%
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                    {overallCounts.regular} de {overallTotal} registros
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <p className="text-xs font-semibold text-rose-700">Ruim</p>
                  <p className="font-mono text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                    {overallPct.ruim}%
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                    {overallCounts.ruim} de {overallTotal} registros
                  </p>
                </div>
              </div>
            </>
          )}
        </div>

        {overallTotal > 0 && (
          <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <h3 className="font-serif text-base font-bold text-slate-900">
                Percentual por Critério Pedagógico (6 Dimensões)
              </h3>
              <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-slate-700">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-emerald-700" />
                  Ótimo
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-blue-700" />
                  Bom
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-amber-500" />
                  Regular
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-rose-700" />
                  Ruim
                </span>
              </div>
            </div>

            <div className="divide-y divide-slate-100">
              {dimensionStats.map((dim, idx) => (
                <div key={dim.id} className="py-4 first:pt-1 last:pb-1 space-y-2.5">
                  <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1.5">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        <span className="font-mono text-xs text-slate-400 mr-1.5 tabular-nums">
                          0{idx + 1}.
                        </span>
                        {dim.name}
                      </p>
                      <p className="text-xs text-slate-500">{dim.description}</p>
                    </div>
                    <div className="text-xs text-slate-600 font-mono tabular-nums shrink-0">
                      Ótimo {dim.pct.otimo}% · Bom {dim.pct.bom}% · Regular {dim.pct.regular}% · Ruim {dim.pct.ruim}%
                    </div>
                  </div>

                  <div className="w-full h-6 bg-slate-100 rounded-md overflow-hidden flex text-[11px] font-semibold text-white tabular-nums">
                    {dim.pct.otimo > 0 && (
                      <div
                        style={{ width: `${dim.pct.otimo}%` }}
                        className="bg-emerald-700 flex items-center justify-center transition-all"
                        title={`Ótimo: ${dim.pct.otimo}%`}
                      >
                        {dim.pct.otimo >= 10 ? `${dim.pct.otimo}%` : ''}
                      </div>
                    )}
                    {dim.pct.bom > 0 && (
                      <div
                        style={{ width: `${dim.pct.bom}%` }}
                        className="bg-blue-700 flex items-center justify-center transition-all"
                        title={`Bom: ${dim.pct.bom}%`}
                      >
                        {dim.pct.bom >= 10 ? `${dim.pct.bom}%` : ''}
                      </div>
                    )}
                    {dim.pct.regular > 0 && (
                      <div
                        style={{ width: `${dim.pct.regular}%` }}
                        className="bg-amber-500 flex items-center justify-center transition-all"
                        title={`Regular: ${dim.pct.regular}%`}
                      >
                        {dim.pct.regular >= 10 ? `${dim.pct.regular}%` : ''}
                      </div>
                    )}
                    {dim.pct.ruim > 0 && (
                      <div
                        style={{ width: `${dim.pct.ruim}%` }}
                        className="bg-rose-700 flex items-center justify-center transition-all"
                        title={`Ruim: ${dim.pct.ruim}%`}
                      >
                        {dim.pct.ruim >= 10 ? `${dim.pct.ruim}%` : ''}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {classReports.length > 0 && (
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 bg-slate-50/80 border-b border-slate-200">
              <h3 className="font-serif text-base font-bold text-slate-900">
                Detalhamento por Professor e Disciplina
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 bg-slate-50/40">
                    <th className="py-3 px-5 font-semibold">Professor(a) / Disciplina</th>
                    {EVALUATION_DIMENSIONS.map((d, i) => (
                      <th key={d.id} className="py-3 px-3 text-center font-semibold" title={d.name}>
                        {i + 1}. {d.name.split(' ')[0]}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {classReports.map((rep) => (
                    <tr key={rep.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-5">
                        <p className="font-semibold text-slate-900 text-sm">{rep.teacherName}</p>
                        <p className="text-xs text-slate-500">{rep.component}</p>
                      </td>
                      {EVALUATION_DIMENSIONS.map((d) => {
                        const info = labelConcept(rep.dimensionRatings?.[d.id]);
                        return (
                          <td key={d.id} className="py-3 px-3 text-center">
                            <span className={info.textClass}>{info.text}</span>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
