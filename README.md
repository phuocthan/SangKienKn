# GreenEdu

Web app tiếng Việt giúp học sinh luyện tập, sửa sai và nuôi cây kiến thức. Giáo viên quản lý lớp, chương, câu hỏi và theo dõi tiến độ. Đây là MVP có backend và cơ sở dữ liệu thực, chưa phải hệ thống thi chính thức.

Mở session Codex mới: đọc `AGENTS.md`, [bản bàn giao](docs/session-handoff.md), [tiến độ](docs/project-status.md) và [thiết kế chính](docs/app-design.md). Dùng phần hiện hành trước lịch sử; không làm lại việc đã hoàn tất hoặc báo kết quả test cũ thành mới. Nội dung chữ đề án Word gốc tại [requirements-original.md](docs/requirements-original.md); các khoảng trống ôn/thi đã kiểm tra tại [violations-audit.md](docs/violations-audit.md).

Tài liệu bổ sung hiện hành: [góp ý riêng và phản biện nhóm](docs/feedback-discussion.md), [kiểm tra online X/Y](docs/online-exams.md), [poster học sinh](artifacts/posters/README.md) và [slide GreenEdu có animation](artifacts/presentations/README.md). Chức năng có trong mã không đồng nghĩa đã triển khai Railway; bảng trạng thái và giới hạn kiểm thử nằm trong tài liệu tiến độ/bàn giao.

## Chạy local trên Windows

