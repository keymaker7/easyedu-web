/** 학년도는 3월 시작이다. 1~2월은 전년도 학년도로 친다. */
export function currentSchoolYear(now: Date = new Date()): number {
  return now.getMonth() + 1 >= 3 ? now.getFullYear() : now.getFullYear() - 1
}
