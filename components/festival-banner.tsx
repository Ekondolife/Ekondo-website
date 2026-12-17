"use client"

import { useState, type CSSProperties } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { X } from "lucide-react"
import { Button } from "@/components/ui/button"

// Deterministic (no Math.random) so server and client render the same markup.
const snowflakes = Array.from({ length: 22 }, (_, i) => ({
  left: (i * 47) % 100,
  size: 3 + ((i * 5) % 4),
  duration: 6 + ((i * 7) % 6),
  delay: -((i * 13) % 10),
  drift: ((i * 11) % 24) - 12,
}))

const bulbColours = ["#ef4444", "#facc15", "#22c55e", "#f8fafc", "#f97316"]

// Update these when the event details change.
const messages = [
  "Southside Festival in Calabar",
  "Tickets are ₦5,000",
  "Join us at Southside Festival, Calabar",
]

export default function FestivalBanner() {
  const pathname = usePathname()
  const [isVisible, setIsVisible] = useState(true)

  if (pathname === "/login" || !isVisible) return null

  return (
    <div className="relative z-50 w-full overflow-hidden bg-gradient-to-r from-red-700 via-green-800 to-red-700 text-white">
      <style>{`
        @keyframes ek-snow {
          0%   { transform: translate3d(0, -12px, 0); opacity: 0; }
          10%  { opacity: .9; }
          100% { transform: translate3d(var(--drift), 64px, 0); opacity: 0; }
        }
        @keyframes ek-twinkle {
          0%, 100% { opacity: 1; transform: scale(1); }
          50%      { opacity: .35; transform: scale(.75); }
        }
        .ek-flake  { animation: ek-snow linear infinite; }
        .ek-bulb   { animation: ek-twinkle 1.6s ease-in-out infinite; }
        @media (prefers-reduced-motion: reduce) {
          .ek-flake, .ek-bulb { animation: none; }
          .ek-flake { opacity: .5; }
        }
      `}</style>

      {/* Falling snow */}
      <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
        {snowflakes.map((f, i) => (
          <span
            key={i}
            className="ek-flake absolute top-0 rounded-full bg-white"
            style={
              {
                left: `${f.left}%`,
                width: f.size,
                height: f.size,
                animationDuration: `${f.duration}s`,
                animationDelay: `${f.delay}s`,
                "--drift": `${f.drift}px`,
              } as CSSProperties
            }
          />
        ))}
      </div>

      <div className="mx-auto w-full max-w-[1400px] px-4 sm:px-6 lg:px-10 relative flex items-center justify-between gap-3 py-2.5 md:py-3">
        <div className="flex-1 min-w-0 overflow-hidden">
          <div className="flex items-center gap-10 whitespace-nowrap animate-scroll-banner text-xs sm:text-sm md:text-base font-medium">
            {[...messages, ...messages].map((m, i) => (
              <span key={i} className="flex items-center gap-10">
                {m}
                <span aria-hidden="true" className="text-yellow-300">✦</span>
              </span>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button asChild size="sm" className="bg-white text-red-700 hover:bg-white/90 font-semibold h-8 px-3">
            <Link href="/experience/southside-festival-calabar">Get tickets · ₦5,000</Link>
          </Button>
          <button
            onClick={() => setIsVisible(false)}
            className="rounded-full p-1 hover:bg-white/15 transition-colors"
            aria-label="Dismiss banner"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* String lights */}
      <div className="relative flex justify-between px-2 pb-1 pointer-events-none" aria-hidden="true">
        {Array.from({ length: 36 }, (_, i) => (
          <span
            key={i}
            className="ek-bulb block h-1.5 w-1.5 rounded-full"
            style={{
              backgroundColor: bulbColours[i % bulbColours.length],
              boxShadow: `0 0 6px 1px ${bulbColours[i % bulbColours.length]}`,
              animationDelay: `${(i % 5) * 0.3}s`,
            }}
          />
        ))}
      </div>
    </div>
  )
}
