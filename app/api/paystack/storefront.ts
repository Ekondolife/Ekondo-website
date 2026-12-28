import { createSupabaseServer } from "@/lib/supabaseServer"
import { calculateDiscount, getDiscountCodeStatus, GIFT_NOTE_PRICE, type DiscountTier, type PricedLine } from "@/lib/discount-calculator"

type RequestBody = {
  email?: string
  userUid?: string
  items?: Array<{ id: number; quantity: number }>
  discountCode?: string
  giftNoteEnabled?: boolean
  giftNoteMessage?: string
  giftNoteRecipient?: string
  shipping?: number
  metadata?: Record<string, unknown>
}

class StorefrontRequestError extends Error {
  status: number
  constructor(message: string, status = 500) { super(message); this.status = status }
}

const messageOnly = (value: unknown) => String(value ?? "").replace(/<[^>]*>/g, "").replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 250)
const recipientOnly = (value: unknown) => String(value ?? "").replace(/<[^>]*>/g, "").replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 100)

export async function initializeStorefrontPayment(body: RequestBody) {
  if (!process.env.PAYSTACK_SECRET_KEY) throw new Error("Payments are not configured.")
  const items = body.items ?? []
  if (!Array.isArray(items) || !items.length || items.length > 50) throw new StorefrontRequestError("Your cart is empty or invalid.", 400)
  const normalized = new Map<number, number>()
  for (const item of items) {
    const id = Number(item.id), quantity = Number(item.quantity)
    if (!Number.isInteger(id) || id <= 0 || !Number.isInteger(quantity) || quantity < 1 || quantity > 50) throw new StorefrontRequestError("Cart item is invalid.", 400)
    normalized.set(id, (normalized.get(id) ?? 0) + quantity)
  }

  const supabase = createSupabaseServer()
  const ids = [...normalized.keys()]
  const { data: products, error: productError } = await supabase.from("products").select("id,name,price,category,discount,min_price,plant_count,is_combo,image,description,is_digital").in("id", ids)
  if (productError) {
    console.error("Checkout product lookup failed:", productError)
    throw new Error(`Unable to verify current product prices (${productError.message}). Check the commerce migration and server service-role key.`)
  }
  if (!products || products.length !== ids.length) throw new StorefrontRequestError("A product in your cart is no longer available. Remove it and add the current product again.", 400)
  const { data: ticketEvents, error: ticketEventError } = await supabase.from("events").select("id,ticket_product_id,status,starts_at,ends_at,ticket_capacity,tickets_sold").in("ticket_product_id", ids)
  if (ticketEventError) {
    console.error("Checkout event ticket lookup failed:", ticketEventError)
    throw new Error(`Unable to verify event ticket availability (${ticketEventError.message}). Check the events migration and server service-role key.`)
  }
  for (const event of ticketEvents ?? []) {
    const quantity = normalized.get(Number(event.ticket_product_id)) ?? 0
    if (!quantity) continue
    if (event.status !== "active" || (event.ends_at && new Date(event.ends_at).getTime() < Date.now())) {
      throw new StorefrontRequestError("An event in your cart is no longer available.", 409)
    }
    if (event.ticket_capacity != null && Number(event.tickets_sold) + quantity > Number(event.ticket_capacity)) {
      throw new StorefrontRequestError("There are not enough tickets left for an event in your cart.", 409)
    }
  }
  const lines: PricedLine[] = products.map((product: any) => ({ ...product, quantity: normalized.get(Number(product.id))! }))
  const code = String(body.discountCode ?? "").trim().toUpperCase()
  if (code && !/^[A-Z0-9_-]{1,64}$/.test(code)) throw new Error("That discount code was not recognized.")
  let codeRecord: any = null
  let tier: DiscountTier | null = null
  let codeMessage: string | null = null
  if (code) {
    const { data, error } = await supabase.from("discount_codes").select("id,code,active,starts_at,ends_at,max_redemptions,redemption_count").eq("code", code).maybeSingle()
    if (error) {
      console.error("Checkout discount lookup failed:", error)
      throw new Error(`Unable to validate the discount code (${error.message}). Check the discount migration and server service-role key.`)
    }
    codeRecord = data
    const status = getDiscountCodeStatus(code, data)
    const messages: Record<string, string> = {
      unknown: "That discount code is not recognized.", inactive: "That discount code is not active.", not_started: "That discount code is not available yet.", expired: "That discount code has expired.", max_redemptions: "That discount code has reached its redemption limit.",
    }
    if (status !== "active") codeMessage = messages[status]
    else {
      if (!data) throw new Error("That discount code is not recognized.")
      const { data: tiers, error: tierError } = await supabase.from("discount_tiers").select("plant_count_min,plant_count_max,min_percent,max_percent,applied_percent").eq("code_id", data.id).order("plant_count_min")
      if (tierError) {
        console.error("Checkout discount tiers lookup failed:", tierError)
        throw new Error(`Unable to load the discount rules (${tierError.message}). Check the discount migration and server service-role key.`)
      }
      const count = lines.reduce((sum, line) => sum + (line.is_combo ? Number(line.plant_count ?? 0) * line.quantity : String(line.category).toLowerCase() === "plants" ? line.quantity : 0), 0)
      tier = ((tiers ?? []) as DiscountTier[]).find((t) => count >= t.plant_count_min && (t.plant_count_max === null || count <= t.plant_count_max)) ?? null
      if (!tier) codeMessage = count === 0 ? "This code applies to plant purchases. Add a plant to use it." : "There is no discount tier for this cart."
    }
  }

  const result = calculateDiscount(lines, tier, Boolean(code))
  const hasPhysicalProducts = products.some((product: any) => product.is_digital !== true)
  // Digital tickets have no physical delivery or printed gift note. Enforce this
  // from the database product flag instead of trusting values sent by the client.
  const giftNoteEnabled = hasPhysicalProducts && Boolean(body.giftNoteEnabled)
  const giftNoteMessage = giftNoteEnabled ? messageOnly(body.giftNoteMessage) : ""
  const giftNoteRecipient = giftNoteEnabled ? recipientOnly(body.giftNoteRecipient) : ""
  if (giftNoteEnabled && !giftNoteMessage) throw new Error("Please enter a message for the gift note.")
  if (giftNoteEnabled && String(body.giftNoteMessage ?? "").length > 250) throw new Error("Gift note messages must be 250 characters or fewer.")
  const shipping = hasPhysicalProducts ? Number(body.shipping ?? 0) : 0
  if (shipping !== 0 && shipping !== 6000) throw new Error("Shipping option is invalid.")
  const subtotal = lines.reduce((sum, line) => sum + Math.round(line.price) * line.quantity, 0)
  const total = Math.max(0, subtotal - result.discountAmount + (giftNoteEnabled ? GIFT_NOTE_PRICE : 0) + shipping)
  const status = codeMessage ?? (code ? result.codeStatus : "not_entered")

  const userUid = String(body.userUid ?? "").trim().slice(0, 128)
  // Guests may buy digital tickets. Decided from the database product flag, not
  // from the client. Anything that ships or is collected still needs an account.
  if (!userUid && hasPhysicalProducts) throw new StorefrontRequestError("Sign in to place your order.", 401)
  const customerEmail = String(body.email ?? "").trim().slice(0, 254)
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) throw new StorefrontRequestError("Enter a valid email address.", 400)

  const first = lines[0] as any
  const orderPayload = {
    user_uid: userUid || null,
    customer_email: customerEmail,
    customer_name: messageOnly(`${body.metadata?.firstName ?? ""} ${body.metadata?.lastName ?? ""}`).slice(0, 120),
    customer_phone: String(body.metadata?.phone ?? "").replace(/[^0-9+ ()-]/g, "").slice(0, 40),
    product_id: first.id,
    product_name: lines.map((line) => `${line.name} × ${line.quantity}`).join(", ").slice(0, 500),
    product_image: first.image ?? "",
    quantity: lines.reduce((sum, line) => sum + line.quantity, 0),
    total_price: total,
    status: "pending",
    items: result.lines,
    subtotal,
    shipping_fee: shipping,
    discount_code: code && result.codeDiscountAmount > 0 ? code : null,
    discount_percent: result.appliedPercent,
    discount_amount: result.discountAmount,
    discount_tier: result.tier,
    gift_note_enabled: giftNoteEnabled,
    gift_note_message: giftNoteEnabled ? giftNoteMessage : null,
    gift_note_recipient: giftNoteEnabled ? giftNoteRecipient || null : null,
    gift_note_price: giftNoteEnabled ? GIFT_NOTE_PRICE : 0,
  }
  let { data: order, error: orderError } = await supabase.from("orders").insert(orderPayload).select("id").single()
  // If orders.user_uid is NOT NULL in this database, label the order as a guest order.
  if (orderError?.code === "23502" && !userUid) {
    ;({ data: order, error: orderError } = await supabase.from("orders").insert({ ...orderPayload, user_uid: "guest" }).select("id").single())
  }
  if (orderError || !order) {
    console.error("Checkout order insert failed:", orderError)
    throw new Error(`Unable to create your order (${orderError?.message ?? "no order returned"}). Check the orders migration and server service-role key.`)
  }

  const response = await fetch("https://api.paystack.co/transaction/initialize", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      email: customerEmail,
      amount: total * 100,
      callback_url: `${process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"}/payment/success`,
      metadata: { orderId: order.id, type: "storefront", discountCode: code || null },
    }),
  })
  const paystack = await response.json()
  if (!response.ok || !paystack.status) {
    await supabase.from("orders").update({ status: "payment_initialization_failed" }).eq("id", order.id)
    throw new Error(paystack.message || "Payment could not be initialized.")
  }
  const reference = paystack.data?.reference
  await supabase.from("orders").update({ paystack_reference: reference }).eq("id", order.id)
  return { data: paystack, orderId: order.id, total, discountAmount: result.discountAmount, discountStatus: status, appliedPercent: result.appliedPercent, plants: result.plants, marginCapped: result.marginCapped }
}
