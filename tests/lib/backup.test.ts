import { describe, it, expect } from 'vitest'
import { toSheets, fromSheets, type Snapshot } from '@/lib/backup'

const SNAPSHOT: Snapshot = {
  year: 2026,
  setting: {
    schoolName: '별빛초등학교',
    region: '샘플',
    grade: 6,
    classNo: 7,
    teacherName: '김지구',
  },
  calendar: {
    terms: [
      { semester: 1, startDate: '2026-03-02', endDate: '2026-07-24' },
      { semester: 2, startDate: '2026-08-19', endDate: '2026-12-31' },
    ],
    days: [
      { date: '2026-03-02', kind: 'class', label: '' },
      { date: '2026-05-05', kind: 'holiday', label: '어린이날' },
    ],
  },
  hours: {
    grade: 6,
    rows: [
      { subjectCode: 'kor', standardHours: 204, plannedHours: 196, term1Hours: null },
      { subjectCode: 'cre', standardHours: 102, plannedHours: 92, term1Hours: 48 },
    ],
  },
  textbook: {
    grade: 6,
    rows: [{ subjectCode: 'sci', publisher: '아이스크림' }],
  },
}

describe('toSheets / fromSheets', () => {
  it('전체를 왕복시킨다', () => {
    expect(fromSheets(toSheets(SNAPSHOT))).toEqual(SNAPSHOT)
  })

  it('시트 이름이 한글이다', () => {
    expect(Object.keys(toSheets(SNAPSHOT)).sort()).toEqual(
      ['교과서', '설정', '시간배당', '학기', '학사일정'].sort(),
    )
  })

  it('첫 행은 헤더다', () => {
    expect(toSheets(SNAPSHOT)['시간배당'][0]).toEqual([
      '과목코드', '기준시수', '편성시수', '1학기시수',
    ])
  })

  it('수동 조정하지 않은 1학기시수는 빈 칸이다', () => {
    const rows = toSheets(SNAPSHOT)['시간배당']
    expect(rows[1]).toEqual(['kor', 204, 196, ''])
    expect(rows[2]).toEqual(['cre', 102, 92, 48])
  })

  it('1학기시수 0은 빈 칸과 구분한다', () => {
    const snap: Snapshot = {
      ...SNAPSHOT,
      hours: {
        grade: 6,
        rows: [{ subjectCode: 'auto', standardHours: 0, plannedHours: 0, term1Hours: 0 }],
      },
    }
    expect(fromSheets(toSheets(snap)).hours?.rows[0].term1Hours).toBe(0)
  })

  it('비어 있는 스냅샷도 왕복시킨다', () => {
    const empty: Snapshot = {
      year: 2026, setting: null, calendar: null, hours: null, textbook: null,
    }
    expect(fromSheets(toSheets(empty))).toEqual(empty)
  })

  it('모르는 시트는 무시한다', () => {
    const sheets = toSheets(SNAPSHOT)
    sheets['알수없는시트'] = [['a'], ['b']]
    expect(fromSheets(sheets)).toEqual(SNAPSHOT)
  })

  it('시트가 통째로 없어도 견딘다', () => {
    expect(fromSheets({})).toEqual({
      year: 0, setting: null, calendar: null, hours: null, textbook: null,
    })
  })
})
