"use client"

import { Suspense, useEffect, useMemo, useRef, useState } from "react"
import { useSearchParams } from "next/navigation"
import Image from "next/image"
import Link from "next/link"
import { ArrowRight, Filter, Gift, Leaf, Loader2, Sprout, Truck, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { Badge } from "@/components/ui/badge"
import { AddToCartButton } from "@/components/add-to-cart-button"
import { supabase } from "@/lib/supabaseClient"
import { gsap } from "gsap"
import { ScrollTrigger } from "gsap/ScrollTrigger"

gsap.registerPlugin(ScrollTrigger)

const wrap = "mx-auto w-full max-w-[1400px] px-4 sm:px-6 lg:px-10"
const PAGE_SIZE = 12

/* ---------------------------------------------------------------------------
 * Taxonomy. Slugs are what we store in Supabase and what the nav / homepage
 * links put in the URL (?space=living-room, ?function=air-purifiers, ?care=...).
 * ------------------------------------------------------------------------- */
const CATEGORY_OPTIONS = ["Plants", "Pots", "Accessories", "Christmas"]

const SPACE_OPTIONS = [
  { slug: "living-room", label: "Living Room" },
  { slug: "bedroom", label: "Bedroom" },
  { slug: "office", label: "Office" },
]
const FUNCTION_OPTIONS = [
  { slug: "air-purifiers", label: "Air Purifiers" },
  { slug: "colourful-foliage", label: "Colourful Foliage" },
  { slug: "mood-wellbeing", label: "Mood & Wellbeing" },
]
const CARE_OPTIONS = [
  { slug: "low-maintenance", label: "Low Maintenance" },
  { slug: "take-responsibility", label: "Take Responsibility" },
  { slug: "beginner-friendly", label: "Beginner Friendly" },
]

const PRICE_RANGES = [
  { id: "under-10", label: "Under ₦10,000", test: (p: number) => p < 10000 },
  { id: "10-20", label: "₦10,000 – ₦19,999", test: (p: number) => p >= 10000 && p < 20000 },
  { id: "20-35", label: "₦20,000 – ₦34,999", test: (p: number) => p >= 20000 && p < 35000 },
  { id: "35-plus", label: "₦35,000 and above", test: (p: number) => p >= 35000 },
]

// Old plant_type tags -> new taxonomy, so existing rows keep working before they are re-tagged.
const LEGACY_TAGS: Record<string, { field: "functions" | "care_levels"; slug: string }> = {
  "air purifying plants": { field: "functions", slug: "air-purifiers" },
  "low maintenance plants": { field: "care_levels", slug: "low-maintenance" },
  "beginner friendly plants": { field: "care_levels", slug: "beginner-friendly" },
}

const labelFor = (opts: { slug: string; label: string }[], slug: string) =>
  opts.find((o) => o.slug === slug)?.label ?? slug

/** Accepts a real array, a JSON string, a Postgres "{a,b}" string, or null. */
function toArray(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String)
  if (typeof value === "string" && value.trim()) {
    const v = value.trim()
    try {
      const parsed = JSON.parse(v)
      if (Array.isArray(parsed)) return parsed.map(String)
    } catch {
      /* fall through */
    }
    if (v.startsWith("{") && v.endsWith("}")) {
      return v
        .slice(1, -1)
        .split(",")
        .map((x) => x.replace(/^"|"$/g, "").trim())
        .filter(Boolean)
    }
  }
  return []
}

function getTags(product: any) {
  const spaces = toArray(product.spaces)
  const functions = toArray(product.functions)
  const care = toArray(product.care_levels)
  for (const raw of toArray(product.plant_type)) {
    const hit = LEGACY_TAGS[raw.trim().toLowerCase()]
    if (!hit) continue
    if (hit.field === "functions" && !functions.includes(hit.slug)) functions.push(hit.slug)
    if (hit.field === "care_levels" && !care.includes(hit.slug)) care.push(hit.slug)
  }
  return { spaces, functions, care }
}

