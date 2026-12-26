"use client"

import { FormEvent, useEffect, useMemo, useState } from "react"
import { onAuthStateChanged } from "firebase/auth"
import { auth } from "@/lib/firebaseClient"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useToast } from "@/components/ui/use-toast"
import AdminShell from "@/components/admin-shell"
import Link from "next/link"
import { Check, CheckCircle2, CircleUserRound, Download, Loader2, Search, TicketCheck, UsersRound } from "lucide-react"

type EventRow = {
  id: number; title: string; slug: string; short_description: string; long_description: string
  schedule_type: "one_time" | "recurring"; starts_at: string | null; ends_at: string | null; recurrence_text: string | null; venue: string; city: string
  cover_image: string | null; ticket_price: number; ticket_capacity: number | null; tickets_sold: number
  status: "draft" | "active" | "inactive"; featured: boolean; ticket_product_id: number | null
}

const blank = { title: "", slug: "", short_description: "", long_description: "", schedule_type: "one_time", starts_at: "", ends_at: "", recurrence_text: "", venue: "", city: "", cover_image: "", ticket_price: "0", ticket_capacity: "", status: "draft", featured: false, ticket_product_id: "" }

export default function AdminEventsPage() {
  const [rows, setRows] = useState<EventRow[]>([])
  const [form, setForm] = useState<any>(blank)
  const [editing, setEditing] = useState<number | null>(null)
  const [search, setSearch] = useState("")
  const [status, setStatus] = useState("all")
  const [message, setMessage] = useState("Checking administrator access…")
  const [busy, setBusy] = useState(false)
  const [ordersByEvent, setOrdersByEvent] = useState<Record<number, any[]>>({})
  const [checkingIn, setCheckingIn] = useState<number | null>(null)
  const [orderSearch, setOrderSearch] = useState<Record<number, string>>({})
  const { toast } = useToast()

  const notifyError = (title: string, error: unknown) => toast({
    title,
    description: error instanceof Error ? error.message : "Please try again.",
    variant: "destructive",
  })

  const adminRequest = async (url: string, init: RequestInit = {}) => {
    const user = auth.currentUser
    if (!user) throw new Error("Sign in with your Firebase account first.")
    const token = await user.getIdToken()
    const headers = new Headers(init.headers)
    headers.set("Authorization", `Bearer ${token}`)
    if (init.body && !(init.body instanceof FormData)) headers.set("Content-Type", "application/json")
    const response = await fetch(url, { ...init, headers })
    const result = await response.json()
    if (!response.ok) throw new Error(result.error || "Admin request failed.")
    return result
  }

  const load = async () => {
    try {
      const result = await adminRequest("/api/admin/events")
      setRows(result.events ?? []); setMessage("")
    } catch (error: any) { setMessage(`Could not load events: ${error.message}`) }
  }

  useEffect(() => onAuthStateChanged(auth, (user) => {
    if (user) void load()
    else setMessage("Sign in with your Firebase account to manage events.")
  }), [])

  const visible = useMemo(() => rows.filter((row) =>
    (status === "all" || row.status === status) && `${row.title} ${row.city} ${row.venue}`.toLowerCase().includes(search.toLowerCase())
  ), [rows, search, status])

  const setField = (key: string, value: any) => setForm((current: any) => ({ ...current, [key]: value }))
  const edit = (row: EventRow) => {
    setEditing(row.id)
    setForm({ ...row, starts_at: row.starts_at?.slice(0, 16) ?? "", ends_at: row.ends_at?.slice(0, 16) ?? "", ticket_price: String(row.ticket_price), ticket_capacity: row.ticket_capacity == null ? "" : String(row.ticket_capacity), ticket_product_id: row.ticket_product_id == null ? "" : String(row.ticket_product_id) })
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  const save = async (event: FormEvent) => {
    event.preventDefault(); setBusy(true); setMessage("")
    const start = form.starts_at ? new Date(form.starts_at) : null
    const end = form.ends_at ? new Date(form.ends_at) : null
    const price = Number(form.ticket_price)
    const capacity = form.ticket_capacity === "" ? null : Number(form.ticket_capacity)
    if ((form.schedule_type === "one_time" && !start) || (form.schedule_type === "recurring" && !form.recurrence_text.trim()) || (end && !start) || (start && end && end <= start) || !Number.isFinite(price) || price < 0 || (capacity != null && (!Number.isInteger(capacity) || capacity < 0))) {
      const error = new Error("Choose one-time or recurring. One-time events need a start date; recurring events need recurrence text. The end must follow the start, and price and capacity must be zero or more.")
      notifyError("Check the event details", error); setBusy(false); return
    }
    const payload = {
      title: form.title.trim(), slug: form.slug.trim().toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-|-$/g, ""),
      short_description: form.short_description.trim(), long_description: form.long_description.trim(),
      schedule_type: form.schedule_type,
      starts_at: start?.toISOString() ?? null, ends_at: end?.toISOString() ?? null, recurrence_text: form.schedule_type === "recurring" ? form.recurrence_text.trim() : null,
      venue: form.venue.trim(), city: form.city.trim(), cover_image: form.cover_image.trim() || null,
      ticket_price: price, ticket_capacity: capacity, status: form.status, featured: Boolean(form.featured),
      updated_at: new Date().toISOString(),
    }
    try {
      await adminRequest("/api/admin/events", { method: editing ? "PATCH" : "POST", body: JSON.stringify(editing ? { ...payload, id: editing } : payload) })
      setForm(blank); setEditing(null); await load()
    } catch (error: any) { notifyError("Could not save the event", error) }
    setBusy(false)
  }

  const uploadCover = async (file?: File) => {
    if (!file) return
    try {
      const formData = new FormData(); formData.set("file", file)
      const result = await adminRequest("/api/admin/events", { method: "PUT", body: formData })
      setField("cover_image", result.url)
    } catch (error: any) { notifyError("Image upload failed", error) }
  }

  const duplicate = (row: EventRow) => {
    setEditing(null)
    setForm({ ...row, id: undefined, title: `${row.title} (copy)`, slug: `${row.slug}-copy`, status: "draft", starts_at: row.starts_at?.slice(0, 16) ?? "", ends_at: row.ends_at?.slice(0, 16) ?? "", ticket_price: String(row.ticket_price), ticket_capacity: row.ticket_capacity == null ? "" : String(row.ticket_capacity), ticket_product_id: "" })
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  const setEventStatus = async (row: EventRow) => {
    const next = row.status === "active" ? "inactive" : "active"
    try {
      await adminRequest("/api/admin/events", { method: "PATCH", body: JSON.stringify({ id: row.id, status: next, updated_at: new Date().toISOString() }) })
      await load()
      toast({ title: next === "active" ? "Event activated" : "Event deactivated", description: `${row.title} is now ${next}.` })
    } catch (error: any) { notifyError("Status update failed", error) }
  }

  const loadOrders = async (row: EventRow) => {
    try {
      const result = await adminRequest(`/api/admin/events/${row.id}/orders`)
      setOrdersByEvent(current => ({ ...current, [row.id]: result.orders ?? [] }))
      setTimeout(() => document.getElementById(`event-orders-${row.id}`)?.scrollIntoView({ behavior: "smooth", block: "start" }), 50)
    }
    catch (error: any) { notifyError("Could not load ticket orders", error) }
  }

  const checkIn = async (row: EventRow, order: any) => {
    setCheckingIn(order.id)
    try {
      const result = await adminRequest(`/api/admin/events/${row.id}/check-in`, { method: "POST", body: JSON.stringify({ orderId: order.id }) })
      setOrdersByEvent(current => ({ ...current, [row.id]: (current[row.id] ?? []).map(item => item.id === order.id ? { ...item, event_checked_in_at: result.checkedInAt } : item) }))
      toast({ title: "Ticket checked in", description: `${order.customer_name || order.customer_email || `Order #${order.id}`} has been admitted.` })
    } catch (error: any) { notifyError("Could not check in ticket", error) }
    finally { setCheckingIn(null) }
  }

  const exportOrders = (row: EventRow) => {
    const orders = ordersByEvent[row.id]
    if (!orders) return
    const columns = ["id", "customer_name", "customer_email", "customer_phone", "product_name", "quantity", "status", "total_price", "created_at"]
    const escapeCsv = (value: any) => `"${String(value ?? "").replace(/"/g, '""')}"`
    const csv = [columns.join(","), ...orders.map(order => columns.map(column => escapeCsv(order[column])).join(","))].join("\n")
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }))
    const link = document.createElement("a"); link.href = url; link.download = `${row.slug}-ticket-orders.csv`; link.click(); URL.revokeObjectURL(url)
  }

  if (message && !rows.length) return (
    <AdminShell title="Events" description="Manage published experiences and the ticket products linked to them.">
      <div className="rounded-xl border bg-white px-6 py-16 text-center shadow-sm">
        <p role="status" className="text-stone-600">{message}</p>
        {message.toLowerCase().includes("sign in") && <Button asChild className="mt-4 bg-[#143028] hover:bg-[#1d4638]"><Link href="/login?next=/admin/events">Log in</Link></Button>}
      </div>
    </AdminShell>
  )

  return (
    <AdminShell title="Events" description="Manage published experiences and the ticket products linked to them.">
    <div className="space-y-8">
    {message && <p role="status" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{message}</p>}
    <form onSubmit={save} className="grid gap-4 rounded-xl border bg-white p-6 shadow-sm md:grid-cols-2">
      <h2 className="md:col-span-2 text-xl font-semibold">{editing ? "Edit experience" : "Create experience"}</h2>
      <div><Label>Title</Label><Input required value={form.title} onChange={e => setField("title", e.target.value)} /></div>
      <div><Label>Slug</Label><Input required value={form.slug} onChange={e => setField("slug", e.target.value)} /></div>
      <div className="md:col-span-2"><Label>Short description</Label><Input required value={form.short_description} onChange={e => setField("short_description", e.target.value)} /></div>
      <div className="md:col-span-2"><Label>Long description</Label><textarea className="w-full rounded-md border bg-background p-3" rows={4} value={form.long_description} onChange={e => setField("long_description", e.target.value)} /></div>
      <div><Label>Schedule</Label><select className="w-full rounded-md border bg-background p-2" value={form.schedule_type} onChange={e => { setField("schedule_type", e.target.value); if (e.target.value === "one_time") setField("recurrence_text", "") }}><option value="one_time">One-time event</option><option value="recurring">Recurring experience</option></select></div>
      <div><Label>{form.schedule_type === "recurring" ? "Next start (optional)" : "Start date and time"}</Label><Input type="datetime-local" required={form.schedule_type === "one_time"} value={form.starts_at} onChange={e => setField("starts_at", e.target.value)} /></div>
      <div><Label>End date and time (optional)</Label><Input type="datetime-local" value={form.ends_at} onChange={e => setField("ends_at", e.target.value)} /></div>
      {form.schedule_type === "recurring" && <div><Label>Recurrence</Label><Input required placeholder="Every Friday" value={form.recurrence_text} onChange={e => setField("recurrence_text", e.target.value)} /></div>}
      <div><Label>Venue</Label><Input required value={form.venue} onChange={e => setField("venue", e.target.value)} /></div>
      <div><Label>City</Label><Input required value={form.city} onChange={e => setField("city", e.target.value)} /></div>
      <div><Label>Ticket price (₦)</Label><Input required type="number" min="0" value={form.ticket_price} onChange={e => setField("ticket_price", e.target.value)} /></div>
      <div><Label>Ticket capacity</Label><Input type="number" min="0" value={form.ticket_capacity} onChange={e => setField("ticket_capacity", e.target.value)} /></div>
      <div className="rounded-lg bg-muted/50 p-3 text-sm text-muted-foreground"><strong className="text-foreground">Digital ticket</strong><p>A separate “Events” digital product is created from this event automatically. It uses the ticket price above, works with the current cart and Paystack checkout, and does not appear in the plant catalogue.</p></div>
      <div><Label>Status</Label><select className="w-full rounded-md border bg-background p-2" value={form.status} onChange={e => setField("status", e.target.value)}><option value="draft">Draft</option><option value="active">Active</option><option value="inactive">Inactive</option></select></div>
      <div className="flex items-center gap-2"><input id="featured" type="checkbox" checked={Boolean(form.featured)} onChange={e => setField("featured", e.target.checked)} /><Label htmlFor="featured">Feature on homepage</Label></div>
      <div><Label>Cover image</Label><Input type="file" accept="image/*" onChange={e => void uploadCover(e.target.files?.[0])} />{form.cover_image && <img src={form.cover_image} alt="Cover preview" className="mt-2 h-24 rounded object-cover" />}</div>
      <div className="md:col-span-2 flex gap-3"><Button disabled={busy}>{busy ? "Saving…" : editing ? "Save changes" : "Create experience"}</Button>{editing && <Button type="button" variant="outline" onClick={() => { setEditing(null); setForm(blank) }}>Cancel edit</Button>}</div>
    </form>
    <section className="space-y-4">
      <div className="flex flex-wrap gap-3"><Input className="max-w-sm bg-white" placeholder="Search events" value={search} onChange={e => setSearch(e.target.value)} /><select className="rounded-md border bg-background px-3" value={status} onChange={e => setStatus(e.target.value)}><option value="all">All statuses</option><option value="draft">Draft</option><option value="active">Active</option><option value="inactive">Inactive</option></select></div>
      <div className="overflow-x-auto rounded-xl border bg-white shadow-sm"><table className="w-full text-sm"><thead className="bg-stone-50 text-xs uppercase tracking-wide text-stone-500"><tr className="border-b text-left"><th className="p-3 font-medium">Experience</th><th className="p-3 font-medium">Date</th><th className="p-3 font-medium">Tickets</th><th className="p-3 font-medium">Status</th><th className="p-3 font-medium">Actions</th></tr></thead><tbody>{visible.map(row => <tr className="border-b last:border-0" key={row.id}><td className="p-3"><strong>{row.title}</strong><div className="text-muted-foreground">{row.city} · {row.slug}</div></td><td className="p-3">{row.recurrence_text || (row.starts_at ? new Date(row.starts_at).toLocaleString() : "—")}</td><td className="p-3">{row.tickets_sold}{row.ticket_capacity == null ? "" : ` / ${row.ticket_capacity}`}</td><td className="p-3">{row.status}{row.featured ? " · featured" : ""}</td><td className="p-3 flex flex-wrap gap-2"><Button size="sm" variant="outline" onClick={() => edit(row)}>Edit</Button><Button size="sm" variant="outline" onClick={() => duplicate(row)}>Duplicate</Button><Button size="sm" variant="outline" onClick={() => void setEventStatus(row)}>{row.status === "active" ? "Deactivate" : "Activate"}</Button><Button size="sm" variant="outline" onClick={() => void loadOrders(row)}>Orders</Button>{ordersByEvent[row.id] && <Button size="sm" variant="outline" onClick={() => exportOrders(row)}>Export CSV</Button>}</td></tr>)}</tbody></table></div>
      {visible.filter(row => ordersByEvent[row.id]).map(row => {
        const eventOrders = ordersByEvent[row.id]
        const checkedIn = eventOrders.filter(order => order.event_checked_in_at).length
        const query = (orderSearch[row.id] ?? "").trim().toLowerCase()
        const filteredOrders = eventOrders.filter(order => !query || [order.customer_name, order.customer_email, order.customer_phone, order.paystack_reference, order.id].join(" ").toLowerCase().includes(query))
        return <section id={`event-orders-${row.id}`} key={`orders-${row.id}`} className="scroll-mt-6 overflow-hidden rounded-2xl border border-[#dce9df] bg-white shadow-sm">
          <div className="bg-gradient-to-r from-[#143028] to-[#24523e] px-5 py-6 text-white sm:px-7">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div><p className="mb-1 text-xs font-semibold uppercase tracking-[0.2em] text-emerald-200">Guest list &amp; entry</p><h3 className="font-serif text-2xl">{row.title}</h3><p className="mt-1 text-sm text-white/70">Verify the Paystack reference, then mark each order at the door.</p></div>
              <Button variant="outline" className="w-fit border-white/30 bg-white/10 text-white hover:bg-white/20" onClick={() => exportOrders(row)}><Download className="mr-2 h-4 w-4" />Export list</Button>
            </div>
            <div className="mt-5 grid max-w-lg grid-cols-2 gap-3">
              <div className="rounded-xl border border-white/10 bg-white/10 p-3"><div className="flex items-center gap-2 text-xs text-white/70"><UsersRound className="h-4 w-4"/> Ticket orders</div><p className="mt-1 text-xl font-semibold">{eventOrders.length}</p></div>
              <div className="rounded-xl border border-white/10 bg-white/10 p-3"><div className="flex items-center gap-2 text-xs text-white/70"><TicketCheck className="h-4 w-4"/> Checked in</div><p className="mt-1 text-xl font-semibold">{checkedIn}<span className="ml-1 text-sm font-normal text-white/60">/ {eventOrders.length}</span></p></div>
            </div>
          </div>
          <div className="space-y-4 p-4 sm:p-6">
            <div className="relative max-w-md"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400"/><Input className="pl-9" placeholder="Search name, email, phone or receipt" value={orderSearch[row.id] ?? ""} onChange={event => setOrderSearch(current => ({ ...current, [row.id]: event.target.value }))}/></div>
            {!filteredOrders.length ? <div className="rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">{eventOrders.length ? "No orders match this search." : "No ticket orders found yet."}</div> : <div className="grid gap-3 lg:grid-cols-2">{filteredOrders.map(order => {
              const paid = order.payment_state === "paid" || order.status === "completed" || order.status === "paid"
              const used = Boolean(order.event_checked_in_at)
              const isBusy = checkingIn === order.id
              return <article key={order.id} className={`rounded-xl border p-4 transition-colors ${used ? "border-emerald-200 bg-emerald-50/70" : "border-stone-200 bg-white hover:border-emerald-200"}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-3"><div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${used ? "bg-emerald-100 text-emerald-700" : "bg-stone-100 text-stone-500"}`}>{used ? <CheckCircle2 className="h-5 w-5"/> : <CircleUserRound className="h-5 w-5"/>}</div><div className="min-w-0"><p className="truncate font-semibold text-stone-900">{order.customer_name || "Guest"}</p><p className="truncate text-sm text-stone-500">{order.customer_email || "No email provided"}</p></div></div>
                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${used ? "bg-emerald-100 text-emerald-800" : paid ? "bg-sky-50 text-sky-800" : "bg-amber-50 text-amber-800"}`}>{used ? "Checked in" : paid ? "Payment verified" : "Payment pending"}</span>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-x-3 gap-y-2 border-t border-stone-200/70 pt-3 text-sm"><div><span className="block text-xs text-stone-400">Paystack receipt</span><span className="break-all font-mono text-xs text-stone-700">{order.paystack_reference || `Order #${order.id}`}</span></div><div><span className="block text-xs text-stone-400">Paid</span><span className="font-medium">NGN {Number(order.total_price ?? 0).toLocaleString("en-NG")}</span></div><div><span className="block text-xs text-stone-400">Phone</span><span>{order.customer_phone || "—"}</span></div><div><span className="block text-xs text-stone-400">Order date</span><span>{order.created_at ? new Date(order.created_at).toLocaleDateString("en-NG") : "—"}</span></div></div>
                <div className="mt-4 flex items-center justify-between gap-3">{used ? <p className="flex items-center gap-1.5 text-xs font-medium text-emerald-800"><Check className="h-4 w-4"/> Admitted {new Date(order.event_checked_in_at).toLocaleString("en-NG")}</p> : <p className="text-xs text-stone-500">{paid ? "Receipt is valid and ready for entry." : "Confirm payment before admitting this guest."}</p>}<Button size="sm" disabled={!paid || used || isBusy} onClick={() => void checkIn(row, order)} className={used ? "bg-emerald-700" : "bg-[#16834a] hover:bg-[#116d3d]"}>{isBusy ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : used ? <Check className="mr-2 h-4 w-4"/> : <TicketCheck className="mr-2 h-4 w-4"/>}{used ? "Used" : "Check in"}</Button></div>
              </article>
            })}</div>}
          </div>
        </section>
      })}
    </section>
    </div>
    </AdminShell>
  )
}
