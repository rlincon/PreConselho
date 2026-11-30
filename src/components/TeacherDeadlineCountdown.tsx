import { useEffect, useState } from 'react';
import { AlertCircle, CalendarClock, Clock } from 'lucide-react';
import type { EventDeadlineMap, PreCouncilReport } from '../types';
import {
  formatDeadlineDate,
  getDeadlineCountdown,
  normalizeEventLabel,
} from '../data/constants';

interface TeacherDeadlineCountdownProps {
  pendingReports: PreCouncilReport[];
  eventDeadlines: EventDeadlineMap;
}

const pad2 = (n: number) => String(n).padStart(2, '0');

export function TeacherDeadlineCountdown({
  pendingReports,
  eventDeadlines,
}: TeacherDeadlineCountdownProps) {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const pendingByEvent = new Map<string, number>();
  pendingReports.forEach((r) => {
    if (r.status !== 'pendente' && r.status !== 'rascunho') return;
    const ev = normalizeEventLabel(r.trimester);
    if (!eventDeadlines[ev]) return;
    pendingByEvent.set(ev, (pendingByEvent.get(ev) || 0) + 1);
  });

  const activeDeadlines = Array.from(pendingByEvent.entries())
    .map(([eventLabel, pendingCount]) => ({
      eventLabel,
      pendingCount,
      deadlineIso: eventDeadlines[eventLabel],
      targetMs: new Date(eventDeadlines[eventLabel]).getTime(),
    }))
    .filter((item) => !Number.isNaN(item.targetMs))
    .sort((a, b) => a.targetMs - b.targetMs);

  const hasDeadlines = activeDeadlines.length > 0;

  useEffect(() => {
    if (!hasDeadlines) return;
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [hasDeadlines]);

  if (!hasDeadlines) return null;

  return (
    <section
      aria-label="Prazos de Entrega das Fichas Pendentes"
      className="space-y-3"
    >
      {activeDeadlines.map(({ eventLabel, pendingCount, deadlineIso }) => {
        const countdown = getDeadlineCountdown(deadlineIso, nowMs);
        if (!countdown) return null;

        const isExpired = countdown.urgency === 'expired';
        const isUrgent = countdown.urgency === 'urgent';
        const isWarning = countdown.urgency === 'warning';

        const containerTone =
          isExpired || isUrgent
            ? 'border-red-300 border-l-red-800 bg-red-50/45'
            : isWarning
            ? 'border-amber-300 border-l-amber-600 bg-amber-50/45'
            : 'border-slate-200 border-l-[#0F2A22] bg-white';

        const iconTone =
          isExpired || isUrgent
            ? 'bg-red-100 text-red-800'
            : isWarning
            ? 'bg-amber-100 text-amber-800'
            : 'bg-[#0F2A22]/10 text-[#0F2A22]';

        const digitTone =
          isExpired || isUrgent
            ? 'bg-red-800 text-white'
            : isWarning
            ? 'bg-amber-700 text-white'
            : 'bg-[#0F2A22] text-white';

        return (
          <div
            key={eventLabel}
            className={`rounded-xl border border-l-4 px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-2xs ${containerTone}`}
          >
            <div className="flex items-start gap-3 min-w-0">
              <span className={`p-2 rounded-lg shrink-0 mt-0.5 ${iconTone}`}>
                {isExpired ? (
                  <AlertCircle className="w-4 h-4" />
                ) : (
                  <CalendarClock className="w-4 h-4" />
                )}
              </span>
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  {isExpired ? 'Prazo de Entrega Encerrado' : 'Prazo de Entrega · Fichas Pendentes'}
                </p>
                <h2 className="font-serif text-base font-bold text-slate-900 mt-0.5">
                  {eventLabel}
                </h2>
                <p className="text-xs text-slate-600 mt-0.5 tabular-nums">
                  <strong className="text-slate-900">
                    {pendingCount} {pendingCount === 1 ? 'ficha pendente' : 'fichas pendentes'}
                  </strong>{' '}
                  · Data limite:{' '}
                  <strong className={isExpired ? 'text-red-800' : 'text-slate-900'}>
                    {formatDeadlineDate(deadlineIso)}
                  </strong>
                </p>
              </div>
            </div>

            {isExpired ? (
              <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-lg bg-red-800 text-white text-xs font-semibold shrink-0 self-start md:self-center tabular-nums">
                <Clock className="w-4 h-4 shrink-0" />
                <span>
                  Prazo encerrado há{' '}
                  {countdown.days > 0
                    ? `${countdown.days}d ${pad2(countdown.hours)}h`
                    : `${pad2(countdown.hours)}h ${pad2(countdown.minutes)}m`}
                </span>
              </div>
            ) : (
              <div
                className="flex items-center gap-2 shrink-0 self-start md:self-center"
                aria-label={`Faltam ${countdown.days} dias, ${countdown.hours} horas, ${countdown.minutes} minutos e ${countdown.seconds} segundos`}
              >
                {[
                  { value: String(countdown.days).padStart(2, '0'), label: 'DIAS' },
                  { value: pad2(countdown.hours), label: 'HORAS' },
                  { value: pad2(countdown.minutes), label: 'MIN' },
                  { value: pad2(countdown.seconds), label: 'SEG' },
                ].map((unit) => (
                  <div
                    key={unit.label}
                    className={`min-w-[54px] px-2.5 py-2 rounded-lg text-center ${digitTone}`}
                  >
                    <p className="font-mono text-base font-bold leading-none tabular-nums">
                      {unit.value}
                    </p>
                    <p className="text-[9px] font-semibold tracking-wider opacity-80 mt-1">
                      {unit.label}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </section>
  );
}

interface ReportCardDeadlineLineProps {
  deadlineIso?: string;
}

export function ReportCardDeadlineLine({ deadlineIso }: ReportCardDeadlineLineProps) {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!deadlineIso) return;
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [deadlineIso]);

  if (!deadlineIso) return null;
  const countdown = getDeadlineCountdown(deadlineIso, nowMs);
  if (!countdown) return null;

  const toneClass =
    countdown.urgency === 'expired' || countdown.urgency === 'urgent'
      ? 'text-red-800 bg-red-50 border-red-200'
      : countdown.urgency === 'warning'
      ? 'text-amber-900 bg-amber-50 border-amber-200'
      : 'text-slate-700 bg-slate-50 border-slate-200';

  const summary = countdown.expired
    ? `Prazo encerrado (${formatDeadlineDate(deadlineIso)})`
    : countdown.days > 0
    ? `Faltam ${countdown.days}d ${pad2(countdown.hours)}h ${pad2(countdown.minutes)}m · Limite ${formatDeadlineDate(deadlineIso)}`
    : `Faltam ${pad2(countdown.hours)}h ${pad2(countdown.minutes)}m · Limite ${formatDeadlineDate(deadlineIso)}`;

  return (
    <div
      className={`mt-3 px-3 py-1.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1.5 tabular-nums ${toneClass}`}
    >
      <Clock className="w-3.5 h-3.5 shrink-0" />
      <span>{summary}</span>
    </div>
  );
}
