import { supabase } from "@/integrations/supabase/client";

export interface DbThread {
  id: string;
  title: string;
  updatedAt: number;
}

export interface DbMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
}

export interface Profile {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
  default_model: string;
  theme: string;
}

export async function fetchThreads(): Promise<DbThread[]> {
  const { data, error } = await supabase
    .from("chat_threads")
    .select("id, title, updated_at")
    .order("updated_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((row) => ({
    id: row.id,
    title: row.title,
    updatedAt: new Date(row.updated_at).getTime(),
  }));
}

export async function fetchMessages(threadId: string): Promise<DbMessage[]> {
  const { data, error } = await supabase
    .from("chat_messages")
    .select("id, role, content")
    .eq("thread_id", threadId)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return (data ?? []).map((row) => ({
    id: row.id,
    role: row.role === "assistant" ? "assistant" : "user",
    content: row.content,
  }));
}

export async function createThread(userId: string): Promise<DbThread> {
  const { data, error } = await supabase
    .from("chat_threads")
    .insert({ user_id: userId, title: "New chat" })
    .select("id, title, updated_at")
    .single();
  if (error) throw error;
  return { id: data.id, title: data.title, updatedAt: new Date(data.updated_at).getTime() };
}

export async function renameThread(id: string, title: string) {
  const { error } = await supabase.from("chat_threads").update({ title }).eq("id", id);
  if (error) throw error;
}

export async function touchThread(id: string) {
  const { error } = await supabase
    .from("chat_threads")
    .update({ updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
}

export async function deleteThread(id: string) {
  const { error } = await supabase.from("chat_threads").delete().eq("id", id);
  if (error) throw error;
}

export async function insertMessage(input: {
  threadId: string;
  userId: string;
  role: "user" | "assistant";
  content: string;
}): Promise<string> {
  const { data, error } = await supabase
    .from("chat_messages")
    .insert({
      thread_id: input.threadId,
      user_id: input.userId,
      role: input.role,
      content: input.content,
    })
    .select("id")
    .single();
  if (error) throw error;
  return data.id;
}

export async function updateMessageContent(id: string, content: string) {
  const { error } = await supabase.from("chat_messages").update({ content }).eq("id", id);
  if (error) throw error;
}

export async function deleteMessage(id: string) {
  await supabase.from("chat_messages").delete().eq("id", id);
}

export async function fetchProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase
    .from("profiles")
    .select("id, display_name, avatar_url, default_model, theme")
    .eq("id", userId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function upsertProfile(userId: string, patch: Partial<Omit<Profile, "id">>) {
  const { error } = await supabase
    .from("profiles")
    .upsert({ id: userId, ...patch }, { onConflict: "id" });
  if (error) throw error;
}
