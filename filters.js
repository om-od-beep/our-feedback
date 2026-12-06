import { $, $$ } from "./utils.js";
export function bindFilters(onChange,categories) {
  $("#category-filter").innerHTML='<option value="">Все категории</option>'+categories.map(c=>`<option>${c}</option>`).join("");
  ["search-filter","category-filter","sentiment-filter","author-filter","date-from","date-to"].forEach(id=>$("#"+id).addEventListener("input",onChange));
  $("#clear-filters").addEventListener("click",()=>{["search-filter","category-filter","sentiment-filter","author-filter","date-from","date-to"].forEach(id=>$("#"+id).value="");onChange();});
}
export function filterEntries(entries) {
  const q=$("#search-filter").value.trim().toLowerCase(),cat=$("#category-filter").value,sent=$("#sentiment-filter").value,author=$("#author-filter").value,from=$("#date-from").value,to=$("#date-to").value;
  return entries.filter(e=>{
    const hay=`${e.title} ${e.content}`.toLowerCase(),date=e.created_at.slice(0,10);
    return (!q||hay.includes(q))&&(!cat||e.category===cat)&&(!sent||e.sentiment===sent)&&(!author||e.author_id===author)&&(!from||date>=from)&&(!to||date<=to);
  });
}
