# Soraney ☁

Ứng dụng Next.js học tiếng Nhật với bài kiểm tra đầu vào, lộ trình, ôn lỗi sai, tiến độ, nhóm và Studio tại `/admin`.

## Chạy local

Cài Node.js 24 và chạy từ thư mục chứa `package.json`.

```sh
npm ci
cp .env.example .env.local
npm run dev
```

Điền URL dự án Supabase và publishable key hoặc legacy anon key vào `.env.local`. Hai biến `NEXT_PUBLIC_*` được đưa vào mã phía trình duyệt. Hãy giữ secret key và service role key trong hệ thống phía máy chủ. Mở `http://localhost:3000`.

## Cài database trên Supabase

1. Trong SQL Editor, chạy toàn bộ `supabase.sql`, rồi chạy `studio.sql`. Hai script cũng nâng cấp schema của bộ file Soraney cũ và giữ dữ liệu trong các bảng. Nếu nâng cấp app đang có người dùng, chạy SQL ngay trước khi phát hành phiên bản mới, vì phiên bản cũ gọi API lưu điểm khác.
2. Bật đăng nhập email/mật khẩu tại **Authentication → Providers**. Nếu dùng xác nhận email, cấu hình **Authentication → URL Configuration** với Site URL production và thêm URL callback local nếu cần.
3. Đăng ký tài khoản quản trị, lấy ID thật tại **Authentication → Users** rồi chạy câu SQL sau bằng SQL Editor.

```sql
insert into public.studio_roles(id, role)
values ('THAY-BANG-UUID-THAT', 'admin')
on conflict (id) do update set role = excluded.role;
```

Đăng nhập từ trang học rồi mở `/admin`. Vai trò `teacher` xem nội dung Studio. Vai trò `admin` có thêm quyền tạo, sửa và xuất bản. Bản Studio đã xuất bản ghi đè bài gốc cùng ID. Giữ nguyên ID câu hỏi khi chỉnh sửa để các mục ôn sai tiếp tục liên kết đúng.

## GitHub và Vercel

1. Đẩy nội dung thư mục này lên GitHub, gồm `package-lock.json`, `.github/workflows/ci.yml`, thư mục `app` và `public`. GitHub Actions kiểm tra cài đặt, kiểu TypeScript và build trên mỗi push hoặc pull request.
2. Import repo vào Vercel với framework **Next.js** và Node.js **24.x**. Nếu repo chứa thư mục `soraney/`, chọn nó làm Root Directory. Nếu `package.json` ở gốc repo, dùng Root Directory mặc định.
3. Trong **Settings → Environment Variables**, thêm `NEXT_PUBLIC_SUPABASE_URL` và `NEXT_PUBLIC_SUPABASE_ANON_KEY` cho Production và cho Preview nếu dùng. Redeploy sau khi thay đổi vì Next.js đọc hai biến lúc build.
4. Mở URL production, kiểm tra đăng ký và xác nhận email, đăng nhập, hoàn thành bài, tải lại trang để xem tiến độ, thử cùng mã nhóm với tài khoản thứ hai và mở `/admin` bằng cả tài khoản thường lẫn admin. Lưu nháp, xuất bản rồi tải lại trang học để kiểm tra nội dung hiển thị.

```sh
npm run check
npm run build
npm start
```

## Hành vi cần biết

- Bài kiểm tra N5–N4 hiển thị điểm theo kỹ năng và gợi ý lộ trình nội bộ. TTS và nhận dạng tiếng Nhật phụ thuộc trình duyệt và thiết bị.
- Tiến độ sử dụng số phiên bản để phát hiện hai thiết bị cùng ghi. Khi xung đột, trang báo tải lại để lấy bản đã lưu mới nhất. Tiến độ chưa lưu sẽ mất khi tải lại.
- Bảng điểm tuần/tháng dùng múi giờ Việt Nam và tổng hợp tại Supabase. XP vẫn nhận từ trình duyệt và phù hợp thi đua thân thiện. Ai có mã nhóm đều có thể tham gia. Bảng xếp hạng chung hiển thị tên học viên và tổng điểm cho tài khoản đã đăng nhập.
- Tài khoản nhận email xác nhận phụ thuộc cấu hình email và giới hạn gửi của Supabase. Khi dùng nhiều tài khoản thật, cấu hình SMTP cho dự án theo nhu cầu.
