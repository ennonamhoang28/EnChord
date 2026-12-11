# EnChord: thiết kế bản chạy trên trình duyệt

Ngày: 2026-12-11. Trạng thái: chủ app đã duyệt ngày 2026-12-11.

## Ý định và lý do

Chủ app chơi guitar đệm hát (vừa bấm hợp âm vừa hát). Trên hopamchuan có rất nhiều bài, nhưng những bài chủ app thích lại ít người nghe nên không ai đăng hợp âm. Chủ app có tự mò và đăng lên vài bài, nhưng mò mất quá nhiều thời gian.

EnChord là web app: thả một file nhạc vào, app phân tích và trả về **tone, nhịp/tempo, và vòng hợp âm của cả bài chia theo đoạn**. Kết quả phải đủ đúng và đủ dễ nhìn để chủ app cầm đàn lên đánh hát theo được luôn, không phải tự mò từ đầu.

Thành công nghĩa là: với một bài pop/ballad/acoustic thông thường trong kho nhạc, chủ app nhìn kết quả, sửa vài chỗ nếu cần, rồi đánh được. Như vậy nhanh hơn nhiều so với tự mò.

## Mục tiêu

1. **Nhận file nhạc**: kéo thả hoặc chọn file. Phải chạy được với mp3 và m4a (kho `D:\Music` của chủ app có 277 mp3, 131 m4a, 1 wav). Hỗ trợ thêm wav và các định dạng trình duyệt giải mã được.
2. **Tone của bài**, ví dụ "La thứ (Am)".
3. **Tempo (BPM) và nhịp** (4/4, 3/4, 6/8). Nhịp 4/4 là mặc định khi không chắc.
4. **Vòng hợp âm cả bài**, xếp theo ô nhịp và **chia thành các đoạn** (đoạn 1, điệp khúc…). Các đoạn giống nhau thì nhận ra là cùng một đoạn, đặt cùng tên, để người đọc thấy ngay "điệp khúc lặp lại". Tên đoạn là app tự đoán dựa trên chỗ hợp âm lặp lại, có thể sai.
5. **Chuyển tone** (transpose) lên/xuống từng nửa cung. Tất cả hợp âm và tên tone cập nhật theo. Đây là tính năng chính, chủ app đặc biệt thích.
6. **Gợi ý capo**: tìm vị trí capo (0 đến khoảng 7) sao cho các thế bấm toàn là hợp âm thế dễ (C, G, D, A, E, Am, Em, Dm và các bản 7 của chúng), xếp lựa chọn dễ nhất lên đầu. Hiển thị dạng "Capo 3, bấm thế G". Đây cũng là tính năng chính.
7. **Nghe lại bài trong app, hợp âm đang chạy được tô sáng**, để chủ app dò xem app đoán đúng hay sai. Bấm vào một ô hợp âm thì nhảy tới đúng đoạn đó.
8. **Dùng tốt trên điện thoại**: chữ hợp âm to, đọc được khi đặt điện thoại trên giá lúc đang ôm đàn. Máy tính cũng dùng được.
9. **Đưa lên GitHub Pages** (tài khoản `ennonamhoang28`), mở bằng một đường link trên điện thoại.
10. **Xuất kết quả ra file text** (.txt): tone, tempo, nhịp, capo đang chọn, và vòng hợp âm từng đoạn, dạng dễ đọc. Có cả nút tải file và nút chép vào clipboard. Chủ app dùng chính file này làm bản nháp để tự viết bài đăng lên hopamchuan, nên ghi hợp âm theo kiểu hopamchuan, mỗi hợp âm trong ngoặc vuông, ví dụ `[Am] [F] [C] [G]`. File xuất theo trạng thái đang hiển thị (đã chuyển tone, đã chọn capo hay chưa).

## Không làm (để sau hoặc không bao giờ)

- **Không có lời bài hát.** App không tự lấy được lời từ file nhạc, nên không ra dạng lời kèm hợp âm như hopamchuan. Chủ app đã chấp nhận.
- **Không nhận link Spotify/YouTube.** Hai bên đó không cho tải âm thanh để phân tích. Chỉ nhận file.
- **Không có hợp âm phức tạp ở bản này**: chỉ trưởng, thứ, 7 (trưởng 7, thứ 7). sus, add9, maj7, dim, hợp âm đảo… để dành cho bản phân tích sâu.
- **Không có máy chủ.** Mọi phân tích chạy trên thiết bị của người dùng. Bản phân tích sâu bằng máy chủ Python (mô hình tốt hơn) là một dự án riêng làm sau, nếu chủ app còn thời gian.
- Không tài khoản, không đăng nhập, không chia sẻ, không tự đăng lên hopamchuan.
- **Không đồng bộ giữa các máy.** Thả file vào máy nào thì phân tích và xem trên máy đó (chủ app đã quyết). Muốn mang đi chỗ khác thì dùng file text đã xuất.

## Những điều làm hỏng sản phẩm dù code vẫn chạy

- **File nhạc bị gửi lên mạng.** File phải ở lại trên thiết bị.
- **Kết quả trông chắc chắn nhưng sai mà không có cách kiểm tra.** Vì thế có tính năng nghe lại kèm tô sáng. Có thể đánh dấu những chỗ app không chắc.
- **Không nhìn được trên điện thoại khi đang ôm đàn**: chữ nhỏ, phải phóng to, phải cuộn ngang.
- **Hợp âm đổi liên tục từng nhịp lẻ** (nhiễu). Kết quả phải được làm mượt về mức một người đệm hát thực sự đánh, thường là 1 đến 2 hợp âm mỗi ô nhịp.
- Phân tích một bài 4 đến 5 phút mất quá lâu trên iPhone hoặc máy tính đến mức không muốn dùng. Mục tiêu: dưới khoảng 1 phút, có thanh tiến độ.

