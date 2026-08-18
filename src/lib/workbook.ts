import type { Sheets } from './backup'

/**
 * 엑셀 라이브러리는 600KB가 넘는다. 앱 첫 로딩에 넣지 않고
 * 실제로 파일을 읽고 쓸 때만 동적으로 가져온다.
 */
async function xlsx() {
  return import('xlsx')
}

/** 시트 묶음을 .xlsx로 만들어 내려받는다 */
export async function downloadWorkbook(sheets: Sheets, filename: string): Promise<void> {
  const XLSX = await xlsx()
  const wb = XLSX.utils.book_new()
  for (const [name, rows] of Object.entries(sheets)) {
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), name)
  }
  XLSX.writeFile(wb, filename)
}

/** 업로드된 파일을 시트 묶음으로 읽는다 (행 배열 형태) */
export async function readWorkbook(file: File): Promise<Sheets> {
  const XLSX = await xlsx()
  const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' })
  const sheets: Sheets = {}
  for (const name of wb.SheetNames) {
    sheets[name] = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[name], { header: 1 })
  }
  return sheets
}

/** 첫 시트를 헤더 기준 객체 배열로 읽는다 (학사일정 반입용) */
export async function readFirstSheetRows(
  file: File,
): Promise<Record<string, unknown>[]> {
  const XLSX = await xlsx()
  const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' })
  const sheet = wb.Sheets[wb.SheetNames[0]]
  if (!sheet) return []
  return XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet)
}
