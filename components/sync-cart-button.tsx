"use client"

export function useSyncCart() {
  const syncRemoveItem = async (_productId: number) => {}
  const syncUpdateQuantity = async (_productId: number, _quantity: number) => {}
  return { syncRemoveItem, syncUpdateQuantity, syncing: false }
}

