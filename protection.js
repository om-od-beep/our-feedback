// Это только защита от случайного копирования. Она НЕ заменяет RLS и не защищает от DevTools, ОС, фото экрана или перепечатывания.
export function installCopyDeterrents(){
  document.addEventListener("contextmenu",e=>{if(e.target.closest(".app-shell")) e.preventDefault();});
  document.addEventListener("copy",e=>{if(e.target.closest(".app-shell")) e.preventDefault();});
  document.addEventListener("cut",e=>{if(e.target.closest(".app-shell")) e.preventDefault();});
  document.addEventListener("keydown",e=>{
    if(!e.target.closest(".app-shell")) return;
    const key=e.key.toLowerCase(), editable=e.target.closest("input,textarea,select,[contenteditable='true']");
    if((e.ctrlKey||e.metaKey)&&["c","x","u","s","p"].includes(key)){e.preventDefault();return;}
    if((e.ctrlKey||e.metaKey)&&key==="a"&&!editable)e.preventDefault();
  });
  document.addEventListener("dragstart",e=>{if(e.target.closest(".app-shell"))e.preventDefault();});
}
