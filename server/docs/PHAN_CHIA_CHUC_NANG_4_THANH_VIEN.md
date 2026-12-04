# Phân chia chức năng và giao diện cho nhóm 4 thành viên

Tài liệu phân chia công việc theo bốn nhóm chức năng chính của ExamHub. Tên “Thành viên 1–4” là vị trí phân công; nhóm có thể thay bằng tên thực tế.

## Thành viên 1 — Xác thực và phân quyền

**Chức năng**

- Đăng nhập và đăng ký tài khoản học sinh/giáo viên.
- Đăng nhập chủ sở hữu dành cho quản trị viên.
- Ghi nhớ tên tài khoản và kiểm tra dữ liệu biểu mẫu.
- Lưu trạng thái đăng nhập, phân quyền và điều hướng theo vai trò.
- Bảo vệ các trang cần đăng nhập.

**Giao diện**

- Trang đăng nhập/đăng ký.
- Trang truy cập chủ sở hữu `/owner-access`.
- Luồng điều hướng sau đăng nhập đến trang theo vai trò.

**Routes:** `/login`, `/owner-access`, `/`

**File chính:** [AuthPage.jsx](../../client/src/pages/AuthPage.jsx), [App.jsx](../../client/src/App.jsx), [AuthProvider.jsx](../../client/src/context/AuthProvider.jsx), [ProtectedRoute.jsx](../../client/src/components/ProtectedRoute.jsx); API liên quan: [authRoutes.js](../api/routes/authRoutes.js), [auth.js](../api/middleware/auth.js), [env.js](../api/config/env.js).

**Độ khó: Khó (4/5).** Cần phối hợp frontend và backend, xử lý token, xác thực vai trò và bảo vệ đường dẫn. Lỗi ở phần này có thể ảnh hưởng quyền truy cập toàn hệ thống.

### Luồng hoạt động chi tiết

#### 1. Đăng ký tài khoản học sinh hoặc giáo viên

1. Người dùng chọn **Đăng ký**, nhập tên tài khoản, vai trò, mật khẩu và mật khẩu xác nhận.
2. `AuthPage.jsx` kiểm tra dữ liệu trước khi gửi: tên tài khoản tối thiểu 8 ký tự; mật khẩu tối thiểu 8 ký tự, có ít nhất một chữ số và một ký tự đặc biệt; hai mật khẩu phải khớp.
3. Giao diện gửi `POST /api/auth/register`. API kiểm tra lại dữ liệu, chỉ chấp nhận vai trò `student` hoặc `teacher`, và từ chối tên tài khoản đã tồn tại.
4. Máy chủ băm mật khẩu bằng bcrypt rồi lưu tài khoản; mật khẩu gốc không được lưu vào cơ sở dữ liệu.
5. Máy chủ tạo JWT chứa mã người dùng, vai trò và cờ chủ sở hữu. Token có hạn cố định 30 phút.
6. Giao diện lưu người dùng và token, sau đó chuyển đến trang theo vai trò, ví dụ `/student` hoặc `/teacher`.

#### 2. Đăng nhập thông thường

1. Người dùng chọn vai trò **Học sinh** hoặc **Giảng viên**, rồi gửi tên tài khoản và mật khẩu.
2. Giao diện gửi `POST /api/auth/login`, kèm vai trò dự kiến. API tìm tài khoản, kiểm tra trạng thái khóa, so sánh mật khẩu với bản băm và xác nhận vai trò.
3. Nếu thông tin đúng, API cấp JWT có hạn cố định 30 phút. Tên tài khoản và mật khẩu không được ghi nhớ trên trình duyệt.
4. `AuthProvider` lưu người dùng và token vào `sessionStorage`; phiên kết thúc khi đóng trình duyệt và giao diện điều hướng đến trang chính theo vai trò.

#### 3. Truy cập chủ sở hữu và khu vực quản trị

1. Người quản trị mở `/owner-access` và nhập khóa chủ sở hữu. Trang này không phải luồng đăng ký tài khoản học sinh/giáo viên.
2. Giao diện gửi `POST /api/auth/owner-login`. Máy chủ so sánh khóa theo cách hạn chế rò rỉ thông tin thời gian xử lý và giới hạn tối đa 5 lần thử thất bại trong 15 phút.
3. Nếu khóa đúng, máy chủ tạo phiên quản trị chủ sở hữu với vai trò `admin`, `isOwner: true` và JWT có hạn 30 phút. Luồng này không tạo hoặc tìm tài khoản chủ sở hữu trong cơ sở dữ liệu.
4. Trình duyệt lưu phiên và chuyển đến `/admin`. Tài khoản có vai trò `admin` nhưng không có `isOwner: true` không được vào khu vực quản trị.