type Filters = {
  categories: string[]
  spaces: string[]
  functions: string[]
  care: string[]
  sizes: string[]
  lights: string[]
  potColours: string[]
  prices: string[]
  combosOnly: boolean
}

const emptyFilters: Filters = {
  categories: [],
  spaces: [],
  functions: [],
  care: [],
  sizes: [],
  lights: [],
  potColours: [],
  prices: [],
  combosOnly: false,
}

type ToggleKey = "categories" | "spaces" | "functions" | "care" | "sizes" | "lights" | "potColours" | "prices"

function FilterGroup({
  id,
  title,
  options,
  selected,
  stateKey,
  prefix,
  onToggle,
}: {
  id: string
  title: string
  options: { value: string; label: string }[]
  selected: string[]
  stateKey: ToggleKey
  prefix: string
  onToggle: (key: ToggleKey, value: string, checked: boolean) => void
}) {
  if (options.length === 0) return null
  return (
    <div id={`filter-${id}`} className="scroll-mt-28">
      <h4 className="font-medium mb-3">{title}</h4>
      <div className="space-y-2">
        {options.map((o) => (
          <div key={o.value} className="flex items-center space-x-2">
            <Checkbox
              id={`${prefix}-${id}-${o.value}`}
              checked={selected.includes(o.value)}
              onCheckedChange={(c) => onToggle(stateKey, o.value, c === true)}
            />
            <Label htmlFor={`${prefix}-${id}-${o.value}`} className="text-sm font-normal">
              {o.label}
            </Label>
          </div>
        ))}
      </div>
    </div>
  )
}

const csv = (v: string | null) => (v ? v.split(",").filter(Boolean) : [])

