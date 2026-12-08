import { supabase } from "./supabase.js";
import { getSession, bindLogin, signOut } from "./auth.js";
import { listEntries, saveEntry, deleteEntry, listNotifications, getReactions, setReaction, getProfile, updateAvatar, getComments, addComment, deleteComment } from "./entries.js";
import { renderMoodChart } from "./charts.js";
import { bindFilters, filterEntries } from "./filters.js";
import { setupRealtime, showNotifications, enableBrowserNotifications } from "./notifications.js";
import { installCopyDeterrents } from "./protection.js";
import { $, $$, toast, escapeHTML, formatDate, friendlyError } from "./utils.js";
import { CATEGORIES } from "./config.js";

let currentUser=null, currentMember=null, entries=[], profiles={}, reactions=[], comments=[], activeCategory=null;
const entryDialog=$("#entry-dialog"), notificationDialog=$("#notifications-dialog"), settingsDialog=$("#settings-dialog");

function showApp(){ $("#auth-screen").classList.add("hidden"); $("#app-shell").classList.remove("hidden"); }
function showAuth(){ $("#app-shell").classList.add("hidden"); $("#auth-screen").classList.remove("hidden"); }
function categoryColor(i){return ["#b77ad7","#c86a9d","#e49b91","#9a8acb","#7dbba5"][i%5];}
function commentsBlock(e,own){
  const list=comments.filter(c=>c.entry_id===e.id);
  const items=list.map(c=>`<div class="comment"><div class="comment-meta"><span>${escapeHTML(profiles[c.author_id]||"Участник")} · ${formatDate(c.created_at)}</span>${c.author_id===currentUser.id?`<button class="mini-action" data-comment-delete="${c.id}" aria-label="Удалить комментарий">✕</button>`:""}</div><p>${escapeHTML(c.content)}</p></div>`).join("");
  const form=own?"":`<div class="comment-form"><input class="comment-input" maxlength="2000" placeholder="Написать комментарий…" data-comment-input="${e.id}"><button class="mini-action" data-comment-send="${e.id}">Отправить</button></div>`;
  return (items||form)?`<div class="comments">${items}${form}</div>`:"";
}
async function handleCommentClick(ev){
  const send=ev.target.closest("[data-comment-send]"),del=ev.target.closest("[data-comment-delete]");
  try{
    if(send){const input=send.parentElement.querySelector("input"),text=input.value.trim();if(!text)return;send.disabled=true;await addComment(send.dataset.commentSend,currentUser.id,text);toast("Комментарий добавлен");}
    else if(del){if(!confirm("Удалить комментарий?"))return;await deleteComment(del.dataset.commentDelete);}
    else return;
    comments=await getComments();renderArchive();renderCategory();
  }catch(error){toast(friendlyError(error),"error");renderArchive();renderCategory();}
}
function handleCommentKey(ev){if(ev.key==="Enter"&&ev.target.matches("[data-comment-input]")){ev.preventDefault();ev.target.parentElement.querySelector("[data-comment-send]").click();}}
function renderEntryCard(e,compact=false){
  const own=e.author_id===currentUser.id, positive=e.sentiment==="positive";
  const author=e.profiles?.display_name||profiles[e.author_id]||"Участник";
  const react=reactions.find(r=>r.entry_id===e.id&&r.user_id===currentUser.id)?.reaction;
  const initiative=e.initiative_author?`<span class="entry-badge initiative-badge">Инициатива: ${escapeHTML(e.initiative_author)}</span>`:"";
  const reactionControls=`<div class="category-reactions"><button class="reaction-button ${react==="up"?"active":""}" data-react="up" data-entry="${e.id}" aria-label="Нравится">👍</button><button class="reaction-button ${react==="down"?"active":""}" data-react="down" data-entry="${e.id}" aria-label="Не нравится">👎</button></div>`;
  return compact?`<div class="entry-row"><div class="entry-emoji ${positive?"":"negative"}">${positive?"☺":"☹"}</div><div><p class="entry-title">${escapeHTML(e.title)}</p><p class="entry-snippet">${escapeHTML(e.content)}</p><div class="entry-meta">${escapeHTML(e.category)} · ${escapeHTML(author)} · ${formatDate(e.created_at)}</div></div><div class="entry-actions">${own?`<button class="mini-action" data-edit="${e.id}" aria-label="Редактировать">⋯</button>`:""}</div></div>${reactionControls}`
  :`<article class="archive-entry"><div class="archive-entry-head"><div><h3>${escapeHTML(e.title)}</h3><p>${escapeHTML(e.content)}</p></div><div class="archive-actions">${own?`<button class="mini-action" data-edit="${e.id}">Изменить</button><button class="mini-action" data-delete="${e.id}">Удалить</button>`:""}</div></div><div class="entry-badges"><span class="entry-badge">${escapeHTML(e.category)}</span><span class="entry-badge ${positive?"positive":"negative"}">${positive?"Положительная":"Отрицательная"}</span><span class="entry-badge">${e.mood_score}/10 настроение</span><span class="entry-badge">${e.rating_score||3}/5 оценка</span>${initiative}<span class="entry-badge">${escapeHTML(author)} · ${formatDate(e.created_at)}</span></div>${reactionControls}${commentsBlock(e,own)}</article>`;
}
function renderDashboard(){
  const positive=entries.filter(e=>e.sentiment==="positive"),negative=entries.filter(e=>e.sentiment==="negative");
  $("#positive-count").textContent=positive.length;$("#negative-count").textContent=negative.length;
  const avg=entries.length?entries.reduce((s,e)=>s+Number(e.mood_score),0)/entries.length:null;
  $("#average-mood").textContent=avg===null?"—":avg.toFixed(1);
  $("#recent-entries").innerHTML=entries.slice(0,4).map(e=>renderEntryCard(e,true)).join("")||'<p class="muted">Добавьте первую запись.</p>';
  const counts=CATEGORIES.map(c=>({name:c,count:entries.filter(e=>e.category===c).length})).sort((a,b)=>b.count-a.count);
  $("#top-categories").innerHTML=counts.filter(x=>x.count).slice(0,5).map((x,i)=>`<div class="category-row"><span class="category-rank">${i+1}</span><div class="category-info"><div class="category-meta"><span>${escapeHTML(x.name)}</span><span>${Math.round(x.count/Math.max(entries.length,1)*100)}%</span></div><div class="bar-track"><div class="bar-fill" style="width:${x.count/Math.max(entries.length,1)*100}%;background:${categoryColor(i)}"></div></div></div></div>`).join("")||'<p class="muted">Пока нет записей</p>';
  renderMoodChart(entries);
}
function renderArchive(){
  const filtered=filterEntries(entries);
  $("#archive-entries").innerHTML=filtered.map(e=>renderEntryCard(e)).join("")||'<p class="muted">По выбранным фильтрам ничего не найдено.</p>';
}
async function refresh(){
  entries=await listEntries(); reactions=await getReactions().catch(()=>[]); comments=await getComments().catch(()=>[]); renderDashboard(); renderArchive(); renderCategory();
  const notes=await listNotifications().catch(()=>[]);
  if(notes.some(n=>!n.read_at)) $("#notification-dot").classList.remove("hidden");
}
async function loadProfiles(){
  const {data,error}=await supabase.from("profiles").select("id,display_name,avatar_url");
  if(error) throw error; profiles=Object.fromEntries((data||[]).map(p=>[p.id,p.display_name]));
}
function openNewEntry(){
  $("#entry-form").reset();$("#entry-id").value="";$("#entry-dialog-title").textContent="Новая запись";
  $("#entry-mood").value=7;$("#mood-value").textContent="7";$("#entry-rating").value=3;$("#rating-value").textContent="3";$("#entry-owner-note").textContent="Запись будет создана от вашего имени.";
  $("#entry-category").value=activeCategory||"Быт";$("#initiative-wrap").classList.toggle("hidden",!["Свидания","Планы на будущее"].includes($("#entry-category").value));$("#entry-initiative").value="";
  $("#entry-error").textContent="";entryDialog.showModal();
}
function openEditEntry(id){
  const e=entries.find(x=>x.id===id);if(!e||e.author_id!==currentUser.id)return;
  $("#entry-id").value=e.id;$("#entry-title").value=e.title;$("#entry-content").value=e.content;$("#entry-category").value=e.category;$("#entry-sentiment").value=e.sentiment;$("#entry-mood").value=e.mood_score;$("#mood-value").textContent=e.mood_score;$("#entry-rating").value=e.rating_score||3;$("#rating-value").textContent=e.rating_score||3;$("#entry-initiative").value=e.initiative_author||"";$("#initiative-wrap").classList.toggle("hidden",!["Свидания","Планы на будущее"].includes(e.category));
  $("#entry-dialog-title").textContent="Редактировать запись";$("#entry-owner-note").textContent="Вы редактируете собственную запись.";$ ("#entry-error").textContent="";entryDialog.showModal();
}
async function handleEntrySubmit(e){
  e.preventDefault();const id=$("#entry-id").value||null;
  const payload={title:$("#entry-title").value.trim(),content:$("#entry-content").value.trim(),category:$("#entry-category").value,sentiment:$("#entry-sentiment").value,mood_score:Number($("#entry-mood").value),rating_score:Number($("#entry-rating").value),initiative_author:["Свидания","Планы на будущее"].includes($("#entry-category").value)?($("#entry-initiative").value||null):null};
  if(!payload.title||!payload.content)return;
  const button=e.currentTarget.querySelector('[type="submit"]');button.disabled=true;
  try{await saveEntry(payload,id);entryDialog.close();toast(id?"Запись обновлена":"Запись добавлена");await refresh();}
  catch(error){$("#entry-error").textContent=friendlyError(error);}
  finally{button.disabled=false;}
}
async function handleDelete(id){
  const e=entries.find(x=>x.id===id);if(!e||e.author_id!==currentUser.id)return;
  if(!confirm("Удалить эту запись без возможности восстановления?"))return;
  try{await deleteEntry(id);toast("Запись удалена");await refresh();}catch(error){toast(friendlyError(error),"error");}
}
function switchView(view,category=null){
  activeCategory=category;
  $("#home-view").classList.toggle("hidden",view!=="home");
  $("#archive-view").classList.toggle("hidden",view!=="archive");
  $("#category-view").classList.toggle("hidden",view!=="category");
  $$(".nav-item[data-view],.tab[data-view]").forEach(b=>b.classList.toggle("active",b.dataset.view===view && (!category||b.dataset.category===category)));
  if(category){$("#category-heading").textContent=category;$("#entry-category").value=category;renderCategory();}
}
function renderCategory(){
  if(!activeCategory)return;
  const items=entries.filter(e=>e.category===activeCategory);
  $("#category-entries").innerHTML=items.map(e=>renderEntryCard(e)).join("")||'<p class="muted">В этом разделе пока нет записей. Можно начать с первой.</p>';
}
async function handleReaction(entryId,reaction){
  try{await setReaction(entryId,currentUser.id,reaction);reactions=await getReactions();renderArchive();renderCategory();renderDashboard();}
  catch(error){toast(friendlyError(error),"error");}
}
async function saveAvatar(){
  const url=$("#avatar-url").value.trim();
  if(url && !/^https:\/\//i.test(url)){toast("Используй защищённую ссылку https://","error");return;}
  try{await updateAvatar(currentUser.id,url||null);$("#sidebar-avatar").src=url||"./assets/icons/heart.svg";toast("Аватар обновлён");}
  catch(error){toast(friendlyError(error),"error");}
}
async function startSession({user,member}){
  currentUser=user;currentMember=member;$("#user-label").textContent=member.display_name||user.email;$("#sidebar-user-label").textContent=member.display_name||user.email;
  showApp();await loadProfiles();const ownProfile=await getProfile(user.id).catch(()=>null);$("#sidebar-avatar").src=ownProfile?.avatar_url||"./assets/icons/heart.svg";$("#avatar-url").value=ownProfile?.avatar_url||"";await refresh();
  $("#author-filter").innerHTML='<option value="">Все авторы</option>'+Object.entries(profiles).map(([id,name])=>`<option value="${id}">${escapeHTML(name)}</option>`).join("");
  await setupRealtime(user.id,refresh);
}
async function boot(){
  installCopyDeterrents();
  const glow=document.createElement("div");glow.className="cursor-glow";document.body.append(glow);
  document.addEventListener("pointermove",e=>{if(e.target.closest(".main-content")){glow.style.left=e.clientX+"px";glow.style.top=e.clientY+"px";glow.style.opacity=".22";}else glow.style.opacity="0";});
  bindLogin(startSession);
  $("#logout-button").addEventListener("click",async()=>{if(confirm("Выйти из аккаунта?")){await signOut();showAuth();}});
  $("#new-entry-button").addEventListener("click",openNewEntry);$("#archive-new-button").addEventListener("click",openNewEntry);
  $("#entry-form").addEventListener("submit",handleEntrySubmit);
  $("#entry-mood").addEventListener("input",e=>$("#mood-value").textContent=e.target.value);
  $("#entry-rating").addEventListener("input",e=>$("#rating-value").textContent=e.target.value);
  $("#entry-category").addEventListener("change",e=>$("#initiative-wrap").classList.toggle("hidden",!["Свидания","Планы на будущее"].includes(e.target.value)));
  $("#category-new-button").addEventListener("click",openNewEntry);
  $("#save-avatar-button").addEventListener("click",saveAvatar);
  $$("[data-close-dialog]").forEach(b=>b.addEventListener("click",()=>b.closest("dialog").close()));
  $$(".nav-item[data-view],.tab[data-view],.text-button[data-view]").forEach(b=>b.addEventListener("click",()=>switchView(b.dataset.view,b.dataset.category||null)));
  bindFilters(renderArchive,CATEGORIES);
  ["#archive-entries","#category-entries"].forEach(id=>{$(id).addEventListener("click",handleCommentClick);$(id).addEventListener("keydown",handleCommentKey);});
  $("#recent-entries").addEventListener("click",e=>{const b=e.target.closest("[data-edit]"),react=e.target.closest("[data-react]");if(b)openEditEntry(b.dataset.edit);if(react)handleReaction(react.dataset.entry,react.dataset.react);});
  $("#archive-entries").addEventListener("click",e=>{const edit=e.target.closest("[data-edit]"),del=e.target.closest("[data-delete]"),react=e.target.closest("[data-react]");if(edit)openEditEntry(edit.dataset.edit);if(del)handleDelete(del.dataset.delete);if(react)handleReaction(react.dataset.entry,react.dataset.react);});
  $("#category-entries").addEventListener("click",e=>{const edit=e.target.closest("[data-edit]"),del=e.target.closest("[data-delete]"),react=e.target.closest("[data-react]");if(edit)openEditEntry(edit.dataset.edit);if(del)handleDelete(del.dataset.delete);if(react)handleReaction(react.dataset.entry,react.dataset.react);});
  $("#notification-button").addEventListener("click",async()=>{await showNotifications();notificationDialog.showModal();});
  $("#enable-push-button").addEventListener("click",()=>enableBrowserNotifications().catch(e=>toast(friendlyError(e),"error")));
  $("#settings-enable-push").addEventListener("click",()=>enableBrowserNotifications().catch(e=>toast(friendlyError(e),"error")));
  $("#settings-button").addEventListener("click",()=>settingsDialog.showModal());
  try{const session=await getSession();if(session){const {data:member}=await supabase.from("app_members").select("user_id,display_name").eq("user_id",session.user.id).eq("active",true).maybeSingle();if(member)await startSession({user:session.user,member});else await signOut();}}catch(e){toast(friendlyError(e),"error");}
  supabase.auth.onAuthStateChange((_event,session)=>{if(!session){currentUser=null;showAuth();}});
}
boot();
