'use client'

import Navbar from "@/components/Navbar"
import { usePathname } from "next/navigation"

export default function ClientLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  // Hide Navbar for all /study/* pages and /chat
  const hideNavbar = pathname.startsWith("/chat") || pathname.startsWith("/study/")

  return (
    <>
      {!hideNavbar && <Navbar />}
      <main>{children}</main>
    </>
  )
}