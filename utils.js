export const $ = (selector, root=document) => root.querySelector(selector);
export const $$ = (selector, root=document) => [...root.querySelectorAll(selector)];
export function escapeHTML(value="") {
  return String(value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
export function formatDate(value) {
  return new Intl.DateTimeFormat("ru-RU",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"}).format(new Date(value));
}
export function toast(message, type="") {
  const node=document.createElement("div"); node.className=`toast ${type}`; node.textContent=message;
  $("#toast-region").append(node); setTimeout(()=>node.remove(),4200);
}
export function friendlyError(error) {
  const message=error?.message || "Неизвестная ошибка";
  if (/row-level security|permission denied/i.test(message)) return "Недостаточно прав для этого действия.";
  if (/invalid login credentials/i.test(message)) return "Неверная почта или пароль.";
  return message;
}
