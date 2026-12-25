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

supabase
  .from("orders")
  .select("*", { count: "exact" })
  .order("created_at", { ascending: false })
  .limit(3)
  .then(({ data, error, count }) => {
    if (error) {
      console.log("ERROR", error.message)
      return
    }
    const statuses = {}
    for (const row of data || []) statuses[row.status || "null"] = (statuses[row.status || "null"] || 0) + 1
    const row = data && data[0]
    console.log(JSON.stringify({
      count,
      keys: row ? Object.keys(row) : [],
      sampleStatuses: statuses,
      hasItems: Array.isArray(row && row.items),
      itemKeys: row && Array.isArray(row.items) && row.items[0] ? Object.keys(row.items[0]) : [],
    }))
  })
