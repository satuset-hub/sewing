import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseEnv } from "@/lib/supabase/env";
import type { Profile } from "@/lib/types";

export const getCurrentUser = cache(async () => {
  if (!getSupabaseEnv().configured) return null;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).single();
  return { user, profile: profile as Profile | null };
});

export async function requireMember() {
  const auth = await getCurrentUser();
  if (!auth?.user) redirect("/login?next=/member");
  return auth;
}

export const requireAdmin = cache(async () => {
  if (!getSupabaseEnv().configured) redirect("/login?next=/admin");
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const id = data?.claims.sub;
  if (error || !id) redirect("/login?next=/admin");

  const { data: profile } = await supabase.from("profiles")
    .select("role,full_name").eq("id", id).single();
  if (profile?.role !== "admin") redirect("/member?error=forbidden");
  return { user: { id }, profile };
});
