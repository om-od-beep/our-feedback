let moodChart;
export function renderMoodChart(entries) {
  const canvas=document.getElementById("mood-chart"); if(!canvas || !window.Chart) return;
  if(moodChart) moodChart.destroy();
  const buckets=new Map();
  for(const entry of entries){
    const d=new Date(entry.created_at); const key=new Intl.DateTimeFormat("ru-RU",{day:"2-digit",month:"short"}).format(d);
    if(!buckets.has(key)) buckets.set(key,{positive:[],negative:[]});
    buckets.get(key)[entry.sentiment].push(Number(entry.mood_score));
  }
  const labels=[...buckets.keys()].slice(-7);
  const average=(arr)=>arr.length?arr.reduce((a,b)=>a+b,0)/arr.length:null;
  moodChart=new Chart(canvas,{type:"line",data:{labels,datasets:[
    {label:"Позитив",data:labels.map(k=>average(buckets.get(k).positive)),borderColor:"#79c88c",backgroundColor:"#79c88c",tension:.38,spanGaps:true,pointRadius:4},
    {label:"Негатив",data:labels.map(k=>average(buckets.get(k).negative)),borderColor:"#ce6a9c",backgroundColor:"#ce6a9c",tension:.38,spanGaps:true,pointRadius:4}
  ]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{x:{grid:{color:"rgba(255,255,255,.06)"},ticks:{color:"#c8b6c6"}},y:{min:0,max:10,ticks:{stepSize:2,color:"#c8b6c6"},grid:{color:"rgba(255,255,255,.07)"}}}}});
}
