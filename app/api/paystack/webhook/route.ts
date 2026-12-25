import { NextResponse } from "next/server"
import crypto from "crypto"
import { createSupabaseServer } from "@/lib/supabaseServer"
import { reconcilePaystackOrders } from "@/lib/reconcilePaystackOrders"

export const runtime = "nodejs"

export async function POST(request: Request) {
  const secret = process.env.PAYSTACK_SECRET_KEY
  if (!secret) return NextResponse.json({ ok: false }, { status: 500 })

  const raw = await request.text()
  const signature = request.headers.get("x-paystack-signature") ?? ""
  const expected = crypto.createHmac("sha512", secret).update(raw).digest("hex")
  const valid = signature.length === expected.length && crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))
  if (!valid) return NextResponse.json({ ok: false }, { status: 401 })

  const event = JSON.parse(raw)
  if (event.event === "charge.success" && event.data?.reference) {
    const supabase = createSupabaseServer()
    const orderId = Number(event.data.metadata?.orderId ?? event.data.metadata?.order_id)
    const lookup = Number.isInteger(orderId) && orderId > 0
      ? supabase.from("orders").select("*").eq("id", orderId).maybeSingle()
      : supabase.from("orders").select("*").eq("paystack_reference", event.data.reference).maybeSingle()
    const { data: order } = await lookup
    if (order) await reconcilePaystackOrders(supabase, [{ ...order, paystack_reference: order.paystack_reference || event.data.reference }])
  }

  return NextResponse.json({ ok: true })
}
