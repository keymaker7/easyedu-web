import { describe, it, expect } from 'vitest'
import {
  splitByTerm,
  applyOverrides,
  type SplitInput,
  type SubjectTermHours,
} from '@/core/term-split'

describe('splitByTerm', () => {
  const input: SplitInput = { days1: 98, days2: 92 }

  it('수업일수 비례로 나눈다', () => {
    // 196 * 98/190 = 101.09 -> 101
    expect(splitByTerm(196, input)).toEqual({ term1: 101, term2: 95 })
  })

  it('반올림한다', () => {
    // 32 * 98/190 = 16.50 -> 17
    expect(splitByTerm(32, input)).toEqual({ term1: 17, term2: 15 })
    // 132 * 98/190 = 68.08 -> 68
    expect(splitByTerm(132, input)).toEqual({ term1: 68, term2: 64 })
  })

  it('합계가 항상 원본과 같다', () => {
    for (const total of [0, 1, 7, 33, 68, 102, 196, 1056]) {
      const { term1, term2 } = splitByTerm(total, input)
      expect(term1 + term2).toBe(total)
    }
  })

  it('0이면 둘 다 0이다', () => {
    expect(splitByTerm(0, input)).toEqual({ term1: 0, term2: 0 })
  })

  it('수업일수 합이 0이면 전부 1학기에 넣는다', () => {
    expect(splitByTerm(100, { days1: 0, days2: 0 })).toEqual({
      term1: 100,
      term2: 0,
    })
  })

  it('2026학년도 6학년 자동계산 결과를 재현한다', () => {
    const planned = [196, 98, 32, 132, 102, 64, 102, 68, 68, 102, 92]
    const term1 = planned.map((p) => splitByTerm(p, input).term1)
    // 창체(마지막)를 뺀 나머지는 원본 화면과 일치한다
    expect(term1.slice(0, 10)).toEqual([101, 51, 17, 68, 53, 33, 53, 35, 35, 53])
    // 창체는 자동계산이 47이고, 원본 화면은 48로 수동 조정되어 있다
    expect(term1[10]).toBe(47)
  })
})

describe('applyOverrides', () => {
  it('수동 조정값이 자동계산을 덮어쓴다', () => {
    const auto: SubjectTermHours[] = [
      { subject: '창체', term1: 47, term2: 45 },
      { subject: '국어', term1: 101, term2: 95 },
    ]
    expect(applyOverrides(auto, { 창체: 48 })).toEqual([
      { subject: '창체', term1: 48, term2: 44 },
      { subject: '국어', term1: 101, term2: 95 },
    ])
  })

  it('조정값이 없으면 그대로 둔다', () => {
    const auto: SubjectTermHours[] = [{ subject: '국어', term1: 101, term2: 95 }]
    expect(applyOverrides(auto, {})).toEqual(auto)
  })

  it('조정 후에도 학기 합계는 연간 시수와 같다', () => {
    const auto: SubjectTermHours[] = [{ subject: '창체', term1: 47, term2: 45 }]
    const result = applyOverrides(auto, { 창체: 48 })
    expect(result[0].term1 + result[0].term2).toBe(92)
  })
})
