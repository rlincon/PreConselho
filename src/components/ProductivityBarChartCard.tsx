import { TrendingUp } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export interface ClassProductivityPoint {
  className: string;
  completionRate: number;
  submitted: number;
  pending: number;
  total: number;
}

interface ProductivityBarChartCardProps {
  data: ClassProductivityPoint[];
  overallPct: number;
  totalReports: number;
  eventLabel: string;
}

const getBarColor = (pct: number, total: number): string => {
  if (total === 0) return '#CBD5E1';
  if (pct >= 100) return '#0F2A22';
  if (pct >= 70) return '#047857';
  if (pct >= 40) return '#D97706';
  return '#991B1B';
};

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: ClassProductivityPoint }>;
}

function ProductivityTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0].payload;

  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-lg px-3.5 py-2.5 text-xs space-y-1">
      <p className="font-serif font-bold text-slate-900 text-sm">{item.className}</p>
      {item.total === 0 ? (
        <p className="text-slate-500">Nenhuma ficha liberada nesta turma.</p>
      ) : (
        <>
          <p className="font-bold text-[#0F2A22] tabular-nums">
            {item.completionRate}% de fichas enviadas
          </p>
          <p className="text-slate-600 tabular-nums">
            Enviadas / Homologadas: <strong className="text-emerald-800">{item.submitted}</strong>
          </p>
          <p className="text-slate-600 tabular-nums">
            Pendentes / Rascunhos: <strong className="text-amber-800">{item.pending}</strong>
          </p>
          <p className="text-slate-500 tabular-nums pt-0.5 border-t border-slate-100">
            Total liberado: <strong className="text-slate-800">{item.total}</strong>
          </p>
        </>
      )}
    </div>
  );
}

export function ProductivityBarChartCard({
  data,
  overallPct,
  totalReports,
  eventLabel,
}: ProductivityBarChartCardProps) {
  const angleLabels = data.length > 6;

  return (
    <section
      aria-label="Resumo de Produtividade"
      className="bg-white rounded-xl border border-slate-200 overflow-hidden"
    >
      <div className="px-5 py-4 bg-slate-50/80 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <span className="p-1.5 rounded-lg bg-[#0F2A22]/10 text-[#0F2A22] shrink-0 mt-0.5">
            <TrendingUp className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <h3 className="font-serif text-base font-bold text-slate-900 leading-tight">
              Resumo de Produtividade
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Porcentagem de fichas enviadas por turma · {eventLabel}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-600 shrink-0">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-[#0F2A22]" />
            100%
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-emerald-700" />
            70–99%
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-amber-600" />
            40–69%
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-red-800" />
            &lt;40%
          </span>
          {totalReports > 0 && (
            <span className="font-semibold text-slate-900 tabular-nums pl-2 border-l border-slate-300">
              Média geral: {overallPct}%
            </span>
          )}
        </div>
      </div>

      <div className="p-5">
        {data.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-500">
            Cadastre turmas para visualizar o gráfico de produtividade por turma.
          </div>
        ) : (
          <div className="w-full h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data}
                margin={{
                  top: 12,
                  right: 16,
                  left: -12,
                  bottom: angleLabels ? 24 : 8,
                }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                <XAxis
                  dataKey="className"
                  tick={{ fill: '#334155', fontSize: 11, fontWeight: 600 }}
                  axisLine={{ stroke: '#CBD5E1' }}
                  tickLine={false}
                  interval={0}
                  angle={angleLabels ? -25 : 0}
                  textAnchor={angleLabels ? 'end' : 'middle'}
                />
                <YAxis
                  domain={[0, 100]}
                  ticks={[0, 25, 50, 75, 100]}
                  tickFormatter={(value: number) => `${value}%`}
                  tick={{ fill: '#64748B', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(15, 42, 34, 0.05)' }}
                  content={<ProductivityTooltip />}
                />
                {totalReports > 0 && (
                  <ReferenceLine
                    y={overallPct}
                    stroke="#991B1B"
                    strokeDasharray="4 4"
                    strokeOpacity={0.65}
                  />
                )}
                <Bar
                  dataKey="completionRate"
                  name="% Enviadas"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={48}
                >
                  {data.map((entry) => (
                    <Cell
                      key={entry.className}
                      fill={getBarColor(entry.completionRate, entry.total)}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </section>
  );
}
