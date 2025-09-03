import Link from 'next/link'
import { useParams, usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'

// Fetch sessionIds for all modes for the current project
async function fetchSessionIds(projectId: string) {
  const modes = ['quiz', 'summarize', 'flashcards', 'other']
  const ids: Record<string, string> = {}
  for (const mode of modes) {
    try {
      const res = await fetch(`/api/study-session/${mode}?projectId=${projectId}`)
      if (res.ok) {
        const data = await res.json()
        ids[mode] = data.id
      }
    } catch {}
  }
  return ids
}

export default function QuizSidebar() {
  const params = useParams() as { type?: string; sessionId?: string; projectId?: string }
  const pathname = usePathname()
  const [sessionIds, setSessionIds] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)

  // Try to get projectId from params or session (assumes sessionId is for a study_sessions row)
  useEffect(() => {
    async function getProjectIdAndSessions() {
      setLoading(true)
      let projectId = params.projectId
      if (!projectId && params.sessionId) {
        // Fetch session to get projectId
        const res = await fetch(`/api/study-session/quiz/${params.sessionId}`)
        if (res.ok) {
          const data = await res.json()
          projectId = data.project_id
        }
      }
      if (projectId) {
        const ids = await fetchSessionIds(projectId)
        setSessionIds(ids)
      }
      setLoading(false)
    }
    getProjectIdAndSessions()
    // eslint-disable-next-line
  }, [params.sessionId])

  // Helper to highlight active link
  const linkClass = (href: string) =>
    `block px-3 py-2 rounded transition font-medium ${pathname.startsWith(href) ? 'bg-emerald-500 text-black' : 'hover:text-emerald-400'}`

  return (
    <aside className="w-56 min-h-screen bg-[#18181b] text-white flex flex-col justify-between py-8 px-4 border-r border-[#232336]">
      <div>
        <div className="text-2xl font-bold text-emerald-400 mb-8">Study Tools</div>
        <ul className="space-y-2">
          <li>
            {sessionIds.summarize ? (
              <Link href={`/study/summarize/${sessionIds.summarize}`} className={linkClass('/study/summarize/')}>Summary</Link>
            ) : (
              <span className="block px-3 py-2 rounded opacity-50 cursor-not-allowed">Summary</span>
            )}
          </li>
          <li>
            {sessionIds.flashcards ? (
              <Link href={`/study/flashcards/${sessionIds.flashcards}`} className={linkClass('/study/flashcards/')}>Flashcards</Link>
            ) : (
              <span className="block px-3 py-2 rounded opacity-50 cursor-not-allowed">Flashcards</span>
            )}
          </li>
          <li>
            {sessionIds.quiz ? (
              <Link href={`/study/quiz/${sessionIds.quiz}`} className={linkClass('/study/quiz/')}>Quiz</Link>
            ) : (
              <span className="block px-3 py-2 rounded opacity-50 cursor-not-allowed">Quiz</span>
            )}
          </li>
          <li>
            {sessionIds.other ? (
              <Link href={`/study/other/${sessionIds.other}`} className={linkClass('/study/other/')}>Custom Prompt</Link>
            ) : (
              <span className="block px-3 py-2 rounded opacity-50 cursor-not-allowed">Custom Prompt</span>
            )}
          </li>
          <li className="mt-4"><Link href="/dashboard" className="hover:text-emerald-400">Back to Dashboard</Link></li>
        </ul>
      </div>
      <div className="text-xs text-gray-400 mt-8">
        Switch modes anytime to study smarter!
      </div>
    </aside>
  )
}
