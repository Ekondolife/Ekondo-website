"use client"

import { useEffect, useState, type ReactNode } from "react"
import {
  ArrowRight,
  CalendarDays,
  Building2,
  ChevronLeft,
  ChevronRight,
  Droplets,
  Feather,
  FileText,
  Gift,
  Leaf,
  MapPin,
  MessageCircle,
  Palette,
  Smile,
  Sprout,
  Tag,
  Truck,
  Users,
  Wind,
} from "lucide-react"
import Image from "next/image"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import NewsletterSignup from "@/components/newsletter-signup"
import TestimonialCarousel from "@/components/testimonial-carousel"
import BlogPreview from "@/components/blog-preview"
import InstagramFeed from "@/components/instagram-feed"
import PartnersCarousel from "@/components/partners-carousel"
import { PlantDoctorChat } from "@/components/plant-doctor-chat"
import { AddToCartButton } from "@/components/add-to-cart-button"
import { supabase } from "@/lib/supabaseClient"
import gsap from "gsap"
import { ScrollTrigger } from "gsap/ScrollTrigger"

gsap.registerPlugin(ScrollTrigger)

/* ---------------------------------------------------------------------------
 * Layout: wider than the old `container` so the page breathes on large screens.
 * ------------------------------------------------------------------------- */
const wrap = "mx-auto w-full max-w-[1400px] px-4 sm:px-6 lg:px-10"
const sectionY = "py-10 md:py-14"

/* ---------------------------------------------------------------------------
 * Content. Swap the image paths / prices / dates here — nothing else to touch.
 * Images marked TODO are temporary stand-ins using files you already have.
 * ------------------------------------------------------------------------- */
const WHATSAPP_URL = "https://wa.me/2349129937792"

const heroSlides = [
  {
    promo: true,
    festival: true,
    image: "/images/southside-calabar.PNG",
    title: "Southside Festival, Calabar",
    link: "/experience/southside-festival-calabar",
  },
  { promo: true, image: "/images/homepage.webp", title: "Bring Nature Home This Season.", link: "/" },
  { promo: true, image: "/images/Gift_plant.webp", title: "Gift a plant", link: "/gifting" },
  { promo: true, image: "/images/soilmate.webp", title: "Find your Soilmate", link: "/" },
]

const trustItems = [
  { icon: Leaf, line1: "Healthy,", line2: "Curated Plants" },
  { icon: Truck, line1: "Reliable", line2: "Delivery in Abuja" }, // only keep if ops can fulfil
  { icon: Sprout, line1: "Plant Care", line2: "Support" },
  { icon: Gift, line1: "Gift-Ready", line2: "Options" },
]

const spaces = [
  { name: "Living Room Combo", href: "/retail?space=living-room", image: "/images/Ekondo-pot.JPG" }, // TODO
  { name: "Bedroom Combo", href: "/retail?space=bedroom", image: "/images/Ekondo Products/Aglaonema__Blue_Mide-scaled.webp" }, // TODO
  { name: "Office Combo", href: "/retail?space=office", image: "/images/Ekondo Products/Blue-Chidi.webp" }, // TODO
]

const functions = [
  { name: "Air Purifiers", text: "A popular pick for indoor greenery.", href: "/retail?function=air-purifiers", icon: Wind },
  { name: "Colourful Foliage", text: "Pink, red and variegated leaves.", href: "/retail?function=colourful-foliage", icon: Palette },
  { name: "Mood & Wellbeing", text: "Plants for a calmer, more inviting space.", href: "/retail?function=mood-wellbeing", icon: Smile },
]

const careLevels = [
  { name: "Low Maintenance", text: "Easy going, little attention needed.", href: "/retail?care=low-maintenance", icon: Feather },
  { name: "Take Responsibility", text: "Rewards a more attentive routine.", href: "/retail?care=take-responsibility", icon: Droplets },
  { name: "Beginner Friendly", text: "Forgiving, with simple care steps.", href: "/retail?care=beginner-friendly", icon: Sprout },
]

