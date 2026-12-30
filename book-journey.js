import {storyId} from './catalog-model.js';
import {normalizeQuery} from './smart-search.js';
export const JOURNEY_STAGES=[
 {id:'begin',title:'Khởi hành',symbol:'✦',bookId:'vn-hoang-tu-be-1bf31b',note:'Bắt đầu bằng một chuyến đi nhỏ đầy tưởng tượng.'},
 {id:'meaning',title:'Hiểu mình',symbol:'☀',bookId:'vn-di-tim-le-song-7134a15e0d',note:'Dừng lại để tìm điều có ý nghĩa với bạn.'},
 {id:'habits',title:'Tạo thói quen',symbol:'❧',bookId:'vn-suc-manh-cua-thoi-quen-de521adebf',note:'Khám phá những thay đổi từ việc nhỏ mỗi ngày.'},
 {id:'connect',title:'Kết nối',symbol:'∞',bookId:'vi-dac-nhan-tam-dale-carnegie',note:'Mở một cánh cửa để hiểu người khác.'},
 {id:'thinking',title:'Mở tầm nhìn',symbol:'✧',bookId:'vn-tu-duy-nhanh-va-cham-7a51699c4e',note:'Nhìn lại cách mình suy nghĩ và lựa chọn.'}
];
export const JOURNEY_GOALS=[
 {
  "id": "startup",
  "title": "Khởi nghiệp",
  "symbol": "↗",
  "description": "Từ ý tưởng đến khách hàng đầu tiên, rồi xây nền cho doanh nghiệp phát triển.",
  "stages": [
   {
    "id": "idea",
    "title": "Khơi mở ý tưởng",
    "symbol": "✧",
    "note": "Gặp những góc nhìn và bài học trước khi bắt đầu.",
    "bookIds": [
     "vn-khoi-nghiep-thong-minh-2eb214b2a4",
     "vi-quoc-gia-khoi-nghiep-dan-senor",
     "vn-14-bai-hoc-khoi-nghiep-jack-ma-danh-tang-cac-ban-tre-b733080082"
    ]
   },
   {
    "id": "customers",
    "title": "Tìm khách hàng đầu tiên",
    "symbol": "◎",
    "note": "Tìm chỗ đứng trên thị trường và cách đưa ý tưởng đến khách hàng.",
    "bookIds": [
     "vn-chien-luoc-dai-duong-xanh-1c60e15c18",
     "vn-bat-ky-ai-thanh-khach-hang-539d4ac535",
     "vi-tao-ra-thong-diep-ket-dinh-chip-heath-dan-heath"
    ]
   },
   {
    "id": "build",
    "title": "Khởi sự & phát triển",
    "symbol": "↗",
    "note": "Khám phá việc mở cửa kinh doanh, xây hệ thống bán hàng và phát triển doanh nghiệp.",
    "bookIds": [
     "vn-khoi-nghiep-ban-le-b01c1f0754",
     "vi-co-may-ban-hang-toi-uu-chet-holmes",
     "vi-tu-tot-den-vi-dai-jim-collins"
    ]
   }
  ]
 },
 {
  "id": "confidence",
  "title": "Tự tin & giao tiếp",
  "symbol": "☀",
  "description": "Vững vàng hơn khi thể hiện bản thân và kết nối với người khác.",
  "stages": [
   {
    "id": "mindset",
    "title": "Vững tâm thế",
    "symbol": "✦",
    "note": "Chọn một cuốn để bắt đầu từ cách nhìn nhận bản thân.",
    "bookIds": [
     "vn-quang-ganh-lo-di-va-vui-song-efb94ecc3b",
     "vn-tu-duy-tich-cuc-de-thanh-cong-9fdd6b009d",
     "vn-suc-manh-cua-su-khich-le-7265380942"
    ]
   },
   {
    "id": "connect",
    "title": "Kết nối với người khác",
    "symbol": "✦",
    "note": "Chọn một góc nhìn về giao tiếp và ứng xử.",
    "bookIds": [
     "vi-dac-nhan-tam-dale-carnegie",
     "vi-nghe-thuat-giao-tiep-de-thanh-cong-leil-lowndes",
     "vn-bi-quyet-trong-giao-tiep-8fe2265a41"
    ]
   },
   {
    "id": "express",
    "title": "Lắng nghe & biểu đạt",
    "symbol": "✦",
    "note": "Khám phá cách dùng lời nói, lắng nghe và kiên nhẫn.",
    "bookIds": [
     "vn-suc-manh-cua-ngon-tu-70e1ba562f",
     "vn-ke-thanh-cong-phai-biet-lang-nghe-bd7a0611e8",
     "vn-suc-manh-cua-long-kien-nhan-3221f9fc26"
    ]
   }
  ]
 },
 {
  "id": "business",
  "title": "Kinh doanh tốt hơn",
  "symbol": "↗",
  "description": "Đi từ tư duy kinh doanh đến thông điệp và bán hàng.",
  "stages": [
   {
    "id": "foundation",
    "title": "Tư duy nền tảng",
    "symbol": "✦",
    "note": "Chọn một cuốn để mở rộng góc nhìn kinh doanh.",
    "bookIds": [
     "vi-tu-tot-den-vi-dai-jim-collins",
     "vi-quoc-gia-khoi-nghiep-dan-senor",
     "vi-nguoi-giau-co-nhat-thanh-babylon-george-s-clason"
    ]
   },
   {
    "id": "message",
    "title": "Thương hiệu & thông điệp",
    "symbol": "✦",
    "note": "Khám phá cách đưa giá trị đến khách hàng.",
    "bookIds": [
     "vi-aaker-ban-ve-thuong-hieu-srewart-d-friedman",
     "vi-tao-ra-thong-diep-ket-dinh-chip-heath-dan-heath",
     "vi-nhung-tay-tiep-thi-la-ke-noi-doi-seth-godin"
    ]
   },
   {
    "id": "sales",
    "title": "Bán hàng & thực hành",
    "symbol": "✦",
    "note": "Chọn một hướng tiếp cận bán hàng để tìm hiểu sâu hơn.",
    "bookIds": [
     "vi-co-may-ban-hang-toi-uu-chet-holmes",
     "vi-nghe-thuat-ban-hang-bang-cau-chuyen-paul-smith",
     "vi-nghe-thuat-ban-hang-giai-ma-thanh-cong-pham-cao-tung"
    ]
   }
  ]
 },
 {
  "id": "emotions",
  "title": "Hiểu cảm xúc",
  "symbol": "❧",
  "description": "Khám phá cảm xúc, ý nghĩa và những khoảng bình an trong cuộc sống.",
  "stages": [
   {
    "id": "recognize",
    "title": "Nhận diện cảm xúc",
    "symbol": "✦",
    "note": "Chọn một cuốn để hiểu thêm về thế giới cảm xúc.",
    "bookIds": [
     "vn-thong-minh-cam-xuc-2-0-5f95a0b545",
     "vn-so-cuu-cam-xuc-aee8d3fabc",
     "vn-mat-ma-cam-xuc-be3b8949a3"
    ]
   },
   {
    "id": "care",
    "title": "Chăm sóc đời sống tinh thần",
    "symbol": "✦",
    "note": "Tìm một góc nhìn về ý nghĩa, lo âu hoặc sự quan tâm.",
    "bookIds": [
     "vn-di-tim-le-song-7134a15e0d",
     "vn-quang-ganh-lo-di-va-vui-song-efb94ecc3b",
     "vn-bi-mat-chiec-xo-cam-xuc-3904c12d68"
    ]
   },
   {
    "id": "peace",
    "title": "Sống chậm & bình an",
    "symbol": "✦",
    "note": "Chọn một cuốn để lắng lại và suy ngẫm.",
    "bookIds": [
     "vn-suc-manh-cua-hien-tai-63a1c921e7",
     "vn-tam-buong-bo-doi-binh-an-b33ae210d9",
     "vn-song-doi-binh-an-1d49ce7386"
    ]
   }
  ]
 },
 {
  "id": "focus",
  "title": "Tìm lại sự tập trung",
  "symbol": "◉",
  "description": "Dọn bớt xao động, tìm nhịp làm việc và nuôi những thói quen nhỏ.",
  "stages": [
   {
    "id": "space",
    "title": "Dọn khoảng trống",
    "symbol": "◉",
    "note": "Nhẹ đi một chút để dành chỗ cho điều quan trọng.",
    "bookIds": [
     "vn-loi-song-toi-gian-cua-nguoi-nhat-4bbbce7150",
     "vn-nghe-thuat-toi-gian-co-it-di-song-nhieu-hon-8304c23464",
     "vn-cuoc-song-toi-gian-44746d2269"
    ]
   },
   {
    "id": "attention",
    "title": "Ở lại với một việc",
    "symbol": "◉",
    "note": "Một khoảng lặng cho sự chú ý.",
    "bookIds": [
     "vn-suc-manh-cua-su-tap-trung-bi-mat-de-tao-nen-su-xuat-sac-cb553229e9",
     "vn-suc-manh-cua-tap-trung-ec6815c77e",
     "vn-quan-ly-thoi-gian-aef056e549"
    ]
   },
   {
    "id": "rhythm",
    "title": "Giữ nhịp mỗi ngày",
    "symbol": "◉",
    "note": "Những thay đổi nhỏ được nuôi dưỡng theo thời gian.",
    "bookIds": [
     "vn-suc-manh-cua-thoi-quen-de521adebf",
     "vn-gieo-thoi-quen-nho-gat-thanh-cong-lon-60150c85e7",
     "vn-cang-ky-luat-cang-tu-do-94ece19a7c"
    ]
   }
  ]
 },
 {
  "id": "mystery",
  "title": "Theo dấu những bí ẩn",
  "symbol": "⌕",
  "description": "Từ thám tử kinh điển đến những câu đố đầy bất ngờ của Nhật Bản.",
  "stages": [
   {
    "id": "clues",
    "title": "Những manh mối đầu tiên",
    "symbol": "⌕",
    "note": "Bắt đầu với một vụ án và một trí óc tò mò.",
    "bookIds": [
     "vn-sherlock-holmes-toan-tap-7588868a14",
     "vn-arsene-lupin-doi-dau-herlock-sholmes-0cd042",
     "vn-vu-am-sat-ong-roger-ackroyd-30209bb023"
    ]
   },
   {
    "id": "closed",
    "title": "Bí ẩn giữa hành trình",
    "symbol": "⌕",
    "note": "Những chuyến đi không yên ả như vẻ ngoài.",
    "bookIds": [
     "vn-an-mang-tren-chuyen-tau-toc-hanh-phuong-dong-a56fb6",
     "vn-an-mang-tren-song-nile-9dffd1",
     "vn-chuoi-an-mang-a-b-c-9dffd1"
    ]
   },
   {
    "id": "twist",
    "title": "Phía sau sự thật",
    "symbol": "⌕",
    "note": "Đổi góc nhìn để tìm lời giải.",
    "bookIds": [
     "vn-phia-sau-nghi-can-x-33f808fd67",
     "vn-nha-ao-thuat-den-va-vu-an-mang-tai-thi-tran-khong-ten-833cf7816c",
     "vn-vu-an-mang-o-nha-khach-nui-hakuba-6a172b5985"
    ]
   }
  ]
 },
 {
  "id": "adventure",
  "title": "Lên đường phiêu lưu",
  "symbol": "➶",
  "description": "Đi qua thế giới phép màu, biển lớn và những miền đất chưa biết.",
  "stages": [
   {
    "id": "door",
    "title": "Bước qua cánh cửa",
    "symbol": "➶",
    "note": "Mọi chuyến đi đều bắt đầu từ một điều kỳ lạ.",
    "bookIds": [
     "vn-harry-potter-1-hon-da-phu-thuy-b71796",
     "vn-anh-chang-hobbit-9c9ca7d429",
     "vn-nhung-cuoc-phieu-luu-cua-pinocchio-6a7decfc3e"
    ]
   },
   {
    "id": "wild",
    "title": "Giữa miền hoang dã",
    "symbol": "➶",
    "note": "Biển xa, hòn đảo và bản năng sinh tồn.",
    "bookIds": [
     "vn-dao-giau-vang-9e4afb",
     "vn-robinson-crusoe-f4fadbb197",
     "vn-nanh-trang-24fa9a67c2"
    ]
   },
   {
    "id": "horizon",
    "title": "Vượt những đường chân trời",
    "symbol": "➶",
    "note": "Những cuộc viễn du vượt khỏi điều quen thuộc.",
    "bookIds": [
     "vn-80-ngay-vong-quanh-the-gioi-af78fc",
     "vn-hai-van-dam-duoi-bien-e26c553d51",
     "vn-hanh-trinh-vao-tam-trai-dat-af78fc"
    ]
   }
  ]
 },
 {
  "id": "vietnam",
  "title": "Dọc những miền văn Việt",
  "symbol": "❦",
  "description": "Từ ký ức tuổi thơ đến những mảnh đời và phong cảnh quê hương.",
  "stages": [
   {
    "id": "childhood",
    "title": "Tiếng gọi tuổi thơ",
    "symbol": "❦",
    "note": "Trở lại một thế giới trong trẻo và nhiều tò mò.",
    "bookIds": [
     "vn-de-men-phieu-luu-ky-256926c23b",
     "vn-que-noi-22eddcfdf6",
     "vn-cho-toi-xin-mot-ve-di-tuoi-tho-cb3823"
    ]
   },
   {
    "id": "lives",
    "title": "Những mảnh đời",
    "symbol": "❦",
    "note": "Lắng nghe những phận người qua trang văn.",
    "bookIds": [
     "vn-tat-den-bea0d3",
     "vn-chi-pheo-9e4c28",
     "vn-vo-nhat-eca8f8"
    ]
   },
   {
    "id": "homeland",
    "title": "Dấu quê trong lòng",
    "symbol": "❦",
    "note": "Mỗi miền đất giữ lại một câu chuyện.",
    "bookIds": [
     "vn-dat-rung-phuong-nam-160aff",
     "vn-chiec-luoc-nga-966ace",
     "vn-toi-thay-hoa-vang-tren-co-xanh-b549e5af8d"
    ]
   }
  ]
 },
 {
  "id": "worlds",
  "title": "Vòng quanh văn học thế giới",
  "symbol": "◎",
  "description": "Ghé thăm những thế giới khác nhau qua các tác phẩm kinh điển.",
  "stages": [
   {
    "id": "wonder",
    "title": "Giữ một chút hồn nhiên",
    "symbol": "◎",
    "note": "Những người bạn nhỏ và những cuộc gặp khó quên.",
    "bookIds": [
     "vn-hoang-tu-be-1bf31b",
     "vn-khong-gia-dinh-97d03e",
     "vn-nhung-cuoc-phieu-luu-cua-tom-sawyer-bccf7e"
    ]
   },
   {
    "id": "destiny",
    "title": "Con người trước số phận",
    "symbol": "◎",
    "note": "Tình người, khát vọng và sức bền.",
    "bookIds": [
     "vn-nhung-nguoi-khon-kho-2ee7ae53c4",
     "vn-ong-gia-va-bien-ca-939513",
     "vn-doi-gio-hu-34a174"
    ]
   },
   {
    "id": "perspectives",
    "title": "Nhìn đời bằng đôi mắt khác",
    "symbol": "◎",
    "note": "Ba thế giới với ba cách kể chuyện riêng.",
    "bookIds": [
     "vn-kieu-hanh-va-dinh-kien-80c051",
     "vn-tram-nam-co-don-9b9d2b7941",
     "vn-don-quixote-nha-quy-toc-tai-ba-xu-mancha-1a08fb"
    ]
   }
  ]
 },
 {
  "id": "history",
  "title": "Ngược dòng thời gian",
  "symbol": "⌛",
  "description": "Theo những câu chuyện từ sử Việt đến các nền văn minh.",
  "stages": [
   {
    "id": "vietnam",
    "title": "Dấu chân sử Việt",
    "symbol": "⌛",
    "note": "Những triều đại và câu chuyện trên đất Việt.",
    "bookIds": [
     "vn-su-viet-12-khuc-trang-ca-dff051",
     "vn-viet-nam-su-luoc-6fc9d5255c",
     "vn-cac-trieu-dai-viet-nam-adb431"
    ]
   },
   {
    "id": "east",
    "title": "Những trang sử phương Đông",
    "symbol": "⌛",
    "note": "Ghé thăm các dòng chảy lịch sử và văn minh.",
    "bookIds": [
     "vn-su-ky-tu-ma-thien-8072a34e27",
     "vn-lich-su-trung-quoc-5000-nam-a6d89f",
     "vn-nguon-goc-van-minh-52b98732d5"
    ]
   },
   {
    "id": "civilizations",
    "title": "Các nền văn minh gặp nhau",
    "symbol": "⌛",
    "note": "Mở rộng khung nhìn ra thế giới.",
    "bookIds": [
     "vn-luoc-su-the-gioi-75c9c9",
     "vn-lich-su-van-minh-the-gioi-05c856",
     "vn-15-nen-van-minh-nhan-loai-16f0eb753b"
    ]
   }
  ]
 },
 {
  "id": "curiosity",
  "title": "Tò mò về thế giới",
  "symbol": "✧",
  "description": "Gặp những nhà khoa học, nhìn lên vũ trụ và đặt câu hỏi về tương lai.",
  "stages": [
   {
    "id": "scientists",
    "title": "Những người đi tìm câu trả lời",
    "symbol": "✧",
    "note": "Theo chân những cuộc đời dành cho khám phá.",
    "bookIds": [
     "vn-darwin-va-cac-nha-khoa-hoc-khac-88463f",
     "vn-marie-curie-mot-doi-hy-sinh-cho-khoa-hoc-a35b91",
     "vn-danh-nhan-khoa-hoc-viet-nam-b490df"
    ]
   },
   {
    "id": "cosmos",
    "title": "Nhìn lên bầu trời",
    "symbol": "✧",
    "note": "Không gian và thời gian mở ra những câu hỏi lớn.",
    "bookIds": [
     "vn-einstein-va-vu-tru-gian-no-88463f",
     "vn-luoc-su-thoi-gian-e0f3ab",
     "vn-vu-tru-trong-vo-hat-de-e0f3ab"
    ]
   },
   {
    "id": "tomorrow",
    "title": "Từ nguồn gốc đến ngày mai",
    "symbol": "✧",
    "note": "Đi xa hơn với những câu hỏi về con người và tương lai.",
    "bookIds": [
     "vn-nguon-goc-loai-nguoi-32aad7",
     "vn-luoc-su-tuong-lai-2b1a1a",
     "vn-tham-do-vu-tru-1ccc22"
    ]
   }
  ]
 },
 {
  "id": "family",
  "title": "Lớn lên cùng con",
  "symbol": "♡",
  "description": "Hiểu thế giới của trẻ, lắng nghe và đồng hành cùng sự tự lập.",
  "stages": [
   {
    "id": "understand",
    "title": "Bước vào thế giới của con",
    "symbol": "♡",
    "note": "Mỗi đứa trẻ mang theo một thế giới riêng.",
    "bookIds": [
     "vn-the-gioi-bi-mat-cua-tre-em-f68727",
     "vn-con-khong-ngoc-con-chi-thong-minh-theo-mot-cach-khac-42b58d026e",
     "vn-nguoi-me-tot-hon-la-nguoi-thay-tot-4bc9d73700"
    ]
   },
   {
    "id": "listen",
    "title": "Học cách đồng hành",
    "symbol": "♡",
    "note": "Những góc nhìn về trò chuyện và làm cha mẹ.",
    "bookIds": [
     "vn-noi-sao-cho-tre-chiu-hoc-451b84b6d7",
     "vn-diem-tinh-lam-cha-f712065058",
     "vn-ky-nang-lam-cha-me-2a24787baf"
    ]
   },
   {
    "id": "independence",
    "title": "Chừa chỗ cho con tự lớn",
    "symbol": "♡",
    "note": "Sự tự lập được nuôi dưỡng từ việc nhỏ.",
    "bookIds": [
     "vn-cha-me-nhat-day-con-tu-lap-403557749d",
     "vn-me-luoi-mot-chut-nhe-de-con-tu-lap-hon-06ed90131d",
     "vn-nguoi-duc-day-con-tu-kiem-soat-ban-than-3a73db0501"
    ]
   }
  ]
 },
 {
  "id": "money",
  "title": "Hiểu câu chuyện tiền bạc",
  "symbol": "◈",
  "description": "Khám phá các góc nhìn về tiền, kế hoạch cá nhân và đời sống.",
  "stages": [
   {
    "id": "perspective",
    "title": "Tiền trong cuộc sống",
    "symbol": "◈",
    "note": "Bắt đầu từ những cách nhìn khác nhau về tiền bạc.",
    "bookIds": [
     "vi-nguoi-giau-co-nhat-thanh-babylon-george-s-clason",
     "vn-cha-giau-cha-ngheo-3a7e8703cc",
     "vn-dong-tien-hanh-phuc-f7655ab82f"
    ]
   },
   {
    "id": "planning",
    "title": "Một bản đồ cho bản thân",
    "symbol": "◈",
    "note": "Những góc nhìn về xây dựng kế hoạch tài chính cá nhân.",
    "bookIds": [
     "vn-ke-hoach-quan-ly-tai-chinh-ca-nhan-39ad61e9aa",
     "vn-ke-hoach-tai-chinh-phu-hop-bfc99259f3",
     "vn-thinh-vuong-tai-chinh-tuoi-30-4f41106a53"
    ]
   },
   {
    "id": "balance",
    "title": "Tìm điểm cân bằng",
    "symbol": "◈",
    "note": "Đặt câu chuyện tiền bạc trong bức tranh cuộc sống.",
    "bookIds": [
     "vn-hanh-trinh-tu-do-tai-chinh-7ce11e875f",
     "vi-dung-ban-tam-vi-chuyen-tien-bac-richard-carlson",
     "vn-day-con-lam-giau-13-nang-cao-chi-so-iq-tai-chinh-be278e4d4b"
    ]
   }
  ]
 }
];
export const JOURNEY_PREFS_KEY='cq-book-journey-v2';
// Match a stage's own theme rather than drawing from the whole catalogue.
const DISCOVERY={
 startup:{idea:/khoi nghiep|doanh nhan|hai ban tay trang|y tuong|sang tao/,customers:/khach hang|tiep thi|marketing|thong diep|dai duong xanh/,build:/khoi nghiep|ban hang|quan tri|doanh nghiep/},
 confidence:{mindset:/tu tin|tich cuc|khich le|vuot qua|ban than|lo di/,connect:/giao tiep|ung xu|dac nhan tam|ket noi/,express:/lang nghe|ngon tu|noi chuyen|thuyet trinh|kien nhan|an noi/},
 business:{foundation:/kinh doanh|quan tri|doanh nghiep|khoi nghiep/,message:/thuong hieu|thong diep|marketing|tiep thi/,sales:/ban hang|khach hang|telesale/},
 emotions:{recognize:/cam xuc|tri tue cam xuc|thau cam|trac an/,care:/lo au|lo lang|lo di|le song|chua lanh|hanh phuc/,peace:/binh an|buong bo|hien tai|chanh niem|song cham|tinh lang/},
 focus:{space:/toi gian|don dep|sap xep|ngan nap|song don gian|buong bo|song cham/,attention:/tap trung|thoi gian|lam viec|hieu suat/,rhythm:/thoi quen|ky luat|moi ngay|tri hoan/},
 mystery:{clues:/sherlock|holmes|lupin|agatha christie/,closed:/an mang|vu an|agatha christie/,twist:/higashino|higashimo|nghi can|hakuba|nha ao thuat/},
 adventure:{door:/harry potter|hobbit|pinocchio|alice|narnia|phu thuy|peter pan/,wild:/hoang da|robinson|nanh trang|dao giau vang|chuyen rung xanh|hon dao ca heo xanh|julie con cua bay soi/,horizon:/jules verne|jules venre|hai van dam|tam trai dat|vong quanh the gioi|phieu luu/},
 vietnam:{childhood:/tuoi tho|thieu nhi|que noi|de men|nguyen nhat anh/,lives:/nam cao|ngo tat to|kim lan|vu trong phung|nguyen hong/,homeland:/nguyen ngoc tu|doan gioi|nguyen quang sang|nguyen tuan|nguyen nhat anh|que huong/},
 worlds:{wonder:/hoang tu be|khong gia dinh|mark twain|hector malot|carlo collodi|frances hodgson|frances eliza|anne toc do/,destiny:/victor hugo|hemingway|emily bronte|charles dickens|leo tolstoy|lev tolstoy|fyodor dostoevsky/,perspectives:/jane austen|gabriel garcia|cervantes|george orwell|franz kafka|hermann hesse/},
 history:{vietnam:/su viet|viet nam su|su viet nam|trieu dai viet|vua viet|dai viet|lich su viet|su ky toan thu/,east:/trung quoc|trung hoa|su ky tu ma|tu ma thien|trieu dai trung|lich su nhat|lich su an do/,civilizations:/van minh|lich su the gioi|luoc su the gioi|nhan loai|the gioi co dai|de che hoa ky|lich su singapore|quang dieu|su loai nguoi/},
 curiosity:{scientists:/khoa hoc|darwin|curie|einstein|newton|tesla|hawking/,cosmos:/vu tru|khong gian|thoi gian|thien van|hanh tinh|einstein/,tomorrow:/nguon goc|tuong lai|loai nguoi|nhan loai|vu tru|tien hoa/},
 family:{understand:/tre em|tri thong minh|thong minh theo|day con|the gioi cua tre/,listen:/cha me|lam cha|lam me|noi sao cho tre|lang nghe con|day con/,independence:/tu lap|tu kiem soat|day con|tre tu|con tu/},
 money:{perspective:/tien bac|dong tien|cha giau|lam giau|tai chinh|babylon/,planning:/tai chinh ca nhan|ke hoach tai chinh|quan ly tai chinh|tai chinh tuoi|tiet kiem|tu do tai chinh|quan ly tien/,balance:/tu do tai chinh|tien bac|tai chinh|dong tien hanh phuc/}
};
const DISCOVERY_SUBJECTS={startup:['business'],business:['business'],confidence:['personal','business','philosophy'],emotions:['personal','philosophy'],focus:['personal','business','philosophy'],mystery:['literature'],adventure:['literature','children'],vietnam:['literature','children'],worlds:['literature','children'],history:['history'],curiosity:['science','biography','history'],family:['children'],money:['business','personal']};
const poolCache=new WeakMap();
export const journeyStageKey=(goal,stage)=>goal.id+':'+stage.id;
export function journeyPool(goal,stage,books){
 let cache=poolCache.get(books);if(!cache){cache=new Map();poolCache.set(books,cache);}const key=journeyStageKey(goal,stage);if(cache.has(key))return cache.get(key);
 const pattern=DISCOVERY[goal.id]?.[stage.id],rule=pattern&&new RegExp('\\b(?:'+pattern.source+')\\b'),subjects=DISCOVERY_SUBJECTS[goal.id]||[],siblings=new Set(goal.stages.filter(s=>s.id!==stage.id).flatMap(s=>s.bookIds));
 const byAuthor=['mystery','adventure','vietnam','worlds'].includes(goal.id);
 const pool=books.filter(w=>w.editions?.length&&!siblings.has(w.id)&&(stage.bookIds.includes(w.id)||(w.subjects||[]).some(id=>subjects.includes(id))&&rule?.test(normalizeQuery(w.title+(byAuthor?' '+w.author:'')))));cache.set(key,pool);return pool;
}
export function journeyOffers(goal,stage,books,prefs={}){
 const ids=prefs.offers?.[journeyStageKey(goal,stage)];if(!ids)return stage.bookIds.map(id=>books.find(w=>w.id===id)).filter(Boolean);
 const allowed=new Map(journeyPool(goal,stage,books).map(w=>[w.id,w]));
 return Array.isArray(ids)&&ids.length===3&&new Set(ids).size===3&&ids.every(id=>allowed.has(id))?ids.map(id=>allowed.get(id)):stage.bookIds.map(id=>allowed.get(id)).filter(Boolean);
}
export function journeyCreditIds(goal,stage,books,prefs={}){
 if(!prefs.history?.[journeyStageKey(goal,stage)]&&!prefs.offers?.[journeyStageKey(goal,stage)])return stage.bookIds;
 const allowed=new Set(journeyPool(goal,stage,books).map(w=>w.id));return [...new Set([...stage.bookIds,...(prefs.history?.[journeyStageKey(goal,stage)]||[]),...journeyOffers(goal,stage,books,prefs).map(w=>w.id)])].filter(id=>allowed.has(id));
}
export function journeyAlternatives(goal,stage,books,prefs={}){
 const seen=new Set(journeyOffers(goal,stage,books,prefs).map(w=>normalizeQuery(w.title)));
 return journeyPool(goal,stage,books).filter(w=>{const title=normalizeQuery(w.title);if(seen.has(title))return false;seen.add(title);return true;});
}
export function rollJourneyStage(goal,stage,books,prefs={},random=Math.random){
 const current=journeyOffers(goal,stage,books,prefs),pool=journeyAlternatives(goal,stage,books,prefs);
 if(pool.length<3)return null;
 const picks=[];for(let i=0;i<3;i++){const index=Math.min(pool.length-1,Math.max(0,Math.floor(random()*pool.length)));picks.push(pool.splice(index,1)[0].id);}
 const key=journeyStageKey(goal,stage);return {...prefs,offers:{...prefs.offers,[key]:picks},history:{...prefs.history,[key]:[...new Set([...(prefs.history?.[key]||[]),...current.map(w=>w.id),...picks])]}};
}
export function readJourneyPrefs(raw={}){
 const goal=JOURNEY_GOALS.find(g=>g.id===raw?.goal),choices={},offers={},history={},safe=ids=>Array.isArray(ids)?[...new Set(ids.filter(id=>typeof id==='string'&&/^[a-z0-9-]{1,160}$/.test(id)))].slice(0,5000):[];
 for(const g of JOURNEY_GOALS)for(const stage of g.stages){const key=journeyStageKey(g,stage),draw=safe(raw?.offers?.[key]),seen=safe(raw?.history?.[key]),id=raw?.choices?.[key];if(draw.length===3)offers[key]=draw;if(seen.length)history[key]=seen;if(stage.bookIds.includes(id)||draw.includes(id)||seen.includes(id))choices[key]=id;}
 return {goal:goal?.id||'',choices,...(Object.keys(offers).length?{offers}:{}),...(Object.keys(history).length?{history}:{})};
}
export function journeyState(books,activity,goalId=''){
 let preceding=true;const stages=JOURNEY_GOALS.find(g=>g.id===goalId)?.stages||JOURNEY_STAGES;
 return stages.map(stage=>{const options=(stage.bookIds||[stage.bookId]).map(id=>books.find(w=>w.id===id)).filter(Boolean),work=options[0],completed=options.some(w=>w.editions.some(e=>(activity.get(storyId(w,e))?.done||0)>0)),unlocked=preceding&&options.length>0;preceding=preceding&&completed;return {...stage,options,work,completed:unlocked&&completed,unlocked};});
}
