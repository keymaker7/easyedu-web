import { describe, it, expect } from 'vitest'
import { calcDiff, calcDiffRow, type AllocationRow } from '@/core/hour-diff'

describe('calcDiff', () => {
  it('편성이 기준보다 적으면 음수다', () => {
    expect(calcDiff(204, 196)).toEqual({ diff: -8, rate: -4 })
  })

  it('편성과 기준이 같으면 0이다', () => {
    expect(calcDiff(102, 102)).toEqual({ diff: 0, rate: 0 })
  })

  it('편성이 기준보다 많으면 양수다', () => {
    expect(calcDiff(100, 110)).toEqual({ diff: 10, rate: 10 })
  })

  it('비율은 반올림한다', () => {
    // -2/34 = -5.88% -> -6
    expect(calcDiff(34, 32)).toEqual({ diff: -2, rate: -6 })
    // -4/136 = -2.94% -> -3
    expect(calcDiff(136, 132)).toEqual({ diff: -4, rate: -3 })
    // -10/102 = -9.80% -> -10
    expect(calcDiff(102, 92)).toEqual({ diff: -10, rate: -10 })
  })

  it('기준이 0이면 비율은 0이다', () => {
    expect(calcDiff(0, 0)).toEqual({ diff: 0, rate: 0 })
    expect(calcDiff(0, 5)).toEqual({ diff: 5, rate: 0 })
  })
})

describe('calcDiffRow', () => {
  it('2026학년도 6학년 시간배당을 재현한다', () => {
    const rows: AllocationRow[] = [
      { subject: '국어', standard: 204, planned: 196 },
      { subject: '사회', standard: 102, planned: 98 },
      { subject: '도덕', standard: 34, planned: 32 },
      { subject: '수학', standard: 136, planned: 132 },
      { subject: '과학', standard: 102, planned: 102 },
      { subject: '실과', standard: 68, planned: 64 },
      { subject: '체육', standard: 102, planned: 102 },
      { subject: '음악', standard: 68, planned: 68 },
      { subject: '미술', standard: 68, planned: 68 },
      { subject: '영어', standard: 102, planned: 102 },
      { subject: '창체', standard: 102, planned: 92 },
    ]

    const result = calcDiffRow(rows)

    expect(result.rows.map((r) => r.diff)).toEqual([
      -8, -4, -2, -4, 0, -4, 0, 0, 0, 0, -10,
    ])
    expect(result.rows.map((r) => r.rate)).toEqual([
      -4, -4, -6, -3, 0, -6, 0, 0, 0, 0, -10,
    ])
    expect(result.total).toEqual({
      standard: 1088,
      planned: 1056,
      diff: -32,
      rate: -3,
    })
  })

  it('호출부가 얹은 필드를 반환값에 유지한다', () => {
    const rows = [{ subject: '국어', standard: 204, planned: 196, subjectCode: 'kor' }]
    expect(calcDiffRow(rows).rows[0].subjectCode).toBe('kor')
  })

  it('빈 배열이면 합계가 0이다', () => {
    expect(calcDiffRow([]).total).toEqual({
      standard: 0,
      planned: 0,
      diff: 0,
      rate: 0,
    })
  })
})
