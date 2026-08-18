export type SubjectKind = '교과' | '창체' | '학교자율'

export interface Subject {
  code: string
  name: string
  /** 연간시간표 셀에 쓰는 1글자 약칭 (원본 화면 기준) */
  short: string
  kind: SubjectKind
  gradeFrom: number
  gradeTo: number
}

export const SUBJECTS: Subject[] = [
  { code: 'kor',  name: '국어',           short: '국', kind: '교과',     gradeFrom: 1, gradeTo: 6 },
  { code: 'soc',  name: '사회',           short: '사', kind: '교과',     gradeFrom: 3, gradeTo: 6 },
  { code: 'mor',  name: '도덕',           short: '도', kind: '교과',     gradeFrom: 3, gradeTo: 6 },
  { code: 'mat',  name: '수학',           short: '수', kind: '교과',     gradeFrom: 1, gradeTo: 6 },
  { code: 'sci',  name: '과학',           short: '과', kind: '교과',     gradeFrom: 3, gradeTo: 6 },
  { code: 'prac', name: '실과',           short: '실', kind: '교과',     gradeFrom: 5, gradeTo: 6 },
  { code: 'pe',   name: '체육',           short: '체', kind: '교과',     gradeFrom: 3, gradeTo: 6 },
  { code: 'mus',  name: '음악',           short: '음', kind: '교과',     gradeFrom: 3, gradeTo: 6 },
  { code: 'art',  name: '미술',           short: '미', kind: '교과',     gradeFrom: 3, gradeTo: 6 },
  { code: 'eng',  name: '영어',           short: '영', kind: '교과',     gradeFrom: 3, gradeTo: 6 },
  { code: 'bar',  name: '바른생활',       short: '바', kind: '교과',     gradeFrom: 1, gradeTo: 2 },
  { code: 'seul', name: '슬기로운생활',   short: '슬', kind: '교과',     gradeFrom: 1, gradeTo: 2 },
  { code: 'jeul', name: '즐거운생활',     short: '즐', kind: '교과',     gradeFrom: 1, gradeTo: 2 },
  { code: 'cre',  name: '창의적체험활동', short: '창', kind: '창체',     gradeFrom: 1, gradeTo: 6 },
  { code: 'auto', name: '학교자율시간',   short: '자', kind: '학교자율', gradeFrom: 1, gradeTo: 6 },
]

/** 국어·도덕은 국정이라 검인정 선택 대상이 아니다 */
export const CERTIFIED_CODES = [
  'soc', 'mat', 'sci', 'prac', 'pe', 'mus', 'art', 'eng',
]

export function subjectsForGrade(grade: number): Subject[] {
  return SUBJECTS.filter((s) => s.gradeFrom <= grade && grade <= s.gradeTo)
}

export function subjectByCode(code: string): Subject | undefined {
  return SUBJECTS.find((s) => s.code === code)
}
