"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { Button } from "@/components/ui/button"
import { useCart } from "@/components/cart-context"
import { supabase } from "@/lib/supabaseClient"

export default function ExperienceDetailPage() {
  const { id } = useParams<{ id: string }>()
  const [event, setEvent] = useState<any>(null)
  const [product, setProduct] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState("")
  const { addItem } = useCart()

  useEffect(() => {
    let active = true
    ;(async () => {
      const { data, error } = await supabase.from("events").select("*").eq("slug", id).eq("status", "active").maybeSingle()
      if (!active) return
      if (error || !data) { setLoading(false); return }
      setEvent(data)
      if (data.ticket_product_id) {
        const { data: ticket } = await supabase.from("products").select("id,name,description,price,image,category").eq("id", data.ticket_product_id).maybeSingle()
        if (active) setProduct(ticket)
      }
      setLoading(false)
    })()
    return () => { active = false }
  }, [id])

  if (loading) return <main className="container px-4 py-16">Loading experience…</main>
  if (!event) return <main className="container px-4 py-16 text-center"><h1 className="text-3xl font-bold">Experience not found</h1><Link className="underline mt-4 inline-block" href="/experience">Back to experiences</Link></main>

  const buyTicket = () => {
    if (!product) { setMessage("Tickets are not linked to a product yet. Please contact us to book this experience."); return }
    if (event.ticket_capacity != null && Number(event.tickets_sold) >= Number(event.ticket_capacity)) { setMessage("This event is sold out."); return }
    addItem({ id: Number(product.id), name: product.name, description: product.description || event.short_description, price: Number(product.price), image: product.image || event.cover_image || "/images/ekondo event.jpg", category: product.category || "Events", is_digital: true })
    setMessage("Ticket added to your cart.")
  }

  return <main className="container max-w-5xl px-4 py-10">
    <Link href="/experience" className="text-sm text-primary">← All experiences</Link>
    <div className="grid gap-8 md:grid-cols-2 mt-5 items-start">
      <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-muted"><img src={event.cover_image || "/images/ekondo event.jpg"} alt={event.title} className="h-full w-full object-cover" /></div>
      <div>
        <p className="text-sm uppercase tracking-wide text-primary">{event.city}</p>
        <h1 className="text-3xl md:text-4xl font-bold mt-2">{event.title}</h1>
        <p className="mt-4 text-muted-foreground">{event.short_description}</p>
        <div className="mt-6 space-y-2 text-sm">
          <p><strong>When:</strong> {event.recurrence_text || (event.starts_at ? new Date(event.starts_at).toLocaleString() : "Schedule coming soon")}</p>
          <p><strong>Where:</strong> {event.venue}, {event.city}</p>
          <p><strong>Ticket:</strong> ₦{Number(product?.price ?? event.ticket_price).toLocaleString()}</p>
          {event.ticket_capacity != null && <p><strong>Availability:</strong> {Math.max(0, event.ticket_capacity - event.tickets_sold)} of {event.ticket_capacity} tickets</p>}
        </div>
        {event.long_description && <div className="mt-6 whitespace-pre-wrap">{event.long_description}</div>}
        <Button className="mt-8 btn-gradient-clean" onClick={buyTicket}>Add ticket to cart</Button>
        {message && <p role="status" className="mt-3 text-sm text-muted-foreground">{message} {message === "Ticket added to your cart." && <Link className="underline" href="/cart">View cart</Link>}</p>}
      </div>
    </div>
  </main>
}
