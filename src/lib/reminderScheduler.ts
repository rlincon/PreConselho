import type { ReminderSchedule } from '../types';

export const WEEKDAY_LABELS = [
  'Domingo',
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado',
] as const;

export function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseTimeOfDay(timeOfDay: string): { hours: number; minutes: number } {
  const [rawH, rawM] = String(timeOfDay || '08:00').split(':');
  const hours = Math.min(23, Math.max(0, Number.parseInt(rawH || '8', 10) || 0));
  const minutes = Math.min(59, Math.max(0, Number.parseInt(rawM || '0', 10) || 0));
  return { hours, minutes };
}

export function isDeadlinePassed(deadlineIso?: string, now: Date = new Date()): boolean {
  if (!deadlineIso) return false;
  const deadlineMs = new Date(deadlineIso).getTime();
  if (Number.isNaN(deadlineMs)) return false;
  return now.getTime() > deadlineMs;
}

export function isScheduleDueNow(
  schedule: ReminderSchedule,
  deadlineIso?: string,
  now: Date = new Date()
): boolean {
  if (!schedule.active) return false;
  if (isDeadlinePassed(deadlineIso, now)) return false;

  const todayKey = getLocalDateKey(now);
  if (schedule.lastRunKey === todayKey) return false;

  if (schedule.recurrence === 'weekly') {
    const targetDay = typeof schedule.dayOfWeek === 'number' ? schedule.dayOfWeek : 1;
    if (now.getDay() !== targetDay) return false;
  }

  const { hours, minutes } = parseTimeOfDay(schedule.timeOfDay);
  const currentTotalMinutes = now.getHours() * 60 + now.getMinutes();
  const scheduledTotalMinutes = hours * 60 + minutes;

  return currentTotalMinutes >= scheduledTotalMinutes;
}

export function computeNextRunDate(
  schedule: ReminderSchedule,
  deadlineIso?: string,
  now: Date = new Date()
): Date | null {
  if (!schedule.active) return null;
  if (isDeadlinePassed(deadlineIso, now)) return null;

  const { hours, minutes } = parseTimeOfDay(schedule.timeOfDay);
  const todayKey = getLocalDateKey(now);
  const deadlineMs = deadlineIso ? new Date(deadlineIso).getTime() : null;

  for (let offset = 0; offset <= 14; offset += 1) {
    const candidate = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + offset,
      hours,
      minutes,
      0,
      0
    );

    if (schedule.recurrence === 'weekly') {
      const targetDay = typeof schedule.dayOfWeek === 'number' ? schedule.dayOfWeek : 1;
      if (candidate.getDay() !== targetDay) continue;
    }

    if (offset === 0) {
      if (schedule.lastRunKey === todayKey) continue;
      if (candidate.getTime() < now.getTime()) {
        // Still eligible today if it hasn't run today; return now as immediate next run
        if (deadlineMs !== null && !Number.isNaN(deadlineMs) && now.getTime() > deadlineMs) {
          return null;
        }
        return now;
      }
    }

    if (deadlineMs !== null && !Number.isNaN(deadlineMs) && candidate.getTime() > deadlineMs) {
      return null;
    }

    return candidate;
  }

  return null;
}

export function formatScheduleCadence(schedule: ReminderSchedule): string {
  const time = schedule.timeOfDay || '08:00';
  if (schedule.recurrence === 'weekly') {
    const dayIdx = typeof schedule.dayOfWeek === 'number' ? schedule.dayOfWeek : 1;
    const dayName = WEEKDAY_LABELS[dayIdx] || 'Segunda-feira';
    return `Semanal · ${dayName} às ${time}`;
  }
  return `Diário · Todos os dias às ${time}`;
}

export function formatShortDateTime(date: Date | null): string {
  if (!date) return '—';
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatMeetingDatePtBr(ymd?: string): string {
  if (!ymd) return '';
  const parts = String(ymd).split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return ymd;
  const localDate = new Date(parts[0], parts[1] - 1, parts[2]);
  if (Number.isNaN(localDate.getTime())) return ymd;
  const formatted = new Intl.DateTimeFormat('pt-BR', {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(localDate);
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}
