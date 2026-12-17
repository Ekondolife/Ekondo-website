import { NextResponse } from "next/server";
import { createSupabaseServer } from "@/lib/supabaseServer";
import { requireFirebaseAdmin } from "@/lib/firebaseAdmin";

export const runtime = "nodejs";

function validateSchedule(payload: any) {
  if (payload.schedule_type === "one_time") {
    if (!payload.starts_at || payload.recurrence_text) throw new Error("A one-time event needs a start date and cannot have recurrence text.");
  } else if (payload.schedule_type === "recurring") {
    if (!String(payload.recurrence_text ?? "").trim()) throw new Error("Add the recurrence, for example ‘Every Friday’.");
  } else throw new Error("Choose whether this is a one-time or recurring event.");
  if (payload.ends_at && !payload.starts_at) throw new Error("Add a start date before setting an end date.");
  if (payload.starts_at && payload.ends_at && new Date(payload.ends_at) <= new Date(payload.starts_at)) throw new Error("The end date must be later than the start date.");
  if (!Number.isFinite(Number(payload.ticket_price)) || Number(payload.ticket_price) < 0) throw new Error("Ticket price must be zero or more.");
  if (payload.ticket_capacity != null && (!Number.isInteger(Number(payload.ticket_capacity)) || Number(payload.ticket_capacity) < 0)) throw new Error("Ticket capacity must be a whole number of zero or more.");
}

async function attachDigitalTicket(supabase: ReturnType<typeof createSupabaseServer>, payload: any, eventId?: number) {
  const ticketId = payload.ticket_product_id ? Number(payload.ticket_product_id) : null;
  const productPayload = {
    name: `${payload.title.trim()} — Ticket`,
    description: payload.short_description.trim(),
    price: Number(payload.ticket_price),
    image: payload.cover_image || "/images/ekondo event.jpg",
    category: "Events",
    is_digital: true,
  };

  if (ticketId) {
    const { data: product, error } = await supabase.from("products").select("id,is_digital").eq("id", ticketId).maybeSingle();
    if (error) throw error;
    if (!product) throw new Error("The selected ticket product no longer exists.");
    if (product.is_digital) {
      let linkedQuery = supabase.from("events").select("id").eq("ticket_product_id", ticketId);
      if (eventId) linkedQuery = linkedQuery.neq("id", eventId);
      const { data: linked, error: linkedError } = await linkedQuery.maybeSingle();
      if (linkedError) throw linkedError;
      if (linked) throw new Error("That ticket product is already linked to another event. Each event needs its own ticket product.");
      const { error: updateError } = await supabase.from("products").update(productPayload).eq("id", ticketId);
      if (updateError) throw updateError;
      return ticketId;
    }
  }

  const { data: product, error } = await supabase.from("products").insert(productPayload).select("id").single();
  if (error?.code === "23505" && error.message?.includes("products_pkey")) {
    throw new Error("Supabase's products ID sequence is behind the existing rows. Run supabase/repair_products_id_sequence.sql, then retry activation.");
  }
  if (error) throw error;
  return Number(product.id);
}

export async function GET(request: Request) {
  try {
    await requireFirebaseAdmin(request);
    const supabase = createSupabaseServer();
    const { data: events, error } = await supabase.from("events").select("*").order("starts_at", { ascending: true });
    if (error) throw error;
    return NextResponse.json({ events });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Could not load events." }, { status: 401 });
  }
}

export async function POST(request: Request) {
  try {
    await requireFirebaseAdmin(request);
    const payload = await request.json();
    validateSchedule(payload);
    const supabase = createSupabaseServer();
    const ticketProductId = await attachDigitalTicket(supabase, payload);
    const { data, error } = await supabase.from("events").insert({ ...payload, ticket_product_id: ticketProductId }).select("*").single();
    if (error) await supabase.from("products").delete().eq("id", ticketProductId);
    if (error) throw error;
    return NextResponse.json({ event: data });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Could not create event." }, { status: 400 });
  }
}

export async function PATCH(request: Request) {
  try {
    await requireFirebaseAdmin(request);
    const { id, ...payload } = await request.json();
    if (!id) return NextResponse.json({ error: "Event id is required." }, { status: 400 });
    const supabase = createSupabaseServer();
    const { data: current, error: currentError } = await supabase.from("events").select("id,title,short_description,cover_image,ticket_price,ticket_product_id,legacy_ticket_product_ids").eq("id", id).single();
    if (currentError) throw currentError;
    const next = { ...current, ...payload };
    if (payload.schedule_type || payload.starts_at !== undefined || payload.recurrence_text !== undefined) validateSchedule(next);
    const ticketProductId = await attachDigitalTicket(supabase, next, Number(id));
    const legacyIds = new Set<number>((current.legacy_ticket_product_ids ?? []).map(Number));
    if (current.ticket_product_id && Number(current.ticket_product_id) !== ticketProductId) legacyIds.add(Number(current.ticket_product_id));
    const { data, error } = await supabase.from("events").update({ ...payload, ticket_product_id: ticketProductId, legacy_ticket_product_ids: [...legacyIds] }).eq("id", id).select("*").single();
    if (error && Number(current.ticket_product_id) !== ticketProductId) await supabase.from("products").delete().eq("id", ticketProductId);
    if (error) throw error;
    return NextResponse.json({ event: data });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Could not update event." }, { status: 400 });
  }
}

export async function PUT(request: Request) {
  try {
    await requireFirebaseAdmin(request);
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return NextResponse.json({ error: "Image file is required." }, { status: 400 });
    if (!file.type.startsWith("image/") || file.size > 8 * 1024 * 1024) {
      return NextResponse.json({ error: "Choose an image smaller than 8 MB." }, { status: 400 });
    }
    const supabase = createSupabaseServer();
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "-");
    const path = `events/${Date.now()}-${safeName}`;
    const { error } = await supabase.storage.from("event-images").upload(path, await file.arrayBuffer(), { contentType: file.type, upsert: false });
    if (error) throw error;
    const { data } = supabase.storage.from("event-images").getPublicUrl(path);
    return NextResponse.json({ url: data.publicUrl });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Could not upload event image." }, { status: 400 });
  }
}
