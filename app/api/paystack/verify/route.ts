import { NextResponse } from "next/server";
import { createSupabaseServer } from "@/lib/supabaseServer";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const reference = searchParams.get("reference");

  if (!reference) return NextResponse.json({ ok: false, error: "No reference" }, { status: 400 });

  try {
    const res = await fetch(`https://api.paystack.co/transaction/verify/${reference}`, {
      headers: { Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}` },
    });

    const data = await res.json();
    if (!res.ok) throw new Error(data.message || "Verification failed");

    if (data.data?.status === "success") {
      const supabase = createSupabaseServer();
      const { data: confirmation, error: confirmError } = await supabase.rpc("confirm_storefront_payment", {
        p_reference: reference,
        p_paid_kobo: Number(data.data.amount),
      });
      if (confirmError) throw new Error("Unable to confirm this order against its recorded total.");
      if (confirmation === "mismatch") return NextResponse.json({ ok: false, error: "The payment amount does not match this order." }, { status: 409 });
      if (confirmation === "not_pending") return NextResponse.json({ ok: false, error: "This order is not awaiting payment." }, { status: 409 });
      if (confirmation === "event_sold_out" || confirmation === "event_unavailable") {
        return NextResponse.json({ ok: false, error: confirmation === "event_sold_out" ? "The event sold out while payment was processing. Please contact Ekondo for a refund." : "The event became unavailable while payment was processing. Please contact Ekondo for a refund." }, { status: 409 });
      }
      if (confirmation === "confirmed" || confirmation === "already_paid") {
        const { data: order } = await supabase.from("orders").select("id,gift_note_enabled,gift_note_message,gift_note_recipient,gift_note_price,total_price,discount_amount,discount_code,items").eq("paystack_reference", reference).maybeSingle();
        return NextResponse.json({ ok: true, storefront: true, confirmation, order, data });
      }
    }

    return NextResponse.json({ ok: true, data });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err.message }, { status: 500 });
  }
}
