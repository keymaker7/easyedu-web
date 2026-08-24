import type { DayKind } from '@/core/school-days'
import type { Snapshot } from './backup'

/**
 * 학사일정에 표시할 비수업일.
 * 실제 2026학년도 초등 학사일정을 참고한 값이라 학교마다 다를 수 있다.
 * 예시로 쓰고, 실제 사용 시에는 본교 학사일정으로 고쳐야 한다.
 */
const NON_CLASS_DAYS: { date: string; kind: DayKind; label: string }[] = [
  { date: '2026-05-04', kind: 'closed', label: '학교장재량휴업일' },
  { date: '2026-05-05', kind: 'holiday', label: '어린이날' },
  { date: '2026-05-25', kind: 'holiday', label: '대체휴일' },
  { date: '2026-06-03', kind: 'holiday', label: '지방선거일' },
  { date: '2026-06-08', kind: 'holiday', label: '현충일 대체' },
  { date: '2026-10-05', kind: 'closed', label: '학교장재량휴업일' },
  { date: '2026-10-09', kind: 'holiday', label: '한글날' },
  { date: '2026-12-25', kind: 'holiday', label: '성탄절' },
]

/** from~to의 평일을 ISO 날짜로 만든다. UTC 기준이라 시간대에 밀리지 않는다 */
function weekdaysBetween(from: string, to: string): string[] {
  const out: string[] = []
  const cursor = new Date(`${from}T00:00:00Z`)
  const end = new Date(`${to}T00:00:00Z`)
  while (cursor <= end) {
    const dow = cursor.getUTCDay()
    if (dow !== 0 && dow !== 6) out.push(cursor.toISOString().slice(0, 10))
    cursor.setUTCDate(cursor.getUTCDate() + 1)
  }
  return out
}

/** 2022 개정 교육과정 6학년 기준시수와, 감축 편성한 예시 편성시수 */
const HOURS_6: [code: string, standard: number, planned: number][] = [
  ['kor', 204, 196],
  ['soc', 102, 98],
  ['mor', 34, 32],
  ['mat', 136, 132],
  ['sci', 102, 102],
  ['prac', 68, 64],
  ['pe', 102, 102],
  ['mus', 68, 68],
  ['art', 68, 68],
  ['eng', 102, 102],
  ['cre', 102, 92],
  ['auto', 0, 0],
]

const TEXTBOOKS: [code: string, publisher: string][] = [
  ['soc', '아이스크림'],
  ['mat', '아이스크림'],
  ['sci', '아이스크림'],
  ['prac', '천재교육'],
  ['pe', '천재교육'],
  ['mus', '천재교육'],
  ['art', '천재교육'],
  ['eng', '천재교육'],
]

const TERM1 = { start: '2026-03-03', end: '2026-07-24' }
const TERM2 = { start: '2026-08-19', end: '2026-12-31' }

/**
 * 둘러보기용 예시 자료 한 벌.
 * 화면이 어떻게 생겼는지 보려고 매번 손으로 채우는 수고를 없앤다.
 */
export function buildSample(): Snapshot {
  const nonClass = new Map(NON_CLASS_DAYS.map((d) => [d.date, d]))

  const days = [
    ...weekdaysBetween(TERM1.start, TERM1.end),
    ...weekdaysBetween(TERM2.start, TERM2.end),
  ].map((date) => nonClass.get(date) ?? { date, kind: 'class' as DayKind, label: '' })

  return {
    year: 2026,
    setting: {
      schoolName: '별빛초등학교',
      region: '경기',
      grade: 6,
      classNo: 7,
      teacherName: '김지구',
    },
    calendar: {
      terms: [
        { semester: 1, startDate: TERM1.start, endDate: TERM1.end },
        { semester: 2, startDate: TERM2.start, endDate: TERM2.end },
      ],
      days,
    },
    hours: {
      grade: 6,
      rows: HOURS_6.map(([subjectCode, standardHours, plannedHours]) => ({
        subjectCode,
        standardHours,
        plannedHours,
        // 창체만 자동계산을 덮어쓴 상태로 둔다 — 수동 조정이 어떻게 보이는지 보여준다
        term1Hours: subjectCode === 'cre' ? 48 : null,
      })),
    },
    textbook: {
      grade: 6,
      rows: TEXTBOOKS.map(([subjectCode, publisher]) => ({ subjectCode, publisher })),
    },
  }
}

/** 전체 지우기용 빈 스냅샷 */
export function buildEmpty(year: number): Snapshot {
  return { year, setting: null, calendar: null, hours: null, textbook: null }
}
