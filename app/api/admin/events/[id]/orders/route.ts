import { NextResponse } from "next/server"
import { createSupabaseServer } from "@/lib/supabaseServer"
import { requireFirebaseAdmin } from "@/lib/firebaseAdmin"
import { reconcilePaystackOrders } from "@/lib/reconcilePaystackOrders"

export async function GET(request: Request, { params }: { params: { id: string } }) {
  try {
    await requireFirebaseAdmin(request)
    const supabase = createSupabaseServer()
    const { data: event, error: eventError } = await supabase.from("events").select("id,ticket_product_id,legacy_ticket_product_ids").eq("id", params.id).maybeSingle()
    if (eventError || !event) return NextResponse.json({ error: "Event not found." }, { status: 404 })
    const productIds = [...new Set([event.ticket_product_id, ...(event.legacy_ticket_product_ids ?? [])].filter(Boolean).map(Number))]
    if (!productIds.length) return NextResponse.json({ error: "This event has no ticket product yet." }, { status: 400 })
    const { data, error } = await supabase.from("orders")
      .select("id,product_id,product_name,quantity,status,total_price,created_at,customer_email,customer_name,customer_phone,paystack_reference,items,event_checked_in_at,event_checked_in_by")
      .order("created_at", { ascending: false }).limit(5000)
    if (error) throw error
    const matching = (data ?? []).filter((order) => {
      const lines = Array.isArray(order.items) ? order.items : []
      return productIds.some((productId) => lines.some((line: any) => Number(line?.id) === productId))
        || productIds.includes(Number(order.product_id))
    })
    const orders = await reconcilePaystackOrders(supabase, matching)
    return NextResponse.json({ orders })
  } catch (error: any) {
    console.error("Event order lookup failed:", error)
    return NextResponse.json({ error: error.message || "Could not load event orders." }, { status: error.message?.includes("authorized") ? 403 : 500 })
  }
}
