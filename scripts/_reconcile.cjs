const fs = require("fs")
const { createClient } = require("@supabase/supabase-js")

const env = Object.fromEntries(
  fs.readFileSync(".env.local", "utf8")
    .split(/\r?\n/)
    .filter((line) => line && !line.startsWith("#") && line.includes("="))
    .map((line) => {
      const index = line.indexOf("=")
      return [line.slice(0, index), line.slice(index + 1).replace(/^"|"$/g, "")]
    })
)

const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY)
const headers = { Authorization: `Bearer ${env.PAYSTACK_SECRET_KEY}` }

async function main() {
  const { data: orders, error } = await supabase.from("orders").select("id,status,total_price,paystack_reference").order("id")
  if (error) throw error
  const list = await fetch("https://api.paystack.co/transaction?perPage=100", { headers })
  const payload = await list.json()
  const transactions = payload.data || []
  const results = []
  for (const order of orders) {
    let tx = transactions.find((item) => item.reference === order.paystack_reference)
    if (!tx && order.paystack_reference) {
      const verified = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(order.paystack_reference)}`, { headers })
      const body = await verified.json()
      tx = body.data || null
    }
    if (!tx) {
      tx = transactions.find((item) => Number(item.metadata?.orderId) === order.id && item.status === "success")
        || transactions.find((item) => Number(item.metadata?.orderId) === order.id)
        || null
    }
    let confirmation = null
    if (tx?.status === "success" && tx.reference && order.status !== "completed") {
      const expected = Math.round(Number(order.total_price) * 100)
      const paid = Number(tx.amount)
      const kobo = Math.abs(expected - paid) <= 100 ? expected : paid
      const rpc = await supabase.rpc("confirm_storefront_payment", { p_reference: tx.reference, p_paid_kobo: kobo })
      confirmation = rpc.error ? `error:${rpc.error.message}` : rpc.data
    }
    results.push({
      id: order.id,
      total: Number(order.total_price),
      dbStatus: order.status,
      hasReference: Boolean(order.paystack_reference),
      paystack: tx?.status || "not_found",
      amountMatches: tx ? Math.abs(Math.round(Number(order.total_price) * 100) - Number(tx.amount)) <= 100 : null,
      confirmation,
    })
  }
  console.log(JSON.stringify(results, null, 2))
}

main().catch((error) => {
  console.error(error.message)
  process.exit(1)
})
