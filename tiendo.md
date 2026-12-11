# Tiến độ phát triển — AI Automation

Cập nhật mới nhất: 2026-12-11

## 1. Tiến độ các hạng mục gần đây

### Admin dashboard — giao diện mô phỏng
- Thêm trang `/admin` với 5 module: **User Management**, **Role & Permission Management**, **System Configuration**, **System Monitoring**, **Security Management**.
- Tài khoản đăng nhập có role `admin` thấy liên kết Admin; frontend giới hạn trang dashboard theo role.
- Bổ sung cột `users.role` (mặc định `user`) và script `backend/src/scripts/seedAdmin.ts` tạo `admin@gmail.com`; mật khẩu được truyền qua `ADMIN_BOOTSTRAP_PASSWORD` và lưu dưới dạng bcrypt hash.
- **Tình trạng:** dashboard hiện là mockup, các module chưa thực hiện thao tác quản trị với dữ liệu thật. Backend chưa có middleware phân quyền admin cho API.

### Liên kết người dùng với workflow
- Thêm `workflows.user_id` có kiểu dữ liệu khớp `users.id` và khóa ngoại tham chiếu `users(id)`.
- Khi tạo workflow, backend gán `user_id` từ `userId` trong JWT; query danh sách chỉ trả workflow của người đang đăng nhập.
- **Tồn đọng:** workflow cũ chưa được gán chủ sở hữu; các API đọc/chạy/sửa workflow theo ID và thao tác node chưa được rà soát để kiểm tra quyền sở hữu nhất quán.

### Menu tài khoản
- Thay nút **Sign out** trên header bằng avatar tròn; bấm hoặc rê chuột mở menu tên/email và nút **Đăng xuất**.
- Chưa có ảnh đại diện lưu trong hồ sơ nên hiện dùng chữ cái đầu tên/email.

### Giao diện sáng/tối
- Thêm React Context quản lý ba chế độ **Light / Dark / System**; lưu lựa chọn trong `localStorage`.
- Chế độ System dùng `matchMedia` và tự cập nhật khi giao diện hệ điều hành thay đổi.
- Khai báo CSS Variables và áp dụng giao diện tối cho header, trang chủ, đăng nhập, admin và các phần chính của workflow editor.

### Kiểm tra gần nhất
- Backend: `npx tsc --noEmit` pass sau khi thêm role và script seed admin.
- Frontend: `npm run build` pass; `npm run lint` không có lỗi, còn một cảnh báo dependency `workflowId` có sẵn tại `WorkflowCanvas.jsx`.

## 2. Các hạng mục đã hoàn thành trước đó

### Backend — Service gửi Gmail & Node `email`
- Tạo `backend/src/services/gmailService.ts`:
  - Tách `createGmailOAuthClient` và `saveGmailTokens` để dùng chung với router auth.
  - Tự động nạp credentials và cập nhật refresh token khi OAuth2 phát sinh token mới.
  - `sendGmailEmail`: kiểm tra email người nhận (`config.to`, hỗ trợ nhiều email cách nhau dấu phẩy, chặn header injection), mã hóa `Subject` UTF-8 (`=?UTF-8?B?...?=`), hỗ trợ `Body` để trống (lấy toàn bộ output từ node trước) hoặc chèn qua `{{input}}`.
  - Đóng gói nội dung văn bản (`text/plain; charset="UTF-8"`, base64) theo chuẩn RFC 2822 và encode `base64url` để gửi qua `gmail.users.messages.send`.
- Nối `nodeRegistry.email` tại `backend/src/services/nodeRegistry.ts` gọi `sendGmailEmail(input, config, userId)`.
- Dọn code OAuth trùng lặp trong `backend/src/routers/auth.ts`.

### Frontend — Giao diện cấu hình & hiển thị node `email`
- Cập nhật `frontend/src/components/workflow/NodeSidebar.jsx`:
  - Thêm form riêng cho node `email` gồm `Label`, `To`, `Subject`, `Body` và nút **Connect Gmail**.
  - Sửa `triggerautoSave` nhận `nodeToSave` trực tiếp để auto-save không gửi state cũ.
- Cập nhật `frontend/src/components/nodes/CustomNode.jsx`:
  - Hiển thị preview `To` và `Subject` trên node `email` ở canvas.

### Multi-user — Lưu Gmail OAuth token theo `userId` (PostgreSQL)
- Tạo `backend/src/queries/gmailTokenQueries.ts` với bảng `user_gmail_tokens (user_id TEXT PRIMARY KEY, tokens JSONB, updated_at TIMESTAMPTZ)`.
- Cập nhật `backend/src/routers/auth.ts`:
  - Thêm `GET /api/auth/gmail/url` và `GET /api/auth/gmail/status` (bảo vệ bằng `authMiddleware`).
  - Gắn `state` OAuth với `userId` để callback lưu token vào PostgreSQL đúng tài khoản người dùng.
- Truyền `userId` từ JWT xuyên suốt `workflowController.ts` → `engine.ts` → `runnode.ts` → `nodeRegistry.ts` → `sendGmailEmail`.
- Cập nhật `NodeSidebar.jsx` hiển thị trạng thái `Connected` / `Not connected` qua `/api/auth/gmail/status` và mở OAuth qua `/api/auth/gmail/url`.

## 3. Kết quả kiểm tra trước đó
- `backend/`: `tsc --noEmit` pass (exit code 0).
- `frontend/`: `eslint` (trên `NodeSidebar.jsx`, `CustomNode.jsx`) và `npm run build` (`vite build`) pass (exit code 0).
- Đã kiểm thử luồng gửi Gmail thực tế và phân tích luồng `http -> AI -> email`:
  - Xác định node `email` cần có dây nối từ `AI` (`Connections` không rỗng) và để trống `Body` (hoặc dùng `{{input}}`) mới nhận được văn bản do AI tạo.
  - Khi không có dây nối hoặc nối qua `http` (chưa có `config.response`), node `email` nhận giá trị mặc định `"Xin chào AI"` từ `frontend/src/hooks/useRunWorkflow.js`.

## 4. Việc còn tồn đọng / Đề xuất tiếp theo
- Bổ sung kiểm tra quyền sở hữu workflow nhất quán cho các API workflow, node, connection, run và export.
- Triển khai API thật cho các module admin; bổ sung kiểm tra role ở backend thay vì chỉ giới hạn giao diện.
- Cho phép nhập `workflowInput` từ giao diện khi Run thay vì cố định `"Xin chào AI"` trong `frontend/src/hooks/useRunWorkflow.js`.
- Cân nhắc trả thêm `body` trong output của `sendGmailEmail` nếu cần node AI phía sau đọc lại nội dung email đã gửi trong luồng `AI -> Email -> AI -> Email`.
