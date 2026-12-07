import { supabase } from "./supabase.js";
import { $, toast, friendlyError } from "./utils.js";

export async function getSession() {
  const {data,error}=await supabase.auth.getSession(); if(error) throw error; return data.session;
}
export async function signIn(email,password) {
  const {data,error}=await supabase.auth.signInWithPassword({email,password});
  if(error) throw error;
  const {data:member,error:memberError}=await supabase.from("app_members").select("user_id,display_name").eq("user_id",data.user.id).eq("active",true).maybeSingle();
  if(memberError || !member) { await supabase.auth.signOut(); throw new Error("Этот аккаунт не входит в список двух разрешённых пользователей."); }
  return {user:data.user,member};
}
export async function signOut(){return supabase.auth.signOut();}
export function bindLogin(onSuccess) {
  $("#login-form").addEventListener("submit",async e=>{
    e.preventDefault(); const button=e.currentTarget.querySelector("button[type=submit]");
    const email=$("#email").value.trim(), password=$("#password").value;
    $("#auth-error").textContent=""; button.disabled=true; button.textContent="Входим…";
    try { const result=await signIn(email,password); await onSuccess(result); }
    catch(error){$("#auth-error").textContent=friendlyError(error);}
    finally{button.disabled=false;button.textContent="Войти";}
  });
}
