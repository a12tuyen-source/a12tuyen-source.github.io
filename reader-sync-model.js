// This edition stores reading activity in this browser only.
export function readerLocalWrite(key,value){
 localStorage.setItem(key,value);
 window.dispatchEvent(new Event('reader-local-change'));
}
