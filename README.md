# Hồn Trương Ba, da hàng thịt

Bài văn về sự vay mượn, cải biến và sáng tạo của Lưu Quang Vũ từ truyện cổ tích cùng tên.

**Bấm Trình chiếu để bắt đầu.** Sau trang bìa là 10 trang, mỗi trang hiển thị đúng một đoạn gốc. Ở cỡ mặc định, chữ tự điều chỉnh theo độ dài đoạn và kích thước màn hình TV. Các dòng được căn đều hai lề, dòng đầu thụt nhẹ và dòng cuối căn trái.

## Điều khiển khi thuyết trình

| Thao tác | Phím hoặc nút |
| --- | --- |
| Trang sau | →, Page Down, phím cách hoặc vuốt sang trái |
| Trang trước | ←, Page Up hoặc vuốt sang phải |
| Đến một trang | Kéo chấm trên thanh tiến độ |
| Toàn màn hình | F hoặc biểu tượng bốn góc ở phía trên bên phải |
| Chỉnh cỡ chữ | A− và A+ hoặc phím − và + |
| Khôi phục cỡ chữ vừa khung | 0 |
| Đọc tiếp trong cùng một trang khi phóng to | ↑, ↓ hoặc cuộn dọc |
| Về bìa | Home hoặc bấm tên phần ở góc trên bên trái |
| Đến cuối bài | End |

## Mở trên máy tính

Tải mã nguồn bằng **Code → Download ZIP**, giải nén và mở `index.html` trong trình duyệt. Giữ nguyên hai thư mục `assets` và `fonts` cùng các tệp CSS và JavaScript. Hình và phông chữ đều có sẵn để trình chiếu khi không có mạng.

## Đưa lên GitHub Pages khi sẵn sàng

Mở [Settings → Pages](https://github.com/hoanganh159271-rgb/hon-truong-ba-da-hang-thit/settings/pages). Nếu tài khoản yêu cầu kho công khai để dùng Pages, hãy chuyển kho sang **Public** khi bạn muốn công khai mã nguồn và toàn bài văn.

Trong **Build and deployment**, chọn **Deploy from a branch**, nhánh `main`, thư mục `/(root)`, rồi **Save**.

## Nội dung và hình minh họa

- Bài làm nằm trong `<template id="bai-lam">` của `index.html`. Mỗi `section` tương ứng với một đoạn văn. Trình duyệt ghép các phần `p` trong cùng một đoạn để hiển thị trọn vẹn trên một trang.
- Hai tranh minh họa được tạo riêng bằng AI, lấy cảm hứng từ cuộc đối thoại Hồn và Xác cùng ván cờ trong vườn.
- Các phông chữ nhúng là bản rút gọn cho tiếng Việt từ Playfair Display, Lora và Manrope. Xem [giấy phép SIL OFL](./fonts/LICENSE.txt).
