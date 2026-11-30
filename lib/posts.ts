import { createClient } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cache } from "react";

export type Post = {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  content: string | null;
  published: boolean;
  published_at: string | null;
  created_at: string;
  updated_at: string | null;
};

export type PostSummary = Omit<Post, "content">;

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
let cachedSupabase: SupabaseClient | null | undefined;

const POST_SUMMARY_SELECT =
  "id, title, slug, excerpt, published, published_at, created_at, updated_at";
const POST_DETAIL_SELECT = `${POST_SUMMARY_SELECT}, content`;

const getSupabase = () => {
  if (cachedSupabase !== undefined) {
    return cachedSupabase;
  }

  if (!supabaseUrl || !supabaseKey) {
    cachedSupabase = null;
    return cachedSupabase;
  }

  cachedSupabase = createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false }
  });
  return cachedSupabase;
};

export async function fetchPublishedPosts() {
  const supabase = getSupabase();
  if (!supabase) {
    return [] as PostSummary[];
  }

  const { data } = await supabase
    .from("posts")
    .select(POST_SUMMARY_SELECT)
    .eq("published", true)
    .order("published_at", { ascending: false, nullsFirst: false })
    .order("id", { ascending: false });

  return (data ?? []) as PostSummary[];
}

// Fetch only the fields needed for chronological article navigation.
export async function fetchAdjacentPublishedPost(id: string) {
  const supabase = getSupabase();
  if (!supabase) return null;

  const { data } = await supabase.from("posts")
    .select("id, title, slug")
    .eq("published", true)
    .order("published_at", { ascending: false, nullsFirst: false })
    .order("id", { ascending: false });
  if (!data) return null;
  const index = data.findIndex((post) => post.id === id);
  if (index < 0) return null;
  return data[index + 1] ?? data[index - 1] ?? null;
}

export async function fetchLatestPublishedPost() {
  const supabase = getSupabase();
  if (!supabase) {
    return null;
  }

  const { data } = await supabase
    .from("posts")
    .select(POST_SUMMARY_SELECT)
    .eq("published", true)
    .order("published_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  return (data as PostSummary | null) ?? null;
}

// Metadata and the article share one request instead of querying twice.
export const fetchPostBySlug = cache(async (slug: string) => {
  const supabase = getSupabase();
  if (!supabase) {
    return null;
  }

  const { data } = await supabase
    .from("posts")
    .select(POST_DETAIL_SELECT)
    .eq("slug", slug)
    .eq("published", true)
    .single();

  return (data as Post | null) ?? null;
});