#### 4. Mở trang được bảo vệ và gọi API

1. `AuthProvider` khôi phục người dùng từ `localStorage` khi ứng dụng tải lại nếu trình duyệt còn token.
2. `ProtectedRoute` kiểm tra người dùng đã đăng nhập và vai trò có khớp với trang không. Chưa đăng nhập thì chuyển đến `/login`; sai vai trò thì chuyển về trang chính của vai trò hiện tại.
3. Đây là kiểm tra điều hướng ở trình duyệt, không thay thế bảo mật phía máy chủ. Mỗi API request được `apiRequest` gửi kèm `Authorization: Bearer <token>` khi token hiện có.
4. Middleware `auth` xác minh chữ ký và hạn JWT, chặn token thiếu/hết hạn, kiểm tra vai trò mà endpoint yêu cầu, đồng thời yêu cầu `isOwner: true` đối với quản trị viên.
5. Chỉ khi kiểm tra phía máy chủ thành công, request mới được chuyển tiếp đến API nghiệp vụ. Khi đăng xuất, `AuthProvider` xóa người dùng và token; tên tài khoản được ghi nhớ có thể còn lại cho lần đăng nhập sau.

#### Sơ đồ tuần tự

<!-- mermaid-checked: every participant uses `participant Id as "Label"`, no \n in aliases/messages/notes, every alt/opt/loop closed by end, no `:` inside any alias -->
```mermaid
sequenceDiagram
    participant User as "Người dùng"
    participant Web as "React App"
    participant AuthAPI as "Auth API"
    participant DB as "MongoDB"
    participant State as "AuthProvider"
    participant Router as "ProtectedRoute"
    participant ApiMW as "API Auth Middleware"
    participant DataAPI as "API nghiệp vụ"

    User->>Web: Nhập thông tin đăng ký hoặc đăng nhập
    alt Đăng ký học sinh hoặc giáo viên
        Web->>AuthAPI: POST /api/auth/register
        AuthAPI->>DB: Kiểm tra tên tài khoản
        DB-->>AuthAPI: Tên chưa được sử dụng
        AuthAPI->>AuthAPI: Kiểm tra dữ liệu và băm mật khẩu
        AuthAPI->>DB: Tạo tài khoản student hoặc teacher
        DB-->>AuthAPI: Tài khoản đã tạo
    else Đăng nhập học sinh hoặc giáo viên
        Web->>AuthAPI: POST /api/auth/login với vai trò dự kiến
        AuthAPI->>DB: Tìm tài khoản và kiểm tra trạng thái
        DB-->>AuthAPI: Tài khoản và bản băm mật khẩu
        AuthAPI->>AuthAPI: So sánh mật khẩu và kiểm tra vai trò
    else Truy cập chủ sở hữu
        Web->>AuthAPI: POST /api/auth/owner-login với khóa chủ sở hữu
        AuthAPI->>AuthAPI: Giới hạn số lần thử và kiểm tra khóa
        AuthAPI->>AuthAPI: Tạo phiên admin có isOwner true
    end
    AuthAPI-->>Web: Trả về thông tin người dùng và JWT
    Web->>State: Lưu người dùng và token
    State-->>Web: Cập nhật trạng thái đăng nhập
    Web->>Router: Mở trang theo vai trò
    Router->>Router: Kiểm tra đăng nhập, vai trò và cờ chủ sở hữu
    alt Vai trò được phép
        Router-->>Web: Hiển thị trang được bảo vệ
        Web->>ApiMW: Gọi API kèm Bearer token
        ApiMW->>ApiMW: Xác minh chữ ký, hạn token và quyền
        alt Token và quyền hợp lệ
            ApiMW->>DataAPI: Chuyển request đã xác thực
            DataAPI-->>Web: Trả về dữ liệu được phép
        else Token thiếu, hết hạn hoặc sai quyền
            ApiMW-->>Web: Trả lỗi 401 hoặc 403
        end
    else Chưa đăng nhập hoặc sai vai trò
        Router-->>Web: Chuyển đến đăng nhập hoặc trang theo vai trò
    end
```

#### Các nhánh lỗi cần phân biệt

| Tình huống | Kết quả |
|---|---|
| Đăng ký thiếu dữ liệu hoặc không đạt quy tắc mật khẩu | API trả `400`; tài khoản không được tạo |
| Tên tài khoản đã tồn tại | API trả `409` |
| Sai tên tài khoản hoặc mật khẩu | API trả `401` |
| Tài khoản bị khóa hoặc đăng nhập sai vai trò | API trả `403` |
| Sai khóa chủ sở hữu | API trả `401`; sau nhiều lần thử thất bại, giới hạn thử đăng nhập trong 15 phút |
| API thiếu JWT, JWT sai chữ ký hoặc hết hạn | Middleware trả `401` |
| JWT hợp lệ nhưng không đủ vai trò, hoặc admin không phải chủ sở hữu | Middleware trả `403` |

