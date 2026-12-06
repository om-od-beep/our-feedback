self.addEventListener("push",event=>{
  let data={title:"Наша обратная связь",body:"Появилось новое событие",url:"./"};
  try{data={...data,...event.data.json()};}catch{}
  event.waitUntil(self.registration.showNotification(data.title,{body:data.body,icon:"./assets/icons/heart.svg",badge:"./assets/icons/heart.svg",data:{url:data.url||"./"}}));
});
self.addEventListener("notificationclick",event=>{
  event.notification.close();const url=event.notification.data?.url||"./";
  event.waitUntil(clients.matchAll({type:"window",includeUncontrolled:true}).then(list=>{
    for(const client of list){if("focus" in client)return client.focus();}
    return clients.openWindow(url);
  }));
});
