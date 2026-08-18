export interface SplitInput {
  /** 1학기 수업일수 */
  days1: number
  /** 2학기 수업일수 */
  days2: number
}

export interface TermHours {
  term1: number
  term2: number
}

export interface SubjectTermHours extends TermHours {
  subject: string
}

/**
 * 연간 시수를 수업일수 비례로 학기 배분한다.
 * 1학기를 반올림으로 정하고 2학기는 나머지를 받는다 -> 합계가 항상 보존된다.
 */
export function splitByTerm(
  total: number,
  { days1, days2 }: SplitInput,
): TermHours {
  const totalDays = days1 + days2
  if (totalDays === 0) return { term1: total, term2: 0 }

  const term1 = Math.round((total * days1) / totalDays)
  return { term1, term2: total - term1 }
}

/**
 * 자동계산 결과에 수동 조정값을 얹는다.
 * 1학기 값만 지정하고 2학기는 연간 시수에서 뺀 나머지로 재계산한다.
 */
export function applyOverrides(
  rows: SubjectTermHours[],
  overrides: Record<string, number>,
): SubjectTermHours[] {
  return rows.map((r) => {
    const override = overrides[r.subject]
    if (override === undefined) return r
    const total = r.term1 + r.term2
    return { subject: r.subject, term1: override, term2: total - override }
  })
}
