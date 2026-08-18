import type { DayKind } from '@/core/school-days'

/** 학교·학년반. `2026/setting.json` */
export interface SettingData {
  schoolName: string
  region: string
  grade: number
  classNo: number
  teacherName: string
}

/** 학사일정. `2026/calendar.json` */
export interface CalendarData {
  terms: {
    semester: 1 | 2
    startDate: string
    endDate: string
  }[]
  days: {
    date: string
    kind: DayKind
    label: string
  }[]
}

/** 시간배당. `2026/hours.json` */
export interface HoursData {
  grade: number
  rows: {
    subjectCode: string
    standardHours: number
    plannedHours: number
    /** null이면 자동계산값을 쓴다 */
    term1Hours: number | null
  }[]
}

/** 검인정 교과서. `2026/textbook.json` */
export interface TextbookData {
  grade: number
  rows: {
    subjectCode: string
    publisher: string
  }[]
}

/**
 * 저장 계층 계약.
 * 화면과 계산 로직은 이 인터페이스만 안다. GitHub인지 localStorage인지 모른다.
 */
export interface Store {
  /** 없으면 null. 파싱 실패도 null로 본다 */
  load<T>(path: string): Promise<T | null>
  /** message는 저장 이력에 남는 설명이다 */
  save<T>(path: string, data: T, message: string): Promise<void>
}

export const paths = {
  setting: (year: number) => `${year}/setting.json`,
  calendar: (year: number) => `${year}/calendar.json`,
  hours: (year: number) => `${year}/hours.json`,
  textbook: (year: number) => `${year}/textbook.json`,
}
