# ExamHub

ExamHub là ứng dụng thi trắc nghiệm trực tuyến được xây dựng bằng React/Vite, Express và MongoDB. Hệ thống hỗ trợ ba vai trò: học sinh, giảng viên và quản trị viên.

## Thành viên nhóm

| Thành viên | Vai trò phụ trách |
|---|---|
| Thành viên 1 | Xác thực, đăng ký, đăng nhập, JWT và phân quyền |
| Thành viên 2 | Học sinh, làm bài, nộp bài, lịch sử và kết quả |
| Thành viên 3 | Giảng viên, ngân hàng câu hỏi, đề thi và thống kê |
| Thành viên 4 | Quản trị viên, tài khoản, môn học và thùng rác |

Chi tiết phân công và luồng liên kết: [server/docs/PHAN_CONG_NHOM.md](server/docs/PHAN_CONG_NHOM.md) và [server/docs/PHAN_CHIA_CHUC_NANG_4_THANH_VIEN.md](server/docs/PHAN_CHIA_CHUC_NANG_4_THANH_VIEN.md).

## Công nghệ sử dụng

- Frontend: React 19, Vite, React Router, Redux Toolkit, Recharts
- Backend: Node.js, Express 5
- Cơ sở dữ liệu: MongoDB, Mongoose
- Bảo mật: JWT, bcryptjs
- Nhập liệu: ExcelJS, CSV
- Triển khai: Render, MongoDB Atlas

## Cấu trúc thư mục

```text
BTL_CKI/
|-- client/                 # Giao diện React/Vite
|   |-- src/pages/          # Trang theo vai trò
|   |-- src/components/     # Thành phần giao diện
|   |-- src/context/        # Quản lý phiên đăng nhập
|   `-- src/function/       # API client, hooks và utilities
|-- server/                 # API Express
|   |-- api/routes/         # Các API endpoint
|   |-- api/models/         # Mongoose models
|   |-- api/middleware/     # Xác thực và phân quyền
|   |-- api/scripts/        # Migration và seed dữ liệu
|   `-- docs/               # Tài liệu phân công
`-- README.md
```

## Chức năng chính

### Học sinh

- Đăng ký và đăng nhập.
- Xem và tìm đề thi đang mở.
- Bắt đầu bài thi bằng mã đề.
- Chọn đáp án, chuyển câu và lưu nháp trên trình duyệt.
- Đếm ngược thời gian, nộp thủ công hoặc tự động khi hết giờ.
- Xem lịch sử, điểm, đáp án và giải thích sau thời điểm kết thúc đề.

### Giảng viên

- Xem dashboard và thống kê bài thi.
- Quản lý ngân hàng câu hỏi.
- Thêm, sửa và xóa câu hỏi.
- Tạo, sửa và xóa đề thi.
- Chọn môn học, câu hỏi, thời gian, thời lượng và số lượt thi.
- Xem số lượt thi, điểm trung bình và phổ điểm.

### Quản trị viên

- Quản lý tài khoản và trạng thái khóa/mở khóa.
- Quản lý môn học.
- Xem đề thi theo môn học.
- Nhập đề thi từ file Excel.
- Xem thùng rác, khôi phục hoặc xóa vĩnh viễn dữ liệu.

## Yêu cầu

- Node.js 18 trở lên.
- MongoDB local hoặc MongoDB Atlas.
- npm.

## Cài đặt và chạy dự án

### 1. Cài backend

```powershell
cd server
npm ci
Copy-Item .env.example .env
```

Cấu hình `server/.env`:

```env
MONGO_URI=mongodb://127.0.0.1:27017/dsach
JWT_SECRET=<chuoi-ngau-nhien-it-nhat-32-ky-tu>
OWNER_ACCESS_KEY=<chuoi-ngau-nhien-it-nhat-32-ky-tu>
PORT=5000
CORS_ORIGIN=http://localhost:5173
```

Tạo khóa truy cập chủ sở hữu:

```powershell
npm run owner:key
npm run migrate:user-indexes
npm run server
```

API chạy tại `http://localhost:5000`. Kiểm tra health check tại `http://localhost:5000/api/health`.

### 2. Cài frontend

Mở terminal khác:

```powershell
cd client
npm ci
npm run dev
```

Frontend chạy tại `http://localhost:5173`.

## Tài khoản và phân quyền

- Học sinh và giảng viên có thể tự đăng ký.
- Tên tài khoản tối thiểu 8 ký tự.
- Mật khẩu tối thiểu 8 ký tự, gồm ít nhất một số và một ký tự đặc biệt.
- Quản trị viên truy cập khu vực `/owner-access` bằng `OWNER_ACCESS_KEY`.
- Không lưu khóa chủ sở hữu hoặc MongoDB URI trong frontend.

## Luồng sử dụng mẫu

1. Truy cập `/owner-access` để vào khu vực quản trị.
2. Tạo các môn học.
3. Đăng ký tài khoản giảng viên.
4. Tạo câu hỏi thuộc môn học.
5. Tạo đề thi, chọn câu hỏi và thiết lập thời gian/lượt thi.
6. Đăng ký tài khoản học sinh.
7. Học sinh mở đề theo mã đề, làm bài và nộp bài.
8. Học sinh xem điểm và lịch sử; sau khi đề kết thúc có thể xem đáp án.
9. Giảng viên xem thống kê; quản trị viên xem tổng quan và quản lý dữ liệu.

## Nhập câu hỏi

Trong trang giảng viên, chọn môn học rồi mở **Ngân hàng câu hỏi**.

File CSV cần các cột:

```text
Câu hỏi, A, B, C, D, Đáp án đúng
```

Có thể thêm `Độ khó`, `Loại` và `Giải thích`.

File Excel `.xlsx` cần sheet `Câu hỏi`. Hệ thống hỗ trợ các mẫu tiêu đề Triết học và Toán cao cấp. Đáp án đúng dùng `A`, `B`, `C`, `D`; nhiều đáp án có thể phân tách bằng dấu phẩy, chấm phẩy, dấu gạch chéo hoặc khoảng trắng.

## Nạp dữ liệu mẫu

Từ thư mục `server`:

```powershell
npm run seed:philosophy -- "duong-dan-den-file.xlsx"
npm run seed:math -- "duong-dan-den-file.xlsx"
npm run migrate:user-indexes
```

Các lệnh seed có thể chạy lại mà không tạo dữ liệu trùng.

## Kiểm tra trước khi nộp

```powershell
cd client
npm run lint
npm run build
```

Sau đó kiểm tra:

- `http://localhost:5000/api/health`
- Luồng đăng ký và đăng nhập học sinh.
- Luồng tạo câu hỏi và đề thi của giảng viên.
- Luồng làm bài và nộp bài.
- Luồng truy cập chủ sở hữu và quản trị.
- Khóa/mở khóa tài khoản.
- Khôi phục dữ liệu trong thùng rác.

## Triển khai Render

1. Đẩy dự án lên GitHub repository private.
2. Tạo MongoDB Atlas database.
3. Trong Render, chọn file Blueprint `server/render.yaml`.
4. Cấu hình biến môi trường:
   - API: `MONGO_URI`, `JWT_SECRET`, `OWNER_ACCESS_KEY`, `CORS_ORIGIN`
   - Frontend: `VITE_API_URL`
5. Deploy lại frontend sau khi thay đổi `VITE_API_URL`.
6. Chạy migration trên MongoDB Atlas:

```powershell
cd server
npm run migrate:user-indexes
```
