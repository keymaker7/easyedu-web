import { describe, it, expect } from 'vitest'
import { buildSample, buildEmpty } from '@/lib/sample'
import { countSchoolDays } from '@/core/school-days'
import { calcDiffRow } from '@/core/hour-diff'
import { splitByTerm } from '@/core/term-split'
import { subjectsForGrade } from '@/core/subjects'

describe('buildSample', () => {
  const s = buildSample()

  it('네 항목이 모두 채워진다', () => {
    expect(s.setting).not.toBeNull()
    expect(s.calendar).not.toBeNull()
    expect(s.hours).not.toBeNull()
    expect(s.textbook).not.toBeNull()
  })

  it('6학년으로 맞춰져 있다', () => {
    expect(s.setting?.grade).toBe(6)
    expect(s.hours?.grade).toBe(6)
    expect(s.textbook?.grade).toBe(6)
  })

  it('시간배당이 6학년 과목 전체를 덮는다', () => {
    const expected = subjectsForGrade(6).map((x) => x.code).sort()
    expect(s.hours!.rows.map((r) => r.subjectCode).sort()).toEqual(expected)
  })

  it('주말은 학사일정에 넣지 않는다', () => {
    for (const d of s.calendar!.days) {
      const dow = new Date(`${d.date}T00:00:00Z`).getUTCDay()
      expect(dow).not.toBe(0)
      expect(dow).not.toBe(6)
    }
  })

  it('날짜가 중복되지 않는다', () => {
    const dates = s.calendar!.days.map((d) => d.date)
    expect(new Set(dates).size).toBe(dates.length)
  })

  it('학기 기간 안의 날짜만 담는다', () => {
    const [t1, t2] = s.calendar!.terms
    for (const d of s.calendar!.days) {
      const inT1 = d.date >= t1.startDate && d.date <= t1.endDate
      const inT2 = d.date >= t2.startDate && d.date <= t2.endDate
      expect(inT1 || inT2).toBe(true)
    }
  })

  it('공휴일·휴업일이 실제로 들어 있다', () => {
    const labels = s.calendar!.days.filter((d) => d.kind !== 'class').map((d) => d.label)
    expect(labels).toContain('어린이날')
    expect(labels).toContain('학교장재량휴업일')
    expect(labels).toContain('지방선거일')
  })

  it('학기별 수업일수가 초등 기준(85~105일)에 든다', () => {
    const [t1, t2] = s.calendar!.terms
    const d1 = countSchoolDays(s.calendar!.days, t1.startDate, t1.endDate)
    const d2 = countSchoolDays(s.calendar!.days, t2.startDate, t2.endDate)
    expect(d1).toBeGreaterThanOrEqual(85)
    expect(d1).toBeLessThanOrEqual(105)
    expect(d2).toBeGreaterThanOrEqual(85)
    expect(d2).toBeLessThanOrEqual(105)
  })

  it('증감 합계가 -32시간, -3%로 나온다', () => {
    const { total } = calcDiffRow(
      s.hours!.rows.map((r) => ({
        subject: r.subjectCode,
        standard: r.standardHours,
        planned: r.plannedHours,
      })),
    )
    expect(total.standard).toBe(1088)
    expect(total.planned).toBe(1056)
    expect(total.diff).toBe(-32)
    expect(total.rate).toBe(-3)
  })

  it('창체만 학기 시수를 수동 조정한 상태다', () => {
    const manual = s.hours!.rows.filter((r) => r.term1Hours !== null)
    expect(manual.map((r) => r.subjectCode)).toEqual(['cre'])
    expect(manual[0].term1Hours).toBe(48)
  })

  it('수동 조정값이 자동계산과 실제로 다르다', () => {
    const [t1, t2] = s.calendar!.terms
    const days1 = countSchoolDays(s.calendar!.days, t1.startDate, t1.endDate)
    const days2 = countSchoolDays(s.calendar!.days, t2.startDate, t2.endDate)
    const cre = s.hours!.rows.find((r) => r.subjectCode === 'cre')!
    const auto = splitByTerm(cre.plannedHours, { days1, days2 }).term1
    // 같으면 화면에서 수동 조정 표시(빨간 글씨)가 안 보여 예시 구실을 못 한다
    expect(cre.term1Hours).not.toBe(auto)
  })

  it('교과서는 검인정 과목에만 붙는다', () => {
    expect(s.textbook!.rows.map((r) => r.subjectCode)).not.toContain('kor')
    expect(s.textbook!.rows.every((r) => r.publisher.length > 0)).toBe(true)
  })

  it('호출할 때마다 같은 결과다', () => {
    expect(buildSample()).toEqual(buildSample())
  })
})

describe('buildEmpty', () => {
  it('전부 null이다', () => {
    expect(buildEmpty(2026)).toEqual({
      year: 2026, setting: null, calendar: null, hours: null, textbook: null,
    })
  })
})
