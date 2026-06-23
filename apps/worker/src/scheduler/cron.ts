type CronPart = {
  minute: number;
  hour: number;
  dayOfMonth: number;
  month: number;
  dayOfWeek: number;
};

export function isCronDue(expression: string, date: Date, timeZone = 'UTC'): boolean {
  const fields = expression.trim().split(/\s+/);
  if (fields.length !== 5) return false;

  const part = getCronPart(date, timeZone);
  const [minute, hour, dayOfMonth, month, dayOfWeek] = fields;

  return (
    matchesField(minute, part.minute, 0, 59) &&
    matchesField(hour, part.hour, 0, 23) &&
    matchesField(dayOfMonth, part.dayOfMonth, 1, 31) &&
    matchesField(month, part.month, 1, 12) &&
    matchesDayOfWeek(dayOfWeek, part.dayOfWeek)
  );
}

export function truncateToMinute(date: Date): Date {
  const minute = new Date(date);
  minute.setSeconds(0, 0);
  return minute;
}

function getCronPart(date: Date, timeZone: string): CronPart {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    minute: 'numeric',
    hour: 'numeric',
    day: 'numeric',
    month: 'numeric',
    weekday: 'short',
    hourCycle: 'h23',
  }).formatToParts(date);

  const value = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value);
  const weekday = parts.find((part) => part.type === 'weekday')?.value ?? 'Sun';

  return {
    minute: value('minute'),
    hour: value('hour'),
    dayOfMonth: value('day'),
    month: value('month'),
    dayOfWeek: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(weekday),
  };
}

function matchesDayOfWeek(field: string, value: number): boolean {
  return matchesField(field, value, 0, 7) || (value === 0 && matchesField(field, 7, 0, 7));
}

function matchesField(field: string, value: number, min: number, max: number): boolean {
  return field.split(',').some((part) => matchesFieldPart(part, value, min, max));
}

function matchesFieldPart(part: string, value: number, min: number, max: number): boolean {
  const [rangePart, stepPart] = part.split('/');
  const step = stepPart ? Number(stepPart) : 1;
  if (!Number.isInteger(step) || step < 1) return false;

  const range = parseRange(rangePart, min, max);
  if (!range) return false;

  return value >= range.start && value <= range.end && (value - range.start) % step === 0;
}

function parseRange(part: string, min: number, max: number): { start: number; end: number } | null {
  if (part === '*') return { start: min, end: max };

  if (part.includes('-')) {
    const [start, end] = part.split('-').map(Number);
    if (!isInRange(start, min, max) || !isInRange(end, min, max) || start > end) return null;
    return { start, end };
  }

  const exact = Number(part);
  if (!isInRange(exact, min, max)) return null;
  return { start: exact, end: exact };
}

function isInRange(value: number, min: number, max: number): boolean {
  return Number.isInteger(value) && value >= min && value <= max;
}