// Real bundles from your products table (ids 17-19). Prices here are only a fallback:
// live prices are read from Supabase on load, so the SQL repricing flows through automatically.
const combos = [
  {
    id: 17,
    name: "Bundle of Joy",
    description: "1 Murna and 1 Mide. Perfect for tables, shelves and gifts",
    image: "https://azqxtwrutirrzhoceeka.supabase.co/storage/v1/object/public/products/bundle%20of%20joy.webp",
    price: 75000,
  },
  {
    id: 18,
    name: "Evergreen Indoor Bundle",
    description: "1 Murna and 1 Mide. Perfect for tables, shelves and gifts",
    image: "https://azqxtwrutirrzhoceeka.supabase.co/storage/v1/object/public/products/evergreen_indoor_bundle.webp",
    price: 65000,
  },
  {
    id: 19,
    name: "Evergreen Gift Basket",
    description: "1 Murna, 1 Mide and 1 rattan basket",
    image: "https://azqxtwrutirrzhoceeka.supabase.co/storage/v1/object/public/products/evergreen_gift_basket.webp",
    price: 75000,
  },
]

const savingsTiers = [
  { icon: Sprout, label: "Single Plant", value: "10% – 17% OFF" },
  { icon: Sprout, label: "Any 2 Plants", value: "20% – 30% OFF" },
  { icon: Sprout, label: "Any 3 Plants", value: "30% – 50% OFF" },
]

const products = [
  {
    id: 1,
    image: "/images/Ekondo Products/Size_B_Baby_Rubber_in_a_Purple_Chidi-scaled.webp",
    name: "Baby Rubber Plant",
    description: "Size B in Purple Chidi pot",
    price: 32500,
  },
  {
    id: 2,
    image: "/images/Ekondo Products/Aglaonema__Blue_Mide-scaled.webp",
    name: "Aglaonema Plant",
    description: "Beautiful foliage in Blue Mide pot",
    price: 32500,
  },
  {
    id: 7,
    image: "/images/Ekondo Products/Blue-Chidi.webp",
    name: "Blue Chidi Pot",
    description: "Handcrafted ceramic planter",
    price: 19500,
  },
  {
    id: 8,
    image: "/images/Ekondo Products/Yellow-Edak-1-scaled.webp",
    name: "Yellow Edak Pot",
    description: "Traditional African design",
    price: 11700,
  },
]

const productFilters = ["Plant type", "Size", "Light", "Care level", "Pot colour"]

const giftPoints = [
  { icon: Tag, title: "Bulk Discounts", text: "For events, corporate gifting and more." },
  { icon: Gift, title: "Complimentary Gift Note", text: "Card size (10 × 7 cm)." },
  { icon: FileText, title: "A6 Gift Note", text: "Add a personal message (10.5 × 14.8 cm)." },
]

const community = [
  {
    title: "Corporate styling & maintenance",
    text: "Plant maintenance, landscaping, installations and biophilic styling for homes and offices.",
    image: "/images/guy working.jpg",
    href: "/services",
    cta: "Book a Service",
    icon: Building2,
  },
  {
    title: "Spaces",
    text: "Ekondo Park, pop-up shops and rentable community spaces.",
    image: "/images/ekondo event.jpg",
    href: "/spaces",
    cta: "Discover Our Spaces",
    icon: MapPin,
  },
  {
    title: "Nature Hosts",
    text: "Be the welcoming face of Ekondo at events and pop-ups, and earn rewards while you do it.",
    image: "/images/two_girls.webp",
    href: "/nature-host",
    cta: "Become a Nature Host",
    icon: Users,
  },
]

/* ---------------------------------------------------------------------------
 * Small helpers
 * ------------------------------------------------------------------------- */

// Defined outside Home so it isn't re-created (and remounted) on every render.
function ClickableSlide({ link, children }: { link: string; children: ReactNode }) {
  if (link.startsWith("http")) {
    return (
      <a href={link} target="_blank" rel="noopener noreferrer" className="absolute inset-0 block cursor-pointer">
        {children}
      </a>
    )
  }
  if (link !== "/") {
    return (
      <Link href={link} className="absolute inset-0 block cursor-pointer">
        {children}
      </Link>
    )
  }
  return <>{children}</>
}

