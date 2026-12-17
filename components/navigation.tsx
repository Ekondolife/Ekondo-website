"use client"

import { useRef, useState } from "react"
import Link from "next/link"
import Image from "next/image"
import { usePathname, useRouter } from "next/navigation"
import { ChevronDown, LogOut, Menu, ShoppingBag, User, UserCircle, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"
import { ModeToggle } from "./mode-toggle"
import { useCart } from "./cart-context"
import { useUser } from "./user-provider"
import { Badge } from "@/components/ui/badge"
import { SearchDialog } from "./search-dialog"

const wrap = "mx-auto w-full max-w-[1400px] px-4 sm:px-6 lg:px-10"

type NavLeaf = { name: string; path: string }
type NavGroup = { title?: string; items: NavLeaf[] }
type NavItem = { name: string; path?: string; groups?: NavGroup[]; wide?: boolean }

/**
 * NOTE: the query-string links (?space=, ?function=, ?care=, ?collection=) are the
 * filter params the /retail page should read. We'll wire those up when we do the shop page.
 */
const navItems: NavItem[] = [
  {
    name: "Shop Plants",
    wide: true,
    groups: [
      {
        title: "By Space",
        items: [
          { name: "Living Room", path: "/retail?space=living-room" },
          { name: "Bedroom", path: "/retail?space=bedroom" },
          { name: "Office", path: "/retail?space=office" },
        ],
      },
      {
        title: "By Function",
        items: [
          { name: "Air Purifiers", path: "/retail?function=air-purifiers" },
          { name: "Colourful Foliage", path: "/retail?function=colourful-foliage" },
          { name: "Mood & Wellbeing", path: "/retail?function=mood-wellbeing" },
        ],
      },
      {
        title: "By Care",
        items: [
          { name: "Low Maintenance", path: "/retail?care=low-maintenance" },
          { name: "Take Responsibility", path: "/retail?care=take-responsibility" },
          { name: "Beginner Friendly", path: "/retail?care=beginner-friendly" },
        ],
      },
      { items: [{ name: "Shop all plants", path: "/retail" }, { name: "Plant bundles", path: "/retail?collection=combos" }] },
    ],
  },
  {
    name: "Plant Care",
    groups: [
      {
        items: [
          { name: "Care Guides", path: "/plant-care" },
          { name: "Plant Care Services", path: "/services" },
          { name: "Contact Support", path: "/contact" },
        ],
      },
    ],
  },
  { name: "Gifts", path: "/gifting" },
  {
    name: "Events",
    groups: [
      {
        items: [
          { name: "Experiences", path: "/experience" },
          { name: "Spaces", path: "/spaces" },
          { name: "Become a Nature Host", path: "/nature-host" },
        ],
      },
    ],
  },
  {
    name: "About",
    groups: [
      {
        items: [
          { name: "Our Story", path: "/about" },
          { name: "Journal", path: "/journal" },
          { name: "Contact", path: "/contact" },
        ],
      },
    ],
  },
]

const stripQuery = (p: string) => p.split("?")[0]

function isItemActive(item: NavItem, pathname: string) {
  if (item.path) return stripQuery(item.path) === pathname && !item.path.includes("?")
  return item.groups?.some((g) => g.items.some((i) => stripQuery(i.path) === pathname)) ?? false
}

function DesktopDropdown({ item, active }: { item: NavItem; active: boolean }) {
  const [open, setOpen] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  const show = () => {
    clearTimeout(timer.current)
    setOpen(true)
  }
  const hide = () => {
    timer.current = setTimeout(() => setOpen(false), 120)
  }

  return (
    <DropdownMenu open={open} onOpenChange={setOpen} modal={false}>
      <DropdownMenuTrigger asChild>
        <button
          onMouseEnter={show}
          onMouseLeave={hide}
          className={cn(
            "relative flex items-center gap-1 text-sm font-medium transition-colors hover:text-primary outline-none",
            active ? "text-primary" : "text-foreground"
          )}
        >
          {item.name}
          <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", open && "rotate-180")} />
          {active && <span className="absolute -bottom-[21px] left-0 right-0 h-0.5 bg-primary" />}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        sideOffset={14}
        onMouseEnter={show}
        onMouseLeave={hide}
        className={cn(item.wide ? "w-[560px] p-4" : "w-56 p-2")}
      >
        <div className={cn(item.wide && "grid grid-cols-3 gap-x-6 gap-y-2")}>
          {item.groups?.map((group, gi) => (
            <div key={gi} className={cn(!group.title && item.wide && "col-span-3 border-t pt-3 mt-1")}>
              {group.title && (
                <DropdownMenuLabel className="px-2 text-xs font-semibold text-primary">
                  {group.title}
                </DropdownMenuLabel>
              )}
              {group.items.map((leaf) => (
                <DropdownMenuItem key={leaf.path} asChild>
                  <Link href={leaf.path} className="cursor-pointer" onClick={() => setOpen(false)}>
                    {leaf.name}
                  </Link>
                </DropdownMenuItem>
              ))}
            </div>
          ))}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export default function Navigation() {
  const [isOpen, setIsOpen] = useState(false)
  const [expanded, setExpanded] = useState<string | null>(null)
  const pathname = usePathname()
  const router = useRouter()
  const { itemCount } = useCart()
  const { uid, email, displayName, signOut } = useUser()

  const handleSignOut = async () => {
    try {
      await signOut()
      router.push("/")
    } catch (error) {
      console.error("Error signing out:", error)
    }
  }

  const closeMobile = () => setIsOpen(false)

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className={cn(wrap, "flex h-16 items-center justify-between gap-2 md:gap-4")}>
        {/* Left: hamburger + logo */}
        <div className="flex items-center gap-2 md:gap-4">
          <Sheet open={isOpen} onOpenChange={setIsOpen}>
            <SheetTrigger asChild className="lg:hidden">
              <Button variant="ghost" size="icon" className="mr-1 h-10 w-10 shrink-0 p-0">
                <Menu className="h-6 w-6" />
                <span className="sr-only">Toggle menu</span>
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-[85vw] max-w-xs sm:w-[400px] px-0 overflow-y-auto">
              <div className="flex items-center justify-between mb-6 px-4">
                <Link href="/" onClick={closeMobile}>
                  <Image
                    src="/images/ekondo logo.png"
                    alt="Ekondo Logo"
                    width={80}
                    height={20}
                    className="h-8 w-auto max-w-[100px] object-contain"
                  />
                </Link>
                <Button variant="ghost" size="icon" onClick={closeMobile}>
                  <X className="h-6 w-6" />
                  <span className="sr-only">Close</span>
                </Button>
              </div>

              <nav>
                <ul className="flex flex-col px-4">
                  {navItems.map((item) => {
                    const active = isItemActive(item, pathname)
                    if (!item.groups) {
                      return (
                        <li key={item.name} className="border-b last:border-b-0">
                          <Link
                            href={item.path!}
                            onClick={closeMobile}
                            className={cn(
                              "block py-3 text-lg font-medium transition-colors hover:text-primary",
                              active ? "text-primary" : "text-foreground"
                            )}
                          >
                            {item.name}
                          </Link>
                        </li>
                      )
                    }
                    const isExpanded = expanded === item.name
                    return (
                      <li key={item.name} className="border-b">
                        <button
                          onClick={() => setExpanded(isExpanded ? null : item.name)}
                          aria-expanded={isExpanded}
                          className={cn(
                            "flex w-full items-center justify-between py-3 text-lg font-medium transition-colors hover:text-primary",
                            active ? "text-primary" : "text-foreground"
                          )}
                        >
                          {item.name}
                          <ChevronDown className={cn("h-5 w-5 transition-transform", isExpanded && "rotate-180")} />
                        </button>
                        {isExpanded && (
                          <div className="pb-3 pl-3 space-y-3">
                            {item.groups.map((group, gi) => (
                              <div key={gi}>
                                {group.title && (
                                  <p className="text-xs font-semibold text-primary mb-1">{group.title}</p>
                                )}
                                <ul className="space-y-1">
                                  {group.items.map((leaf) => (
                                    <li key={leaf.path}>
                                      <Link
                                        href={leaf.path}
                                        onClick={closeMobile}
                                        className="block py-1.5 text-base text-muted-foreground hover:text-primary"
                                      >
                                        {leaf.name}
                                      </Link>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            ))}
                          </div>
                        )}
                      </li>
                    )
                  })}
                </ul>
              </nav>

              <div className="border-t my-4" />

              {/* Cart + profile (mobile) */}
              <div className="flex items-center justify-between px-4">
                <Link href="/cart" className="relative flex items-center" onClick={closeMobile}>
                  <ShoppingBag className="h-6 w-6" />
                  {itemCount > 0 && (
                    <Badge
                      variant="destructive"
                      className="absolute -top-2 -right-2 h-5 w-5 flex items-center justify-center p-0 text-xs"
                    >
                      {itemCount}
                    </Badge>
                  )}
                  <span className="ml-2 text-sm font-medium">Cart</span>
                </Link>

                {uid ? (
                  <button
                    onClick={() => {
                      closeMobile()
                      router.push("/account")
                    }}
                    className="flex items-center space-x-2"
                  >
                    <UserCircle className="h-6 w-6" />
                    <span className="text-sm font-medium">Account</span>
                  </button>
                ) : (
                  <Link href="/login" className="flex items-center space-x-2" onClick={closeMobile}>
                    <User className="h-6 w-6" />
                    <span className="text-sm font-medium">Sign In</span>
                  </Link>
                )}
              </div>
            </SheetContent>
          </Sheet>

          <Link href="/" className="font-bold tracking-tight">
            <Image
              src="/images/ekondo logo.png"
              alt="Ekondo Logo"
              width={120}
              height={40}
              className="h-8 w-24 md:h-10 object-contain"
            />
          </Link>
        </div>

        {/* Desktop nav */}
        <nav className="hidden lg:flex items-center gap-7">
          {navItems.map((item) => {
            const active = isItemActive(item, pathname)
            if (item.groups) return <DesktopDropdown key={item.name} item={item} active={active} />
            return (
              <Link
                key={item.name}
                href={item.path!}
                className={cn(
                  "text-sm font-medium transition-colors hover:text-primary relative",
                  active ? "text-primary" : "text-foreground"
                )}
              >
                {item.name}
                {active && <span className="absolute -bottom-[21px] left-0 right-0 h-0.5 bg-primary" />}
              </Link>
            )
          })}
        </nav>

        {/* Right: search, theme, profile, cart */}
        <div className="flex items-center gap-1 md:gap-2">
          <SearchDialog />
          <ModeToggle />

          <div className="hidden lg:block">
            {uid ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="relative">
                    <div className="relative w-8 h-8 rounded-full overflow-hidden">
                      <Image
                        src={`https://ui-avatars.com/api/?name=${encodeURIComponent(displayName || email || "User")}&background=random`}
                        alt="Profile"
                        width={32}
                        height={32}
                        className="object-cover"
                      />
                    </div>
                    <span className="sr-only">Account</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <div className="px-3 py-2 border-b">
                    <p className="text-sm font-medium">{displayName || "User"}</p>
                    <p className="text-xs text-muted-foreground">{email}</p>
                  </div>
                  <DropdownMenuItem asChild>
                    <Link href="/account" className="flex items-center cursor-pointer">
                      <UserCircle className="h-4 w-4 mr-2" />
                      Account
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={handleSignOut}
                    className="flex items-center cursor-pointer text-destructive focus:text-destructive"
                  >
                    <LogOut className="h-4 w-4 mr-2" />
                    Sign Out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Button variant="ghost" size="icon" asChild>
                <Link href="/login">
                  <User className="h-5 w-5" />
                  <span className="sr-only">Sign In</span>
                </Link>
              </Button>
            )}
          </div>

          <Button variant="ghost" size="icon" className="relative hidden lg:inline-flex" asChild>
            <Link href="/cart">
              <ShoppingBag className="h-5 w-5" />
              {itemCount > 0 && (
                <Badge
                  variant="destructive"
                  className="absolute -top-1 -right-1 h-5 w-5 flex items-center justify-center p-0 text-xs"
                >
                  {itemCount}
                </Badge>
              )}
              <span className="sr-only">Cart ({itemCount})</span>
            </Link>
          </Button>
        </div>
      </div>
    </header>
  )
}