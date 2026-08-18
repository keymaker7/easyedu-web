import { describe, it, expect } from 'vitest'
import { toWeeklyHours, STANDARD_WEEKS } from '@/core/weekly-hours'

describe('toWeeklyHours', () => {
  it('기준 주수는 34주다', () => {
    expect(STANDARD_WEEKS).toBe(34)
  })

  it('나누어떨어지면 그대로다', () => {
    expect(toWeeklyHours(102)).toBe(3)
    expect(toWeeklyHours(68)).toBe(2)
    expect(toWeeklyHours(34)).toBe(1)
  })

  it('반올림한다', () => {
    // 196/34 = 5.76 -> 6
    expect(toWeeklyHours(196)).toBe(6)
    // 132/34 = 3.88 -> 4
    expect(toWeeklyHours(132)).toBe(4)
    // 98/34 = 2.88 -> 3
    expect(toWeeklyHours(98)).toBe(3)
    // 32/34 = 0.94 -> 1
    expect(toWeeklyHours(32)).toBe(1)
  })

  it('0이면 0이다', () => {
    expect(toWeeklyHours(0)).toBe(0)
  })

  it('2026학년도 6학년 기본시간표의 주당시간을 재현한다', () => {
    // 시간배당 편성시수 -> 기본시간표 하단 집계행
    const planned = [196, 98, 32, 132, 102, 64, 102, 68, 68, 102]
    expect(planned.map((h) => toWeeklyHours(h))).toEqual([6, 3, 1, 4, 3, 2, 3, 2, 2, 3])
    // 원본 기본시간표 화면의 주당시간 합계는 29시간이다
    expect(planned.map((h) => toWeeklyHours(h)).reduce((a, b) => a + b, 0)).toBe(29)
  })

  it('주수를 바꿀 수 있다', () => {
    expect(toWeeklyHours(190, 38)).toBe(5)
  })
})
