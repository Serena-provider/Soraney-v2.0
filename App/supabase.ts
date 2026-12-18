import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | undefined;

export function getSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    throw new Error("Cần cấu hình Supabase theo README.");
  }

  client ??= createClient(url, key);
  return client;
}

export async function fetchJson(path: string) {
  const response = await fetch(path);
  if (!response.ok)
    throw new Error(`Không tải được ${path} (HTTP ${response.status}).`);
  return response.json();
}
