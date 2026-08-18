export interface AllocationRow {
  subject: string
  /** 국가 교육과정 기준시수 */
  standard: number
  /** 본교 편성시수 */
  planned: number
}

export interface Diff {
  diff: number
  /** 증감비율 (%). 정수로 반올림 */
  rate: number
}

export interface DiffTotal extends Diff {
  standard: number
  planned: number
}

/** 음수도 절대값 기준으로 반올림한다 (-5.5 -> -6). Math.round는 -5로 가므로 직접 처리. */
function roundHalfAway(n: number): number {
  return n < 0 ? -Math.round(-n) : Math.round(n)
}

export function calcDiff(standard: number, planned: number): Diff {
  const diff = planned - standard
  const rate = standard === 0 ? 0 : roundHalfAway((diff / standard) * 100)
  return { diff, rate }
}

/**
 * 제네릭인 이유: 호출부가 subjectCode 같은 필드를 얹은 행을 넘긴다.
 * 반환 타입이 그 필드를 그대로 유지해야 화면에서 key로 쓸 수 있다.
 */
export function calcDiffRow<T extends AllocationRow>(rows: T[]): {
  rows: (T & Diff)[]
  total: DiffTotal
} {
  const withDiff = rows.map((r) => ({
    ...r,
    ...calcDiff(r.standard, r.planned),
  }))

  const standard = rows.reduce((s, r) => s + r.standard, 0)
  const planned = rows.reduce((s, r) => s + r.planned, 0)

  return {
    rows: withDiff,
    total: { standard, planned, ...calcDiff(standard, planned) },
  }
}