function RetailContent() {
  const params = useSearchParams()
  const [products, setProducts] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [sortBy, setSortBy] = useState("featured")
  const [page, setPage] = useState(1)
  const [filters, setFilters] = useState<Filters>(() => ({
    ...emptyFilters,
    spaces: csv(params.get("space")),
    functions: csv(params.get("function")),
    care: csv(params.get("care")),
    combosOnly: params.get("collection") === "combos",
  }))

  const productGridRef = useRef<HTMLDivElement>(null)

  // Re-sync if the user clicks a different nav link while already on /retail
  useEffect(() => {
    setFilters({
      ...emptyFilters,
      spaces: csv(params.get("space")),
      functions: csv(params.get("function")),
      care: csv(params.get("care")),
      combosOnly: params.get("collection") === "combos",
    })
    setPage(1)
  }, [params])

  // The homepage "Filter by …" chips use ?filter=size etc. — jump to that filter group.
  useEffect(() => {
    const target = params.get("filter")
    if (!target || loading) return
    const el = document.getElementById(`filter-${target}`) ?? document.getElementById("filters")
    el?.scrollIntoView({ behavior: "smooth", block: "start" })
  }, [params, loading])

  useEffect(() => {
    async function fetchProducts() {
      try {
        const { data, error } = await supabase.from("products").select("*").order("id", { ascending: true })
        if (error) throw error
        setProducts((data || []).filter((product: any) => !product.is_digital))
      } catch (e) {
        console.error("Error fetching products:", e)
        setError("We couldn't load the shop right now. Please refresh and try again.")
      } finally {
        setLoading(false)
      }
    }
    fetchProducts()
  }, [])

  // Options that depend on the data (only shown when at least one product has a value)
  const dynamicOptions = useMemo(() => {
    const uniq = (key: string) =>
      Array.from(new Set(products.map((p) => (p[key] ? String(p[key]) : "")).filter(Boolean))).sort()
    return { sizes: uniq("size"), lights: uniq("light"), potColours: uniq("pot_colour") }
  }, [products])

  const filtered = useMemo(() => {
    return products.filter((p) => {
      const tags = getTags(p)
      const price = Number(p.price)
      const any = (selected: string[], have: string[]) => selected.length === 0 || selected.some((s) => have.includes(s))

      if (filters.combosOnly && !p.is_combo) return false
      if (filters.categories.length && !filters.categories.includes(p.category)) return false
      if (!any(filters.spaces, tags.spaces)) return false
      if (!any(filters.functions, tags.functions)) return false
      if (!any(filters.care, tags.care)) return false
      if (filters.sizes.length && !filters.sizes.includes(String(p.size ?? ""))) return false
      if (filters.lights.length && !filters.lights.includes(String(p.light ?? ""))) return false
      if (filters.potColours.length && !filters.potColours.includes(String(p.pot_colour ?? ""))) return false
      if (filters.prices.length) {
        const ok = PRICE_RANGES.some((r) => filters.prices.includes(r.id) && r.test(price))
        if (!ok) return false
      }
      return true
    })
  }, [products, filters])

  const sorted = useMemo(() => {
    const list = [...filtered]
    list.sort((a, b) => {
      switch (sortBy) {
        case "newest":
          return Number(!!b.new_arrival) - Number(!!a.new_arrival)
        case "price-low":
          return a.price - b.price
        case "price-high":
          return b.price - a.price
        default:
          return Number(!!b.featured) - Number(!!a.featured)
      }
    })
    return list
  }, [filtered, sortBy])

  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE))
  const pageItems = sorted.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  useEffect(() => {
    setPage(1)
  }, [filters, sortBy])

  // Card entrance animation
  useEffect(() => {
    if (!productGridRef.current || loading) return
    const ctx = gsap.context(() => {
      gsap.fromTo(
        ".product-card",
        { y: 30, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.5, stagger: 0.05, ease: "power2.out", overwrite: true }
      )
    }, productGridRef)
    return () => ctx.revert()
  }, [loading, page, filtered, sortBy])

  const toggle = (key: keyof Omit<Filters, "combosOnly">, value: string, checked: boolean) =>
    setFilters((f) => ({
      ...f,
      [key]: checked ? [...(f[key] as string[]), value] : (f[key] as string[]).filter((v) => v !== value),
    }))

  // Chips showing what's currently applied
  const activeChips: { key: keyof Omit<Filters, "combosOnly">; value: string; label: string }[] = [
    ...filters.categories.map((v) => ({ key: "categories" as const, value: v, label: v })),
    ...filters.spaces.map((v) => ({ key: "spaces" as const, value: v, label: labelFor(SPACE_OPTIONS, v) })),
    ...filters.functions.map((v) => ({ key: "functions" as const, value: v, label: labelFor(FUNCTION_OPTIONS, v) })),
    ...filters.care.map((v) => ({ key: "care" as const, value: v, label: labelFor(CARE_OPTIONS, v) })),
    ...filters.sizes.map((v) => ({ key: "sizes" as const, value: v, label: v })),
    ...filters.lights.map((v) => ({ key: "lights" as const, value: v, label: v })),
    ...filters.potColours.map((v) => ({ key: "potColours" as const, value: v, label: `${v} pot` })),
    ...filters.prices.map((v) => ({ key: "prices" as const, value: v, label: PRICE_RANGES.find((r) => r.id === v)?.label ?? v })),
  ]
  const hasFilters = activeChips.length > 0 || filters.combosOnly

  const heading = filters.combosOnly
    ? "Plant Combos"
    : filters.spaces.length === 1
      ? `${labelFor(SPACE_OPTIONS, filters.spaces[0])} Plants`
      : filters.functions.length === 1
        ? labelFor(FUNCTION_OPTIONS, filters.functions[0])
        : filters.care.length === 1
          ? labelFor(CARE_OPTIONS, filters.care[0])
          : "All Products"

  const renderFilterPanel = (prefix: string) => (
    <div className="space-y-6">
      <FilterGroup onToggle={toggle} id="category" title="Category" prefix={prefix} stateKey="categories" selected={filters.categories}
        options={CATEGORY_OPTIONS.map((c) => ({ value: c, label: c }))} />
      <Separator />
      <FilterGroup onToggle={toggle} id="space" title="Space" prefix={prefix} stateKey="spaces" selected={filters.spaces}
        options={SPACE_OPTIONS.map((o) => ({ value: o.slug, label: o.label }))} />
      <Separator />
      <FilterGroup onToggle={toggle} id="function" title="Function" prefix={prefix} stateKey="functions" selected={filters.functions}
        options={FUNCTION_OPTIONS.map((o) => ({ value: o.slug, label: o.label }))} />
      <Separator />
      <FilterGroup onToggle={toggle} id="care-level" title="Care level" prefix={prefix} stateKey="care" selected={filters.care}
        options={CARE_OPTIONS.map((o) => ({ value: o.slug, label: o.label }))} />
      {dynamicOptions.sizes.length > 0 && (
        <>
          <Separator />
          <FilterGroup onToggle={toggle} id="size" title="Size" prefix={prefix} stateKey="sizes" selected={filters.sizes}
            options={dynamicOptions.sizes.map((v) => ({ value: v, label: v }))} />
        </>
      )}
      {dynamicOptions.lights.length > 0 && (
        <>
          <Separator />
          <FilterGroup onToggle={toggle} id="light" title="Light" prefix={prefix} stateKey="lights" selected={filters.lights}
            options={dynamicOptions.lights.map((v) => ({ value: v, label: v }))} />
        </>
      )}
      {dynamicOptions.potColours.length > 0 && (
        <>
          <Separator />
          <FilterGroup onToggle={toggle} id="pot-colour" title="Pot colour" prefix={prefix} stateKey="potColours" selected={filters.potColours}
            options={dynamicOptions.potColours.map((v) => ({ value: v, label: v }))} />
        </>
      )}
      <Separator />
      <FilterGroup onToggle={toggle} id="price" title="Price" prefix={prefix} stateKey="prices" selected={filters.prices}
        options={PRICE_RANGES.map((r) => ({ value: r.id, label: r.label }))} />
      {hasFilters && (
        <Button variant="outline" size="sm" className="w-full" onClick={() => setFilters(emptyFilters)}>
          Clear all filters
        </Button>
      )}
    </div>
  )

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    )
  }

  return (
    <div className="flex flex-col">
      {/* Sale banner */}
      <section className="relative h-[38vh] min-h-[280px] w-full overflow-hidden">
        <Image src="/images/Ekondo-110 2.webp" alt="Ekondo Christmas Sale" fill priority className="object-cover" />
        <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/40 to-transparent" />
        <div className={`${wrap} relative h-full flex items-center justify-between gap-6`}>
          <div className="max-w-xl text-white">
            <p className="text-xs sm:text-sm font-semibold tracking-wide mb-2">The Ekondo Christmas Sale</p>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold leading-tight mb-3">Shop Plants, Pots &amp; Gifts</h1>
            <p className="text-sm sm:text-base">
              Up to 50% off plant combos, gifts and more. Use code <span className="font-bold">EK2026</span> at checkout.
            </p>
          </div>
          <div
            className="hidden sm:flex shrink-0 h-28 w-28 md:h-32 md:w-32 rounded-full bg-[#c9574b] text-white shadow-xl flex-col items-center justify-center rotate-[8deg] ring-4 ring-white/30"
            aria-label="Up to 50% off"
          >
            <span className="text-[10px] font-semibold tracking-wide">UP TO</span>
            <span className="text-4xl font-extrabold leading-none">50%</span>
            <span className="text-sm font-bold">OFF</span>
          </div>
        </div>
      </section>

      {/* Trust strip */}
      <section className="bg-primary/5 border-b">
        <div className={`${wrap} py-4 grid grid-cols-2 lg:grid-cols-4 gap-y-3 lg:divide-x lg:divide-border`}>
          {[
            { icon: Leaf, text: "Healthy, curated plants" },
            { icon: Truck, text: "Reliable delivery in Abuja" }, // only keep if ops can fulfil
            { icon: Sprout, text: "Plant care support" },
            { icon: Gift, text: "Gift-ready options" },
          ].map(({ icon: Icon, text }) => (
            <div key={text} className="flex items-center justify-center gap-2 px-3 text-sm font-medium">
              <Icon className="h-5 w-5 text-primary shrink-0" strokeWidth={1.5} /> {text}
            </div>
          ))}
        </div>
      </section>

      {/* Filters + products */}
      <section className="py-10 md:py-14">
        <div className={wrap}>
          <div className="flex flex-col md:flex-row items-start md:items-end justify-between mb-6 gap-4">
            <div>
              <h2 className="text-2xl md:text-3xl font-bold mb-1">{heading}</h2>
              <p className="text-muted-foreground">
                {sorted.length} {sorted.length === 1 ? "product" : "products"} · handcrafted with love and care
              </p>
            </div>

            <div className="flex items-center gap-3 w-full md:w-auto">
              <Sheet>
                <SheetTrigger asChild>
                  <Button variant="outline" className="md:hidden bg-transparent">
                    <Filter className="h-4 w-4 mr-2" /> Filters
                    {hasFilters && <Badge className="ml-2 h-5 px-1.5">{activeChips.length + (filters.combosOnly ? 1 : 0)}</Badge>}
                  </Button>
                </SheetTrigger>
                <SheetContent side="left" className="overflow-y-auto">
                  <SheetHeader>
                    <SheetTitle>Filter Products</SheetTitle>
                    <SheetDescription>Narrow down your search</SheetDescription>
                  </SheetHeader>
                  <div className="py-4">
                    {renderFilterPanel("m")}
                  </div>
                </SheetContent>
              </Sheet>

              <Select value={sortBy} onValueChange={setSortBy}>
                <SelectTrigger className="w-full md:w-[190px]">
                  <SelectValue placeholder="Sort by" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="featured">Featured</SelectItem>
                  <SelectItem value="newest">Newest</SelectItem>
                  <SelectItem value="price-low">Price: Low to High</SelectItem>
                  <SelectItem value="price-high">Price: High to Low</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Active filter chips */}
          {hasFilters && (
            <div className="flex flex-wrap items-center gap-2 mb-6">
              {filters.combosOnly && (
                <button
                  onClick={() => setFilters((f) => ({ ...f, combosOnly: false }))}
                  className="inline-flex items-center gap-1 rounded-full border bg-primary/10 px-3 py-1 text-sm"
                >
                  Combos only <X className="h-3.5 w-3.5" />
                </button>
              )}
              {activeChips.map((c) => (
                <button
                  key={`${c.key}-${c.value}`}
                  onClick={() => toggle(c.key, c.value, false)}
                  className="inline-flex items-center gap-1 rounded-full border bg-primary/10 px-3 py-1 text-sm"
                >
                  {c.label} <X className="h-3.5 w-3.5" />
                </button>
              ))}
            </div>
          )}

          <div className="flex flex-col md:flex-row gap-8">
            {/* Desktop sidebar */}
            <aside id="filters" className="hidden md:block w-64 shrink-0">
              <div className="sticky top-24 pr-2" style={{ maxHeight: "calc(100vh - 7rem)", overflow: "auto" }}>
                <Card className="border-none shadow-md">
                  <CardContent className="p-6">
                    <h3 className="font-bold text-lg mb-4">Filters</h3>
                    {renderFilterPanel("d")}
                  </CardContent>
                </Card>
              </div>
            </aside>

            {/* Grid */}
            <div className="flex-1 min-w-0">
              {error ? (
                <p className="text-center text-muted-foreground py-16">{error}</p>
              ) : pageItems.length === 0 ? (
                <div className="text-center py-16">
                  <p className="text-lg font-medium mb-2">No products match these filters</p>
                  <p className="text-muted-foreground mb-4">Try removing a filter to see more.</p>
                  <Button variant="outline" onClick={() => setFilters(emptyFilters)}>
                    Clear all filters
                  </Button>
                </div>
              ) : (
                <div ref={productGridRef} className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
                  {pageItems.map((product) => {
                    const tags = getTags(product)
                    const hasDiscount = Number(product.discount) > 0
                    return (
                      <Card key={product.id} className="product-card overflow-hidden border-none shadow-md card-organic">
                        <Link href={`/retail/product/${product.id}`} className="relative block aspect-square">
                          <Image
                            src={product.image || "/placeholder.svg"}
                            alt={product.name}
                            fill
                            className="object-cover image-clean"
                          />
                          {hasDiscount ? (
                            <Badge className="absolute top-3 right-3 bg-destructive text-destructive-foreground">
                              -{product.discount}%
                            </Badge>
                          ) : product.new_arrival ? (
                            <Badge className="absolute top-3 right-3 bg-orange text-orange-foreground">New</Badge>
                          ) : product.featured ? (
                            <Badge className="absolute top-3 right-3 bg-primary text-primary-foreground">Featured</Badge>
                          ) : null}
                        </Link>
                        <CardContent className="p-4">
                          <div className="flex flex-wrap items-center gap-1.5 mb-2">
                            <Badge variant="secondary" className="text-xs">{product.category}</Badge>
                            {tags.care.slice(0, 1).map((c) => (
                              <Badge key={c} variant="outline" className="text-xs">{labelFor(CARE_OPTIONS, c)}</Badge>
                            ))}
                          </div>
                          <Link href={`/retail/product/${product.id}`}>
                            <h3 className="font-medium text-lg mb-1 hover:text-primary transition-colors line-clamp-1">
                              {product.name}
                            </h3>
                          </Link>
                          <p className="text-muted-foreground text-sm mb-3 line-clamp-1">{product.description}</p>
                          <div className="flex justify-between items-center gap-2">
                            {hasDiscount ? (
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-lg text-primary">
                                  ₦{Math.round(product.price * (1 - product.discount / 100)).toLocaleString()}
                                </span>
                                <span className="text-sm text-muted-foreground line-through">
                                  ₦{Number(product.price).toLocaleString()}
                                </span>
                              </div>
                            ) : (
                              <span className="font-bold text-lg">₦{Number(product.price).toLocaleString()}</span>
                            )}
                            <AddToCartButton product={product} size="sm" variant="outline" className="btn-gradient-clean" />
                          </div>
                        </CardContent>
                      </Card>
                    )
                  })}
                </div>
              )}

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex justify-center mt-12">
                  <div className="flex items-center gap-2">
                    <Button variant="outline" size="sm" className="bg-transparent" disabled={page === 1} onClick={() => setPage((p) => p - 1)}>
                      Previous
                    </Button>
                    {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => (
                      <Button
                        key={n}
                        size="sm"
                        variant={n === page ? "default" : "outline"}
                        className={n === page ? "btn-gradient-clean" : "bg-transparent"}
                        onClick={() => setPage(n)}
                      >
                        {n}
                      </Button>
                    ))}
                    <Button variant="outline" size="sm" className="bg-transparent" disabled={page === totalPages} onClick={() => setPage((p) => p + 1)}>
                      Next
                    </Button>
                  </div>
                </div>
              )}

              <div className="mt-12 rounded-xl bg-primary/5 p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                  <p className="font-semibold">Not sure what to pick?</p>
                  <p className="text-sm text-muted-foreground">Browse by space, function or care level, or send a plant as a gift.</p>
                </div>
                <Button asChild variant="outline" className="bg-transparent">
                  <Link href="/gifting">
                    Gifts &amp; plantable paper <ArrowRight className="ml-2 h-4 w-4" />
                  </Link>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}

// useSearchParams needs a Suspense boundary for `next build`
export default function RetailPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center min-h-screen">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      }
    >
      <RetailContent />
    </Suspense>
  )
}
