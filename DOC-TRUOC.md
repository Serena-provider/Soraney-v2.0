# Soraney 2.0 · Bản thử đầu tiên

Bản này phát triển từ soraney.zip ngày 10/12/2026. Hãy dùng nhánh riêng khi ghép với dự án đang chạy. Giữ các thay đổi mới hơn về email, xác thực và Studio nếu có. Không cần chạy lại SQL trên dự án đã có đủ bảng và RPC. Đọc README.md để cài mới.

## Chạy thử

Dùng Node 24, chạy npm ci, điền hai biến trong .env.local theo .env.example rồi chạy npm run dev. Kiểm tra bằng npm run check và npm run build. Để dùng OTP, cấu hình xác nhận đăng ký email của Supabase với mẫu chứa {{ .Token }} và mã 6 số. Kiểm tra gửi lại mã và đăng nhập trên môi trường thử trước khi đưa lên Vercel.

## Phạm vi

- Trang chính dùng các màn hình trong cùng phiên Next.js. Đăng ký mới trả lời 7 câu rồi xác thực email. Giữ trang mở trong lúc nhập mã. Đóng trang hoặc xác thực bằng liên kết ngoài có thể làm mất lựa chọn chưa lưu.
- Học từ đầu mở bài nguyên âm. Kiểm tra có 103 câu, cần hoàn thành trong một lượt. Từ 75% đúng gợi ý N4, thấp hơn gợi ý N5. Đây là quy tắc thử nghiệm. Bảy bài nhập môn chưa bao phủ hết N5. Giữ các bài N4 và N3 cũ.
- Sáu mục học, chữ viết, ôn tập, thi đấu, nhiệm vụ, hồ sơ. Nhóm nằm trong Thi đấu. Mục tiêu thời gian hiện hiển thị trong hồ sơ. Nhiệm vụ tính theo XP ngày, chưa quy đổi từ phút. Studio ở /admin như bản gốc và không xuất hiện trong menu học.
- HTML chạy thử là bản độc lập, dùng dữ liệu trên trình duyệt. Không đăng nhập thật, không gửi email, không dùng bảng xếp hạng trực tuyến. Âm thanh phụ thuộc giọng tiếng Nhật trên thiết bị.
