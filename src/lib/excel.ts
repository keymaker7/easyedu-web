import type { DayKind } from '@/core/school-days'

export interface ParsedDay {
  date: string
  kind: DayKind
  label: string
}

const KIND_MAP: Record<string, DayKind> = {
  수업일: 'class',
  공휴일: 'holiday',
  휴업일: 'closed',
  방학: 'vacation',
}

/** `2026.3.2`, `2026-03-02`, `2026/3/2`를 모두 `2026-03-02`로 만든다 */
function normalizeDate(raw: unknown): string | null {
  const s = String(raw ?? '').trim()
  const m = s.match(/^(\d{4})[.\-/](\d{1,2})[.\-/](\d{1,2})$/)
  if (!m) return null
  return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`
}

/**
 * 엑셀 시트를 파싱한다. 헤더는 `날짜`, `구분`, `명칭`을 기대한다.
 * 알 수 없는 구분은 휴업일로 본다 (수업일로 잘못 세는 것보다 안전하다).
 */
export function parseCalendarRows(rows: Record<string, unknown>[]): ParsedDay[] {
  const byDate = new Map<string, ParsedDay>()

  for (const row of rows) {
    const date = normalizeDate(row['날짜'])
    if (!date) continue

    byDate.set(date, {
      date,
      kind: KIND_MAP[String(row['구분'] ?? '').trim()] ?? 'closed',
      label: String(row['명칭'] ?? '').trim(),
    })
  }

  return [...byDate.values()]
}
