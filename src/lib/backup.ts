import type { DayKind } from '@/core/school-days'
import {
  paths,
  type CalendarData, type HoursData, type SettingData, type Store, type TextbookData,
} from '@/storage/types'

export interface Snapshot {
  year: number
  setting: SettingData | null
  calendar: CalendarData | null
  hours: HoursData | null
  textbook: TextbookData | null
}

export type Sheets = Record<string, unknown[][]>

const S = (v: unknown) => String(v ?? '').trim()
const N = (v: unknown) => Number(v) || 0

export function toSheets(snap: Snapshot): Sheets {
  return {
    설정: [
      ['항목', '값'],
      ['학년도', snap.year],
      ['학교명', snap.setting?.schoolName ?? ''],
      ['지역', snap.setting?.region ?? ''],
      ['학년', snap.setting?.grade ?? ''],
      ['반', snap.setting?.classNo ?? ''],
      ['담임교사', snap.setting?.teacherName ?? ''],
    ],
    학기: [
      ['학기', '시작일', '종료일'],
      ...(snap.calendar?.terms ?? []).map((t) => [t.semester, t.startDate, t.endDate]),
    ],
    학사일정: [
      ['날짜', '구분', '명칭'],
      ...(snap.calendar?.days ?? []).map((d) => [d.date, d.kind, d.label]),
    ],
    시간배당: [
      ['과목코드', '기준시수', '편성시수', '1학기시수'],
      ...(snap.hours?.rows ?? []).map((r) => [
        r.subjectCode, r.standardHours, r.plannedHours, r.term1Hours ?? '',
      ]),
    ],
    교과서: [
      ['과목코드', '출판사'],
      ...(snap.textbook?.rows ?? []).map((r) => [r.subjectCode, r.publisher]),
    ],
  }
}

export function fromSheets(sheets: Sheets): Snapshot {
  const body = (name: string) => (sheets[name] ?? []).slice(1)

  const settingMap = new Map(body('설정').map((r) => [S(r[0]), r[1]]))
  const year = N(settingMap.get('학년도'))
  const grade = N(settingMap.get('학년'))

  const schoolName = S(settingMap.get('학교명'))
  const setting: SettingData | null = schoolName
    ? {
        schoolName,
        region: S(settingMap.get('지역')),
        grade,
        classNo: N(settingMap.get('반')),
        teacherName: S(settingMap.get('담임교사')),
      }
    : null

  const terms = body('학기').map((r) => ({
    semester: N(r[0]) as 1 | 2,
    startDate: S(r[1]),
    endDate: S(r[2]),
  }))
  const days = body('학사일정').map((r) => ({
    date: S(r[0]),
    kind: S(r[1]) as DayKind,
    label: S(r[2]),
  }))
  const calendar: CalendarData | null =
    terms.length > 0 || days.length > 0 ? { terms, days } : null

  const hourRows = body('시간배당').map((r) => ({
    subjectCode: S(r[0]),
    standardHours: N(r[1]),
    plannedHours: N(r[2]),
    // 빈 칸은 "자동계산 사용"(null), 0은 실제로 0시간이다. 둘을 구분한다.
    term1Hours: S(r[3]) === '' ? null : N(r[3]),
  }))
  const hours: HoursData | null =
    hourRows.length > 0 ? { grade, rows: hourRows } : null

  const bookRows = body('교과서').map((r) => ({
    subjectCode: S(r[0]),
    publisher: S(r[1]),
  }))
  const textbook: TextbookData | null =
    bookRows.length > 0 ? { grade, rows: bookRows } : null

  return { year, setting, calendar, hours, textbook }
}

/**
 * 스냅샷을 저장소에 쓴다. null인 항목은 건드리지 않는다.
 * 백업 복원과 예시 넣기가 같은 경로를 쓰도록 한곳에 둔다.
 */
export async function saveSnapshot(
  store: Store,
  snap: Snapshot,
  note: string,
): Promise<string[]> {
  const written: string[] = []
  const year = snap.year

  if (snap.setting) {
    await store.save(paths.setting(year), snap.setting, `${note}: 설정`)
    written.push('설정')
  }
  if (snap.calendar) {
    await store.save(paths.calendar(year), snap.calendar, `${note}: 학사일정`)
    written.push('학사일정')
  }
  if (snap.hours) {
    await store.save(paths.hours(year), snap.hours, `${note}: 시간배당`)
    written.push('시간배당')
  }
  if (snap.textbook) {
    await store.save(paths.textbook(year), snap.textbook, `${note}: 교과서`)
    written.push('교과서')
  }

  return written
}

/** 해당 학년도 자료를 전부 비운다 */
export async function clearYear(store: Store, year: number): Promise<void> {
  await store.save(paths.setting(year), null, `${year} 자료 삭제`)
  await store.save(paths.calendar(year), null, `${year} 자료 삭제`)
  await store.save(paths.hours(year), null, `${year} 자료 삭제`)
  await store.save(paths.textbook(year), null, `${year} 자료 삭제`)
}
