# Đặc Tả API (API Specification) - Vietsage Education

- **Port hoạt động:** `1000`
- **Dev Tunnel Domain:** `https://vgv2316k-1000.asse.devtunnels.ms/`
- **Base API URL:** `https://vgv2316k-1000.asse.devtunnels.ms/api/v1` (hoặc `http://localhost:1000/api/v1`)
- **Root Landing & Portal:** `GET /` (Giao diện HTML trực quan khi mở trên Browser, JSON Catalog khi gọi API)
- **Định dạng dữ liệu:** `application/json` (Hỗ trợ nén gzip bằng middleware `compression`)
- **Bộ mã hóa:** UTF-8
- **Xác thực:** Bearer Token (JWT trong header `Authorization: Bearer <accessToken>`)
- **Cơ chế Token:** Refresh Token Rotation kết hợp **Token Leak Detection** (phát hiện và thu hồi toàn bộ token khi phát hiện token cũ tái sử dụng trái phép - chuẩn ShopDev Section 6.4)
- **API Key Thiết Bị HN212:** Header `x-device-api-key: dev-hn212-key`

---

## 1. Định Dạng Phản Hồi Chung (Response Standard)

Hệ thống áp dụng **Response Class Pattern & TransformResponseInterceptor** từ kiến trúc backend chuẩn (`D:\Học Backend`):

