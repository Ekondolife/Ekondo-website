import { NextResponse } from "next/server"
import { createSupabaseServer } from "@/lib/supabaseServer"
import { requireFirebaseAdmin } from "@/lib/firebaseAdmin"
import { reconcilePaystackOrders } from "@/lib/reconcilePaystackOrders"

export const runtime = "nodejs"

export async function GET(request: Request) {
  try {
    await requireFirebaseAdmin(request)
    const supabase = createSupabaseServer()
    const { data, error, count } = await supabase
      .from("orders")
      .select("*", { count: "exact" })
      .order("created_at", { ascending: false })
      .limit(1000)
    if (error) throw error
    const orders = await reconcilePaystackOrders(supabase, data ?? [])
    return NextResponse.json({ orders, total: count ?? orders.length })
  } catch (error: any) {
    const message = error.message || "Could not load orders."
    const status = message.includes("Sign in") ? 401 : message.includes("authorized") || message.includes("admin") ? 403 : 500
    return NextResponse.json({ error: message }, { status })
  }
}
