import { supabase } from "./supabase.js";
export async function listEntries() {
  const {data,error}=await supabase.from("entries").select("id,author_id,category,sentiment,title,content,mood_score,created_at,updated_at,profiles(display_name)").order("created_at",{ascending:false}).limit(1000);
  if(error) throw error; return data||[];
}
export async function saveEntry(payload,id=null) {
  if(id) { const {data,error}=await supabase.from("entries").update(payload).eq("id",id).select().single(); if(error) throw error; return data; }
  const {data,error}=await supabase.from("entries").insert(payload).select().single(); if(error) throw error; return data;
}
export async function deleteEntry(id) {
  const {error}=await supabase.from("entries").delete().eq("id",id); if(error) throw error;
}
export async function listNotifications() {
  const {data,error}=await supabase.from("notifications").select("*").order("created_at",{ascending:false}).limit(50);
  if(error) throw error; return data||[];
}
export async function markNotificationsRead() {
  const {error}=await supabase.from("notifications").update({read_at:new Date().toISOString()}).is("read_at",null);
  if(error) throw error;
}
