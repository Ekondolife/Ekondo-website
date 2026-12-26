import { NextResponse } from "next/server"
import { createSupabaseServer } from "@/lib/supabaseServer"
import { requireFirebaseAdmin } from "@/lib/firebaseAdmin"

export async function POST(request: Request, { params }: { params: { id: string } }) {
  try {
    const admin = await requireFirebaseAdmin(request)
    const body = await request.json()
    const orderId = Number(body.orderId)
    const eventId = Number(params.id)
    if (!Number.isInteger(orderId) || orderId < 1 || !Number.isInteger(eventId) || eventId < 1) {
      return NextResponse.json({ error: "Choose a valid ticket order." }, { status: 400 })
    }
    const { data, error } = await createSupabaseServer().rpc("check_in_event_ticket_order", {
      p_event_id: eventId,
      p_order_id: orderId,
      p_checked_in_by: admin.uid,
    })
    if (error) throw error
    const result = String(data ?? "")
    if (result === "checked_in") return NextResponse.json({ ok: true, checkedInAt: new Date().toISOString() })
    const errors: Record<string, string> = {
      already_checked_in: "This receipt has already been used for entry.",
      unpaid: "Payment has not been confirmed for this order.",
      not_event_order: "This order is not a ticket for this event.",
      not_found: "The event or order could not be found.",
    }
    return NextResponse.json({ error: errors[result] || "Could not check in this ticket." }, { status: result === "not_found" ? 404 : 409 })
  } catch (error: any) {
    const message = error.message || "Could not check in this ticket."
    const status = message.includes("Sign in") ? 401 : message.includes("authorized") || message.includes("admin") ? 403 : 500
    return NextResponse.json({ error: message }, { status })
  }
}
