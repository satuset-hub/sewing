import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  await requireAdmin();
  const params = new URL(request.url).searchParams;
  const supabase = await createClient();
  const headers = { "Cache-Control": "private, no-store" };

  if (params.get("type") === "customers") {
    const term = (params.get("q") ?? "").trim().slice(0, 100).replace(/[\\%_]/g, "\\$&");
    if (!term) return Response.json([], { headers });
    const { data, error } = await supabase.from("sewing_customers").select("id,name,phone")
      .ilike("name", `%${term}%`).order("name").order("id").limit(12);
    return error ? new Response(null, { status: 500, headers }) : Response.json(data, { headers });
  }

  if (params.get("type") !== "categories") return new Response(null, { status: 400, headers });

  const categories = new Set<string>();
  const pageSize = 500;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await supabase.from("cash_transactions").select("category")
      .order("id").range(offset, offset + pageSize - 1);
    if (error) return new Response(null, { status: 500, headers });
    for (const row of data) if (row.category.trim()) categories.add(row.category.trim());
    if (data.length < pageSize) break;
  }
  return Response.json([...categories].sort((a, b) => a.localeCompare(b, "id")), { headers });
}
