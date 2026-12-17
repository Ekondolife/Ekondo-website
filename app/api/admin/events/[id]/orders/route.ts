import { NextResponse } from "next/server"
import { createSupabaseServer } from "@/lib/supabaseServer"
import { requireFirebaseAdmin } from "@/lib/firebaseAdmin"

export async function GET(request: Request, { params }: { params: { id: string } }) {
  try {
    await requireFirebaseAdmin(request)
    const supabase = createSupabaseServer()
    const { data: event, error: eventError } = await supabase.from("events").select("id,ticket_product_id,legacy_ticket_product_ids").eq("id", params.id).maybeSingle()
    if (eventError || !event) return NextResponse.json({ error: "Event not found." }, { status: 404 })
    const productIds = [...new Set([event.ticket_product_id, ...(event.legacy_ticket_product_ids ?? [])].filter(Boolean).map(Number))]
    if (!productIds.length) return NextResponse.json({ error: "This event has no ticket product yet." }, { status: 400 })
    const results = await Promise.all(productIds.map((productId) => supabase.from("orders")
      .select("id,product_id,product_name,quantity,status,total_price,created_at,customer_email,customer_name,customer_phone")
      .contains("items", [{ id: productId }]).order("created_at", { ascending: false })))
    const failed = results.find((result) => result.error)
    if (failed?.error) throw failed.error
    const uniqueOrders = new Map<string, any>()
    for (const result of results) for (const order of result.data ?? []) uniqueOrders.set(String(order.id), order)
    const orders = [...uniqueOrders.values()].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
    return NextResponse.json({ orders })
  } catch (error: any) {
    console.error("Event order lookup failed:", error)
    return NextResponse.json({ error: error.message || "Could not load event orders." }, { status: error.message?.includes("authorized") ? 403 : 500 })
  }
}
