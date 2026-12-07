import { supabase } from "./supabase.js";
import { VAPID_PUBLIC_KEY } from "./config.js";
import { $, toast, formatDate, escapeHTML } from "./utils.js";
import { listNotifications, markNotificationsRead } from "./entries.js";
let channel;
function urlBase64ToUint8Array(base64String){const padding="=".repeat((4-base64String.length%4)%4);const base64=(base64String+padding).replace(/-/g,"+").replace(/_/g,"/");const raw=atob(base64);return Uint8Array.from([...raw].map(c=>c.charCodeAt(0)));}
export async function setupRealtime(userId,onRefresh){
  if(channel) await supabase.removeChannel(channel);
  channel=supabase.channel("private-entry-events")
    .on("postgres_changes",{event:"*",schema:"public",table:"entries"},payload=>{
      if(payload.new?.author_id!==userId){toast(payload.eventType==="INSERT"?"Появилась новая запись":"Запись была изменена");onRefresh();}
    })
    .on("postgres_changes",{event:"INSERT",schema:"public",table:"notifications",filter:`recipient_id=eq.${userId}`},payload=>{
      toast(payload.new.title||"Новое уведомление");onRefresh();
      if(Notification.permission==="granted" && document.hidden) new Notification(payload.new.title||"Наша обратная связь",{body:payload.new.body||"Появилось новое событие"});
    }).subscribe();
}
export async function showNotifications(){
  const items=await listNotifications();
  $("#notifications-list").innerHTML=items.length?items.map(n=>`<div class="notification-item ${n.read_at?"":"unread"}">${escapeHTML(n.title)}<small>${escapeHTML(n.body||"")} · ${formatDate(n.created_at)}</small></div>`).join(""):'<p class="muted">Пока уведомлений нет.</p>';
  await markNotificationsRead(); $("#notification-dot").classList.add("hidden");
}
export async function enableBrowserNotifications(){
  if(!("Notification" in window)){toast("Этот браузер не поддерживает уведомления","error");return;}
  const permission=await Notification.requestPermission();
  if(permission!=="granted"){toast("Разрешение на уведомления не получено","error");return;}
  if(!("serviceWorker" in navigator) || !("PushManager" in window)){toast("Web Push не поддерживается этим браузером","error");return;}
  if(!VAPID_PUBLIC_KEY || VAPID_PUBLIC_KEY.includes("YOUR_")){toast("Сначала настройте публичный VAPID-ключ в js/config.js","error");return;}
  const registration=await navigator.serviceWorker.register("./service-worker.js");
  const subscription=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:urlBase64ToUint8Array(VAPID_PUBLIC_KEY)});
  const {data:{user}}=await supabase.auth.getUser();
  const json=subscription.toJSON();
  const {error}=await supabase.from("push_subscriptions").upsert({user_id:user.id,endpoint:json.endpoint,subscription:json},{onConflict:"endpoint"});
  if(error) throw error;
  toast("Браузерные уведомления включены");
}
