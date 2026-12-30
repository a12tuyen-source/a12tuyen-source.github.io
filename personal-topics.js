import {normalizeQuery} from './smart-search.js';
export const PERSONAL_TOPICS=['Tâm lý & cảm xúc','Giao tiếp & quan hệ','Phát triển bản thân','Kỹ năng công việc','Hạnh phúc & lối sống','Gia đình & nuôi dạy con'];
// Broad browsing groups; source topics stay intact in each book's metadata.
export function personalTopic(work){
 const title=normalizeQuery(work.title),topics=normalizeQuery((work.sourceTopics||work.topics||[]).filter(t=>!['tam ly ky nang','tam ly phat trien ban than'].includes(normalizeQuery(t))).join(' '));
 if(/\b(nuoi day|day con|nuoi con|lam cha|lam me|cha me|hon nhan|gia dinh|con tre)\b/.test(title+' '+topics))return PERSONAL_TOPICS[5];
 if(/\b(giao tiep|dam phan|thuyet phuc|lang nghe|noi chuyen|quan he|dac nhan tam|tinh yeu|ket ban|ung xu)\b/.test(title+' '+topics))return PERSONAL_TOPICS[1];
 if(/\b(cam xuc|tram cam|lo au|lo lang|chua lanh|tam ly|tam tri|so hai|stress)\b/.test(title+' '+topics))return PERSONAL_TOPICS[0];
 if(/\b(hanh phuc|yeu thuong|song cham|song toi gian|song khoe|binh an|chanh niem|thien|doi song|nghe thuat song|meo song|ton giao|triet hoc)\b/.test(title+' '+topics))return PERSONAL_TOPICS[4];
 if(/\b(cong viec|lam viec|lanh dao|quan tri|kinh doanh|kinh te|tai chinh|chung khoan|marketing|ban hang|doanh nhan|lam giau|su nghiep|nang suat|thoi gian)\b/.test(title+' '+topics))return PERSONAL_TOPICS[3];
 return PERSONAL_TOPICS[2];
}
export function personalTopicEntries(works){return PERSONAL_TOPICS.map(value=>({value,label:value,count:works.filter(w=>personalTopic(w)===value).length})).filter(x=>x.count);}
