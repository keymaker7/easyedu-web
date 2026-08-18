import { useEffect, useState } from 'react'
import { useStore } from '@/storage/StoreContext'
import { paths, type SettingData, type TextbookData } from '@/storage/types'
import { CERTIFIED_CODES, subjectsForGrade } from '@/core/subjects'
import { currentSchoolYear } from '@/core/year'
import { Nav } from '@/components/Nav'

/** 초등 검인정 주요 출판사 */
const PUBLISHERS = [
  '아이스크림', '천재교육', '천재교과서', '비상교육', '미래엔',
  '동아출판', '지학사', 'YBM', '대교', '금성출판사', '교학사',
]

interface Row {
  subjectCode: string
  subject: string
  publisher: string
}

export function SetupTextbook() {
  const store = useStore()
  const year = currentSchoolYear()
  const [grade, setGrade] = useState(6)
  const [rows, setRows] = useState<Row[]>([])
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    Promise.all([
      store.load<SettingData>(paths.setting(year)),
      store.load<TextbookData>(paths.textbook(year)),
    ])
      .then(([setting, textbook]) => {
        const g = setting?.grade ?? 6
        setGrade(g)
        const saved = new Map(textbook?.rows.map((r) => [r.subjectCode, r.publisher]) ?? [])
        setRows(
          subjectsForGrade(g)
            .filter((s) => CERTIFIED_CODES.includes(s.code))
            .map((s) => ({
              subjectCode: s.code,
              subject: s.name,
              publisher: saved.get(s.code) ?? '',
            })),
        )
      })
      .catch((err: unknown) => {
        setMessage(err instanceof Error ? err.message : '불러오지 못했습니다')
      })
      .finally(() => setLoading(false))
  }, [store, year])

  async function setPublisher(subjectCode: string, publisher: string) {
    const next = rows.map((r) => (r.subjectCode === subjectCode ? { ...r, publisher } : r))
    setRows(next)
    setBusy(true)
    try {
      const payload: TextbookData = {
        grade,
        rows: next.map((r) => ({ subjectCode: r.subjectCode, publisher: r.publisher })),
      }
      await store.save(paths.textbook(year), payload, `${year} ${grade}학년 교과서 선택`)
      setMessage('저장했습니다.')
    } catch (err) {
      setMessage(err instanceof Error ? err.message : '저장하지 못했습니다')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Nav title="교육과정 관리" />
      <main className="mx-auto max-w-xl p-8">
        <h1 className="mb-1 text-xl font-bold">검인정 교과서 선택</h1>
        <p className="mb-6 text-sm text-gray-500">
          {year}학년도 {grade}학년 · 진도표 자동 채움의 기준이 됩니다.
          {message && <span className="ml-3 text-teal-700">{message}</span>}
        </p>

        {loading ? (
          <p className="text-gray-500">불러오는 중…</p>
        ) : (
          <div className="space-y-2 rounded border border-gray-300 p-4">
            {rows.map((r) => (
              <div key={r.subjectCode} className="grid grid-cols-[5rem_1fr] items-center gap-3">
                <label className="text-sm text-gray-700">{r.subject}</label>
                <select
                  value={r.publisher}
                  disabled={busy}
                  onChange={(e) => void setPublisher(r.subjectCode, e.target.value)}
                  className="rounded border border-gray-300 px-2 py-1 text-sm"
                >
                  <option value="">— 선택 —</option>
                  {PUBLISHERS.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </div>
            ))}
            <p className="pt-2 text-sm text-gray-500">선택 즉시 저장됩니다.</p>
          </div>
        )}
      </main>
    </>
  )
}
