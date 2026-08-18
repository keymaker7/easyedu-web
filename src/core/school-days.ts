export type DayKind = 'class' | 'holiday' | 'closed' | 'vacation'

export interface CalendarDay {
  /** ISO 날짜 (YYYY-MM-DD) */
  date: string
  kind: DayKind
  label?: string
}

/**
 * 기간 내 수업일수를 센다.
 * from/to는 경계 포함. 날짜가 ISO 문자열이라 사전순 비교가 곧 시간순 비교다.
 */
export function countSchoolDays(
  days: CalendarDay[],
  from: string,
  to: string,
): number {
  return days.filter(
    (d) => d.kind === 'class' && d.date >= from && d.date <= to,
  ).length
}
