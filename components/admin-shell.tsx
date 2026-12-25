"use client"

import type { ReactNode } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Leaf } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useUser } from "@/components/user-provider"

const links = [
  { href: "/admin", label: "Orders" },
  { href: "/admin/events", label: "Events" },
]

export default function AdminShell({
  eyebrow = "Storefront",
  title,
  description,
  actions,
  children,
}: {
  eyebrow?: string
  title: string
  description?: string
  actions?: ReactNode
  children: ReactNode
}) {
  const pathname = usePathname()
  const { uid, signOut } = useUser()

  return (
    <div className="min-h-screen bg-[#f4f6f1] text-stone-900 lg:grid lg:grid-cols-[240px_1fr]">
      <aside className="flex items-center justify-between bg-[#143028] px-5 py-4 text-white lg:block lg:px-6 lg:py-8">
        <Link href="/" className="flex items-center gap-2 font-serif text-2xl">
          <Leaf className="h-5 w-5 text-emerald-300" />
          Ekondo
        </Link>
        <nav className="mt-0 flex gap-2 lg:mt-10 lg:block lg:space-y-1">
          {links.map((link) => {
            const active = link.href === "/admin" ? pathname === "/admin" : pathname.startsWith(link.href)
            return (
              <Link key={link.href} href={link.href} className={`block rounded-lg px-3 py-2 text-sm ${active ? "bg-white/10 font-medium text-white" : "text-white/75 hover:bg-white/10"}`}>
                {link.label}
              </Link>
            )
          })}
        </nav>
        {uid && (
          <Button variant="ghost" className="mt-0 text-white hover:bg-white/10 hover:text-white lg:mt-10" onClick={() => void signOut()}>
            Sign out
          </Button>
        )}
      </aside>
      <div className="px-4 py-6 md:px-8 md:py-8">
        <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-sm text-stone-500">{eyebrow}</p>
            <h1 className="font-serif text-3xl">{title}</h1>
            {description && <p className="mt-1 max-w-2xl text-sm text-stone-500">{description}</p>}
          </div>
          {actions}
        </div>
        {children}
      </div>
    </div>
  )
}