**Mặc định từ 11/10/2026:** chạy `npm run local`, mở **[http://localhost:5173](http://localhost:5173)** để sửa/test giao diện nhanh; API và database dùng trực tiếp **Railway**. Thao tác ghi dữ liệu sẽ ghi database thật Railway. Xem [hướng dẫn chạy local với Railway](docs/dev-railway.md). Phần bên dưới dành cho bản demo độc lập với database local.

Cài Git và Node.js **24 trở lên** (app sử dụng `node:sqlite`, không cần cài SQLite riêng). Nếu đã có repository trên máy, mở PowerShell trong thư mục `SangKienKn` và cập nhật:

```powershell
git pull origin main
```

Nếu chưa có repository, tải lần đầu bằng:

```powershell
git clone https://github.com/phuocthan/SangKienKn.git
cd SangKienKn
```

Trong thư mục repository, cài thư viện, build và chạy bản demo:

```powershell
npm ci
npm run build
npm run demo
```

Giữ cửa sổ PowerShell đang chạy và mở **http://localhost:3001** trên trình duyệt của cùng máy. Dừng bằng `Ctrl+C`. `npm run demo` đọc cấu hình demo từ `.env.example`; không cần tạo `.env` hay tài khoản hosting. Sau mỗi lần pull bản mới, chạy lại `npm ci` và `npm run build` trước khi khởi động.

Dữ liệu lưu tại `.local/greenedu.sqlite`, không bị mất khi tải lại trang hoặc khởi động lại server. Database này không được đưa lên Git.

### Lỗi `ERR_UNKNOWN_BUILTIN_MODULE: node:sqlite`

Node đang chạy chưa cung cấp module SQLite tích hợp mà app cần. Cài **Node.js 24** từ [trang tải chính thức](https://nodejs.org/en/download), đóng rồi mở lại PowerShell và kiểm tra:

```powershell
node -v
where.exe node
```

`node -v` phải hiện `v24.x.x` hoặc mới hơn. Nếu vẫn hiện bản cũ, `where.exe node` giúp tìm các bản Node trong PATH; cập nhật PATH hoặc chọn Node 24 trong trình quản lý phiên bản đang dùng. Nếu dùng nvm-windows, chạy `nvm install 24` rồi `nvm use 24`.

Sau khi đổi Node, chạy lại `npm ci`, `npm run build`, `npm run demo`. Không cần cài gói npm tên `sqlite` hay xóa database. Các lệnh phát triển, build, khởi động và kiểm thử sẽ kiểm tra Node trước khi chạy và báo phiên bản/đường dẫn Node nếu chưa phù hợp.

## Chạy để phát triển

Chạy **`npm run dev`** để sửa frontend với API/database Railway; hoặc **`npm run local`** để chạy trong nền. Không cần build lại mỗi lượt. Sửa backend cần triển khai Railway riêng để có hiệu lực. Xem [dev-railway.md](docs/dev-railway.md).

Khi cần cả frontend/backend local cho kiểm thử độc lập, dùng `npm run dev:offline` như dưới đây. Để build và chạy bản SQLite local cũ, dùng `npm run deploy`; xem [deploy-local.md](docs/deploy-local.md).

Trên Windows PowerShell:

```powershell
$env:SEED_DEMO = "1"
npm run dev:offline
```

Trên macOS/Linux:

```bash
npm ci
SEED_DEMO=1 npm run dev:offline
```

Trong chế độ offline này, giao diện ở **http://localhost:5173**, API ở cổng **3001**. Vite chuyển các yêu cầu `/api` đến backend local; không chạy đồng thời với frontend dùng Railway trên cùng cổng.

## Tài khoản dùng thử

**Quản trị tài khoản:** Admin tạo giáo viên/học sinh trong giao diện; giáo viên tạo học sinh hoặc thêm tài khoản có sẵn vào lớp. Tạo Admin đầu tiên bằng `npm run create:admin`; xem [hướng dẫn quản lý tài khoản](docs/account-management.md) cho cách nhập thông tin và quy tắc mật khẩu tạm.

Tài khoản mẫu, chỉ dùng cho dữ liệu thử:

| Vai trò   | Email                  | Mật khẩu mẫu |
| --------- | ---------------------- | ------------ |
| Giáo viên | giaovien@greenedu.nk | GreenEdu123! |
| Học sinh  | hocsinh@greenedu.nk  | GreenEdu123! |

Đăng nhập mẫu không tạo tiến độ giả. Lớp Vật lý 10A1 có 3 chương và 9 câu hỏi; học sinh bắt đầu từ 0 phút. Seed chỉ chạy khi bật `SEED_DEMO=1` và database chưa có người dùng, không ghi đè dữ liệu.

## Luồng dùng thử

1. Đăng nhập học sinh → Luyện tập → chọn chương.
2. Trả lời sai → nhận lời nhắc chung → kết thúc phiên → mở Sổ tay sửa sai. Đáp án/lời giải chỉ mở khi trả lời đúng trong mã hiện tại; backend Railway cần phiên bản hỗ trợ, xem trạng thái triển khai.
3. Làm lại đúng trong sổ tay → câu được đánh dấu đã khắc phục và rời danh sách cần sửa.
4. Đăng xuất → đăng nhập giáo viên → xem Tiến độ học tập của lớp.
5. Tạo lớp mới, thêm chương, thêm câu hỏi và tạo học sinh mới. Học sinh phải đổi mật khẩu tạm ở lần đăng nhập đầu tiên.

Các lượt luyện tập được tính riêng với lượt sửa sai; trả lời đúng ở phần luyện tập không tự xóa lỗi sai trong sổ tay.

## Kiểm tra và bản build

```bash
npm test
npm run build
SEED_DEMO=1 npm start
```

`npm start` phục vụ cả API và giao diện đã build ở cổng 3001. `npm test` kiểm thử HTTP với database độc lập, bao gồm phân quyền, làm sai/sửa sai, mật khẩu tạm, thời gian học, cấp cây, lưu trữ và xuất CSV.

Kiểm thử trình duyệt dùng Chromium đã cài sẵn:

```bash
npm run test:e2e
```

Bộ E2E tự tạo database tạm riêng và khởi động ứng dụng ở cổng 3101; không sửa dữ liệu dùng thử. Có thể đặt `CHROMIUM_PATH` nếu Chromium nằm ở đường dẫn khác.

## Tạo dữ liệu riêng

Không bật `SEED_DEMO`; chọn `DATABASE_PATH` mới. Tạo tài khoản giáo viên bằng:

```bash
npm run create:teacher
```

Lệnh đọc `TEACHER_EMAIL`, `TEACHER_NAME`, `TEACHER_PASSWORD` từ biến môi trường do người vận hành cung cấp. Không ghi mật khẩu vào Git, đối số lệnh hoặc tài liệu. Sau đó giáo viên đăng nhập và tạo lớp trong ứng dụng.

Biến cấu hình:

| Biến          | Mặc định               | Ý nghĩa                                                 |
| ------------- | ---------------------- | ------------------------------------------------------- |
| PORT          | 3001                   | Cổng backend                                            |
| DATABASE_PATH | .local/greenedu.sqlite | Vị trí database SQLite                                  |
| SEED_DEMO     | không bật              | `1` để tạo dữ liệu mẫu khi database rỗng                |
| NODE_ENV      | development            | `production` bật cookie Secure; không cho bật seed demo |

`.env.example` là tài liệu cấu hình; app không tự đọc `.env`. Có thể truyền biến qua môi trường hoặc dùng tùy chọn `--env-file` của Node/tsx.

## Quy tắc thời gian và cây

- Mỗi học sinh/chương có tiến độ riêng, giữ nguyên khi đổi chương.
- Cấp riêng lớp → môn → chương: Mầm/Chồi/Cây Non/Đơm Hoa/Kết Trái. Giáo viên đặt m phút/cấp (mặc định60, phạm vi1–1440); cấp2/3/4/5 ở m/2m/3m/4m phút của chương. Không cộng giờ giữa chương để tính cấp. Công cụ cấu hình cần backend mới; xem [student-levels.md](docs/student-levels.md).
- Trang luyện tập gửi heartbeat mỗi 15 giây; thời lượng dựa trên đồng hồ backend.
- Trang ẩn hoặc khoảng kết nối vượt 30 giây không được cộng thời gian.
- Không tương tác 120 giây: nhắc tiếp tục trong 10 giây; sau đó tạm dừng. Backend cũng giới hạn cửa sổ hoạt động 130 giây.
- Chỉ một phiên học hoạt động trên mỗi tài khoản; mở phiên mới làm phiên cũ hết hiệu lực.

Đây là ghi nhận hoạt động, không chứng minh sự tập trung và không chống được thao tác giả hoặc sử dụng thiết bị thứ hai. SQLite và giới hạn đăng nhập trong bộ nhớ phù hợp cho MVP chạy một instance.

## Phạm vi và bước tiếp theo

Đã có: đăng nhập session HttpOnly, mật khẩu scrypt, phân quyền theo lớp, tạo lớp/chương/câu hỏi/học sinh, phân câu hỏi theo tên bài, luyện tập theo bài hoặc chương, cấp lại mật khẩu, luyện tập trắc nghiệm 4 phương án, sổ tay, cây kiến thức, dashboard, CSV UTF-8 mở bằng Excel, giao diện responsive và font phục vụ nội bộ.

Trong mã hiện tại: Khu vườn có rào chứa toàn bộ lớp, mỗi học sinh một cây theo cấp cao nhất của một chương, avatar/tên; frame vinh danh cấp5 riêng. API Railway cũ thiếu members chỉ hiện trạng thái chờ và vinh danh từ trees thật; danh sách đầy đủ cần deploy backend mới. Xếp hạng chăm chỉ dựa trên thời gian/cây và Bác sĩ cây trồng theo số câu hiện đã khắc phục, trong đúng lớp; không tạo thành tích giả hoặc trả email qua API cộng đồng.

Ngân hàng câu hỏi đã có sửa bằng phiên bản mới, ẩn/hiện lại và lịch sử nội dung. Có nhập **Word `.docx` và CSV UTF-8 theo mẫu**, tải mẫu, xem trước/kiểm tra lỗi và xác nhận trước khi lưu; gửi lại khi mạng lỗi không tạo câu trùng. Word nhận các khối câu hỏi văn bản, tối đa 100 câu/5 MB; [file Word mẫu](public/templates/greenedu-cau-hoi-mau.docx) có hai câu minh họa để chỉnh sửa. Sổ tay và lượt làm cũ giữ nguyên đáp án cũ. Xem [hướng dẫn ngân hàng câu hỏi](docs/question-bank.md).

**Hoạt động nhóm** đã có cho giáo viên và học sinh: giao yêu cầu bằng văn bản/Word `.docx`, chia nhóm ngẫu nhiên cân bằng, chọn đại diện, nộp Word/PDF/PowerPoint hoặc link Canva, khóa nộp theo hạn máy chủ và giáo viên gia hạn. Mỗi lần nộp có lịch sử; file lưu trong cùng database, được kiểm tra quyền lớp/nhóm khi tải. Xem [hướng dẫn hoạt động nhóm](docs/group-activities.md).

Đã bổ sung **Ôn tập & kiểm tra**: học kỳ/ma trận/trộn đề, phiên ôn lưu để tiếp tục, vé mốc cây 3/4/5, thi 20 phút theo server, tự lưu/khôi phục/thu bài, Săn điểm và thi chính thức theo lịch lớp, duyệt điểm cây/thi và xuất Excel. Tỷ lệ 70% mặc định tính mọi lượt luyện tập và sửa sai; tự nộp ở lần rời tab thứ 4. Xem [hướng dẫn ôn thi](docs/learning.md) và [kế hoạch triển khai](docs/learning-implementation-plan.md).

Toàn bộ thiết kế giao diện, ảnh nền/logo, màu/font, minh họa/avatar và lịch sử tập trung tại [tài liệu thiết kế](docs/app-design.md).

Chưa có: đổi quà Green Points, phản biện/chấm điểm và thưởng nhóm, AI, tự tách đề Word có bố cục bất kỳ/PDF, nhập `.xlsx`. Không xóa câu hỏi đã có lịch sử; dùng chức năng ẩn.

Trước khi dùng dữ liệu học sinh thật: triển khai HTTPS cùng nguồn, tắt và tách dữ liệu demo, sao lưu database, thiết lập quyền truy cập và chính sách dữ liệu, vận hành tài khoản giáo viên, và đánh giá tải. Thi chính thức cần đặc tả riêng về đề, lưu đáp án, mất mạng, điểm và quy trình xử lý sự cố.

Xem [tiến độ và lộ trình](docs/project-status.md) và [quy tắc MVP](docs/mvp.md) để tiếp tục phát triển. Làm việc trên checkout hiện tại; mỗi cloud task đã được cách ly, không cần tạo worktree.

Thử commit từ máy local (14/12/2026).
