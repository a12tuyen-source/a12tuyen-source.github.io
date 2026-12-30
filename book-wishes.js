const normalize=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[đĐ]/g,'d').toLowerCase();
// Original wishes, not quotations or invented summaries of the works.
const titles=[
 [/khoi nghiep tinh gon/,'Chúc bạn vững tin bắt đầu từ những thử nghiệm nhỏ, lắng nghe khách hàng và tìm được hướng đi phù hợp cho mình.'],
 [/dac nhan tam/,'Chúc bạn có thêm những cuộc trò chuyện chân thành, biết lắng nghe và xây dựng những mối quan hệ tốt đẹp.'],
 [/nha gia kim/,'Chúc bạn luôn giữ được niềm tin vào ước mơ và đủ can đảm bước tiếp trên hành trình của riêng mình.'],
 [/de men phieu luu ky/,'Chúc bạn mang theo lòng tốt, sự khiêm nhường và tình bạn đẹp trong những cuộc khám phá phía trước.'],
 [/truyen kieu/,'Chúc bạn giữ được sự cảm thông trước những phận người và trân trọng những yêu thương trong cuộc sống.'],
 [/chien quoc tung hoanh/,'Chúc bạn thêm bình tĩnh trước những thế cục khó, suy xét thấu đáo và lựa chọn con đường phù hợp với mình.'],
 [/hoang tu be/,'Chúc bạn luôn nhìn thấy những điều quý giá bằng trái tim và dành thời gian cho những người mình yêu thương.'],
 [/khong gia dinh/,'Chúc bạn luôn tìm thấy sự ấm áp, lòng nhân ái và những người đồng hành tốt đẹp trên đường đời.'],
 [/nhung nguoi khon kho/,'Chúc bạn luôn giữ lòng nhân ái và niềm tin vào khả năng đổi thay của con người.'],
 [/ong gia va bien ca/,'Chúc bạn bền lòng trước những thử thách và luôn gìn giữ phẩm giá trong hành trình của mình.'],
 [/di tim le song/,'Chúc bạn tìm được điều có ý nghĩa để hướng tới, cả trong những ngày khó khăn.'],
 [/suc manh cua hien tai/,'Chúc bạn có thêm những phút giây an yên và hiện diện trọn vẹn với cuộc sống hôm nay.'],
 [/tu tot den vi dai/,'Chúc bạn kiên trì với những điều cốt lõi, cùng cộng sự xây dựng những kết quả bền vững.'],
 [/nguoi giau co nhat thanh babylon/,'Chúc bạn vun đắp được những thói quen tài chính vững vàng và từng bước tạo dựng sự an tâm cho tương lai.'],
 [/quoc gia khoi nghiep/,'Chúc bạn nuôi dưỡng tinh thần học hỏi, dám đặt câu hỏi và biến ý tưởng thành những bước đi cụ thể.'],
 [/7 thoi quen|bay thoi quen/,'Chúc bạn từng bước vun đắp những thói quen tốt và dành thời gian cho điều thực sự quan trọng.'],
 [/tu duy nhanh va cham/,'Chúc bạn có thêm những khoảng dừng để suy xét kỹ lưỡng trước các quyết định quan trọng.'],
 [/nguoi ban hang vi dai|nghe thuat ban hang/,'Chúc bạn xây dựng được sự tin cậy và những kết nối chân thành với khách hàng.'],
 [/tat den|lao hac|chi pheo|doi thua|song mon/,'Chúc bạn giữ được lòng cảm thông với những cảnh đời khó nhọc và trân trọng phẩm giá của mỗi con người.']
];
const themes=[
 [/phap luat|luat hoc|xa hoi/,'Chúc bạn có thêm góc nhìn sáng rõ về quyền, trách nhiệm và những cách ứng xử công bằng, tôn trọng lẫn nhau.'],
 [/khoi nghiep|startup/,'Chúc bạn có thêm sự sáng rõ để kiểm chứng ý tưởng và kiên trì với những bước khởi đầu.'],
 [/tai chinh|dau tu|tiet kiem/,'Chúc bạn vận dụng những điều hữu ích vào việc quản lý tiền bạc một cách thận trọng và phù hợp với hoàn cảnh của mình.'],
 [/giao tiep|dam phan|thuyet phuc/,'Chúc bạn thêm tự tin khi bày tỏ suy nghĩ và có những cuộc trò chuyện thấu hiểu, tôn trọng lẫn nhau.'],
 [/lanh dao|quan tri|nhan su/,'Chúc bạn cùng những người đồng hành xây dựng được một tập thể tin cậy và phát triển bền vững.'],
 [/marketing|thuong hieu|ban hang|khach hang/,'Chúc bạn hiểu khách hàng sâu hơn và tạo ra những giá trị đáng tin cậy.'],
 [/thien|phat|ton giao|tam linh/,'Chúc bạn tìm thấy những khoảng lặng an yên và mang sự tỉnh thức, lòng từ ái vào đời sống thường ngày.'],
 [/cha me|nuoi day|giao duc|gia dinh/,'Chúc bạn có thêm sự kiên nhẫn, thấu hiểu và những khoảnh khắc gần gũi bên gia đình.'],
 [/thieu nhi|co tich|ngu ngon/,'Chúc bạn giữ được niềm vui khám phá, trí tưởng tượng và những giấc mơ đẹp.'],
 [/lich su|van hoa/,'Chúc những góc nhìn về quá khứ giúp bạn thêm trân trọng những giá trị của hôm nay.'],
 [/tieu su|hoi ky/,'Chúc những trải nghiệm từ một cuộc đời khác tiếp thêm cho bạn nghị lực trên hành trình của chính mình.'],
 [/khoa hoc|tri thuc/,'Chúc bạn luôn giữ được sự tò mò và niềm vui khám phá những điều mới mẻ.'],
 [/suc khoe|doi song/,'Chúc bạn tìm được những điều phù hợp để chăm sóc bản thân và xây dựng nếp sống cân bằng.'],
 [/triet hoc/,'Chúc bạn có thêm những câu hỏi ý nghĩa và sự sáng rõ khi suy ngẫm về cuộc sống.'],
 [/tam ly|ky nang|phat trien ban than/,'Chúc bạn thấu hiểu mình hơn và kiên nhẫn với những thay đổi nhỏ mỗi ngày.'],
 [/kinh doanh|kinh te/,'Chúc bạn nhìn rõ hơn những cơ hội, cân nhắc thận trọng và tạo ra giá trị bền vững trong công việc.'],
 [/van hoc|truyen|tho/,'Chúc những câu chuyện vừa nghe để lại trong bạn sự đồng cảm và những góc nhìn mới về cuộc sống.']
];
export function bookCompletionWish(work){
 const title=normalize(work.title),metadata=normalize([...(work.topics||[]),work.about?.intro||'',work.reason||''].join(' '));
 const specific=titles.find(([pattern])=>pattern.test(title));
 const topics=normalize((work.topics||[]).join(' '));
 const theme=themes.find(([pattern])=>pattern.test(topics))||themes.find(([pattern])=>pattern.test(metadata));
 const wish=specific?.[1]||theme?.[1]||'Chúc bạn tìm được một điều ý nghĩa từ những gì vừa nghe để mang theo vào cuộc sống của mình.';
 return 'Cảm ơn bạn đã nghe trọn “'+work.title+'”. '+wish;
}