## Ràng buộc

- Trang tĩnh, host trên GitHub Pages. Không có backend.
- Chạy được trên **Safari iOS** (điện thoại hiện tại của chủ app là iPhone) và Chrome/Edge trên Windows. Lưu ý iOS hay hạn chế: giải mã âm thanh, bộ nhớ của tab, phát âm thanh chỉ khi người dùng bấm. Phải thử thật trên iPhone.
- Giao diện tiếng Việt. Tên hợp âm theo ký hiệu quốc tế (C, Am, G7…), tên tone ghi cả hai kiểu ("La thứ (Am)").
- Ký hiệu thăng/giáng: chọn theo tone (tone Fa dùng Bb chứ không dùng A#), giống cách hopamchuan ghi.

## Chủ app đã quyết

- Làm web app, đưa lên GitHub, dùng được trên điện thoại.
- Làm bản chạy trên trình duyệt trước. Bản phân tích sâu (có máy chủ) làm sau nếu có thời gian.
- Đầu vào là file nhạc thả vào app.
- Cần tone, nhịp, vòng hợp âm cả bài. Bài nào có điệp khúc khác đoạn 1 thì hiển thị sao cho nhìn là hiểu và đánh được.
- Đồng ý với chuyển tone, gợi ý capo, nghe lại có tô sáng, và không có lời bài hát.
- Thư mục dự án: `D:\HocTap\MyProject\EnChord`.
- Phân tích và xem kết quả trên chính máy đang dùng, không đồng bộ. Có xuất file text vòng hợp âm để tự viết bài đăng hopamchuan.
- Độ chính xác do tai chủ app phán xét, không có ngưỡng con số. Bài thử chính (chủ app tự mò và đã đăng):
  - "Mới Hôm Qua" (Grey D): https://hopamchuan.com/song/85547/moi-hom-qua/hnamenno_28, file `D:\Music\Mới Hôm Qua - Grey D.m4a`
  - "Luôn Hằng Yêu Anh" (VSTRA, Tyronee): https://hopamchuan.com/song/84306/luon-hang-yeu-anh/hnamenno_28, file `D:\Music\Luôn Hằng Yêu Anh - VSTRA Tyronee.m4a`

  Người làm đọc hợp âm từ hai trang trên để so với kết quả của app, rồi đưa cho chủ app nghe thử để chốt.

## Claude tự quyết (chủ app có thể sửa)

- **Không sửa hợp âm trong app ở bản này** (chủ app chưa chắc có cần hay không). Sửa thì sửa trong file text đã xuất. Dữ liệu nên giữ hợp âm theo từng ô sao cho sau này thêm tính năng sửa không phải làm lại.
- Bộ hợp âm bản đầu: trưởng, thứ, 7.
- Danh sách "hợp âm thế dễ" dùng cho gợi ý capo như mục tiêu 6.
- Bố cục: mỗi đoạn một khối có tên ("Đoạn 1", "Điệp khúc"…), hợp âm xếp theo ô nhịp dạng lưới, mỗi hàng 4 ô. Đầu trang có tone, BPM, nhịp, bộ chỉnh chuyển tone và gợi ý capo. Thanh phát nhạc nằm cố định ở dưới.
- Chuyển tone và capo trên cùng màn hình: chuyển tone chỉ đổi hợp âm hiển thị (tone chủ app định hát), **không** đổi cao độ khi phát lại bài. Gợi ý capo tính từ tone **sau khi đã chuyển**. Khi chọn một vị trí capo, lưới hợp âm hiển thị **thế bấm** (ví dụ G, C, D) chứ không phải hợp âm đang vang (Bb, Eb, F). Có công tắc để xem lại hợp âm đang vang. Đầu trang luôn ghi rõ "Tone Bb · Capo 3 · bấm thế G".
- Đổi tone giữa bài (ví dụ điệp khúc cuối lên nửa cung): bản này coi cả bài một tone. Hợp âm vẫn nhận diện đúng tên, chỉ có cách ghi thăng/giáng và gợi ý capo theo tone chính. Phát hiện đổi tone để dành cho sau.
- Giấy phép: nếu dùng Essentia.js (AGPL-3.0) thì repo để công khai theo AGPL. Như vậy hợp với GitHub Pages miễn phí và với một dự án cá nhân.
- Tên đoạn: đoạn lặp lại nhiều nhất và có năng lượng cao gọi là "Điệp khúc", các đoạn khác đánh số "Đoạn 1, Đoạn 2". Có thêm "Dạo đầu" / "Kết" nếu nhận ra được. Không cố phân biệt "pre-chorus" hay "bridge" ở bản này, gọi chung là đoạn khác.

## Để người làm tự quyết

- Thư viện phân tích âm thanh. Có thể dùng Essentia.js (có sẵn thuật toán tone, nhịp, hợp âm), Meyda, hoặc tự viết chroma và so mẫu hợp âm, chạy trong Web Worker. Chọn theo độ chính xác trên vài bài thử và tốc độ trên điện thoại.
- Framework giao diện, công cụ build, cách tổ chức code, cách triển khai lên GitHub Pages.
- Thuật toán làm mượt hợp âm, gom ô nhịp, và nhận diện đoạn lặp.
- Có lưu kết quả phân tích gần đây trong trình duyệt hay không.
- Cách kiểm thử. Gợi ý: kiểm thử tự động cho phần chuyển tone, ghi thăng/giáng, gợi ý capo. Phần phân tích âm thanh thì thử bằng vài bài có hợp âm đã biết, kể cả bài tự tạo bằng âm tổng hợp.
