'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

export default function Sidebar({ forceStudyMenu = false }: { forceStudyMenu?: boolean } = {}) {
  const pathname = usePathname()
  // Show study menu if forced or if on any /study/* route
  const isStudySession = forceStudyMenu || /^\/study\//.test(pathname)

  return (
    <nav className="w-56 min-h-screen bg-[#10111a] text-white flex flex-col justify-between py-8 px-4">
      <div>
        <Link href="/" className="text-2xl font-bold text-white mb-8 block">StudyBuddy</Link>
        {isStudySession ? (
          <ul className="space-y-4">
            <li><Link href="/study/summarize">Summarize</Link></li>
            <li><Link href="/study/flashcards">Make flashcards</Link></li>
            <li><Link href="/study/other">Other (custom prompt)</Link></li>
            <li><Link href="/prosjekter">Prosjekter</Link></li>
            <li><Link href="/profil">Profil</Link></li>
          </ul>
        ) : (
          <ul className="space-y-4">
            <li><Link href="/dashboard">Dashbord</Link></li>
            <li><Link href="/ai-veileder">AI Veileder</Link></li>
            <li><Link href="/flashkort">Flashkort</Link></li>
            <li><Link href="/timer">Timer</Link></li>
            <li><Link href="/prosjekter">Prosjekter</Link></li>
            <li><Link href="/profil">Profil</Link></li>
          </ul>
        )}
      </div>
      <div>
        <button className="bg-white text-black px-4 py-2 rounded">Logg ut</button>
      </div>
    </nav>
  )
}