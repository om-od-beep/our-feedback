import { supabase } from "./supabase.js";
export async function listEntries() {
  const {data,error}=await supabase.from("entries").select("id,author_id,category,sentiment,title,content,mood_score,rating_score,initiative_author,created_at,updated_at,profiles(display_name)").order("created_at",{ascending:false}).limit(1000);
  if(error) throw error; return data||[];
}
export async function saveEntry(payload,id=null) {
  if(id) { const {data,error}=await supabase.from("entries").update(payload).eq("id",id).select().single(); if(error) throw error; return data; }
  const {data,error}=await supabase.from("entries").insert(payload).select().single(); if(error) throw error; return data;
}
export async function deleteEntry(id) { const {error}=await supabase.from("entries").delete().eq("id",id); if(error) throw error; }
export async function listNotifications() {
  const {data,error}=await supabase.from("notifications").select("*").order("created_at",{ascending:false}).limit(50);
  if(error) throw error; return data||[];
}
export async function markNotificationsRead() {
  const {error}=await supabase.from("notifications").update({read_at:new Date().toISOString()}).is("read_at",null);
  if(error) throw error;
}
export async function getReactions() {
  const {data,error}=await supabase.from("entry_reactions").select("entry_id,user_id,reaction");
  if(error) throw error; return data||[];
}
export async function setReaction(entry_id,user_id,reaction) {
  const {error}=await supabase.from("entry_reactions").upsert({entry_id,user_id,reaction},{onConflict:"entry_id,user_id"});
  if(error) throw error;
}
export async function getProfile(user_id) {
  const {data,error}=await supabase.from("profiles").select("id,display_name,avatar_url").eq("id",user_id).maybeSingle();
  if(error) throw error; return data;
}
export async function updateAvatar(user_id,avatar_url) {
  const {error}=await supabase.from("profiles").update({avatar_url}).eq("id",user_id);
  if(error) throw error;
}
export async function getComments(){const {data,error}=await supabase.from("entry_comments").select("id,entry_id,author_id,content,created_at").order("created_at",{ascending:true});if(error)throw error;return data||[];}
export async function addComment(entry_id,author_id,content){const {error}=await supabase.from("entry_comments").insert({entry_id,author_id,content});if(error)throw error;}
export async function deleteComment(id){const {error}=await supabase.from("entry_comments").delete().eq("id",id);if(error)throw error;}
