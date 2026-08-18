import { describe, it, expect } from 'vitest'
import { countSchoolDays, type CalendarDay } from '@/core/school-days'

describe('countSchoolDays', () => {
  it('평일만 있으면 전부 수업일이다', () => {
    const days: CalendarDay[] = [
      { date: '2026-03-02', kind: 'class' },
      { date: '2026-03-03', kind: 'class' },
      { date: '2026-03-04', kind: 'class' },
    ]
    expect(countSchoolDays(days, '2026-03-01', '2026-03-31')).toBe(3)
  })

  it('공휴일과 휴업일은 세지 않는다', () => {
    const days: CalendarDay[] = [
      { date: '2026-03-02', kind: 'class' },
      { date: '2026-03-03', kind: 'holiday', label: '삼일절' },
      { date: '2026-05-04', kind: 'closed', label: '학교장재량휴업일' },
      { date: '2026-03-04', kind: 'class' },
    ]
    expect(countSchoolDays(days, '2026-03-01', '2026-05-31')).toBe(2)
  })

  it('방학은 세지 않는다', () => {
    const days: CalendarDay[] = [
      { date: '2026-07-24', kind: 'class' },
      { date: '2026-07-27', kind: 'vacation' },
    ]
    expect(countSchoolDays(days, '2026-07-01', '2026-07-31')).toBe(1)
  })

  it('기간 밖의 날짜는 세지 않는다', () => {
    const days: CalendarDay[] = [
      { date: '2026-02-28', kind: 'class' },
      { date: '2026-03-02', kind: 'class' },
      { date: '2026-09-01', kind: 'class' },
    ]
    expect(countSchoolDays(days, '2026-03-01', '2026-07-24')).toBe(1)
  })

  it('경계일은 포함한다', () => {
    const days: CalendarDay[] = [
      { date: '2026-03-01', kind: 'class' },
      { date: '2026-07-24', kind: 'class' },
    ]
    expect(countSchoolDays(days, '2026-03-01', '2026-07-24')).toBe(2)
  })

  it('빈 배열이면 0이다', () => {
    expect(countSchoolDays([], '2026-03-01', '2026-07-24')).toBe(0)
  })
})
