"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { onAuthStateChanged } from "firebase/auth"
import { auth } from "@/lib/firebaseClient"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import AdminShell from "@/components/admin-shell"
import { CalendarDays, Download, Loader2, Package, Search, ShoppingBag, Wallet } from "lucide-react"

type OrderItem = {
  id?: number
  name?: string
  price?: number
  quantity?: number
  image?: string
  lineSubtotal?: number
  lineDiscount?: number
}

type OrderRow = {
  id: number
  user_uid?: string | null
  product_id?: number | null
  product_name?: string | null
  product_image?: string | null
  quantity?: number | null
  total_price?: number | null
  subtotal?: number | null
  shipping_fee?: number | null
  status?: string | null
  created_at?: string | null
  customer_email?: string | null
  customer_name?: string | null
  customer_phone?: string | null
  items?: OrderItem[] | null
  discount_code?: string | null
  discount_percent?: number | null
  discount_amount?: number | null
  gift_note_enabled?: boolean | null
  gift_note_message?: string | null
  gift_note_recipient?: string | null
  gift_note_price?: number | null
  paystack_reference?: string | null
  payment_state?: "paid" | "unpaid" | "failed" | "review" | null
  payment_note?: string | null
}

const PAGE_SIZE = 8
const filters = [
  { id: "all", label: "All orders" },
  { id: "pending", label: "Pending" },
  { id: "completed", label: "Completed" },
  { id: "failed", label: "Payment failed" },
] as const

type FilterId = (typeof filters)[number]["id"]

const money = (value?: number | null) => `₦${Number(value ?? 0).toLocaleString("en-NG")}`
const orderCode = (id: number) => `EK-${String(id).padStart(4, "0")}`

function isPaid(order: OrderRow) {
  return order.payment_state === "paid" || order.payment_state === "review" || order.status === "completed" || order.status === "paid"
}

function paymentLabel(order: OrderRow) {
  if (order.payment_state === "review") return { label: "Paid · review", className: "bg-sky-100 text-sky-800" }
  if (isPaid(order)) return { label: "Paid", className: "bg-emerald-100 text-emerald-800" }
  if (order.payment_state === "failed" || order.status === "payment_initialization_failed") return { label: "Failed", className: "bg-red-100 text-red-800" }
  return { label: "Unpaid", className: "bg-amber-100 text-amber-800" }
}

function matchesFilter(order: OrderRow, filter: FilterId) {
  if (filter === "all") return true
  if (filter === "failed") return order.payment_state === "failed" || order.status === "payment_initialization_failed"
  if (filter === "completed") return isPaid(order)
  return !isPaid(order) && order.status !== "payment_initialization_failed" && order.payment_state !== "failed"
}