## Thành viên 2 — Chức năng dành cho học sinh

**Chức năng**

- Xem dashboard, kỳ thi đang mở và thống kê cá nhân.
- Tìm kiếm, xem danh sách kỳ thi.
- Bắt đầu và làm bài thi; chọn đáp án, chuyển câu, lưu nháp.
- Theo dõi thời gian, nộp bài thủ công hoặc tự động khi hết giờ.
- Xem kết quả, lịch sử thi, biểu đồ điểm và đáp án khi được công bố.

**Giao diện**

- Dashboard học sinh.
- Danh sách kỳ thi.
- Phòng thi và trang kết quả.
- Lịch sử thi và phần xem đáp án/giải thích.

**Routes:** `/student`, `/student/exams`, `/student/exam/:id`, `/student/history`

**File chính:** `src/pages/StudentPages.jsx`, `src/components/ExamCard.jsx`, `src/function/hooks/`, `src/function/reducers/examReducer.js`; API liên quan: `api/routes/examRoutes.js`, `api/routes/submissionRoutes.js`.

**Độ khó: Khó (5/5).** Luồng làm bài có nhiều trạng thái và tình huống biên như hết giờ, lưu nháp, gửi bài, chống gửi lặp và chỉ công bố đáp án đúng thời điểm.

## Thành viên 3 — Chức năng dành cho giáo viên

**Chức năng**

- Xem dashboard giảng dạy và thống kê kết quả.
- Tạo, xem, sửa và xóa câu hỏi.
- Tạo và quản lý đề thi, chọn câu hỏi, môn học và lịch thi.
- Xem kết quả, số lượt thi và thống kê của đề.

**Giao diện**

- Dashboard giáo viên.
- Trang quản lý câu hỏi.
- Trang quản lý đề thi.
- Trang kết quả.

**Routes:** `/teacher`, `/teacher/questions`, `/teacher/exams`, `/teacher/results`

**File chính:** `src/pages/TeacherPages.jsx`; API liên quan: `api/routes/questionRoutes.js`, `api/routes/examRoutes.js`, `api/models/Question.js`, `api/models/Exam.js`.

**Độ khó: Khó (4/5).** Cần đảm bảo câu hỏi, môn học và đề thi liên kết đúng; thao tác sửa/xóa và thống kê phải nhất quán với dữ liệu bài nộp.

## Thành viên 4 — Chức năng dành cho quản trị viên

**Chức năng**

- Xem tổng quan hệ thống.
- Quản lý tài khoản người dùng.
- Quản lý môn học.
- Xem danh mục đề thi theo môn và nhập đề từ Excel.
- Xem thùng rác, khôi phục hoặc xóa dữ liệu theo quyền được cấp.

**Giao diện**

- Dashboard quản trị.
- Trang quản lý người dùng.
- Trang quản lý môn học.
- Trang đề thi theo môn.
- Trang thùng rác.

**Routes:** `/admin`, `/admin/users`, `/admin/subjects`, `/admin/exams`, `/admin/trash`

**File chính:** `src/pages/AdminPages.jsx`; API liên quan: `api/routes/userRoutes.js`, `api/routes/subjectRoutes.js`, `api/routes/trashRoutes.js`, cùng các model tương ứng.

**Độ khó: Khó (4/5).** Các thao tác quản trị tác động đến dữ liệu dùng chung; cần xử lý phân quyền, quan hệ dữ liệu và các trường hợp khôi phục/xóa an toàn.

## Quy ước phối hợp

- Dùng `apiRequest` và các API hiện có; không để giao diện tự truy cập MongoDB.
- Thống nhất cấu trúc dữ liệu và quyền truy cập giữa giao diện, API và model.
- Không đưa thông tin bí mật từ `.env` vào tài liệu, mã frontend hoặc Git.
- Trước khi ghép nhánh, kiểm tra các luồng theo vai trò và chạy `npm run lint`, `npm run build`.

## Tóm tắt độ khó

| Thành viên | Phần phụ trách | Độ khó |
|---|---|---:|
| 1 | Xác thực và phân quyền | 4/5 — Khó |
| 2 | Học sinh, làm bài và lịch sử | 5/5 — Rất khó |
| 3 | Giáo viên, câu hỏi và đề thi | 4/5 — Khó |
| 4 | Quản trị viên | 4/5 — Khó |

Mức độ trên là ước lượng tương đối theo phạm vi chức năng và độ phức tạp kỹ thuật, không phải đánh giá năng lực cá nhân.
