import type { createSupabaseServer } from "@/lib/supabaseServer"

type Supabase = ReturnType<typeof createSupabaseServer>

type PaystackTransaction = {
  reference?: string
  amount?: number
  status?: string
  metadata?: { orderId?: number | string; order_id?: number | string } | null
}

export type PaymentState = "paid" | "unpaid" | "failed" | "review"

type OrderRecord = {
  id: number
  status?: string | null
  total_price?: number | null
  paystack_reference?: string | null
  payment_state?: PaymentState
  payment_note?: string | null
}

const paystackHeaders = () => ({
  Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
  "Content-Type": "application/json",
})

function orderIdFrom(transaction: PaystackTransaction) {
  const raw = transaction.metadata?.orderId ?? transaction.metadata?.order_id
  const id = Number(raw)
  return Number.isInteger(id) && id > 0 ? id : null
}

function localPayment(status?: string | null): PaymentState {
  if (status === "completed" || status === "paid") return "paid"
  if (status === "payment_initialization_failed") return "failed"
  return "unpaid"
}

async function listRecentTransactions() {
  const collected: PaystackTransaction[] = []
  for (let page = 1; page <= 3; page += 1) {
    const response = await fetch(`https://api.paystack.co/transaction?perPage=100&page=${page}`, { headers: paystackHeaders() })
    const payload = await response.json()
    if (!response.ok || payload.status === false) break
    const batch = (payload.data ?? []) as PaystackTransaction[]
    collected.push(...batch)
    if (batch.length < 100) break
  }
  return collected
}

async function verifyReference(reference: string) {
  const response = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, { headers: paystackHeaders() })
  const payload = await response.json()
  if (!response.ok || payload.status === false) return null
  return payload.data as PaystackTransaction
}

async function confirmCharge(supabase: Supabase, reference: string, paidKobo: number, orderId: number) {
  const run = () => supabase.rpc("confirm_storefront_payment", { p_reference: reference, p_paid_kobo: paidKobo })
  let { data, error } = await run()
  if (error) throw error
  if (data === "not_found") {
    const { error: linkError } = await supabase.from("orders").update({ paystack_reference: reference }).eq("id", orderId).is("paystack_reference", null)
    if (!linkError) {
      const retry = await run()
      data = retry.data
      error = retry.error
      if (error) throw error
    }
  }
  return String(data ?? "")
}

export async function reconcilePaystackOrders<T extends OrderRecord>(supabase: Supabase, orders: T[]) {
  if (!process.env.PAYSTACK_SECRET_KEY) {
    return orders.map((order) => ({ ...order, payment_state: localPayment(order.status), payment_note: null }))
  }

  const open = orders.filter((order) => localPayment(order.status) !== "paid")
  if (!open.length) {
    return orders.map((order) => ({ ...order, payment_state: localPayment(order.status), payment_note: null }))
  }

  let transactions: PaystackTransaction[] = []
  try {
    transactions = await listRecentTransactions()
  } catch (error) {
    console.error("Paystack transaction list failed:", error)
  }

  const byOrder = new Map<number, PaystackTransaction>()
  for (const transaction of [...transactions].reverse()) {
    const id = orderIdFrom(transaction)
    if (!id) continue
    const current = byOrder.get(id)
    if (!current || (current.status !== "success" && transaction.status === "success")) byOrder.set(id, transaction)
  }

  const updates = new Map<number, { status?: string; payment_state: PaymentState; payment_note: string | null; paystack_reference?: string }>()

  await Promise.all(open.map(async (order) => {
    try {
      let transaction = order.paystack_reference
        ? transactions.find((item) => item.reference === order.paystack_reference) ?? await verifyReference(order.paystack_reference)
        : null
      if (!transaction) transaction = byOrder.get(order.id) ?? null
      if (!transaction) {
        updates.set(order.id, { payment_state: localPayment(order.status), payment_note: null })
        return
      }

      if (transaction.status !== "success") {
        updates.set(order.id, {
          payment_state: transaction.status === "failed" ? "failed" : "unpaid",
          payment_note: transaction.status ? `Paystack status: ${transaction.status}` : null,
        })
        return
      }

      const expected = Math.round(Number(order.total_price ?? 0) * 100)
      const paid = Number(transaction.amount ?? 0)
      const reference = transaction.reference || order.paystack_reference || ""
      const closeEnough = Math.abs(expected - paid) <= 100
      let confirmation = "not_found"
      try {
        confirmation = reference ? await confirmCharge(supabase, reference, closeEnough ? expected : paid, order.id) : "not_found"
      } catch (error) {
        console.error(`Could not mark order ${order.id} completed:`, error)
        confirmation = "save_failed"
      }
      const confirmed = confirmation === "confirmed" || confirmation === "already_paid"
      updates.set(order.id, {
        status: confirmed ? "completed" : order.status ?? "pending",
        paystack_reference: reference || undefined,
        payment_state: "paid",
        payment_note: confirmed ? "Confirmed with Paystack" : confirmation === "mismatch"
          ? "Paystack received this payment, but the amount does not match the order total."
          : `Paystack received this payment (${confirmation || "unconfirmed"}).`,
      })
    } catch (error) {
      console.error(`Paystack reconcile failed for order ${order.id}:`, error)
      updates.set(order.id, { payment_state: localPayment(order.status), payment_note: "Paystack could not be checked just now." })
    }
  }))

  return orders.map((order) => {
    const update = updates.get(order.id)
    if (!update) return { ...order, payment_state: localPayment(order.status), payment_note: null }
    return { ...order, ...update }
  })
}
