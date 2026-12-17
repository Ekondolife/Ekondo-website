"use client"

import { Calendar, Clock, MapPin, Users, ArrowRight } from "lucide-react"
import Image from "next/image"
import Link from "next/link"
import { useMemo, useState, useEffect, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { supabase } from "@/lib/supabaseClient"
import { gsap } from "gsap"
import { ScrollTrigger } from "gsap/ScrollTrigger"

gsap.registerPlugin(ScrollTrigger)

export default function ExperiencePage() {
  const [typeFilter, setTypeFilter] = useState<string>("all")
  const [dateSort, setDateSort] = useState<string>("date")
  const [experiences, setExperiences] = useState<any[]>([])
  const [loadingEvents, setLoadingEvents] = useState(true)
  const [eventsError, setEventsError] = useState("")

  useEffect(() => {
    let active = true
    supabase.from("events").select("*").eq("status", "active").order("featured", { ascending: false }).order("starts_at", { ascending: true }).then(({ data, error }) => {
      if (!active) return
      if (error) {
        console.error("Unable to load events:", error)
        setEventsError(`Could not load experiences: ${error.message}`)
        setLoadingEvents(false)
        return
      }
      const now = Date.now()
      setExperiences((data ?? []).filter((event: any) => event.recurrence_text || !event.starts_at || new Date(event.ends_at || event.starts_at).getTime() >= now).map((event: any) => ({
        id: event.slug,
        title: event.title,
        description: event.short_description,
        longDescription: event.long_description,
        date: event.recurrence_text || (event.starts_at ? new Date(event.starts_at).toLocaleDateString("en-NG", { dateStyle: "long" }) : "Schedule coming soon"),
        sortDate: event.starts_at ? new Date(event.starts_at).getTime() : Number.MAX_SAFE_INTEGER,
        time: event.starts_at ? new Date(event.starts_at).toLocaleTimeString("en-NG", { hour: "numeric", minute: "2-digit" }) : "Check schedule",
        location: [event.venue, event.city].filter(Boolean).join(", "),
        price: Number(event.ticket_price || 0),
        capacity: Number(event.ticket_capacity || 0),
        spotsLeft: event.ticket_capacity == null ? null : Math.max(0, Number(event.ticket_capacity) - Number(event.tickets_sold || 0)),
        type: "event",
        image: event.cover_image || "/images/ekondo event.jpg",
        featured: Boolean(event.featured),
      })).sort((a: any, b: any) => a.sortDate - b.sortDate))
      setLoadingEvents(false)
    })
    return () => { active = false }
  }, [])

  // Refs for animations
  const heroRef = useRef<HTMLDivElement>(null)
  const featuredSectionRef = useRef<HTMLElement>(null)
  const allExperiencesSectionRef = useRef<HTMLElement>(null)

  const featuredExperiences = experiences.filter((experience) => experience.featured)

  const allExperiences = useMemo(() => {
    const filtered = experiences.filter((exp) => {
      if (typeFilter === "all") return true
      return exp.type.toLowerCase() === typeFilter
    })

    const getDatePriority = (dateStr: string): number => {
      if (!dateStr) return 999999
      const lower = dateStr.toLowerCase()
      if (lower.includes("every ")) return Number.MAX_SAFE_INTEGER - 1
      const parsed = Date.parse(dateStr)
      if (!Number.isNaN(parsed)) return parsed
      return 1
    }

    const sorted = [...filtered].sort((a, b) => {
      if (dateSort === "date") {
      return a.sortDate - b.sortDate || getDatePriority(a.date) - getDatePriority(b.date)
      }
      return 0
    })

    return sorted
  }, [experiences, typeFilter, dateSort])

// Hero section animations
useEffect(() => {
  if (!heroRef.current) return
  const ctx = gsap.context(() => {
    gsap.from(".hero-title", {
      y: 40,
      opacity: 0,
      duration: 1,
      ease: "power3.out",
    })
    gsap.from(".hero-description", {
      y: 30,
      opacity: 0,
      duration: 1,
      delay: 0.2,
      ease: "power3.out",
    })
  }, heroRef)
  return () => ctx.revert()
}, [])

  // Featured experiences animations - simplified like retail
  useEffect(() => {
    if (!featuredSectionRef.current || featuredExperiences.length === 0) return
    const ctx = gsap.context(() => {
      gsap.from(".featured-title", {
        scrollTrigger: { trigger: ".featured-title", start: "top 85%" },
        y: 24,
        opacity: 0,
        duration: 0.7,
        ease: "power3.out",
      })

      gsap.from(".featured-card", {
        scrollTrigger: { trigger: featuredSectionRef.current, start: "top 80%" },
        y: 60,
        opacity: 0,
        duration: 0.6,
        stagger: 0.12,
        ease: "power3.out",
      })
    }, featuredSectionRef)
    return () => ctx.revert()
  }, [featuredExperiences])

  // All experiences animations - simplified like retail
  useEffect(() => {
    if (!allExperiencesSectionRef.current) return
    const ctx = gsap.context(() => {
      gsap.from(".all-experiences-header", {
        scrollTrigger: { trigger: ".all-experiences-header", start: "top 85%" },
        y: 24,
        opacity: 0,
        duration: 0.7,
        ease: "power3.out",
      })

      gsap.from(".filter-controls", {
        scrollTrigger: { trigger: ".filter-controls", start: "top 85%" },
        y: 20,
        opacity: 0,
        duration: 0.6,
        ease: "power3.out",
      })

      gsap.from(".experience-card", {
        scrollTrigger: { trigger: allExperiencesSectionRef.current, start: "top 80%", invalidateOnRefresh: true },
        y: 60,
        opacity: 0,
        duration: 0.6,
        stagger: 0.1,
        ease: "power3.out",
      })
    }, allExperiencesSectionRef)
    return () => ctx.revert()
  }, [allExperiences, typeFilter, dateSort])

  return (
    <div className="container px-4 py-8 md:py-12">
      {/* Hero Section */}
      <div ref={heroRef} className="text-center mb-12">
        <h1 className="hero-title font-serif text-3xl md:text-4xl font-bold mb-4">Ekondo Experiences</h1>
        <p className="hero-description text-muted-foreground max-w-2xl mx-auto">
          Looking to connect with your friends, family, colleagues, or community?
          Join our nature-inspired experiences, designed to spark joy and meaningful connection.
        </p>
      </div>

      {/* Featured Experiences */}
      <section ref={featuredSectionRef} className="mb-24">
        <h2 className="featured-title font-serif text-2xl font-bold mb-8">Featured Experiences</h2>
        {loadingEvents && <p className="text-muted-foreground">Loading experiences…</p>}
        {!loadingEvents && featuredExperiences.length === 0 && <p className="text-muted-foreground">No upcoming featured experiences yet.</p>}
        {eventsError && <p role="alert" className="mb-4 text-destructive">{eventsError}. Check the events table read policy and that the migration ran in this Supabase project.</p>}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
          {featuredExperiences.map((experience) => (
            <Card key={experience.id} className="featured-card group overflow-hidden border-none shadow-lg transition-transform duration-300 hover:-translate-y-2 hover:shadow-xl h-full flex flex-col">
              <div className="relative h-96 overflow-hidden">
                <Image
                  src={experience.image || "/placeholder.svg"}
                  alt={experience.title}
                  fill
                  className="object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute top-4 left-4">
                  <Badge variant="secondary" className="badge-animate bg-primary text-primary-foreground">
                    Featured
                  </Badge>
                </div>
                <div className="absolute top-4 right-4">
                  <Badge variant="outline" className="badge-animate bg-background/90">
                    {experience.type}
                  </Badge>
                </div>
              </div>
              <CardContent className="p-6 flex-1 flex flex-col">
                <h3 className="font-serif text-xl font-bold mb-2">{experience.title}</h3>
                <p className="text-muted-foreground mb-4">{experience.description}</p>

                <div className="space-y-2 mb-4">
                  <div className="flex items-center gap-2 text-sm">
                    <Calendar className="h-4 w-4 text-primary" />
                    <span>{experience.date}</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    <Clock className="h-4 w-4 text-primary" />
                    <span>{experience.time}</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    <MapPin className="h-4 w-4 text-primary" />
                    <span>{experience.location}</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    <Users className="h-4 w-4 text-primary" />
                    <span>{experience.spotsLeft == null ? "Open booking" : `${experience.spotsLeft} spots left`}</span>
                  </div>
                </div>

                <div className="flex items-center justify-between mt-auto">
                  <div className="text-2xl font-bold">₦{experience.price.toLocaleString()}</div>
                  <Button asChild>
                    <Link 
                       href={`/experience/${experience.id}`}  
                       className="btn-gradient-clean rounded-md px-6 py-3 font-semibold text-white text-lg inline-block"
                    >
                      Book Now
                    </Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Become a Nature Host Section */}
      <section className="mb-24 py-16 md:py-20 bg-primary/5 rounded-2xl">
        <div className="container px-4">
          <div className="grid md:grid-cols-2 gap-8 items-center">
            <div className="relative h-64 md:h-80 rounded-lg overflow-hidden">
              <Image
                src="/images/two_girls.webp"
                alt="Nature Hosts at Ekondo event"
                fill
                className="object-cover"
              />
            </div>
            <div>
              <h2 className="font-serif text-2xl md:text-3xl font-bold mb-4">Become a Nature Host</h2>
              <p className="text-muted-foreground mb-6">
                Be the warm, welcoming face of Ekondo at events and pop-ups. Create meaningful experiences that introduce people to our world of plants, wellness, and community. Earn rewards while helping others connect with nature.
              </p>
              <Button asChild size="lg" className="btn-gradient-clean">
                <Link href="/nature-host">
                  Learn More <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* All Experiences */}
      <section ref={allExperiencesSectionRef}>
        <div className="flex flex-col md:flex-row items-start justify-between mb-8 gap-4">
          <h2 className="all-experiences-header font-serif text-2xl font-bold">All Experiences</h2>

          <div className="filter-controls flex items-center gap-4 w-full md:w-auto">
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger className="w-full md:w-[180px]">
                <SelectValue placeholder="Filter by type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                <SelectItem value="workshop">Workshops</SelectItem>
                <SelectItem value="class">Classes</SelectItem>
                <SelectItem value="event">Events</SelectItem>
              </SelectContent>
            </Select>

            <Select value={dateSort} onValueChange={setDateSort}>
              <SelectTrigger className="w-full md:w-[180px]">
                <SelectValue placeholder="Sort by" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="date">Date</SelectItem>
                <SelectItem value="price-low">Price: Low to High</SelectItem>
                <SelectItem value="price-high">Price: High to Low</SelectItem>
                <SelectItem value="spots">Spots Available</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        {eventsError && <p role="alert" className="mb-4 text-destructive">{eventsError}</p>}

        {!loadingEvents && allExperiences.length === 0 && <p className="text-muted-foreground mb-6">No upcoming experiences are available right now.</p>}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {allExperiences.map((experience) => (
            <Card key={experience.id} className="experience-card group overflow-hidden border-none shadow-md transition-transform duration-300 hover:-translate-y-2 hover:shadow-xl">
              <div className="relative h-64 overflow-hidden">
                <Image
                  src={experience.image || "/placeholder.svg"}
                  alt={experience.title}
                  fill
                  className="object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute top-4 right-4">
                  <Badge variant="outline" className="badge-animate bg-background/90">
                    {experience.type}
                  </Badge>
                </div>
                {experience.spotsLeft != null && experience.spotsLeft <= 3 && (
                  <div className="absolute bottom-4 left-4">
                    <Badge variant="destructive" className="badge-animate">
                      Only {experience.spotsLeft} spots left!
                    </Badge>
                  </div>
                )}
              </div>
              <CardContent className="p-4">
                <h3 className="font-medium text-lg mb-2">{experience.title}</h3>
                <p className="text-muted-foreground text-sm mb-4 line-clamp-2">{experience.description}</p>

                <div className="space-y-1 mb-4 text-xs">
                  <div className="flex items-center gap-2">
                    <Calendar className="h-3 w-3 text-primary" />
                    <span>{experience.date}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock className="h-3 w-3 text-primary" />
                    <span>{experience.time}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <MapPin className="h-3 w-3 text-primary" />
                    <span>{experience.location}</span>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <div className="font-bold">₦{experience.price.toLocaleString()}</div>
                  <Button size="sm" asChild>
                    <Link 
                      href={`/experience/${experience.id}`} 
                      className="btn-gradient-clean rounded-md px-6 py-3 font-semibold text-white text-lg inline-block mt-6"
                    >
                      Book Now
                    </Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Become a Experience Partner Section */}
      <section className="mb-24 py-16 md:py-20 bg-primary/5 rounded-2xl">
        <div className="container px-4">
          <div className="grid md:grid-cols-2 gap-8 items-center">
            <div className="relative h-64 md:h-80 rounded-lg overflow-hidden">
              <Image
                src="/images/experience_partner.webp"
                alt="Experience Partner at Ekondo event"
                fill
                className="object-cover"
              />
            </div>
            <div>
              <h2 className="font-serif text-2xl md:text-3xl font-bold mb-4">Become an Experience Partner</h2>
              <p className="text-muted-foreground mb-6">
                Partner with us to bring enriching Ekondo experiences to life. Support moments that spark creativity, connection, and appreciation for nature.
              </p>
              <Button asChild size="lg" className="btn-gradient-clean">
                <Link href="/contact">
                  Learn More <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

    </div>
  )
}
