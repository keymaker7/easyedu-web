import { useState, type FormEvent } from 'react'
import { GitHubStore } from '@/storage/github'
import { useStoreCtx } from '@/storage/StoreContext'

const INPUT =
  'w-full rounded border border-gray-300 px-3 py-2 focus:border-teal-500 focus:outline-none'

export function Connect() {
  const { connectGitHub, useLocal } = useStoreCtx()
  const [owner, setOwner] = useState('')
  const [repo, setRepo] = useState('curriculum-data')
  const [token, setToken] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      // 실제로 읽어 봐서 권한이 있는지 확인한다. 없는 파일이면 null이 정상이다.
      await new GitHubStore({ owner, repo, token }).load('.probe')
      connectGitHub({ owner, repo, token })
    } catch (err) {
      setError(err instanceof Error ? err.message : '연결하지 못했습니다')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main
      className="flex min-h-screen items-center justify-center
                 bg-gradient-to-br from-teal-400 to-emerald-300 p-4"
    >
      <div className="w-full max-w-md rounded-lg bg-white/95 p-8 shadow-xl">
        <h1 className="mb-1 text-2xl font-bold text-teal-800">교육과정 관리</h1>
        <p className="mb-6 text-sm text-gray-500">
          초등 교육과정·시간표·주간학습안내를 다룹니다
        </p>

        {/*
          기본 경로를 앞에 크게 둔다.
          준비물이 없는 쪽이 눈에 먼저 들어와야 한다.
        */}
        <button
          type="button"
          onClick={useLocal}
          className="w-full rounded bg-teal-600 py-3 text-base font-semibold text-white
                     hover:bg-teal-700"
        >
          바로 시작하기
        </button>
        <p className="mt-2 text-sm text-gray-600">
          가입도 설정도 필요 없습니다. 이 기기에 저장하고 바로 씁니다.
        </p>

        <details className="mt-8 border-t border-gray-200 pt-4">
          <summary className="cursor-pointer text-sm font-medium text-gray-700">
            여러 기기에서 쓰기 (GitHub 연결)
          </summary>

          <p className="mt-3 text-sm text-gray-600">
            학교와 집 양쪽에서 같은 자료를 보려면 GitHub 저장소에 저장합니다.
            저장할 때마다 기록이 남아 <b>지난 상태로 되돌릴 수 있습니다.</b>
          </p>

          <form onSubmit={submit} className="mt-4">
            <label className="block text-sm text-gray-700">GitHub 사용자명</label>
            <input
              value={owner}
              onChange={(e) => setOwner(e.target.value)}
              className={INPUT}
              required
            />

            <label className="mt-3 block text-sm text-gray-700">데이터 저장소 이름</label>
            <input
              value={repo}
              onChange={(e) => setRepo(e.target.value)}
              className={INPUT}
              required
            />

            <label className="mt-3 block text-sm text-gray-700">액세스 토큰</label>
            <input
              type="password"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              className={INPUT}
              required
            />

            {error && <p className="mt-3 text-sm text-red-600">{error}</p>}

            <button
              type="submit"
              disabled={busy}
              className="mt-4 w-full rounded border border-teal-600 py-2 text-sm
                         text-teal-700 hover:bg-teal-50 disabled:opacity-50"
            >
              {busy ? '확인 중…' : 'GitHub에 연결'}
            </button>
          </form>

          <div className="mt-5 text-sm text-gray-600">
            <p className="font-medium">토큰 만드는 법</p>
            <ol className="mt-2 list-decimal space-y-1 pl-5">
              <li>GitHub에서 <b>비공개</b> 저장소를 하나 만든다 (예: curriculum-data)</li>
              <li>Settings → Developer settings → Personal access tokens → Fine-grained tokens</li>
              <li>Repository access는 <b>그 저장소 하나만</b> 고른다</li>
              <li>Permissions에서 <b>Contents: Read and write</b>만 준다</li>
              <li>발급된 토큰을 위 칸에 붙여넣는다</li>
            </ol>
            <p className="mt-2">
              토큰은 이 브라우저에만 저장됩니다. 공용 PC에서는 쓰지 마세요.
            </p>
          </div>
        </details>

        <p className="mt-6 text-xs text-gray-400">
          나중에 언제든 바꿀 수 있습니다. 백업 화면에서 엑셀로 내보낸 뒤
          다른 방식으로 연결해 복원하면 자료가 그대로 넘어갑니다.
        </p>
      </div>
    </main>
  )
}
