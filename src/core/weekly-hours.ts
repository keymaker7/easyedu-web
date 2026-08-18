/**
 * 국가 교육과정의 표준 수업 주수.
 * 실제 수업주수(190일 = 38주)와 다르다. 시수 기준은 34주로 잡고,
 * 남는 주는 행사·평가 등이 흡수한다.
 */
export const STANDARD_WEEKS = 34

/** 연간시수를 주당시수로 환산한다. 기본시간표에 배치할 칸 수가 된다. */
export function toWeeklyHours(annualHours: number, weeks = STANDARD_WEEKS): number {
  if (weeks <= 0) return 0
  return Math.round(annualHours / weeks)
}