function SectionIntro({
  eyebrow,
  title,
  text,
  href,
  cta,
}: {
  eyebrow?: string
  title: string
  text?: string
  href?: string
  cta?: string
}) {
  return (
    <div>
      {eyebrow && <p className="text-xs font-semibold tracking-wide text-primary mb-2">{eyebrow}</p>}
      <h2 className="text-3xl md:text-4xl font-bold leading-tight mb-3 js-section-title">{title}</h2>
      {text && <p className="text-muted-foreground mb-4 max-w-xs">{text}</p>}
      {href && cta && (
        <Link href={href} className="inline-flex items-center gap-2 text-sm font-semibold underline underline-offset-4 hover:text-primary js-hover">
          {cta} <ArrowRight className="h-4 w-4" />
        </Link>
      )}
    </div>
  )
}

const money = (n: number) => `₦${n.toLocaleString()}`

/* ---------------------------------------------------------------------------
 * Page
 * ------------------------------------------------------------------------- */
export default function Home() {
  const [currentSlide, setCurrentSlide] = useState(0)
  const [isAutoPlaying, setIsAutoPlaying] = useState(true)
  const [events, setEvents] = useState<any[]>([])
  // Live prices from Supabase (falls back to the static prices above if the request fails)
  const [livePrices, setLivePrices] = useState<Record<number, number>>({})
  const priceOf = (p: { id: number; price: number }) => livePrices[p.id] ?? p.price

  useEffect(() => {
    supabase.from("events").select("slug,title,short_description,starts_at,ends_at,recurrence_text,venue,city,cover_image")
      .eq("status", "active").eq("featured", true).order("starts_at", { ascending: true })
      .then(({ data, error }) => {
        if (error) { console.error("Unable to load featured events:", error); return }
        setEvents((data ?? []).filter((event: any) => event.recurrence_text || !event.starts_at || new Date(event.ends_at || event.starts_at).getTime() >= Date.now()).map((event: any) => ({
          title: event.title,
          note: event.short_description,
          date: event.recurrence_text || (event.starts_at ? new Date(event.starts_at).toLocaleDateString("en-NG", { dateStyle: "medium" }) : "Schedule coming soon"),
          place: [event.venue, event.city].filter(Boolean).join(", "),
          image: event.cover_image || "/images/ekondo event.jpg",
          href: `/experience/${event.slug}`,
        })))
      })
  }, [])

  // Auto-play carousel
  useEffect(() => {
    if (!isAutoPlaying) return
    const interval = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % heroSlides.length)
    }, 6000)
    return () => clearInterval(interval)
  }, [isAutoPlaying])

  const pauseThenResume = () => {
    setIsAutoPlaying(false)
    setTimeout(() => setIsAutoPlaying(true), 3000)
  }
  const goToSlide = (index: number) => {
    setCurrentSlide(index)
    pauseThenResume()
  }
  const nextSlide = () => {
    setCurrentSlide((prev) => (prev + 1) % heroSlides.length)
    pauseThenResume()
  }
  const prevSlide = () => {
    setCurrentSlide((prev) => (prev - 1 + heroSlides.length) % heroSlides.length)
    pauseThenResume()
  }

  // GSAP animations
  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.from(".js-hero-title", { y: 24, opacity: 0, duration: 1.1, ease: "power3.out", stagger: 0.12, delay: 0.1 })

      gsap.utils.toArray<HTMLElement>(".js-section-title").forEach((el) => {
        gsap.from(el, {
          scrollTrigger: { trigger: el, start: "top 85%" },
          y: 20,
          opacity: 0,
          duration: 0.9,
          ease: "power3.out",
        })
      })

      gsap.utils.toArray<HTMLElement>(".js-card").forEach((el) => {
        gsap.fromTo(
          el,
          { y: 26, opacity: 0, filter: "blur(6px)" },
          {
            scrollTrigger: { trigger: el, start: "top 90%" },
            y: 0,
            opacity: 1,
            filter: "blur(0px)",
            duration: 0.9,
            ease: "power2.out",
          }
        )
      })

      const lift = (selector: string) => {
        document.querySelectorAll(selector).forEach((el) => {
          el.addEventListener("mouseenter", () => gsap.to(el, { y: -2, scale: 1.02, duration: 0.25, ease: "power2.out" }))
          el.addEventListener("mouseleave", () => gsap.to(el, { y: 0, scale: 1, duration: 0.25, ease: "power2.out" }))
        })
      }
      lift(".js-hover, .js-card")
    })
    return () => ctx.revert()
  }, [])

  // Pull live prices so the homepage never drifts from the database
  useEffect(() => {
    const load = async () => {
      try {
        const ids = [...products, ...combos].map((p) => p.id)
        const { data, error } = await supabase.from("products").select("id, price").in("id", ids)
        if (error || !data) return
        setLivePrices(Object.fromEntries(data.map((r: any) => [Number(r.id), Number(r.price)])))
      } catch (e) {
        console.error("Could not load live prices", e)
      }
    }
    load()
  }, [])

  return (
    <div className="flex flex-col">
      {/* 01 — Hero ------------------------------------------------------- */}
      <section
        className="relative h-[68vh] sm:h-[70vh] md:h-[78vh] min-h-[420px] w-full overflow-hidden"
        onMouseEnter={() => setIsAutoPlaying(false)}
        onMouseLeave={() => setIsAutoPlaying(true)}
      >
        <div className="relative w-full h-full">
          {heroSlides.map((slide, index) => (
            <div
              key={index}
              className={`absolute inset-0 transition-opacity duration-1000 ${
                index === currentSlide ? "opacity-100 z-20" : "opacity-0 z-10 pointer-events-none"
              }`}
              aria-hidden={index !== currentSlide}
            >
              {slide.festival ? (
                <>
                  <Image src={slide.image} alt={slide.title} fill priority className="object-cover" />
                  <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/35 to-transparent md:to-transparent pointer-events-none" />

                  <div className={`${wrap} relative h-full flex items-center`}>
                    <div className="max-w-xl text-white">
                      <p className="text-xs sm:text-sm font-semibold tracking-wide mb-3 js-hero-title">
                        Southside Festival · Calabar
                      </p>
                      <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold leading-[1.05] drop-shadow-lg mb-4 js-hero-title">
                        {slide.title}
                      </h1>
                      <p className="text-base sm:text-lg mb-7 js-hero-title">
                        Tickets are ₦5,000.
                      </p>
                      <div className="flex flex-wrap gap-3 js-hero-title">
                        <Button
                          asChild
                          size="lg"
                          className="border border-[#758176] text-white transition-[filter,transform] duration-200 hover:-translate-y-px hover:brightness-105"
                          style={{
                            backgroundImage: "linear-gradient(170deg, #526357 0%, #39463c 100%)",
                            boxShadow: "inset 0 1px 0 rgba(255, 255, 255, 0.12)",
                          }}
                        >
                          <Link href={slide.link}>
                            Get tickets <ArrowRight className="ml-2 h-4 w-4" />
                          </Link>
                        </Button>
                      </div>
                    </div>
                  </div>
                </>
              ) : slide.promo ? (
                <>
                  <Image src={slide.image} alt="Ekondo Christmas Sale" fill priority className="object-cover" />
                  <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/35 to-transparent md:to-transparent pointer-events-none" />

                  <div className={`${wrap} relative h-full flex items-center`}>
                    <div className="max-w-xl text-white">
                      <p className="text-xs sm:text-sm font-semibold tracking-wide mb-3 js-hero-title">
                        The Ekondo Christmas Sale
                      </p>
                      <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold leading-[1.05] drop-shadow-lg mb-4 js-hero-title">
                        {slide.title}
                      </h1>
                      <p className="text-base sm:text-lg mb-7 js-hero-title">
                        Up to 50% off plant combos, gifts and more.
                        <span className="block mt-1 text-sm font-semibold">Use code EK2026 at checkout.</span>
                      </p>
                      <div className="flex flex-wrap gap-3 js-hero-title">
                        <Button asChild size="lg" className="btn-gradient-clean js-hover">
                          <Link href="/retail">
                            Shop Plants <ArrowRight className="ml-2 h-4 w-4" />
                          </Link>
                        </Button>
                        <Button
                          asChild
                          size="lg"
                          variant="outline"
                          className="bg-white/95 text-gray-900 hover:bg-white hover:text-gray-900 dark:bg-white/95 dark:text-gray-900 dark:hover:bg-white dark:hover:text-gray-900 border-transparent js-hover"
                        >
                          <Link href="/retail?collection=combos">Explore Plant Combos</Link>
                        </Button>
                      </div>
                    </div>
                  </div>

                  <div
                    className="absolute z-30 right-5 bottom-16 md:right-[8%] md:bottom-[22%] h-24 w-24 md:h-36 md:w-36 rounded-full bg-[#c9574b] text-white shadow-xl flex flex-col items-center justify-center rotate-[8deg] ring-4 ring-white/30"
                    aria-label="Up to 50% off"
                  >
                    <span className="text-[10px] md:text-xs font-semibold tracking-wide">UP TO</span>
                    <span className="text-3xl md:text-5xl font-extrabold leading-none">50%</span>
                    <span className="text-xs md:text-base font-bold tracking-wide">OFF</span>
                  </div>
                </>
              ) : (
                <ClickableSlide link={slide.link}>
                  <Image src={slide.image} alt={slide.title} fill className="object-contain md:object-cover w-full h-full" />
                </ClickableSlide>
              )}
            </div>
          ))}
        </div>

        <button
          onClick={prevSlide}
          className="absolute left-3 top-1/2 -translate-y-1/2 z-40 bg-black/30 hover:bg-black/50 text-white p-2.5 md:p-3 rounded-full transition-all backdrop-blur-sm"
          aria-label="Previous slide"
        >
          <ChevronLeft className="h-5 w-5 md:h-6 md:w-6" />
        </button>
        <button
          onClick={nextSlide}
          className="absolute right-3 top-1/2 -translate-y-1/2 z-40 bg-black/30 hover:bg-black/50 text-white p-2.5 md:p-3 rounded-full transition-all backdrop-blur-sm"
          aria-label="Next slide"
        >
          <ChevronRight className="h-5 w-5 md:h-6 md:w-6" />
        </button>

        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-40 flex gap-2">
          {heroSlides.map((_, index) => (
            <button
              key={index}
              onClick={() => goToSlide(index)}
              className={`rounded-full transition-all ${
                index === currentSlide ? "h-2 w-8 bg-white" : "h-2 w-2 bg-white/50 hover:bg-white/75"
              }`}
              aria-label={`Go to slide ${index + 1}`}
            />
          ))}
        </div>
      </section>

      {/* 02 — Trust strip ------------------------------------------------ */}
      <section className="bg-primary/5 border-b">
        <div className={`${wrap} py-5`}>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-y-5 lg:divide-x lg:divide-border">
            {trustItems.map(({ icon: Icon, line1, line2 }) => (
              <div key={line2} className="flex items-center justify-center gap-3 px-4">
                <Icon className="h-8 w-8 text-primary shrink-0" strokeWidth={1.5} />
                <p className="text-sm font-medium leading-snug">
                  {line1}
                  <br />
                  {line2}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 03 — Shop by Space ---------------------------------------------- */}
      <section className={sectionY}>
        <div className={`${wrap} grid lg:grid-cols-[260px_1fr] gap-8 items-center`}>
          <SectionIntro
            eyebrow="Shop by space"
            title="Plants for Every Space"
            text="Curated combinations for your living room, bedroom or office."
            href="/retail?collection=combos"
            cta="Explore All Combos"
          />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 md:gap-6">
            {spaces.map((space) => (
              <Link
                key={space.name}
                href={space.href}
                className="group relative block aspect-[4/3] sm:aspect-[4/5] lg:aspect-[4/3] overflow-hidden rounded-xl js-card"
              >
                <Image
                  src={space.image}
                  alt={space.name}
                  fill
                  className="object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent" />
                <span className="absolute bottom-4 left-4 right-4 text-white font-semibold text-lg flex items-center gap-2">
                  {space.name} <ArrowRight className="h-4 w-4" />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 04 + 05 — Shop by Function / Shop by Care ----------------------- */}
      <section className={`${sectionY} bg-primary/5`}>
        <div className={`${wrap} space-y-12`}>
          {[
            { eyebrow: "Shop by function", title: "Find Plants by Purpose", text: "Browse by the look and feel you want at home.", items: functions },
            { eyebrow: "Shop by care", title: "Find Plants by Care Level", text: "From set-and-forget to hands-on.", items: careLevels },
          ].map((row) => (
            <div key={row.title} className="grid lg:grid-cols-[260px_1fr] gap-8 items-center">
              <SectionIntro eyebrow={row.eyebrow} title={row.title} text={row.text} />
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 md:gap-6">
                {row.items.map(({ icon: Icon, name, text, href }) => (
                  <Link key={name} href={href} className="block js-card">
                    <Card className="h-full border-none shadow-md hover:shadow-lg transition-shadow">
                      <CardContent className="p-6 flex flex-col gap-3">
                        <div className="h-11 w-11 rounded-full bg-primary/10 flex items-center justify-center">
                          <Icon className="h-5 w-5 text-primary" />
                        </div>
                        <h3 className="font-semibold text-lg">{name}</h3>
                        <p className="text-sm text-muted-foreground">{text}</p>
                        <span className="mt-auto inline-flex items-center gap-1 text-sm font-medium text-primary">
                          Shop now <ArrowRight className="h-4 w-4" />
                        </span>
                      </CardContent>
                    </Card>
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 06 — Featured combos -------------------------------------------- */}
      <section className={sectionY}>
        <div className={`${wrap} grid lg:grid-cols-[260px_1fr] gap-8 items-center`}>
          <SectionIntro
            eyebrow="Best-selling bundles"
            title="Plant Combos You’ll Love"
            text="Thoughtfully designed combinations with built-in savings."
            href="/retail?collection=combos"
            cta="View All Bundles"
          />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 md:gap-6">
            {combos.map((combo) => (
              <Card key={combo.id} className="overflow-hidden border-none shadow-md card-organic js-card">
                <div className="relative aspect-[4/3]">
                  <Image src={combo.image} alt={combo.name} fill className="object-cover" />
                  <Badge className="absolute top-3 left-3 bg-primary text-primary-foreground">Christmas Sale</Badge>
                </div>
                <CardContent className="p-4">
                  <h3 className="font-semibold mb-1">{combo.name}</h3>
                  <p className="text-sm text-muted-foreground mb-3">{combo.description}</p>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold">{money(priceOf(combo))}</span>
                    <AddToCartButton
                      product={{ id: combo.id, name: combo.name, description: combo.description, price: priceOf(combo), image: combo.image }}
                      size="sm"
                      variant="outline"
                      className="bg-transparent"
                    />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* More Plants, Bigger Savings ------------------------------------- */}
      <section className="bg-primary/10">
        <div className={`${wrap} py-6 grid md:grid-cols-4 gap-5 md:gap-0 md:divide-x md:divide-border items-center`}>
          <h2 className="text-2xl font-bold md:pr-6 js-section-title">
            More Plants,
            <br />
            Bigger Savings
          </h2>
          {savingsTiers.map(({ icon: Icon, label, value }) => (
            <div key={label} className="flex items-center gap-4 md:justify-center md:px-4">
              <Icon className="h-9 w-9 text-primary shrink-0" strokeWidth={1.5} />
              <div>
                <p className="text-sm font-medium">{label}</p>
                <p className="text-lg font-extrabold text-red-700 dark:text-red-400">{value}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 07 — Individual plants ------------------------------------------ */}
      <section className={sectionY}>
        <div className={wrap}>
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
            <div>
              <h2 className="text-3xl md:text-4xl font-bold mb-2 js-section-title">Shop Individual Plants</h2>
              <p className="text-muted-foreground">Pick your plant, pair it with a pot, and save more when you add more.</p>
            </div>
            <Link href="/retail" className="text-primary hover:underline js-hover">
              View all products <ArrowRight className="inline-block ml-1 h-4 w-4" />
            </Link>
          </div>

          {/* Quick filter entry points — full filtering lives on /retail */}
          <div className="flex flex-wrap gap-2 mb-8">
            <span className="text-sm text-muted-foreground self-center mr-1">Filter by</span>
            {productFilters.map((f) => (
              <Link
                key={f}
                href={`/retail?filter=${encodeURIComponent(f.toLowerCase().replace(/\s+/g, "-"))}`}
                className="rounded-full border px-4 py-1.5 text-sm hover:bg-primary/10 hover:border-primary transition-colors"
              >
                {f}
              </Link>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {products.map((item) => (
              <Card key={item.id} className="overflow-hidden border-none shadow-md card-organic js-card">
                <div className="relative aspect-square">
                  <Image src={item.image || "/placeholder.svg"} alt={item.name} fill className="object-cover" />
                </div>
                <CardContent className="p-4">
                  <h3 className="font-medium text-lg mb-1">{item.name}</h3>
                  <p className="text-muted-foreground text-sm mb-2">{item.description}</p>
                  <div className="flex justify-between items-center">
                    <span className="font-bold">{money(priceOf(item))}</span>
                    <AddToCartButton product={{ ...item, price: priceOf(item) }} size="sm" variant="outline" className="bg-transparent" />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* 08 — Gifts & plantable paper ------------------------------------ */}
      <section className="bg-primary/5">
        <div className={`${wrap} py-10 md:py-14 grid lg:grid-cols-2 gap-8 lg:gap-14 items-center`}>
          <div className="relative aspect-[16/10] rounded-xl overflow-hidden">
            <Image src="/images/Gift_plant.webp" alt="Gift plants and plantable paper" fill className="object-cover" /> {/* TODO: plantable paper photo */}
          </div>
          <div>
            <p className="text-xs font-semibold tracking-wide text-primary mb-2">Gifts & plantable paper</p>
            <h2 className="text-3xl md:text-4xl font-bold leading-tight mb-3 js-section-title">
              Sustainable Stationery That Grows
            </h2>
            <p className="text-muted-foreground mb-6 max-w-lg">
              Gift bundles, cards, notes and branded stationery made from seed paper.
            </p>
            <ul className="space-y-4 mb-7">
              {giftPoints.map(({ icon: Icon, title, text }) => (
                <li key={title} className="flex items-start gap-3">
                  <Icon className="h-6 w-6 text-primary mt-0.5 shrink-0" strokeWidth={1.5} />
                  <div>
                    <p className="font-semibold leading-tight">{title}</p>
                    <p className="text-sm text-muted-foreground">{text}</p>
                  </div>
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap gap-3">
              <Button asChild className="btn-gradient-clean js-hover">
                <Link href="/gifting">
                  Shop Gifts <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
              <Button asChild variant="outline" className="js-hover">
                <Link href="/gifting">Bulk Purchase & Custom Brand</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* 09 — Upcoming experiences --------------------------------------- */}
      <section className={sectionY}>
        <div className={`${wrap} grid lg:grid-cols-[260px_1fr] gap-8 items-center`}>
          <SectionIntro
            eyebrow="Upcoming events"
            title="Experiences with Ekondo"
            text="Plants, people, creativity and community."
            href="/experience"
            cta="See All Events"
          />
          <div className="grid grid-cols-1 xl:grid-cols-3 md:grid-cols-2 gap-4 md:gap-6">
            {events.map((event) => (
              <Link key={event.title} href={event.href} className="block js-card">
                <Card className="overflow-hidden border-none shadow-md h-full flex flex-col lg:flex-row">
                  <div className="relative h-40 w-full shrink-0 lg:h-auto lg:w-[42%] lg:min-h-[190px]">
                    <Image src={event.image} alt={event.title} fill className="object-cover" />
                  </div>
                  <CardContent className="min-w-0 p-4 flex flex-col justify-center gap-2">
                    <h3 className="font-semibold text-lg leading-tight break-words">{event.title}</h3>
                    <p className="text-xs text-muted-foreground">{event.note}</p>
                    <p className="text-xs flex items-center gap-1.5">
                      <CalendarDays className="h-3.5 w-3.5 shrink-0" /> {event.date}
                    </p>
                    <p className="text-xs flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 shrink-0" /> {event.place}
                    </p>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 10 — Services & community --------------------------------------- */}
      <section className={`${sectionY} bg-primary/5`}>
        <div className={wrap}>
          <h2 className="text-3xl md:text-4xl font-bold mb-8 js-section-title">Services & Community</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {community.map(({ title, text, image, href, cta, icon: Icon }) => (
              <Card key={title} className="overflow-hidden border-none shadow-md card-organic js-card">
                <div className="relative aspect-[16/10]">
                  <Image src={image} alt={title} fill className="object-cover" />
                </div>
                <CardContent className="p-5">
                  <div className="flex items-center gap-2 mb-2">
                    <Icon className="h-5 w-5 text-primary" />
                    <h3 className="font-semibold text-lg">{title}</h3>
                  </div>
                  <p className="text-sm text-muted-foreground mb-4">{text}</p>
                  <Button asChild size="sm" className="btn-gradient-clean js-hover">
                    <Link href={href}>
                      {cta} <ArrowRight className="ml-2 h-4 w-4" />
                    </Link>
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* 11 — Reviews & journal ------------------------------------------ */}
      <section className={sectionY}>
        <div className={wrap}>
          <h2 className="text-3xl md:text-4xl font-bold text-center mb-8 js-section-title">What Our Community Says</h2>
          <TestimonialCarousel />
        </div>
      </section>

      <section className={sectionY}>
        <div className={wrap}>
          <div className="flex items-center justify-between gap-4 mb-8">
            <h2 className="text-2xl md:text-4xl font-bold js-section-title">From Our Journal</h2>
            <Button asChild className="btn-gradient-clean js-hover">
              <Link href="/journal">Read More</Link>
            </Button>
          </div>
          <BlogPreview />
        </div>
      </section>

      {/* Instagram + partners (kept from the old page) ------------------- */}
      <section className={sectionY}>
        <div className={wrap}>
          <InstagramFeed />
          <div className="text-center mt-8">
            <Button variant="outline" size="lg" asChild className="btn-gradient-clean js-hover">
              <a href="https://www.instagram.com/ekondolife/" target="_blank" rel="noopener noreferrer">
                Follow @ekondolife
              </a>
            </Button>
          </div>
        </div>
      </section>

      <section className={sectionY}>
        <div className={wrap}>
          <h2 className="text-3xl md:text-4xl font-bold text-center mb-8 js-section-title">Meet Our Partners</h2>
          <PartnersCarousel />
        </div>
      </section>

      <PlantDoctorChat />


      {/* 12 — Email / WhatsApp ------------------------------------------- */}
      <section className={`${sectionY} bg-primary/5`}>
        <div className={wrap}>
          <div className="max-w-2xl mx-auto text-center">
            <h2 className="text-3xl md:text-4xl font-bold mb-4 js-section-title">Join the Ekondo Community</h2>
            <p className="text-muted-foreground mb-8">
              Get plant-care tips, event invites and campaign offers by email or WhatsApp.
            </p>
            <NewsletterSignup />
            <div className="mt-6">
              <Button asChild variant="outline" className="js-hover">
                <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer">
                  <MessageCircle className="mr-2 h-4 w-4" /> Chat with us on WhatsApp
                </a>
              </Button>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
