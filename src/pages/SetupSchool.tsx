import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { useStore } from '@/storage/StoreContext'
import { paths, type SettingData } from '@/storage/types'
import { currentSchoolYear } from '@/core/year'
import { Nav } from '@/components/Nav'

const INPUT =
  'w-full rounded border border-gray-300 px-3 py-2 focus:border-teal-500 focus:outline-none'

const EMPTY: SettingData = {
  schoolName: '',
  region: '',
  grade: 6,
  classNo: 1,
  teacherName: '',
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[7rem_1fr] items-center gap-3">
      <label className="text-sm text-gray-700">{label}</label>
      {children}
    </div>
  )
}

export function SetupSchool() {
  const store = useStore()
  const year = currentSchoolYear()
  const [data, setData] = useState<SettingData>(EMPTY)
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    store
      .load<SettingData>(paths.setting(year))
      .then((d) => d && setData(d))
      .catch((err: unknown) => {
        setMessage(err instanceof Error ? err.message : '불러오지 못했습니다')
      })
      .finally(() => setLoading(false))
  }, [store, year])

  function set<K extends keyof SettingData>(key: K, value: SettingData[K]) {
    setData((prev) => ({ ...prev, [key]: value }))
  }

  async function save(e: FormEvent) {
    e.preventDefault()
    if (!data.schoolName.trim()) return setMessage('학교명을 입력하세요.')
    if (data.grade < 1 || data.grade > 6) return setMessage('학년은 1~6이어야 합니다.')
    if (data.classNo < 1) return setMessage('반은 1 이상이어야 합니다.')

    setBusy(true)
    setMessage('')
    try {
      await store.save(paths.setting(year), data, `${year} 학교·학년반 설정`)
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
      <main className="mx-auto max-w-2xl p-8">
        <h1 className="mb-6 text-xl font-bold">학교 · 학년반 설정</h1>

        {loading ? (
          <p className="text-gray-500">불러오는 중…</p>
        ) : (
          <form onSubmit={save} className="space-y-4">
            <Field label="학년도">
              <span className="px-3 py-2">{year}학년도</span>
            </Field>

            <Field label="학교명">
              <input
                value={data.schoolName}
                onChange={(e) => set('schoolName', e.target.value)}
                className={INPUT}
              />
            </Field>

            <Field label="지역">
              <input
                value={data.region}
                onChange={(e) => set('region', e.target.value)}
                placeholder="경기"
                className={INPUT}
              />
            </Field>

            <Field label="학년">
              <select
                value={data.grade}
                onChange={(e) => set('grade', Number(e.target.value))}
                className={INPUT}
              >
                {[1, 2, 3, 4, 5, 6].map((g) => (
                  <option key={g} value={g}>{g}학년</option>
                ))}
              </select>
            </Field>

            <Field label="반">
              <input
                type="number"
                min={1}
                value={data.classNo}
                onChange={(e) => set('classNo', Number(e.target.value) || 1)}
                className={INPUT}
              />
            </Field>

            <Field label="담임교사">
              <input
                value={data.teacherName}
                onChange={(e) => set('teacherName', e.target.value)}
                className={INPUT}
              />
            </Field>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="submit"
                disabled={busy}
                className="rounded bg-teal-600 px-6 py-2 text-white
                           hover:bg-teal-700 disabled:opacity-50"
              >
                {busy ? '저장 중…' : '저장'}
              </button>
              {message && <span className="text-sm text-gray-700">{message}</span>}
            </div>
          </form>
        )}
      </main>
    </>
  )
}