### Phản hồi thành công (200 OK / 201 Created)
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Thông báo (tùy chọn)",
  "data": { ... },
  "timestamp": "2026-10-27T15:43:43.287Z"
}
```

### Phản hồi thất bại (4xx / 5xx)
Cung cấp thống nhất qua `HttpExceptionFilter`:
```json
{
  "success": false,
  "statusCode": 400,
  "message": "Chi tiết lỗi",
  "error": "Tên loại lỗi (ví dụ: Bad Request / Forbidden)",
  "path": "/api/v1/users",
  "timestamp": "2026-10-27T15:43:43.287Z"
}
```

---

## 2. Danh Sách Endpoint Chi Tiết

### 2.0. Cổng Thông Tin & Giám Sát Root
#### `GET /`
- **Khi mở bằng trình duyệt (Accept: text/html):** Trả về Landing Dashboard giao diện tối hiện đại, hiển thị trạng thái Online, Port 1000, Dev Tunnel URL, cùng danh mục các nút bấm truy cập nhanh API.
- **Khi gọi qua API / curl (Accept: application/json):** Trả về JSON chứa metadata service, version, trạng thái và danh bạ endpoints.

---

### 2.1. Kiểm Tra Sức Khỏe & Tài Nguyên (Health Check)
#### `GET /api/v1/health` (hoặc `GET /health`)
Kế thừa nguyên lý `check.connect` từ `D:\Học Backend` Chapter 5:
- **Response `200 OK`:**
  ```json
  {
    "success": true,
    "statusCode": 200,
    "status": "ok",
    "database": "ok",
    "version": "1.0.0",
    "service": "Vietsage Education Backend API",
    "system": {
      "uptimeSeconds": 13,
      "cpuCores": 8,
      "memoryHeapUsedMB": 27.21,
      "memoryHeapTotalMB": 29.5,
      "memoryRssMB": 82.1,
      "platform": "win32",
      "nodeVersion": "v26.12.1"
    },
    "timestamp": "2026-10-27T15:43:43.281Z"
  }
  ```

---

### 2.2. Tổng Quan Báo Cáo (Dashboard Summary)
#### `GET /dashboard/summary`
- **Response `200 OK`:**
  ```json
  {
    "success": true,
    "data": {
      "totalStudents": 14,
      "totalTeachers": 9,
      "totalClasses": 6,
      "totalDevices": 6,
      "onlineDevices": 6,
      "attendanceToday": {
        "totalScans": 6,
        "present": 4,
        "late": 1,
        "excused": 1,
        "attendanceRate": 96.5
      },
      "pendingLeaveRequests": 1,
      "activeHomeworks": 3,
      "uniformRevenue": 525000,
      "serverTime": "2026-10-19T12:38:31.879Z"
    }
  }
  ```

---

### 2.3. Nhóm Xác Thực (Authentication)
#### `POST /auth/login`
Hỗ trợ đăng nhập linh hoạt bằng **Email** (Admin / Giáo viên) HOẶC **Số điện thoại** (Phụ huynh / Học sinh).
- **Request Body (Email):**
  ```json
  { "email": "admin@vietsage.edu.vn", "password": "AdminPassword_123!" }
  ```
- **Request Body (Số điện thoại từ Mobile App):**
  ```json
  { "phone": "0988123456", "password": "12345678" }
  ```
- **Response `200 OK`:**
  ```json
  {
    "success": true,
    "message": "Đăng nhập thành công",
    "data": {
      "user": {
        "id": "usr_parent_01",
        "email": "0988123456@vietsage.edu.vn",
        "fullName": "Phụ huynh học sinh (Nguyễn Văn An)",
        "role": "PARENT",
        "phone": "0988123456",
        "studentId": "hs_001",
        "studentName": "Nguyễn Minh Quân",
        "studentClass": "10A1"
      },
      "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
      "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
      "tokenType": "Bearer",
      "expiresIn": 900
    }
  }
  ```

#### `POST /auth/forgot-password`
Yêu cầu mã OTP khôi phục mật khẩu.
- **Request Body:** `{ "contact": "0988123456" }`
- **Response `200 OK`:** `{ "success": true, "message": "Mã xác thực OTP đã được gửi...", "data": { "otp": "123456", "expiresInSeconds": 60 } }`

#### `POST /auth/verify-otp`
- **Request Body:** `{ "otp": "123456", "contact": "0988123456" }`
- **Response `200 OK`:** `{ "success": true, "message": "Xác thực OTP thành công", "data": { "resetToken": "..." } }`

#### `POST /auth/reset-password`
- **Request Body:** `{ "newPassword": "Password_888!", "confirmPassword": "Password_888!" }`
- **Response `200 OK`:** `{ "success": true, "message": "Đổi mật khẩu thành công!" }`

#### `POST /auth/refresh` & `POST /auth/logout`
- Xoay vòng Refresh Token và thu hồi phiên đăng nhập an toàn.

---

### 2.4. Quản Lý Giáo Viên (`/teachers`)
- `GET /teachers?department=Toán+-+Tin+học&status=ACTIVE`
- `GET /teachers/:id`
- `POST /teachers`: `{ code, fullName, email, phone, department, homeroomClass, subjects }`
- `PATCH /teachers/:id`: Cập nhật thông tin
- `DELETE /teachers/:id`: Xóa giáo viên

---

### 2.5. Quản Lý Học Sinh (`/students`)
- `GET /students/classes`: Danh sách các lớp học (10A1, 10A2...)
- `GET /students?className=10A1`: Lọc học sinh theo lớp
- `GET /students/:id`
- `POST /students`: Thêm mới học sinh
- `PATCH /students/:id`
- `DELETE /students/:id`

---

### 2.6. Thiết Bị & Điểm Danh HN212 (`/devices`, `/hn212`, `/attendance`)
- `GET /devices`: Danh sách máy chấm công nhận diện khuôn mặt
- `POST /devices/:deviceCode/ping`: Cập nhật heartbeat
- `POST /hn212/events`: Tiếp nhận sự kiện quét thẻ/khuôn mặt từ máy HN212 (kèm `x-device-api-key: dev-hn212-key`)
- `GET /attendance?className=10A1&limit=100`: Lịch sử chấm công
- `GET /attendance/stats?className=10A1`: Thống kê tỷ lệ chuyên cần
- `POST /attendance/check-in`: Điểm danh cá nhân
- `POST /attendance/class`: Điểm danh cả lớp theo ngày

---

### 2.7. Đơn Xin Nghỉ Phép (`/leave-requests`)
- `GET /leave-requests?className=10A1&status=PENDING`
- `POST /leave-requests`: Học sinh/phụ huynh gửi đơn (lý do, ngày bắt đầu, ngày kết thúc)
- `PATCH /leave-requests/:id/status`: Giáo viên phê duyệt (`APPROVED` / `REJECTED`)

---

### 2.8. Thời Khóa Biểu (`/schedules`)
- `GET /schedules?className=10A1`: Lấy lịch học theo lớp
- `GET /schedules?teacherName=Hùng`: Lấy lịch dạy theo giáo viên
- `POST /schedules`, `PATCH /schedules/:id`, `DELETE /schedules/:id`

---

### 2.9. Sổ Điểm & Học Bạ (`/grades`)
- `GET /grades?className=10A1&subject=Toán+Học`
- `GET /grades/student/:studentId`: Bảng điểm học bạ, GPA và xếp loại học lực của học sinh
- `POST /grades`: Lưu sổ điểm (tự động tính điểm trung bình môn theo trọng số)

---

### 2.10. Bài Tập Về Nhà (`/homework`)
- `GET /homework?className=10A1`: Danh sách bài tập
- `POST /homework`: Giáo viên giao bài tập mới
- `GET /homework/:id`: Chi tiết bài tập và danh sách nộp bài
- `POST /homework/:id/submit`: Học sinh nộp bài tập
- `PATCH /homework/:id/submissions/:subId/grade`: Giáo viên chấm điểm và nhận xét

---

### 2.11. Căn Tin & Suất Ăn Bán Trú (`/canteen`)
- `GET /canteen/menu`: Thực đơn tuần (Thứ 2 đến Thứ 7)
- `GET /canteen/today`: Thực đơn hôm nay
- `PATCH /canteen/menu/:id`: Cập nhật món ăn
- `POST /canteen/register`: Đăng ký suất ăn và chọn món

---

### 2.12. Đồng Phục Trường (`/uniforms`)
- `GET /uniforms`: Danh mục đồng phục học sinh
- `POST /uniforms/orders`: Đặt mua đồng phục (tự động cập nhật tồn kho)
- `GET /uniforms/orders`: Danh sách đơn đặt hàng
- `PATCH /uniforms/orders/:code/status`: Cập nhật trạng thái nhận tại trường

---

### 2.13. Sự Kiện & Hoạt Động (`/events`)
- `GET /events`: Danh sách hoạt động ngoại khóa, hội thao, văn nghệ
- `POST, PATCH, DELETE /events`

---

### 2.14. Thông Báo Toàn Trường (`/announcements`)
- `GET /announcements`: Danh sách thông báo
- `PATCH /announcements/:id/read`: Đánh dấu đã đọc
- `POST, PATCH, DELETE /announcements`

---

### 2.15. Cài Đặt Hệ Thống (`/settings`)
- `GET /settings`: Thông tin trường, giờ chốt suất ăn
- `PATCH /settings`: Cập nhật cấu hình

---

### 2.16. Quản Lý Học Phí & Công Nợ (`/tuition` & `/admin/tuition`) — Tích Hợp Clone-MYLTV
- `GET /tuition`: Danh sách khoản thu học phí (hỗ trợ lọc theo `className`, `studentId`, `semester`, `status` (`UNPAID` | `PARTIAL` | `PAID` | `WAIVED`), tìm kiếm theo từ khóa)
- `GET /tuition/summary`: Tổng hợp thống kê tài chính toàn trường (tổng phải thu `totalAmountDue`, đã thu `totalAmountPaid`, còn nợ `totalOutstanding`, tỷ lệ thu đạt %)
- `GET /tuition/student/:studentId`: Tra cứu toàn bộ các khoản thu học phí, dư nợ và trạng thái nộp tiền của một học sinh cụ thể (phục vụ Mobile App và Web Portal)
- `GET /tuition/:id`: Chi tiết bản ghi học phí
- `POST /tuition`: Tạo mới khoản thu học phí cho học sinh
- `POST /tuition/batch`: Tạo đồng loạt khoản thu cho toàn bộ học sinh trong một lớp
- `PATCH /tuition/:id`: Cập nhật thanh toán tiền mặt/chuyển khoản, miễn giảm học phí (`isWaived`)
- `DELETE /tuition/:id`: Xóa khoản thu

---

### 2.17. Xe Tuyến Đưa Đón Học Sinh (`/bus` & `/admin/bus`) — Tích Hợp Clone-MYLTV
- `GET /bus`: Danh sách các tuyến xe buýt đưa đón học sinh (tên tuyến, biển số, tài xế, số điện thoại, danh sách điểm dừng/đón)
- `GET /bus/:id`: Chi tiết tuyến xe và danh sách học sinh đang đi trên tuyến
- `GET /bus/student/:studentId`: Tra cứu thông tin xe tuyến, điểm đón và giờ đón của một học sinh
- `POST, PATCH, DELETE /bus`: Quản lý tuyến xe
- `POST /bus/:id/register`: Đăng ký học sinh đi xe tuyến
- `DELETE /bus/:id/students/:studentId`: Hủy đăng ký xe tuyến

---

### 2.18. Hòm Thư Góp Ý & Phản Hồi (`/feedback` & `/admin/feedback`) — Tích Hợp Clone-MYLTV
- `GET /feedback`: Danh sách ý kiến góp ý của phụ huynh và học sinh (phân loại theo `GENERAL`, `ACADEMIC`, `CANTEEN`, `BUS`, `TUITION`, `FACILITY`)
- `POST /feedback`: Gửi ý kiến phản ánh / đóng góp ý kiến
- `PATCH /feedback/:id`: BGH phản hồi ý kiến và cập nhật trạng thái (`PENDING`, `IN_REVIEW`, `RESOLVED`)
- `DELETE /feedback/:id`: Xóa ý kiến

---

### 2.19. Hồ Sơ Học Sinh Đa Chiều (`/students/:id/context`) — Tích Hợp Clone-MYLTV Multi-tab
- `GET /students/:id/context`: Endpoint tổng hợp dữ liệu 5 phân hệ theo mô hình Tab của MYLTV Clone:
  1. **Profile**: Thông tin cá nhân, GVCN, phụ huynh, liên hệ
  2. **Tuition**: Thống kê tài chính học phí, công nợ, các khoản thu đã nộp
  3. **Attendance**: Chuyên cần, số buổi điểm danh, đơn xin nghỉ phép
  4. **Grades**: Điểm trung bình, bảng điểm các môn
  5. **Bus & Canteen**: Trạng thái đăng ký xe tuyến, bán trú
