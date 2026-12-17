import { NextResponse } from "next/server"
import { createSupabaseServer } from "@/lib/supabaseServer"
import { calculateDiscount, getDiscountCodeStatus, type DiscountTier, type PricedLine } from "@/lib/discount-calculator"

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const items = Array.isArray(body.items) ? body.items : []
    if (!items.length || items.length > 50) return NextResponse.json({ ok: false, error: "Add products to your cart first." }, { status: 400 })
    const quantities = new Map<number, number>()
    for (const row of items) {
      const id = Number(row.id), quantity = Number(row.quantity)
      if (!Number.isInteger(id) || !Number.isInteger(quantity) || quantity < 1 || quantity > 50) return NextResponse.json({ ok: false, error: "Cart item is invalid." }, { status: 400 })
      quantities.set(id, (quantities.get(id) ?? 0) + quantity)
    }
    const supabase = createSupabaseServer()
    const { data: products, error: productsError } = await supabase.from("products").select("id,name,price,category,discount,min_price,plant_count,is_combo,image").in("id", [...quantities.keys()])
    if (productsError) {
      console.error("Discount product lookup failed:", productsError)
      throw new Error(`Product prices could not be loaded (${productsError.message}). Apply the latest Supabase commerce migration and confirm the server service-role key is configured.`)
    }
    if (!products || products.length !== quantities.size) {
      return NextResponse.json({ ok: false, error: "A product in your cart is no longer available. Remove it and add the current product again." }, { status: 400 })
    }
    const lines: PricedLine[] = products.map((p: any) => ({ ...p, quantity: quantities.get(Number(p.id))! }))
    const code = String(body.code ?? "").trim().toUpperCase()
    if (!code) return NextResponse.json({ ok: false, error: "Enter a discount code." }, { status: 400 })
    if (!/^[A-Z0-9_-]{1,64}$/.test(code)) return NextResponse.json({ ok: false, error: "That discount code was not found." })
    const { data: record, error: codeError } = await supabase.from("discount_codes").select("id,code,active,starts_at,ends_at,max_redemptions,redemption_count").eq("code", code).maybeSingle()
    if (codeError) {
      console.error("Discount code lookup failed:", codeError)
      throw new Error(`Discount codes could not be loaded (${codeError.message}). Run the discount migration and confirm the server service-role key is configured.`)
    }
    const codeStatus = getDiscountCodeStatus(code, record)
    if (codeStatus !== "active") {
      const messages: Record<string, string> = { unknown: "That code was not found.", inactive: "That code is inactive.", expired: "That code has expired.", not_started: "That code is not available yet.", max_redemptions: "That code has reached its redemption limit." }
      return NextResponse.json({ ok: false, error: messages[codeStatus] })
    }
    if (!record) return NextResponse.json({ ok: false, error: "That code was not found." })
    const { data: tiers, error: tierError } = await supabase.from("discount_tiers").select("plant_count_min,plant_count_max,min_percent,max_percent,applied_percent").eq("code_id", record.id).order("plant_count_min")
    if (tierError) {
      console.error("Discount tier lookup failed:", tierError)
      throw new Error(`Discount rules could not be loaded (${tierError.message}). Run the discount migration and confirm the server service-role key is configured.`)
    }
    const count = lines.reduce((sum, line) => sum + (line.is_combo ? Number(line.plant_count ?? 0) * line.quantity : String(line.category).toLowerCase() === "plants" ? line.quantity : 0), 0)
    const tier = ((tiers ?? []) as DiscountTier[]).find((t) => count >= t.plant_count_min && (t.plant_count_max === null || count <= t.plant_count_max)) ?? null
    if (!count || !tier) return NextResponse.json({ ok: false, error: !count ? "This code applies to plant purchases. Add a plant to use it." : "There is no discount tier for this cart." })
    const result = calculateDiscount(lines, tier, true)
    const subtotal = lines.reduce((sum, line) => sum + Math.round(line.price) * line.quantity, 0)
    return NextResponse.json({ ok: true, code, subtotal, discountAmount: result.discountAmount, appliedPercent: result.appliedPercent, plants: result.plants, marginCapped: result.marginCapped, lines: result.lines, tier: result.tier })
  } catch (error: any) {
    return NextResponse.json({ ok: false, error: error.message || "Discount could not be checked." }, { status: 500 })
  }
}
