import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { SummerAuthorKey, SummerEntry } from "@/lib/summerBlog";

let cachedServiceClient: SupabaseClient | null | undefined;
export function getServiceClient(): SupabaseClient | null {
  if (cachedServiceClient !== undefined) return cachedServiceClient;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) return (cachedServiceClient = null);
  return (cachedServiceClient = createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) }
  }));
}
export type EntryRow = { week_start: string; author: SummerAuthorKey; url: string; title: string | null };
export function toEntry(row: EntryRow): SummerEntry {
  return { weekStart: row.week_start, author: row.author, url: row.url, title: row.title };
}
export async function listSummerEntries(): Promise<SummerEntry[]> {
  const client = getServiceClient();
  if (!client) throw new Error("Summer blog is not configured");
  const { data, error } = await client.from("summer_blog_entries")
    .select("week_start, author, url, title").order("week_start", { ascending: false });
  if (error) throw error;
  return ((data ?? []) as EntryRow[]).map(toEntry);
}
