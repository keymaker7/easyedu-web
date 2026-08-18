import { describe, it, expect } from 'vitest'
import { parseCalendarRows } from '@/lib/excel'

describe('parseCalendarRows', () => {
  it('날짜와 구분을 읽는다', () => {
    expect(
      parseCalendarRows([
        { 날짜: '2026-03-02', 구분: '수업일', 명칭: '' },
        { 날짜: '2026-03-03', 구분: '공휴일', 명칭: '삼일절' },
      ]),
    ).toEqual([
      { date: '2026-03-02', kind: 'class', label: '' },
      { date: '2026-03-03', kind: 'holiday', label: '삼일절' },
    ])
  })

  it('날짜 구분자가 점이어도 읽는다', () => {
    expect(parseCalendarRows([{ 날짜: '2026.03.02', 구분: '수업일' }])[0].date)
      .toBe('2026-03-02')
  })

  it('한 자리 월/일도 0을 채운다', () => {
    expect(parseCalendarRows([{ 날짜: '2026.3.2', 구분: '수업일' }])[0].date)
      .toBe('2026-03-02')
  })

  it('슬래시 구분자도 읽는다', () => {
    expect(parseCalendarRows([{ 날짜: '2026/3/2', 구분: '수업일' }])[0].date)
      .toBe('2026-03-02')
  })

  it('알 수 없는 구분은 휴업일로 본다', () => {
    expect(parseCalendarRows([{ 날짜: '2026-05-04', 구분: '재량휴업' }])[0].kind)
      .toBe('closed')
  })

  it('날짜가 없는 행은 버린다', () => {
    expect(parseCalendarRows([{ 날짜: '', 구분: '수업일' }, { 구분: '수업일' }]))
      .toEqual([])
  })

  it('중복 날짜는 뒤엣것을 남긴다', () => {
    const result = parseCalendarRows([
      { 날짜: '2026-03-02', 구분: '수업일' },
      { 날짜: '2026-03-02', 구분: '공휴일', 명칭: '수정' },
    ])
    expect(result).toHaveLength(1)
    expect(result[0].kind).toBe('holiday')
  })
})
