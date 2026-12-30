// Byte counts change while buffering. Only membership and availability affect book/episode rows.
export function inventoryLayoutKey(items=[]){
 return JSON.stringify(items.map(item=>[String(item.number),!!item.pinned,!!item.complete]).sort((a,b)=>a[0].localeCompare(b[0])));
}
