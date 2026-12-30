export function applyLiteraryOrigin(work,origin){
 if(!work.subjects?.includes('literature'))return work;
 const region=['vietnam','foreign'].includes(origin?.region)?origin.region:'unknown';
 const topics=(work.topics||[]).filter(t=>!['Văn học thế giới','Văn học nước ngoài','Văn học Việt Nam','Văn học · Chờ xác minh xuất xứ'].includes(t));
 topics.unshift(region==='vietnam'?'Văn học Việt Nam':region==='foreign'?'Văn học nước ngoài':'Văn học · Chờ xác minh xuất xứ');
 return {...work,...(origin?.creditedAuthor?{author:origin.creditedAuthor}:{}),topics:[...new Set(topics)],category:topics[0],literaryOrigin:origin||{region:'unknown',status:'pending'},...(work.classic?{classicRegion:region==='unknown'?'':region}:{})};
}