function lineItems(order: OrderRow): OrderItem[] {
  if (Array.isArray(order.items) && order.items.length) return order.items
  return [{
    id: order.product_id ?? undefined,
    name: order.product_name || "Order item",
    quantity: order.quantity ?? 1,
    price: order.total_price ?? 0,
    image: order.product_image || undefined,
  }]
}

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<OrderRow[]>([])
  const [totalCount, setTotalCount] = useState(0)
  const [message, setMessage] = useState("Checking administrator access…")
  const [loading, setLoading] = useState(true)
  const [signedIn, setSignedIn] = useState(false)
  const [search, setSearch] = useState("")
  const [filter, setFilter] = useState<FilterId>("all")
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<OrderRow | null>(null)

  const load = async () => {
    const user = auth.currentUser
    if (!user) {
      setSignedIn(false)
      setOrders([])
      setMessage("Sign in with an Ekondo admin account to view orders.")
      setLoading(false)
      return
    }
    setSignedIn(true)
    setLoading(true)
    try {
      const token = await user.getIdToken()
      const response = await fetch("/api/admin/orders", { headers: { Authorization: `Bearer ${token}` } })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || "Could not load orders.")
      setOrders(result.orders ?? [])
      setTotalCount(result.total ?? result.orders?.length ?? 0)
      setMessage("")
    } catch (error: unknown) {
      setOrders([])
      setMessage(error instanceof Error ? error.message : "Could not load orders.")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => onAuthStateChanged(auth, () => { void load() }), [])

  const counts = useMemo(() => ({
    all: orders.length,
    pending: orders.filter((order) => matchesFilter(order, "pending")).length,
    completed: orders.filter((order) => matchesFilter(order, "completed")).length,
    failed: orders.filter((order) => matchesFilter(order, "failed")).length,
    revenue: orders.filter((order) => order.payment_state === "paid" || order.status === "completed").reduce((sum, order) => sum + Number(order.total_price ?? 0), 0),
  }), [orders])

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase()
    return orders.filter((order) => {
      if (!matchesFilter(order, filter)) return false
      if (!query) return true
      const haystack = [
        orderCode(order.id),
        order.id,
        order.customer_name,
        order.customer_email,
        order.customer_phone,
        order.product_name,
        order.paystack_reference,
        order.user_uid,
        ...(Array.isArray(order.items) ? order.items.map((item) => item.name) : []),
      ].join(" ").toLowerCase()
      return haystack.includes(query)
    })
  }, [orders, filter, search])

  const pageCount = Math.max(1, Math.ceil(visible.length / PAGE_SIZE))
  const currentPage = Math.min(page, pageCount)
  const pageRows = visible.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)

  const exportCsv = () => {
    const columns = ["id", "created_at", "status", "customer_name", "customer_email", "customer_phone", "product_name", "quantity", "subtotal", "discount_code", "discount_amount", "shipping_fee", "gift_note_price", "total_price", "paystack_reference", "user_uid"]
    const escapeCsv = (value: unknown) => `"${String(value ?? "").replace(/"/g, '""')}"`
    const csv = [columns.join(","), ...visible.map((order) => columns.map((column) => escapeCsv(order[column as keyof OrderRow])).join(","))].join("\n")
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }))
    const link = document.createElement("a")
    link.href = url
    link.download = "ekondo-orders.csv"
    link.click()
    URL.revokeObjectURL(url)
  }

  const stats = [
    { label: "Total orders", value: counts.all.toLocaleString("en-NG"), note: totalCount > orders.length ? `${totalCount.toLocaleString("en-NG")} in the database` : "Loaded from orders", icon: ShoppingBag },
    { label: "Pending", value: counts.pending.toLocaleString("en-NG"), note: "Awaiting payment", icon: Package },
    { label: "Completed", value: counts.completed.toLocaleString("en-NG"), note: "Payment confirmed", icon: CalendarDays },
    { label: "Revenue", value: money(counts.revenue), note: "Confirmed with Paystack", icon: Wallet },
  ]

  return (
    <>
    <AdminShell
      title="Orders"
      description="Payment status is checked against Paystack, then saved back to the order. Open a row for the customer, items, and reference."
      actions={
        <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
              <Input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1) }} placeholder="Search order, customer, or email" className="w-full bg-white pl-9 sm:w-72" />
            </div>
            <Button variant="outline" className="bg-white" onClick={exportCsv} disabled={!visible.length}>
              <Download className="mr-2 h-4 w-4" />
              Export
            </Button>
          </div>
        }
    >

        <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {stats.map((stat) => (
            <div key={stat.label} className="rounded-xl border bg-white p-4 shadow-sm">
              <div className="flex items-center justify-between text-sm text-stone-500">
                {stat.label}
                <stat.icon className="h-4 w-4" />
              </div>
              <p className="mt-2 text-2xl font-semibold">{stat.value}</p>
              <p className="mt-1 text-xs text-stone-400">{stat.note}</p>
            </div>
          ))}
        </div>

        <div className="overflow-hidden rounded-xl border bg-white shadow-sm">
          <div className="flex gap-1 overflow-x-auto border-b px-3 py-3">
            {filters.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => { setFilter(item.id); setPage(1) }}
                className={`rounded-full px-3 py-1.5 text-sm ${filter === item.id ? "bg-[#143028] text-white" : "text-stone-600 hover:bg-stone-100"}`}
              >
                {item.label}
                <span className="ml-2 text-xs opacity-70">{counts[item.id]}</span>
              </button>
            ))}
          </div>

          {loading ? (
            <div className="flex items-center justify-center gap-2 py-20 text-stone-500">
              <Loader2 className="h-5 w-5 animate-spin" />
              Loading orders
            </div>
          ) : message ? (
            <div className="px-6 py-16 text-center">
              <p className="text-stone-600">{message}</p>
              {!signedIn && (
                <Button asChild className="mt-4 bg-[#143028] hover:bg-[#1d4638]">
                  <Link href="/login?next=/admin">Log in</Link>
                </Button>
              )}
            </div>
          ) : pageRows.length === 0 ? (
            <p className="px-6 py-16 text-center text-stone-500">No orders match this view.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="bg-stone-50 text-xs uppercase tracking-wide text-stone-500">
                  <tr>
                    <th className="px-4 py-3 font-medium">Order</th>
                    <th className="px-4 py-3 font-medium">Customer</th>
                    <th className="px-4 py-3 font-medium">Items</th>
                    <th className="px-4 py-3 font-medium">Payment</th>
                    <th className="px-4 py-3 font-medium">Total</th>
                    <th className="px-4 py-3 font-medium">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map((order) => {
                    const items = lineItems(order)
                    const payment = paymentLabel(order)
                    const extra = items.length - 1
                    return (
                      <tr key={order.id} className="cursor-pointer border-t hover:bg-emerald-50/60" onClick={() => setSelected(order)}>
                        <td className="px-4 py-3 font-medium text-[#143028]">{orderCode(order.id)}</td>
                        <td className="px-4 py-3">
                          <div>{order.customer_name || "No name"}</div>
                          <div className="text-xs text-stone-500">{order.customer_email || "No email"}</div>
                        </td>
                        <td className="px-4 py-3">
                          {items[0]?.name || order.product_name || "—"}
                          {extra > 0 ? ` +${extra}` : ""}
                        </td>
                        <td className="px-4 py-3">
                          <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${payment.className}`}>{payment.label}</span>
                        </td>
                        <td className="px-4 py-3 font-medium">{money(order.total_price)}</td>
                        <td className="px-4 py-3 text-stone-500">{order.created_at ? new Date(order.created_at).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" }) : "—"}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}

          {!loading && !message && visible.length > 0 && (
            <div className="flex items-center justify-between border-t px-4 py-3 text-sm text-stone-500">
              <span>{(currentPage - 1) * PAGE_SIZE + 1}–{Math.min(currentPage * PAGE_SIZE, visible.length)} of {visible.length}</span>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>Previous</Button>
                <Button variant="outline" size="sm" disabled={currentPage === pageCount} onClick={() => setPage(currentPage + 1)}>Next</Button>
              </div>
            </div>
          )}
        </div>
      </AdminShell>

      <Sheet open={Boolean(selected)} onOpenChange={(open) => { if (!open) setSelected(null) }}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
          {selected && <OrderDetail order={selected} />}
        </SheetContent>
      </Sheet>
    </>
  )
}

function OrderDetail({ order }: { order: OrderRow }) {
  const items = lineItems(order)
  const payment = paymentLabel(order)
  return (
    <>
      <SheetHeader>
        <SheetTitle>{orderCode(order.id)}</SheetTitle>
        <SheetDescription>
          {order.created_at ? new Date(order.created_at).toLocaleString("en-NG", { dateStyle: "full", timeStyle: "short" }) : "Date not recorded"}
        </SheetDescription>
      </SheetHeader>
      <div className="mt-6 space-y-6">
        <div className="flex items-center justify-between">
          <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${payment.className}`}>{payment.label}</span>
          <span className="text-sm text-stone-500">{order.status || "unknown"}</span>
        </div>

        <section>
          <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-stone-500">Customer</h2>
          <dl className="space-y-1 text-sm">
            <Detail label="Name" value={order.customer_name} />
            <Detail label="Email" value={order.customer_email} />
            <Detail label="Phone" value={order.customer_phone} />
            <Detail label="Account" value={order.user_uid} />
          </dl>
        </section>

        <section>
          <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-stone-500">Items</h2>
          <ul className="space-y-3">
            {items.map((item, index) => (
              <li key={`${item.id ?? "item"}-${index}`} className="flex gap-3">
                {item.image || order.product_image ? (
                  <img src={item.image || order.product_image || ""} alt="" className="h-14 w-14 rounded-md object-cover" />
                ) : (
                  <div className="flex h-14 w-14 items-center justify-center rounded-md bg-stone-100 text-stone-400"><Package className="h-5 w-5" /></div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{item.name || "Item"}</p>
                  <p className="text-sm text-stone-500">Qty {item.quantity ?? 1}{item.price != null ? ` · ${money(item.price)}` : ""}</p>
                </div>
                <p className="text-sm font-medium">{money(item.lineSubtotal ?? Number(item.price ?? 0) * Number(item.quantity ?? 1))}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="space-y-1 border-t pt-4 text-sm">
          <Row label="Subtotal" value={money(order.subtotal)} />
          <Row label={order.discount_code ? `Discount (${order.discount_code}${order.discount_percent ? ` ${order.discount_percent}%` : ""})` : "Discount"} value={money(order.discount_amount)} />
          <Row label="Shipping" value={Number(order.shipping_fee ?? 0) === 0 ? "Free" : money(order.shipping_fee)} />
          {order.gift_note_enabled && <Row label="Gift note" value={money(order.gift_note_price)} />}
          <div className="flex justify-between pt-2 text-base font-semibold">
            <span>Total</span>
            <span>{money(order.total_price)}</span>
          </div>
        </section>

        {order.gift_note_enabled && (
          <section className="rounded-lg bg-orange-50 p-3 text-sm">
            <p className="font-medium text-orange-900">Gift note{order.gift_note_recipient ? ` for ${order.gift_note_recipient}` : ""}</p>
            <p className="mt-1 text-orange-800">{order.gift_note_message || "No message saved."}</p>
          </section>
        )}

        <section>
          <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-stone-500">Payment</h2>
          <Detail label="Paystack reference" value={order.paystack_reference} />
          <Detail label="Check" value={order.payment_note} />
          <Detail label="Product id" value={order.product_id == null ? null : String(order.product_id)} />
        </section>
      </div>
    </>
  )
}

function Detail({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="flex justify-between gap-4 py-1">
      <dt className="text-stone-500">{label}</dt>
      <dd className="max-w-[16rem] break-all text-right">{value || "—"}</dd>
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 text-stone-600">
      <span>{label}</span>
      <span>{value}</span>
    </div>
  )
}
