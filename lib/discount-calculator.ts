export const GIFT_NOTE_PRICE = 3000
export const DISCOUNT_STANDALONE_POTS = false

export type PricedLine = {
  id: number
  name: string
  price: number
  quantity: number
  category: string | null
  discount?: number | null
  min_price?: number | null
  plant_count?: number | null
  is_combo?: boolean | null
}

export type DiscountTier = {
  plant_count_min: number
  plant_count_max: number | null
  min_percent: number
  max_percent: number
  applied_percent: number
}

export type DiscountCodeStatus = "active" | "unknown" | "inactive" | "not_started" | "expired" | "max_redemptions"

export function plantCount(lines: PricedLine[]) {
  return lines.reduce((count, line) => {
    if (line.is_combo) return count + Math.max(0, line.plant_count ?? 0) * line.quantity
    return count + (line.category?.toLowerCase() === "plants" ? line.quantity : 0)
  }, 0)
}

export function getDiscountCodeStatus(code: string, record: { active: boolean; starts_at: string | null; ends_at: string | null; max_redemptions: number | null; redemption_count: number } | null, now = new Date()): DiscountCodeStatus {
  if (!record) return "unknown"
  if (!record.active) return "inactive"
  if (record.starts_at && new Date(record.starts_at) > now) return "not_started"
  if (record.ends_at && new Date(record.ends_at) < now) return "expired"
  if (record.max_redemptions !== null && record.redemption_count >= record.max_redemptions) return "max_redemptions"
  return "active"
}

export function calculateDiscount(lines: PricedLine[], tier: DiscountTier | null, codePresent: boolean) {
  const plants = plantCount(lines)
  const matchingTier = tier && plants >= tier.plant_count_min && (tier.plant_count_max === null || plants <= tier.plant_count_max) ? tier : null
  const percent = matchingTier?.applied_percent ?? 0
  let eligibleSubtotal = 0
  let discountAmount = 0
  let codeDiscountAmount = 0
  let productDiscountAmount = 0
  let marginCapped = false
  const result = lines.map((line) => {
    const base = Math.max(0, Math.round(line.price)) * Math.max(0, Math.floor(line.quantity))
    const isCombo = Boolean(line.is_combo)
    const category = line.category?.toLowerCase()
    const eligible = isCombo || category === "plants" || (DISCOUNT_STANDALONE_POTS && category === "pots")
    const rawCodeDiscount = eligible && matchingTier ? Math.round(base * percent / 100) : 0
    const floor = line.min_price == null ? null : Math.max(0, Math.round(line.min_price)) * line.quantity
    const allowedByFloor = floor === null ? rawCodeDiscount : Math.max(0, base - floor)
    const cappedCodeDiscount = Math.min(rawCodeDiscount, allowedByFloor)
    if (cappedCodeDiscount < rawCodeDiscount) marginCapped = true
    const productPercent = Math.min(100, Math.max(0, line.discount ?? 0))
    const rawProductDiscount = Math.round(base * productPercent / 100)
    const cappedProductDiscount = Math.min(rawProductDiscount, floor === null ? rawProductDiscount : Math.max(0, base - floor))
    const chosen = Math.max(cappedCodeDiscount, cappedProductDiscount)
    const source = chosen === 0 ? "none" : cappedCodeDiscount >= cappedProductDiscount ? "code" : "product"
    if (eligible) eligibleSubtotal += base
    if (source === "code") codeDiscountAmount += chosen
    if (source === "product") productDiscountAmount += chosen
    discountAmount += chosen
    return { ...line, lineSubtotal: base, lineDiscount: chosen, discountSource: source }
  })
  const codeApplied = codeDiscountAmount > 0
  const productApplied = productDiscountAmount > 0
  return {
    lines: result,
    plants,
    tier: matchingTier,
    appliedPercent: codeApplied ? percent : 0,
    eligibleSubtotal,
    discountAmount,
    codeDiscountAmount,
    productDiscountAmount,
    discountSource: codeApplied && productApplied ? "best-per-line" : codeApplied ? "EK2026" : productApplied ? "product" : "none",
    marginCapped,
    codeStatus: codePresent && plants === 0 ? "no_eligible_items" : codePresent && !matchingTier ? "no_tier" : codeApplied ? "applied" : codePresent && marginCapped ? "floor_reached" : codePresent ? "no_saving" : "not_entered",
  }
}
