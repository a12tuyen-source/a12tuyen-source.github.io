export const ENTRY_CHOICE_KEY='cq-entry-choice-v1';
export function hasListeningHistory(entries={}){return Object.values(entries).some(e=>e&&(Number(e.listenedAt)>0||Number(e.position)>0||e.completed===true));}
export function initialEntryView(){return 'choose';}
export function setupEntryScreen({onBooks,onBrowse,onShowPlayer,onType}){
 const $=id=>document.getElementById(id);let category='all';
 function listening(){onShowPlayer();}
 function open(value,{scroll=false}={}){onBrowse();document.body.dataset.view='choose';document.title='Sâu Sách · Sách nói & truyện';if(value){category=value;onType(value);}onBooks({scroll});}
 $('openHome').onclick=()=>open();$('brandHome').onclick=()=>open();for(const b of document.querySelectorAll('[data-entry-category]'))b.onclick=()=>open(b.dataset.entryCategory);
 return{open,listening,renderResume(){},get category(){return category;}};
}
