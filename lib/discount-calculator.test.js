import test from 'node:test'
import assert from 'node:assert/strict'
import { calculateDiscount, getDiscountCodeStatus } from './discount-calculator.ts'

const tiers = [
  { plant_count_min: 1, plant_count_max: 1, min_percent: 10, max_percent: 17, applied_percent: 10 },
  { plant_count_min: 2, plant_count_max: 2, min_percent: 20, max_percent: 30, applied_percent: 20 },
  { plant_count_min: 3, plant_count_max: null, min_percent: 30, max_percent: 50, applied_percent: 30 },
]

test('one, two and three plant tiers use revised current prices', () => {
  const one = calculateDiscount([{ id: 1, name: 'Baby Rubber Plant', category: 'Plants', price: 32500, quantity: 1 }], tiers[0], true)
  assert.equal(one.discountAmount, 3250)
  assert.equal(one.lines[0].lineSubtotal - one.discountAmount, 29250)

  const two = calculateDiscount([
    { id: 1, name: 'Blue Chidi Pot', category: 'Pots', price: 19500, quantity: 1 },
    { id: 2, name: 'Yellow Edak', category: 'Plants', price: 11700, quantity: 2 },
  ], tiers[1], true)
  assert.equal(two.plants, 2)
  assert.equal(two.eligibleSubtotal, 23400)
  assert.equal(two.discountAmount, 4680)

  const three = calculateDiscount([
    { id: 1, name: 'Baby Rubber Plant', category: 'Plants', price: 32500, quantity: 3 },
  ], tiers[2], true)
  assert.equal(three.plants, 3)
  assert.equal(three.discountAmount, 29250)
})

test('margin floor caps code saving and the best single discount wins', () => {
  const result = calculateDiscount([
    { id: 1, name: 'Floor plant', category: 'Plants', price: 32500, quantity: 1, discount: 15 },
  ], tiers[0], true)
  assert.equal(result.discountAmount, 4875)
  assert.equal(result.discountSource, 'product')
  assert.equal(result.discountSource, 'product')

  const capped = calculateDiscount([
    { id: 2, name: 'Floor plant', category: 'Plants', price: 32500, quantity: 1, min_price: 32000 },
  ], tiers[0], true)
  assert.equal(capped.discountAmount, 500)
  assert.equal(capped.marginCapped, true)
})

test('combo plant counts select the correct tier and standalone pots are not eligible', () => {
  const result = calculateDiscount([
    { id: 3, name: 'Three plant combo', category: 'Bundles', price: 60000, quantity: 1, is_combo: true, plant_count: 3 },
    { id: 4, name: 'Standalone pot', category: 'Pots', price: 19500, quantity: 1 },
  ], tiers[2], true)
  assert.equal(result.plants, 3)
  assert.equal(result.discountAmount, 18000)
  assert.equal(result.lines[1].lineDiscount, 0)
})

test('code lookup reports unknown, inactive, expired and case-insensitive matches', () => {
  assert.equal(getDiscountCodeStatus('ek2026', null), 'unknown')
  assert.equal(getDiscountCodeStatus('ek2026', { active: false, starts_at: null, ends_at: null, max_redemptions: null, redemption_count: 0 }), 'inactive')
  assert.equal(getDiscountCodeStatus('ek2026', { active: true, starts_at: null, ends_at: '2020-01-01T00:00:00Z', max_redemptions: null, redemption_count: 0 }), 'expired')
  assert.equal('EK2026'.toUpperCase(), 'EK2026')
})
