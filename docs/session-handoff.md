# Bàn giao session GreenEdu

## Tính oan "rời tab" khi bấm sang câu — 25/12/2026

Học sinh phản ánh ở Săn thưởng. Đã tái hiện trên Chrome thật: đóng hộp `confirm()` ("Bạn chưa trả lời câu này…", hộp Nộp bài) sinh blur (`hasFocus=false`) rồi focus sau 1 ms, app cộng một lần rời tab. Sửa bằng `src/leave-watch.ts` dùng chung phòng thi và Luyện tập: trang ẩn tính ngay; chỉ mất tiêu điểm phải kéo dài quá 2 giây. Báo cáo nghi vấn bỏ lần rời trong vòng 5 giây trước khi sang câu còn trống (`withoutFalseLeaves`), ghi chú số lần tính nhầm. Dữ liệu gốc và số lần rời tab ở các danh sách khác giữ nguyên. Ba bài Chương II bị tự nộp vì rời tab (11/2: 41 Tuấn đề 1, 38 Thư đề 2; 11/6: 18 Minh đề 1) : người dùng yêu cầu xóa để các em làm lại.

**Cho làm lại**: nút ở danh sách lượt săn thưởng (chỉ bài `reason='tabs'`), API `POST /api/learning/exam-runs/:id/retake`. Xóa lượt, điểm chưa duyệt, câu sai do lượt đó và trả vé; giữ giờ học; bản sao nằm ở bảng mới `voided_exam_runs`. Từ chối nếu điểm thưởng đã duyệt. Học sinh đã xem được đáp án nên nên đổi đề trước. Ngày 25/12/2026 người dùng xác nhận và **đã xóa cả ba bài** trên production bằng API này (đều trả về 200, không còn trong danh sách).

## Báo cáo nghi vấn: loại câu, nhịp làm và thời gian cho phép — 24/12/2026

Theo góp ý người dùng (`server/integrity-report.ts`):

- **Sửa cách tính giờ mỗi câu**: cộng mọi lần lưu của câu (đủ các ý Đúng/Sai, cả sửa lại sau). Trước đây chỉ lấy ý đầu, phần còn lại bị dồn sang câu sau. Áp dụng cả bài cũ vì nhật ký đã có từng lần lưu.
- `quick` theo loại: trắc nghiệm <8 giây, trả lời ngắn <20, Đúng/Sai <30; giảm khi đề ít thời gian (15% phần chia) hoặc cả lớp cũng nhanh (nửa trung vị câu đó). Phần chia giờ: 1/2/3 cho trắc nghiệm/trả lời ngắn/Đúng-Sai.
- `fast`: thêm so với thời gian giáo viên cho (<10% mạnh, <15% vừa, <25% nhẹ và nhanh hơn lớp), từ 8 điểm.
- Mới: `profile` (câu dài đúng nhiều, trắc nghiệm kém, ngược lớp), `flat` (câu dài nhanh hơn trắc nghiệm).
- Chi tiết có bảng theo loại câu. Trên 117 bài thật, <15% giờ và từ 8 điểm có 7 bài; `profile` không báo bài nào. Ngưỡng `quick`/`flat` theo giờ mới **chưa đối chiếu được số liệu thật** vì API cũ không trả từng lần lưu; xem lại sau khi Railway cập nhật.

## Giáo viên nộp sản phẩm thay các nhóm — 24/12/2026

Theo yêu cầu người dùng; quy tắc ở đầu [group-activities.md](group-activities.md). Đã thử: test máy chủ quyền/hạn/gửi lại, e2e `groups` desktop + mobile. Cần backend Railway cập nhật; máy chủ cũ thì nút không hiện.

## Rà lại các yếu tố nghi vấn — 24/12/2026

Người dùng yêu cầu xem xét lại các yếu tố và chỉnh trên app. Mục này **thay** danh sách trọng số ngày 18/12. `server/integrity-report.ts`:
- 4 nhóm, mỗi nhóm có trần điểm: `copy` 6, `ability` 3, `speed` 3, `leave` 3. Vẫn ≥2 "Cần xem", ≥4 "Nghi vấn cao", nên mức cao thường cần hai nhóm khác nhau.
- Bỏ nghi nhầm: đáp án gửi dồn sau mất mạng (cách nhau <1,5 giây) không dùng để tính nhịp; điền dồn chỉ tính khi đúng ≥70%; rời bài mà phần đã làm đúng <50% chỉ ghi chú; rời tab + thoát toàn màn hình chung trần; vượt luyện tập trừ mức tăng trung vị của lớp (≥5 bài); vượt bài trước cần hơn trung vị lớp ≥1 điểm; trung vị thời gian bỏ bài làm dưới 70% số câu.
- Giống bài: xác suất trùng ngẫu nhiên tính từ các bạn còn lại; <0,5% hoặc giống từ hai bạn = 3, <3% = 1; gộp một dấu hiệu. Cùng trình duyệt = 2 (từ 3 bạn khác = 1, máy chung).
- Mới: `lookup` (rời bài, quay lại trong 90 giây đúng ngay câu kế, ≥2 lần; không tính với em vốn đúng >70% trừ khi là câu khó) = 2; `hardquick` (≥3 câu khó, mỗi câu <10 giây) = 2; `late` (làm sau ≥5 bạn nộp, <60% trung vị, ≥8 điểm) = 1.
- App: dấu hiệu ghi "nhẹ/vừa/mạnh", cột Mức nêu nhóm; Chi tiết có "Cân nhắc và kiểm chứng" (lý do vô tình + cách kiểm tra).
- **Hiệu chỉnh bằng dữ liệu thật** (đọc 383 bài đã nộp của hai lớp trên Railway, không ghi): (1) Thi thử làm lại sau khi xem đáp án chỉ ghi chú `retake`; bỏ trống lần đầu (<30%) rồi làm lại ≥8 điểm là `peek` (1, hoặc 2 nếu <60% trung vị); (2) số liệu lớp (trung vị, câu khó, điểm, mức tăng) chỉ lấy lần đầu và bài trả lời ≥70% (`counted`); (3) trung bình bài trước bỏ bài trả lời <70%; (4) hộp `confirm()` khi nộp làm trình duyệt thoát toàn màn hình: client dùng `confirmInExam`, server bỏ lượt rời trong 15 giây trước khi nộp; (5) rời tab và thoát toàn màn hình cách nhau <5 giây gộp thành một lần; (6) `burst` cần dừng ≥2 phút, ≥4 lần nhịp của em và cả bài đúng ≥70%; (7) làm <30% số câu hoặc đúng <50% thì rời bài chỉ ghi chú.
- Cần backend Railway cập nhật mới có hiệu lực.

## Báo cáo nghi vấn Săn thưởng: chọn từng đề — 24/12/2026

Người dùng chỉ thấy Đề 1 và không có chỗ chọn Đề 2, 3; cột Dấu hiệu bị khuất vì bảng tràn ngang. Sửa ở `src/ExamIntegrity.tsx` (prop `huntSlots`), `src/Learning.tsx`, `src/studio.css`; API và cách tính điểm không đổi. Ba nút Đề 1/2/3 kèm số bài nộp, số nghi vấn, hoặc "Chưa có bài nộp"/"Chưa tải đề"; số liệu và trung vị theo đề đang chọn. Đề nhận ra từ đuôi tên "· Đề N"; lượt cũ không có số nằm ở "Đề cũ". Cột Dấu hiệu đứng sau Mức; điện thoại hiện dạng thẻ. Đã thử: e2e exam-integrity 4/4 desktop, hunt-workspace desktop + mobile, `npm test`, tsc, build.

Mốc so sánh cố định (cùng ngày, người dùng đồng ý): `firstAttemptPractice` và `studentHistory` chỉ lấy luyện tập, bài khác có **trước lúc bắt đầu lượt làm** (`started_at`), áp dụng cả Săn thưởng, Kiểm tra online và Thi thử; học thêm về sau không làm mất dấu hiệu. Các dấu hiệu so với cả lớp (trung vị thời gian, câu khó/dễ, giống bài bạn) vẫn thay đổi khi có thêm bạn nộp cùng đề. Cần backend Railway cập nhật mới có hiệu lực.

## Phóng lớn chữ và menu trái — 23/12/2026

Theo phản hồi người dùng (chữ quá nhỏ, menu trái nhỏ), làm lại thang chữ và tỉ lệ khối trong `src/studio.css`; không đổi chức năng, API hay dữ liệu. Quy chuẩn đầu [app-design.md](app-design.md). Test `class-honors` và `workspace-density` cập nhật theo cỡ mới. Màu khối, danh sách học sinh một dòng và hàng nút ngang tab cũng nằm trong đợt này. Kiểm thử 23/12/2026: `npm test` 246/246, `tsc` và build đạt. Toàn bộ e2e desktop + mobile đã chạy, nhưng lúc đó máy mất mạng (`navigator.onLine` = false) nên nhiều ca đồng bộ hỏng; mọi file có ca hỏng đã chạy lại khi có mạng và đạt. Lỗi thật duy nhất tìm thấy là nhãn tab hai dòng ở điện thoại, đã sửa bằng `line-height: 1.25`. Lưu ý: `question-formatting` hỏng khi chạy sau các file khác trên cùng database (ô có nhiều dòng thời gian, bảng không có dấu "; " như CSV), chạy riêng thì đạt; ca săn thưởng mobile trong `learning` hỏng một lần khi chạy chung, chạy riêng đạt.

## Cập nhật test Playwright cũ theo giao diện hiện hành — 23/12/2026

Các ca E2E lỗi liệt kê ở mục 22/12 bên dưới đều do test mô tả giao diện cũ, không phải lỗi ứng dụng; chỉ sửa `e2e/`, không đổi mã ứng dụng.

- **Giờ học bằng 0** (`student-activity:4`, `online-exam-groups:54`): đúng quy tắc 08/12 — giờ Luyện tập chỉ cộng trong 5 phút sau câu trả lời cùng chương. Test nay nộp một câu trả lời trước khi kiểm tra `creditedSeconds` > 0. `online-exam-groups:54` có thể tự đạt khi chạy sau ca khác vừa trả lời câu cùng chương, nên trước đây lúc đạt lúc lỗi.
- **Focus bàn phím** (`review-library:219`): phím mũi tên đúng; nay sang tab **Thi thử** trước rồi mới tới Săn thưởng.
- **Tab và menu** (`teacher-menu`, `review-library:68`, `chapter-management:4`, `workspace-density:48`, `warm-journey:5`): Ôn tập có bốn tab; Quản lý lớp là mục menu riêng với ba tab; menu có 5 mục; học sinh vào Kiểm tra online từ mục Kiểm tra.
- **Nội dung và kích thước**: điểm "10,0"; bỏ nhãn chào ở trang đăng nhập; hình khu vườn trên điện thoại 150px; tiêu đề khu vực 19px, font Plus Jakarta Sans; viền thẻ `#dfe7e2`, viền nút phụ `#c5d3ca`; danh sách bài ôn chỉ hiện tiêu đề (bỏ số câu từ 5b0b25a); thẻ chương nằm ở Luyện tập, không còn ở Khu vườn của tôi; thẻ bài kiểm tra có thêm dòng "Cộng giờ".
- **Dữ liệu gửi đi** (`online-management:115`): đề tải lên không gắn chương từ 14/12.
- **CSV thống kê** (`study-statistics:76`): tiêu đề cột cuối trong CSV ghi rõ hơn bảng trên màn hình (thêm "(Ôn tập, Thi thử, Săn thưởng, Kiểm tra online)"); số liệu trùng khớp. Test chấp nhận khác biệt này.
- `student-activity` dùng `baseURL` của Playwright thay cổng 3101 ghi cứng, để chạy song song trên cổng khác.

Kiểm thử: build Vite hiện hành, database E2E riêng (cổng 3111/3112, không chạy trên Railway). Mọi ca trong danh sách đạt trên cả desktop và mobile. Không chạy lại toàn bộ 160 ca, vì chỉ sửa test.

## Thiết kế lại bố cục, tỉ lệ, màu toàn ứng dụng — 22/12/2026

Theo yêu cầu người dùng, chỉnh bố cục, tỉ lệ khối/chữ và màu ở cả giáo viên và học sinh. Quy chuẩn ở đầu [app-design.md](app-design.md); mã ở `src/studio.css` (nạp cuối), cùng thay đổi nhỏ trong `TeacherHome` (App.tsx) và `GroupActivities.tsx`. Không đổi API, dữ liệu hay quy tắc nghiệp vụ. Kiểm thử: `npm test` 246/246, tsc, build. E2E đủ 160 ca trên cả desktop và mobile: các ca còn lỗi đều là test cũ, đã đối chiếu với bản build trước khi đổi giao diện hoặc do test đòi nội dung cũ (ví dụ "10.0" trong khi ứng dụng hiện "10,0"): chapter-management:4, garden-week, learning:342, login-layout:3, online-exam-groups:54, online-management:115, question-formatting:6, question-types:38, redesign:14, review-library:68 và :219, student-activity:4, study-statistics:76, teacher-menu, warm-journey:5, workspace-density:48. Các test này cần cập nhật riêng. Chưa kiểm tra bằng dữ liệu Railway.

## Thời gian làm bài ở Săn thưởng, Kiểm tra online, Thi thử — 22/12/2026

Mục "Lượt thi & kết quả" (giáo viên) ghi thêm "Làm trong X phút YY giây" ở mỗi bài đã nộp. API `/api/classrooms/:id/learning` trả `runs[].elapsedMs` = lúc nộp − lúc bắt đầu, tối đa tới hạn nộp; bài đang làm là null. Có cho cả bài cũ vì dùng giờ đã lưu. Kiểm tra online: "Học sinh tham gia & bài nộp" (`OnlineExamGroups`) hiện cùng dạng, API `/api/learning/exams/:id/runs` trả `elapsedMs`. Thi thử: bảng Kết quả có cột "Thời gian làm" (tính từ `startedAt`/`submittedAt` có sẵn), modal rộng 1100px để đủ cột. Chỉ giáo viên thấy. Kiểm thử: `npm test` 246/246, tsc, vite build, e2e exam-integrity, hunt-workspace, online-exams đạt (8/8). Cần backend Railway mới để hiện.

## Đã gỡ: Xóa tài khoản / Sửa tên, tài khoản học sinh — 21/12/2026

Hai nút tạm thời trong danh sách học sinh (commit 66e1b87, 275b476) đã được dùng trên Railway để đổi 116.35dau → 35 Vy · 116.35vy@greenedu.nk (lớp 11/6). Theo yêu cầu người dùng khi tài khoản đã ổn định, đã hoàn tác cả hai commit: không còn API `/students/:id/delete`, `/students/:id/profile`, `server/student-deletion.ts` và test liên quan. Muốn dùng lại thì revert commit hoàn tác này.

## Xóa hết câu đã tải — 18/12/2026

Khung tải đề dùng chung (`src/ExamUpload.tsx`: Săn thưởng, Kiểm tra online, Thi thử, Bài ôn) có nút **Xóa hết câu đã chọn** (hỏi xác nhận) cạnh dòng “N câu đã chọn / tối đa 100”, thay việc bỏ từng câu. Chỉ xóa câu trong form chưa lưu, không đụng đề đã lưu. E2E `e2e/upload-clear-all.spec.ts`.

## Báo cáo nghi vấn sâu hơn và chống gian lận cho Săn thưởng — 18/12/2026

Yêu cầu: báo cáo cũ gắn "Cần xem" cho gần như mọi bài chỉ vì rời tab 1 lần; người dùng muốn phân tích kỹ hơn để giáo viên cân nhắc và áp dụng toàn bộ tùy chọn chống gian lận cho Săn thưởng.

**Phân tích mới** (`server/integrity-report.ts`, dùng chung Thi thử, Kiểm tra online, Săn thưởng). Mỗi dấu hiệu có điểm; tổng ≥2 là "Cần xem", ≥4 là "Nghi vấn cao"; điểm 0 chỉ là ghi chú:
- Giống bài bạn (3): ≥4 câu sai chọn y hệt nhau, ≥70% số câu sai, và vượt mức trùng ngẫu nhiên ≥2 (ước theo phân bố đáp án sai của lớp).
- Cùng trình duyệt với tài khoản khác (3), dùng mã thiết bị ngẫu nhiên lưu ở localStorage; cùng IP + loại máy chỉ ghi chú (0), bỏ qua khi >2 bạn (mạng trường).
- Làm nhanh <40% trung vị lớp mà ≥8 điểm (2; <25% là 3); cần ≥3 bài nộp.
- Đúng vượt luyện tập ≥30 điểm %: luyện tập tính **lần đầu làm mỗi câu** (2).
- Điểm vượt trung bình các bài khác trong lớp ≥3 (cần ≥2 bài, 2).
- Đúng ≥70% câu khó (lớp <40% đúng) nhưng sai ≥30% câu dễ (≥75% đúng), mỗi nhóm ≥3 câu và mỗi câu ≥5 bài (2).
- Nhịp: ~<6 giây/câu mà đúng ≥70% (2); nhịp đều CV<0,3 (1); dừng ≥90 giây rồi điền ≥5 câu trong 30 giây (2).
- Rời tab/thoát toàn màn hình 1 lần: ghi chú (0) — trừ khi bị tự nộp do tab (1); 2 lần = 1; ≥3 lần = 2.
- Mỗi dòng có "Chi tiết": thiết bị, TB bài trước, luyện tập lần đầu, bảng từng câu (đúng/sai, % lớp đúng, giây), và "Gợi ý hỏi lại" 3 câu em đúng mà lớp ít đúng. Có mục "Cách tính mức nghi vấn". Bài cũ không có giờ từng câu thì báo rõ.

**Ghi thiết bị**: bảng `run_clients` (IP, user-agent, device_id) ghi khi bắt đầu Thi thử/Kiểm tra online/Săn thưởng; client gửi `deviceId` (`src/device-id.ts`). Bài trước bản này không có dữ liệu thiết bị.

**Săn thưởng**: form Mở săn thưởng có khung "Hạn chế gian lận" (đảo đáp án, rút câu theo phần — giới hạn theo đề nhỏ nhất, từng câu, toàn màn hình; lưu `exam_integrity` kind `hunt`, exam_id = chương). Lượt săn rút câu theo cài đặt; `hunt_run_papers` ghi dấu vân tay của cả đề để rút một phần vẫn tính "đã làm đề này". Sự kiện trả lời giờ ghi cả cho Săn thưởng. Nút "Báo cáo nghi vấn" mỗi chương (GET `/api/chapters/:id/hunt-integrity-report`, so sánh theo từng đề).

Kiểm thử session này: `npm test` 246/246; tsc, vite build OK; e2e exam-integrity 4/4, hunt-workspace, online-exams, online-created-popup, reward-rules đạt (desktop). Cần deploy backend Railway để có hiệu lực.

## Rút câu theo từng phần — 18/12/2026 (bổ sung)

Người dùng yêu cầu thay "Mỗi em một đề: rút N câu" bằng rút riêng từng phần. Ví dụ Phần I nhiều phương án rút 10 trong 20 câu, Phần II đúng/sai rút 2 trong 4, Phần III trả lời ngắn rút 5 trong 10.

- `ExamIntegrity.drawCounts` lưu số câu rút theo loại câu (`multiple-choice`, `true-false`, `short-answer`). Phần không ghi số thì giữ đủ.
- `drawCount` (rút trên toàn đề) chỉ còn để đọc bài đã tạo sáng 18/12.
- `drawPlanError` báo khi rút nhiều hơn số câu có trong phần. `drawnCount` tính số câu mỗi em, dùng cho số câu hiển thị ở danh sách Thi thử.
- Chỉ áp dụng cho đề tải từ file. Đề lấy từ ngân hàng gửi `drawCounts: null`.
- Khi bật, form điền sẵn một nửa số câu của mỗi phần (làm tròn lên).
- Sửa bố cục khung "Hạn chế gian lận": quy tắc chung `form label` dạng cột làm các ô chọn bị xếp dọc ở giữa; nay mỗi ô chọn nằm trên một dòng.
- Kiểm thử: backend 243/243; `e2e/exam-integrity.spec.ts` 3/3 trên desktop, có form tải CSV 3 phần.

## Hạn chế gian lận Thi thử và Kiểm tra online — 18/12/2026

Người dùng chốt: Kiểm tra online không lấy điểm chính thức (không kiểm soát 100% điện thoại chụp màn hình rồi hỏi AI), nhưng muốn học sinh trung thực. Đã thêm cho cả **Thi thử** và **Kiểm tra online**:

- **Tùy chọn khi tạo đề** (`IntegrityFields` trong `src/ExamIntegrity.tsx`; bài mới mặc định bật đảo đáp án và toàn màn hình):
  - Đảo thứ tự A–D cho từng học sinh. Không đảo câu đúng/sai, trả lời ngắn, hoặc câu có phương án kiểu “Cả A và B”, “Tất cả đều đúng” (`canShuffleChoices`).
  - Mỗi em một đề: rút ngẫu nhiên N câu từ đề (`drawCount`).
  - Làm từng câu, không quay lại câu trước.
  - Yêu cầu toàn màn hình.
- **Luôn bật:** tên và tài khoản (email) học sinh hiện mờ lặp lại trên câu hỏi.
- **Lưu trữ** (bảng bổ sung, không khóa ngoại, `server/exam-integrity.ts`):
  - `exam_integrity`: tùy chọn của bài, kind `mock` hoặc `online`.
  - `run_integrity`: thứ tự đáp án, chế độ từng câu, vị trí, toàn màn hình của mỗi lượt.
  - `run_integrity_events`: giờ trả lời của Kiểm tra online, chuyển câu, thoát toàn màn hình.
- **Đảo đáp án chỉ ở lúc hiển thị.** Lượt thi vẫn lưu đáp án theo thứ tự gốc, nên chấm điểm, Excel, lời giải “Chọn B” và sổ tay không đổi. Học sinh thấy thứ tự đảo khi đang làm (`studentPaper`), thấy thứ tự gốc sau khi nộp.
- **Làm từng câu:**
  - Server chỉ nhận đáp án của câu hiện tại và ẩn chữ các câu chưa tới.
  - `POST /api/mock-exam-runs/:id/advance` và `/api/learning/exam-runs/:id/advance` nhận `{from}`; gửi lại cùng `from` không nhảy thêm câu.
  - `.../fullscreen` ghi một lần thoát toàn màn hình.
  - Trên máy không hỗ trợ toàn màn hình (Safari iPhone) thì không chặn.
- **Báo cáo nghi vấn cho giáo viên** (`analyzeIntegrity`):
  - Thi thử: nút "Báo cáo nghi vấn" trong cửa sổ Kết quả.
  - Kiểm tra online: nút cùng tên ở thẻ bài, sau khi đã bắt đầu.
  - API: `GET /api/mock-exams/:id/integrity-report` và `/api/learning/exams/:id/integrity-report`.
  - Dấu hiệu:
    - làm nhanh dưới 40% trung vị của lớp mà đạt ≥ 8 điểm;
    - đúng nhiều hơn tỉ lệ đúng luyện tập ≥ 35 điểm %, khi đã luyện ≥ 20 câu;
    - dưới 6 giây/câu mà đúng ≥ 70%;
    - nhịp trả lời đều (CV < 0,3);
    - dừng ≥ 90 giây rồi điền ≥ 5 câu trong 30 giây;
    - rời tab;
    - thoát toàn màn hình.
  - Mức "Nghi vấn cao" khi tổng trọng số ≥ 3. Báo cáo ghi rõ đây là gợi ý để hỏi lại, không phải kết luận.
  - Thi thử cũ có dữ liệu giờ trả lời (`mock_exam_answer_events`) nên phân tích được cả bài cũ. Kiểm tra online chỉ có giờ trả lời từ bản này.
- **Bài đã tạo trước bản này** không có tùy chọn và giữ cách làm cũ; chữ mờ và báo cáo vẫn áp dụng. Không thêm cho Săn thưởng.
- **Sửa thêm:**
  - Xóa bài Thi thử nay xóa `mock_exam_answer_events` trước. Trước đây lỗi khóa ngoại khi lượt thi đã có câu trả lời.
  - Thống kê: mỗi mục thời gian làm bài hiện số phút trước để không bị cắt (trường hợp HS 32 Quý).
- **Kiểm thử:**
  - `server/exam-integrity.test.ts`: 5 test, có luồng API đầy đủ của cả hai loại bài. Backend 243/243.
  - `e2e/exam-integrity.spec.ts`: desktop 2/2. Kiểm tra cửa chặn toàn màn hình, chữ mờ, không nhảy câu, nộp bài, báo cáo.
  - Đã chạy thêm các e2e online, Thi thử và Ôn tập. Bốn test lỗi cũng lỗi trên giao diện trước thay đổi, nên là lỗi có sẵn, chưa sửa:
    - `online-exam-groups.spec.ts:54`: heartbeat `creditedSeconds` bằng 0;
    - `online-management.spec.ts:115`: `chapterIds` rỗng do tải đề không chương;
    - `review-library.spec.ts:68` và `review-library.spec.ts:219`.
- **Chưa thử trên Railway:** giao diện local ghi vào dữ liệu thật, còn các API mới chỉ có sau khi Railway deploy.

## Bài ôn: tải file không chọn chương, chọn chương nhận giờ — 15/12/2026

- Form Tạo bài ôn bỏ ô "Chương cho file tải lên" (`ExamUpload chapterless`) và thêm "Cộng thời gian ôn vào chương" (mặc định chương đầu) cho cả nguồn file lẫn ngân hàng.
- Bảng mới (bổ sung, không sửa bảng cũ): `review_blueprint_credit`, `review_session_credit`, `study_session_reviews`, `review_study_credit`.
- Câu tải lên không chương được lưu vào chương nhận giờ. Phiên ôn có chương nhận giờ mở phiên học ở chương đó (`Practice` gửi `reviewId`). Câu trả lời ôn được tính cho chương đó trong `answerBackedEnd`.
- Bài ôn cũ không có chương nhận giờ vẫn cộng theo chương của từng câu.
- Thống kê theo khoảng ngày thêm mục "Ôn tập · tên bài: thời gian → chương" (theo `review_study_credit.updated_at`).
- Test mới `server/review-credit.test.ts`. Bỏ bước chọn chương cũ trong `e2e/online-management.spec.ts` (form Kiểm tra online đã bỏ ô này từ trước).

## Giờ làm bài Săn thưởng/Kiểm tra online trong thống kê — 15/12/2026

- Hai luồng đã cộng giờ từ trước qua `creditExamTime` (`server/exam-study-credit.ts`): vào `progress` (giờ nuôi cây) và `study_daily_time` (thống kê). Săn thưởng cộng vào chương của đề; Kiểm tra online cộng vào `progress_chapter_id`.
- Quy tắc mới (người dùng chốt): Săn thưởng/Kiểm tra online bị tự nộp vì rời tab vẫn cộng thời gian đã làm; bị đóng vì bỏ máy quá ngưỡng (idle) không cộng. Sửa trong `creditExamTime`; test `server/learning.test.ts` (mode tabs nay có credit 60000 ms).
- Form Kiểm tra online nay mặc định chọn chương đầu (trước là "Không cộng", nên nhiều bài không được cộng giờ); vẫn chọn được "Không cộng". Bài đã tạo không tự đổi.
- Thẻ chương Săn thưởng hiện "Thời gian làm bài cộng giờ vào: <chương>".
- `studyRangeReport` trả thêm `examTime` (Thi thử, Săn thưởng, Kiểm tra online: tên bài, giây, chương nhận giờ, ngày nộp); bảng thống kê và CSV có cột "Thời gian làm bài đã cộng". Test trong `server/study-history.test.ts`. Backend 237/237, build đạt.

## Học sinh: tách tab Ôn tập/Kiểm tra — 15/12/2026

Mục Ôn tập của học sinh chỉ còn Ôn tập, Thi thử; mục Kiểm tra gồm Kiểm tra online, Săn thưởng. Giáo viên giữ 4 tab trong Ôn tập. "Điểm cộng" trên giao diện đổi thành "Điểm thưởng".

## Sửa cấp cây trong Vườn lớp theo chương — 14/12/2026

Lỗi người dùng báo (HS 24 Nhi lớp 11/2, Chương II 2 giờ 54 phút nhưng hiện Mầm): khi Vườn lớp lọc theo chương, `ClassCommunity` lấy cấp từ `honorees` của `/chapter-honors`, mà `rankClassHonors` chỉ giữ top 10; HS ngoài top 10 rơi về `?? 1` (Mầm). Endpoint giờ trả thêm `levels` (cấp trong chương của mọi thành viên, theo phút/cấp của lớp) và client dùng `levels`. Test bổ sung trong `server/honors-privacy.test.ts` (11 HS vượt top 10, HS 10440 s → cấp 3). Backend 237/237, build đạt.

## Nhận diện đáp án số trả lời ngắn — 14/12/2026

Bộ nhận diện chung trong `shared/question-types.ts` (dùng ở mọi nơi chấm: luyện tập, săn thưởng, kiểm tra online, thi thử, sổ tay sửa sai, và khi lưu đáp án của GV):
- `canonicalAnswerChars`: chữ số/dấu toàn độ rộng (bộ gõ) → thường; các dấu trừ/gạch (−, –, —, ‐) → "-"; dấu giống dấu phẩy (‚ U+201A…) → ","; khoảng trắng đặc biệt → khoảng trắng.
- `canonicalShortNumber`: bỏ mọi khoảng trắng và một dấu chấm câu cuối; số = dấu ± + chữ số + **một** dấu thập phân (phẩy hoặc chấm); quy về dạng chuẩn (0,350 → 0.35; -0 → 0; 012 → 12). Không phải số thuần → null.
- `normalizeShortAnswer` dùng số chuẩn nếu có; nếu là chữ/đơn vị thì đổi phẩy giữa hai chữ số thành chấm. Nhánh đơn vị trong `answerCorrect` cũng chấp nhận khoảng trắng quanh dấu và dấu chấm cuối.
Test `server/decimal-answers.test.ts` duyệt **mọi** số ≤ 4 ký tự (có dấu trừ, một dấu thập phân) theo cả bốn cặp phẩy/chấm của GV–HS, cộng các biến thể bộ gõ; backend 237/237. Không quét được đáp án thật trên Railway (database local không có câu trả lời ngắn).

## Tải đề không cần chọn chương (Thi thử, Kiểm tra online) — 14/12/2026

Theo yêu cầu, ô **Chương cho file tải lên** bị bỏ khi tải đề ở Thi thử và Kiểm tra online (`ExamUpload` prop `chapterless`; Ôn tập và Săn thưởng giữ ô chương). Câu gửi lên với `chapterId: ""`.
- Thi thử: câu không có chương (tên chương trống). Ô "Cộng thời gian làm bài vào chương" bỏ lựa chọn "Theo chương của từng câu", mặc định chương đầu của lớp; vẫn có "Không cộng".
- Kiểm tra online: bảng `questions` bắt buộc có chương, nên server lưu câu dưới chương nhận giờ (`progressChapterId`), nếu không có thì chương đầu theo thứ tự hiển thị; snapshot đánh dấu `chapterless: true`, tên chương trống, khi bắt đầu bài **không** bật `chapter_exam_access` của chương đó, form sửa trả lại `chapterId: ""`. Câu sai vẫn vào sổ tay sửa sai dưới chương lưu trữ đó.
- Bài cũ có chương giữ nguyên. Phòng thi/kết quả chỉ hiện tên chương khi có.
QA: tsc, build; backend 232/232 (test mới trong `server/exam-scoring.test.ts`).

Sửa sau phản hồi (14/12/2026, ảnh lỗi "Thiếu nội dung: Bài học" và "A, B, C, D"): khi tải không chương, `parseWordFile`/`parseQuestionCsv` nhận `{ requireLesson: false }` nên câu thiếu "Bài học" lấy "Bài luyện tập chung". Bộ đọc Word giờ tự nhận loại câu khi không có nhãn "Loại câu hỏi": không có A–D mà có đáp án → trả lời ngắn; 2–4 ý kèm đáp án Đ/S đủ số ý → đúng/sai; còn lại trắc nghiệm (áp dụng cho mọi nơi tải Word). Test `server/word-chapterless.test.ts`; backend 234/234.

## Thi thử chọn chương nhận giờ học — 14/12/2026

Người dùng muốn Thi thử cũng "cộng thời gian làm bài vào chương chọn" như Kiểm tra online. Form Tạo bài thi thử thêm ô **Cộng thời gian làm bài vào chương**: *Theo chương của từng câu* (mặc định, như bản 5643b8c), một chương của lớp, hoặc *Không cộng*. Lưu `mock_exams.time_credit` ('questions' | 'none' | id chương; NULL của bài cũ = theo từng câu). Lượng giờ vẫn tính theo câu trả lời (tối đa 5 phút mỗi lần) vì Thi thử không có theo dõi rời tab/không tương tác. Danh sách giáo viên hiện cách cộng giờ của từng bài. Kiểm tra online giữ nguyên: đã có điểm theo loại câu và ô chọn chương (cộng trọn thời gian làm bài hợp lệ như trước). QA: tsc, build; backend 231/231.

## Thi thử cộng giờ học như Luyện tập — 14/12/2026

Theo yêu cầu, thời gian làm Thi thử được cộng vào giờ học (cấp cây, thống kê ngày/tuần) theo quy tắc chống treo máy của Luyện tập (08/12): mỗi lần đổi đáp án ghi `mock_exam_answer_events`; khi nộp (tự nộp/hết giờ), mỗi câu trả lời được cộng khoảng thời gian từ lần trả lời trước (hoặc lúc bắt đầu) nhưng tối đa 5 phút, cộng thêm tối đa 5 phút sau câu cuối (không quá giờ nộp/hạn). Thời gian thuộc chương của câu vừa trả lời; ghi `progress` và `study_daily_time`, biên nhận `mock_exam_study_credit` (run, chương) để không cộng lặp. Lượt không trả lời câu nào không được cộng. Mã `creditMockExamTime` trong `server/mock-exams.ts`; test trong `server/mock-exams.test.ts`.

Sự cố: commit `33486ba` (điểm theo loại câu) deploy Railway **thất bại** vì lỗi kiểu trong `server/exam-scoring.test.ts` (Railway chạy `tsc` khi build; lần đó tôi chỉ chạy `vite build`). Đã sửa ở `a24643b`. Bài học: chạy `npx tsc --noEmit` sau khi thêm test, trước khi push.

## Điểm theo loại câu cho Thi thử và Kiểm tra online — 14/12/2026

Form tạo Thi thử và form tạo/sửa Kiểm tra online có khối **Tính điểm theo loại câu**: điểm mỗi câu TN nhiều phương án / TN đúng/sai / TN trả lời ngắn (0–10, tối đa 2 chữ số thập phân; mặc định 0,25 · 1 · 0,25 theo cấu trúc đề Bộ GD 2025), nút "Dùng mặc định", tổng điểm tối đa theo đề đã tải (nguồn ngân hàng: tính khi chốt đề). Người dùng chốt: **câu đúng/sai chấm theo số ý đúng** (sai 0 ý 100%, sai 1 ý 50%, sai 2 ý 25%, sai 3 ý 10%, sai hết 0) và **điểm bài quy về thang 10** (điểm đạt/tổng tối đa × 10, làm tròn 2 chữ số), hiện kèm điểm thô "đạt x/y". Mốc Top 10 ≥ 8 và Excel vẫn dùng điểm thang 10.

Mã: `shared/exam-scoring.ts` (parse/chấm), `src/ExamPoints.tsx` + `src/exam-points.css`; Thi thử lưu `mock_exams.points`, `mock_exam_runs.points/points_earned/points_max`; online lưu `online_exam_sessions.points`, `exam_runs.points_earned/points_max` (migration bổ sung, cột mới cho phép NULL). Bài cũ `points` NULL giữ cách chấm cũ (mỗi câu bằng nhau, đúng/sai phải đúng đủ ý); săn thưởng không đổi. Kết quả hiện điểm thô tổng và từng câu (Thi thử: nhãn "Đúng một phần"; online: sau khi công bố). Điểm hiển thị tới 2 chữ số thập phân.

QA: tsc, build đạt; backend 229/229 (thêm `server/exam-scoring.test.ts`: chấm từng phần, quy thang 10, API Thi thử và online có điểm). Chưa xem giao diện mới trên trình duyệt vì local dùng Railway, backend Railway chưa có phần này.

## Tab Thi thử trong Ôn tập — 14/12/2026

Theo yêu cầu: khu Ôn tập có thêm tab **Thi thử** (thứ tự Ôn tập · Thi thử · Săn thưởng · Kiểm tra online). Giáo viên **Tạo bài thi thử**: tên, thời gian 1–180 phút (mặc định 45), tải đề Word/CSV bằng `ExamUpload` như Kiểm tra online (1–100 câu); xem kết quả từng học sinh/mở bài đã làm, Mở/Đóng bài, Xóa (xóa cả lượt làm, có xác nhận). Học sinh vào làm bất kỳ lúc nào khi bài mở: đồng hồ riêng, đáp án tự lưu, hết giờ tự nộp (server cho 30 giây trễ để giữ đáp án cuối); nộp xong thấy ngay điểm /10, số câu đúng, danh sách câu sai (bấm để cuộn tới), đáp án đúng, lời giải, lọc "Chỉ xem câu sai"; được làm lại nhiều lần và xem lại từng lần. Không cộng điểm thưởng, không đưa câu vào luyện tập/ngân hàng/sổ tay (giờ học: xem mục cộng giờ Thi thử); chặn bắt đầu khi học sinh đang có bài kiểm tra chính thức.

Mã: `server/mock-exams.ts` (bảng mới `mock_exams`, `mock_exam_runs`, migration bổ sung, không sửa bảng cũ), `src/MockExams.tsx`, `src/mock-exams.css`, tab/route trong `src/App.tsx`. API: `GET/POST /api/classrooms/:id/mock-exams`, `POST /api/mock-exams/:id/{state,delete,start}`, `GET /api/mock-exams/:id/results`, `GET /api/mock-exam-runs/:id`, `POST /api/mock-exam-runs/:id/{answers,submit}`.

QA: tsc, build đạt; backend 226/226 (thêm `server/mock-exams.test.ts`). Đã xem thử trên database demo riêng (`.local/mock-exam-preview.sqlite`, không phải Railway): danh sách, làm bài, chấm, câu sai/đáp án, làm lại đều đúng. Chưa thử tải file đề qua giao diện (đề mẫu tạo bằng API). Người dùng chốt: **local luôn dùng database Railway** (`npm run local`), không xem trước bằng database demo; tính năng backend chỉ dùng được sau khi push + Railway deploy. Đã push theo đồng ý của người dùng.

## Thử commit/push từ máy local — 14/12/2026

Chạy `npm run local` (giao diện http://localhost:5173, API/database Railway) và thử quy trình commit/push bằng một thay đổi chỉ trong tài liệu, không đổi mã hay dữ liệu. Các file ảnh đang sửa dở trong `artifacts/` và `public/assets/` không nằm trong commit này.

## Trừ giờ phạt mức A cho 9 học sinh — 08/12/2026

Theo yêu cầu và duyệt bảng chạy thử của người dùng, đã **ghi dữ liệu Railway**: 9 học sinh nhóm "Mức cao" trong báo cáo rà soát (trừ một em được loại riêng) bị trừ giờ luyện tập theo mức A — chỉ giữ giờ trong 5 phút sau câu trả lời cùng chương, áp lại cho các phiên cũ trong `study_session_controls` (khi giờ hiện tại thấp hơn tổng phiên thì trừ theo tỷ lệ; giờ từ trước khi có phiên giữ nguyên; không âm). Trừ 17 dòng `progress` (tổng 3 331 phút) và 50 dòng `study_daily_time` (2 964 phút, phân theo ngày của phiên); cấp cây và Top 10 tự tính lại. Nhật ký từng khoản ở bảng production `study_time_adjustments` (batch `penalty-A-20261208`, cột `before_ms`, `delta_ms`) — hoàn tác bằng cách cộng lại `-delta_ms` cho từng dòng. Sao lưu trước khi sửa: `/data/backups/before-penalty-A-20261208.sqlite` (integrity ok). Script, bảng chạy thử và danh sách tên chỉ ở `.local/` (`penalty-apply-A-20261208.js`, `phat-chay-thu-20261208.txt`), không đưa lên Git. Đã thử trên bản sao trước (đúng 9 em, không số âm, chạy lại bị chặn), rồi áp dụng và đối chiếu khớp. Bảng `study_time_adjustments` chưa có trong mã ứng dụng (chỉ tạo bởi script).

## Lưu IP + thiết bị phiên luyện tập — 08/12/2026

Mỗi lần học sinh bắt đầu phiên (`/api/study/start`) server ghi bảng `study_session_clients` (migration bổ sung trong `server/session-clients.ts`): IP, user-agent và mã thiết bị ngẫu nhiên của trình duyệt (`localStorage` `greenedu-device-id`, gửi từ `src/Practice.tsx`). Giữ 90 ngày, tự xóa bản cũ khi ghi mới. IP trên Railway lấy từ header `X-Real-IP` (Railway ghi trong tài liệu Specs & Limits), dự phòng `X-Forwarded-For` bỏ dải nội bộ, chỉ khi chạy production. Kiểm tra chỉ đọc ngày 08/12 thấy bản đầu (đi chuỗi XFF từ phải) ghi IP nút biên/trung tâm dữ liệu (152.233.x, 79.127.x, 84.17.x), không phải IP nhà mạng Việt Nam; các phiên đó giữ nguyên, IP của chúng không đáng tin. Bản `X-Real-IP` chạy trên Railway từ 23:23 ngày 08/12; đọc lại chỉ đọc thấy phiên mới 23:27 ghi IP dải nhà mạng Việt Nam (27.79.x), xác nhận đã lấy đúng IP thật. Cờ “Cùng thiết bị và IP” chỉ đáng tin cho phiên từ thời điểm đó. Chưa kiểm được Railway có ghi đè `X-Real-IP` do client tự gửi hay không. Giáo viên (không phải tài khoản chỉ xem) xem ở cuối modal thống kê học sinh (`src/SessionDevices.tsx`, `GET /api/classrooms/:id/session-clients?student=`): từng phiên với thiết bị/IP và cờ “Cùng thiết bị và IP” khi hai tài khoản cùng lớp trùng cả mã thiết bị (cùng một trình duyệt trên một máy) lẫn IP. Người dùng chốt: chỉ trùng IP không cảnh báo vì học sinh có thể ngồi cùng nhà, dùng chung wifi; IP vẫn lưu và hiển thị. Phiên cũ trước bản này không có dữ liệu. QA: tsc, build, backend 225/225; E2E study-statistics/teacher-viewer/class-roster/learning 27/28, ca hunt-ticket mobile chập chờn đạt khi chạy lại riêng. Còn việc chưa làm: rate-limit đăng nhập vẫn dùng `req.ip` (IP proxy).

## Chặn cộng giờ khi không trả lời và rà gian lận — 08/12/2026

Giáo viên báo học sinh lên cấp cây cao với ít/0 câu. Đã truy vấn **chỉ đọc** database Railway (node:sqlite readOnly) theo cho phép của người dùng: hai lớp đang dùng đặt 60 phút/cấp, idle đóng 120 giây; nguyên nhân là phiên Luyện tập để mở hàng giờ không nộp câu (có em đạt cấp cuối một chương với 0 câu). Danh sách từng học sinh chỉ lưu local trong `.local/`, không đưa lên Git vì repo công khai. Không sửa dữ liệu production.

Đã sửa theo cách người dùng chọn: giờ chỉ cộng trong 5 phút sau câu trả lời gần nhất cùng chương (chi tiết đầu `docs/class-management.md`). Mã: `server/answer-credit.ts`, `shared/session-policy.ts`, heartbeat/stop trong `server/app.ts`, thông báo trong `src/Practice.tsx`. Test cơ chế phiên cũ tắt quy tắc bằng `createApp(..., { answerBackedStudy: false })`; quy tắc mới có `server/answer-credit.test.ts`. QA mới: tsc đạt; backend 222/222; build đạt; E2E learning/student-levels/student-activity/study-statistics/weekly-practice/workflow/question-mistakes 49/50, ca hunt-ticket mobile lỗi một lần rồi đạt khi chạy lại riêng. Chưa push (cần người dùng đồng ý; push đổi cách tính giờ cho học sinh thật).

Đề xuất chưa làm (chờ người dùng chọn): lưu IP/thiết bị phiên học (cần `trust proxy`), thu hẹp cửa sổ/giới hạn giờ mỗi câu, chống trả lời lại câu đã biết đáp án làm tăng tỷ lệ đúng, áp quy tắc trả lời cho giờ Săn thưởng/Kiểm tra, báo cáo phiên bất thường cho giáo viên, tính lại cấp đã bị thổi phồng.


## Giao diện phong cách ZenoGreen — 06/12/2026

Yêu cầu: đổi giao diện desktop/mobile sang phong cách ZenoGreen (zenogreen.com/bai-viet), chỉ màu/hình khối/font; giữ vị trí, tên menu, chức năng, ảnh cây 5 cấp, bục vinh danh và minh họa khu vườn. Đã làm: `src/zeno-theme.css` (token `--zg-*`, ghi đè bằng `.app-shell`/`.login-page`, nạp sau `formula.css`), font `@fontsource/plus-jakarta-sans` 400–800 trong `src/main.tsx`. Không sửa CSS cũ, không đổi TSX/API/dữ liệu. Nút outline/Xem sổ tay/Cấp lại mật khẩu đổi từ xanh dương sang trắng viền forest (thay quyết định 04/12). Nhãn dock mobile dùng line-height 1.25 vì font mới cao hơn. Chi tiết thiết kế ở đầu `docs/app-design.md`.

QA mới (DB kiểm thử riêng, không chạm Railway): `tsc --noEmit` và `npm run build` đạt. Lượt đầu 10 spec giao diện: 36/54 đạt; sau khi cập nhật kỳ vọng màu (parent-tabs: dock sáng viền 1px, chữ #4a6155; workspace-density: tab chọn nền trắng; warm-journey: nút thẻ chương trắng viền forest, viền thẻ #e1ede6) và sửa nhãn dock, chạy lại parent-tabs/portrait-navigation/workspace-density/warm-journey: 14/20 đạt. 6 ca còn lỗi (warm-journey ×4 kiểm 6/7 mục menu cũ, workspace-density "compact rows" ×2 tìm tab "Quản lý lớp" cũ) cũng lỗi trên bản HEAD trước thay đổi; login-layout ×2 (tìm `.pill` không còn trên form) lỗi sẵn tương tự — không liên quan theme, chưa sửa. Log `.local/zeno-e2e-*.log`. Ảnh 1440/390 (đăng nhập; HS: Khu vườn của tôi, Luyện tập, Lớp học của tôi; GV: Tổng quan, Quản lý lớp, Ngân hàng câu hỏi) tại `.local/zeno-shots-20261206/`: không tràn ngang; tương phản chữ ≥6:1 (accent #b4560f 4.42:1 chỉ dùng cho icon). Góp ý tiếp theo "giữ nền xanh cho chủ đề": sidebar desktop và dock mobile trở lại nền xanh rừng (token `--zg-nav-*`), mục chọn viên mint; parent-tabs cập nhật kỳ vọng chữ dock rgb(214, 231, 220). Sau thay đổi: build đạt, parent-tabs/portrait-navigation/redesign 18/18 đạt, ảnh 1440/390 không tràn ngang. Chưa push — chờ người dùng đồng ý vì push đưa giao diện lên Railway.


## Làm rõ nút thao tác — 04/12/2026

Theo góp ý, nút viền nhạt trong app và nút Xem sổ tay của bảng học sinh dùng nền xanh dương đậm, chữ trắng; giữ nút nguy hiểm và trạng thái vô hiệu riêng. Không đổi luồng hoặc dữ liệu. Build/typecheck đạt; 14/14 E2E UI/roster-password trước thay đổi cuối tại bảng, sau thay đổi cuối build và 4/4 E2E class-roster desktop/mobile đạt trên DB riêng. Không test ghi Railway; push không xác nhận deploy.


## Bộ icon nét gọn và nội dung súc tích — 04/12/2026

Theo yêu cầu tiếp theo, giữ menu và chức năng quen thuộc; đổi icon điều hướng và thao tác dùng qua src/icons.tsx sang Phosphor nét đơn regular, giữ nhãn trợ năng và hình cây cấp độ. Thẻ thống kê học sinh trên mobile xếp hai cột, thẻ sửa sai giữ toàn bộ chức năng nhưng rút ngắn lời giải thích; không đổi điểm, quyền hoặc API. Đã build/typecheck; 12/12 E2E icon, danh sách lớp và cấp lại mật khẩu desktop/mobile đạt trên database riêng. Ảnh so sánh dữ liệu giả tại localhost:5182 được cập nhật. Không test ghi Railway; push không chứng minh deploy.


## Tinh chỉnh gọn giao diện đang dùng — 04/12/2026

Người dùng yêu cầu giữ giao diện và cách sử dụng quen thuộc của vợ, chỉ làm đẹp và bớt lãng phí không gian, sửa trực tiếp app, không tạo preview mới. `src/refresh.css` giảm chiều cao/khoảng cách thẻ thống kê trang chủ, khoảng đệm khối việc cần làm, phần đệm lồng và kích thước hình cây tại Tiếp tục học; thu gọn nút thao tác nhanh giáo viên và khoảng cách thẻ học sinh trên mobile. Giữ menu, thứ tự nội dung, chữ, nút, ngưỡng vùng chạm, màu xanh–kem, API và quyền. QA mới: build/typecheck đạt; 28/28 E2E điều hướng portrait, menu giáo viên, cấp lại mật khẩu và UI clarity desktop/mobile đạt trên database riêng. Rà 6 viewport 320x700, 390x844, 768x1024, 844x390, 1024x768, 1440x900 ở 3 trang mỗi vai trò không tràn ngang; đã xem ảnh trước/sau trên dữ liệu giả. Không thử ghi Railway. Local 5173 cập nhật qua HMR; push Git không chứng minh Railway đã deploy.


## Tài khoản thật trong bản đề xuất — 04/12/2026

Bản http://localhost:5180/de-xuat.html dùng tài khoản/phiên GreenEdu và API Railway qua proxy loopback tương tự 5173. Sau đăng nhập, học sinh/giáo viên xem lớp, chương, khu vườn, vinh danh học sinh hoặc danh sách học sinh theo quyền server; không dùng tên/số liệu mẫu. Bản này chỉ đọc nội dung, đăng nhập là POST duy nhất; nút luyện tập, sửa sai và quản lý chuyển về ứng dụng chính, nơi thao tác có thể ghi dữ liệu thật. Admin và tài khoản cần đổi mật khẩu được dẫn về app chính. Phiên cookie có thể được chia sẻ trên localhost giữa hai cổng. Các trang preview cũ vẫn độc lập. Test mới: build preview đạt; kiểm tra luồng login, vai trò, lớp, hiển thị và tìm kiếm trên API mô phỏng ở 1440x900, 390x844, 844x390; proxy kiểm tra origin, cookie và từ chối cross-site với server giả, không dùng tài khoản hoặc ghi dữ liệu production. Không suy Railway deploy từ push.


## Hoàn tác ba commit giao diện và bản so sánh riêng — 04/12/2026

Theo yêu cầu, hoàn tác bbce1ad, 1eca1ee và 77468f8; commit cuối chỉ dọn dấu xung đột nên giữ tài liệu sạch và nội dung hai phía, không đưa marker trở lại. Bản đề xuất mới nằm riêng tại design-preview/de-xuat.html (http://localhost:5180/de-xuat.html), dùng dữ liệu minh họa, không gọi API; giao diện local http://localhost:5173 dùng Railway. Các màn mẫu: tổng quan, luyện tập, vườn lớp và học sinh, responsive ngang/dọc. Không coi mock là app thật hoặc thay đổi nghiệp vụ. Kiểm tra mới: build app và build preview đạt; 24/24 E2E menu, portrait, redesign và cấp lại mật khẩu đạt trên database riêng; preview kiểm tra bốn màn ở 320x700, 390x844, 768x1024, 844x390, 1024x768, 1440x900, không tràn trang, không gọi API, chọn đáp án/lọc chương/tìm học sinh đạt. Không xác minh Railway deploy.


## Nút cấp lại mật khẩu dễ thấy trên desktop — 28/11/2026

Người dùng báo nút **Cấp lại mật khẩu** bị khuất ở một số màn hình desktop. Kiểm tra danh sách Quản lý lớp → Học sinh: nút nằm ở cột cuối của bảng cuộn ngang. Chuyển nút vào một dòng riêng ngay dưới thông tin đúng học sinh, bỏ cột Tài khoản; nút có nền/viền rõ, vùng bấm tối thiểu44px, focus bàn phím và tên trợ năng gắn với học sinh. Bố cục thẻ mobile tiếp tục dùng cùng nút, giữ luồng modal và điều kiện khóa của giáo viên chỉ xem; không đổi API/mật khẩu hoặc dữ liệu thật.

Khởi điểm checkout27ae24c, fetch/pull fast-forward lên f93da17 trước sửa, giữ PDF chưa theo dõi. QA mới: build/typecheck đạt; 8/8 E2E desktop/mobile (41,8 giây) gồm bảng/thống kê, hiển thị nút ngay khi bảng ở mép trái tại320/390/768/1024/1100/1280/1440/1920px, không tràn trang, mở/đóng modal bằng bàn phím và trả focus, khóa với giáo viên chỉ xem. Đã xem ảnh desktop/mobile, test dùng database riêng; log `.local/roster-password-e2e-20261128.log`. Rà theo redesign-existing-projects và web-design-guidelines; không test ghi Railway. Theo quyết định hiện hành, commit/push Git khi xong, không chờ hoặc kiểm tra Railway deploy.
## Bộ icon "Vườn tri thức" — 28/11/2026

Người dùng muốn nhiều icon, ít chữ. Prompt thiết kế: `docs/redesign-brief-20261128.md`; sản phẩm (84 icon SVG, CSS, mock, bảng đối chiếu) do phiên thiết kế riêng làm ở `artifacts/redesign-20261128/`. Người dùng duyệt "lắp đi".

- Đã lắp: `src/green-icons.tsx` (chép từ `react/GreenIcons.tsx`), `src/greenedu-icons.css` nạp sau `refresh.css`. `src/icons.tsx` chỉ còn alias tên cũ → icon mới theo cột "mặc định" của `mapping/icon-mapping.md`, nên mọi import cũ vẫn chạy. Điều hướng dùng icon riêng: Ngân hàng câu hỏi, Học sinh, Quản lý lớp, Khu vườn của lớp, Săn thưởng, Kiểm tra/Kiểm tra online.
- Chưa làm: bố cục "ít chữ" theo mock (thanh dưới mobile, chip chương, thẻ số liệu gọn); chọn icon theo ngữ cảnh cho các tên nhiều nghĩa (Users, Clock3, CheckCircle2, Download, X…); bỏ gói `@phosphor-icons/react`.

## Khu vườn chung và Điểm cộng theo chương — 25/11/2026

Yêu cầu: khu vườn của lớp và mục điểm cộng cũng phải chọn được chương.

- Khu vườn chung dùng chung bộ chọn "Phạm vi xếp hạng": khi chọn chương, mỗi cây hiện cấp của riêng chương đó (lấy `treeLevel` từ `/chapter-honors`, không thêm API); "Cả lớp" vẫn là cấp cao nhất. Dòng phụ dưới tiêu đề nêu rõ phạm vi.
- Điểm cộng/Điểm thưởng (Săn thưởng và Top 10 online trong `src/Learning.tsx`): server (`server/reward-rules.ts`) trả thêm `chapterIds` cho từng điểm thưởng — cây/săn điểm theo `chapter_id`, online theo các chương trong đề. Giao diện có ô chọn "Chương" phía trên danh sách; server cũ không có `chapterIds` thì ô chọn ẩn. Không đổi dữ liệu, không migration.
- Đã chạy trong đợt này: build, backend 218/218, E2E `ranking-chapter`, `student-garden`, `reward-rules`, `class-honors` 16/16 (desktop + mobile, server/DB kiểm thử riêng). Chưa kiểm tra Railway; lọc Điểm cộng cần backend Railway chạy bản mới.

## Bảng học sinh dạng thẻ trên mobile — 25/11/2026

Tiếp nối đợt chỉnh trang cùng ngày, người dùng chọn làm bảng học sinh mobile. Quản lý lớp → Học sinh ở khổ ≤600px hiển thị mỗi học sinh một thẻ thay bảng cuộn ngang: tên/email/cấp chương, Thời gian học kèm kính lúp thống kê, Số câu đã làm và Tỷ lệ đúng cạnh nhau, Câu cần sửa kèm Xem sổ tay, Câu đã khắc phục và Cấp lại mật khẩu. Nhãn cột lấy từ `data-label` trên ô; tiêu đề bảng ẩn trực quan nhưng còn cho trình đọc màn hình. Bảng có lớp `student-roster` và role ARIA tường minh (table/rowgroup/row/columnheader/cell) để giữ ngữ nghĩa khi đổi display. Desktop/tablet giữ bảng cũ; không đổi dữ liệu, API, thứ tự hay hành vi nút. CSS nằm cuối `src/refresh.css`.

QA mới: build/typecheck đạt; E2E class-roster, roster-order, study-statistics, class-management, teacher-viewer, ranking-chapter 28/28 desktop/mobile đạt (1,6 phút); đã xem ảnh 390px, không tràn ngang. Không chạy lại backend vì không sửa server. Database kiểm thử riêng. Commit/push Git, không chờ/kiểm tra Railway. Còn lại từ đợt trước: tab phụ mobile màu đất nung khác desktop; thẻ chương chưa học màu xám; hai spec login-layout/workspace-density lỗi có sẵn.

## Chỉnh trang giao diện và xếp hạng theo chương — 25/11/2026

Người dùng chưa vừa lòng giao diện desktop/mobile, yêu cầu tái cấu trúc hợp lý hơn, tự sửa điều thấy tốt hơn, và cho bảng xếp hạng chọn chương. Không có danh sách lỗi cụ thể; đã chụp toàn bộ trang chính ở 1440px/390px trên server riêng để tự chẩn đoán. Dùng redesign-existing-projects, rà theo web-design-guidelines.

**Xếp hạng theo chương.** Thêm GET `/api/classrooms/:id/chapter-honors[?chapter=ID]`: trả danh sách chương đang dùng (theo thứ tự hiển thị, bỏ chương lưu trữ) và Top 10 của chương được chọn. Dùng đúng comparator `rankClassHonors`, số liệu chỉ tính trong chương: cấp cây của chương, câu luyện tập đã làm, tỷ lệ đúng, câu đã khắc phục. Học sinh chỉ nhận correct/total/accuracy của chính mình; GV nhận đủ; ngoài lớp 403, chương không thuộc lớp 404. Chỉ đọc, không migration. Khu vườn của lớp có thẻ **Phạm vi xếp hạng** (Cả lớp · tất cả chương / từng chương), áp dụng cho Vinh danh Top 10 và Vinh danh Kết Trái (lọc theo cây cấp 5 của chương từ dữ liệu garden sẵn có). Khu vườn chung và ba thẻ số liệu vẫn tính cả lớp. Backend cũ không có endpoint thì ẩn bộ chọn, giữ bảng cả lớp. Top 10 kiểm tra online vốn theo từng bài, không đổi.

**Giao diện.** Thêm `src/refresh.css` nạp sau cùng, không xoá lớp CSS cũ: nền ảnh trường mờ hơn để chữ “TRƯỜNG THPT…” trong ảnh không đè lên tiêu đề/tên người dùng; header desktop căn giữa một hàng, tài khoản thành chip gọn (avatar 44px, tên 15px một dòng) thay avatar 60px/tên 21px; mobile tên 16px một dòng nên header thấp hơn; thẻ số liệu dùng một nền, màu nhấn chỉ ở icon; nhãn phiên bản sidebar ẩn khi cửa sổ thấp thay vì bị cắt. Quyết định kích thước header này thay mô tả avatar/tên lớn trước đây. Giữ màu rừng/kem, font, icon, điều hướng, route và thẻ chương chưa học màu xám. Đã thử phóng avatar bục vinh danh nhưng làm lệch bậc bục nên bỏ.

QA mới: build/typecheck đạt; backend 218/218 đạt (có ca chapter-honors mới trong honors-privacy.test.ts). E2E giao diện liên quan lượt cuối 73/76 desktop/mobile; ba ca còn lại (honors-privacy ×2, avatars mobile) chạy riêng đạt 8/8, chỉ lỗi khi chạy gộp do dùng chung database với spec khác. Spec mới ranking-chapter.spec.ts đạt, không tràn ngang 320–1440px. portrait-navigation.spec.ts cập nhật kỳ vọng avatar 44px/tên 16px. **Lỗi có sẵn, chưa sửa:** login-layout và workspace-density thất bại cả trên mã gốc 27ae24c (workspace-density tìm tab “Quản lý lớp” đã bỏ từ 16/10). Ảnh trước/sau ở `.local/redesign-20261125/`. Kiểm thử dùng database riêng `.local/e2e-*`, không ghi Railway. Chưa làm: bảng học sinh trên mobile vẫn cuộn ngang; tab phụ mobile vẫn màu đất nung khác desktop. Commit/push Git, không chờ/kiểm tra Railway; chọn chương cần backend Railway bản mới.

## Phê duyệt định dạng công thức cũ — 10/11/2026

Người dùng duyệt toàn bộ danh sách đã gửi (file Excel không có quyết định riêng) và yêu cầu sao lưu để có thể hoàn nguyên. Trước khi thay đổi, dùng SQLite backup tạo `/data/backups/pre-formula-review-20261110-1794320761568.sqlite` trên volume Railway, xác nhận quick_check; giữ manifest `/data/backups/formula-review-20261110-manifest.json` gồm ánh xạ ID cũ/mới. Hai file này chứa dữ liệu thật, không đưa vào Git. Báo cáo và script kiểm tra ở `.local/formula-*-20261110*`, cũng không đưa Git.

Đọc đúng 1.062 đề xuất trong Excel, đối chiếu nội dung từng trường và phiên bản. Chạy thử transaction trên bản sao backup: 496 câu / 1.062 trường khớp, không có câu bị bỏ qua; hash attempts, corrections, exam_runs, review_sessions và progress không thay đổi, foreign_key_check đạt. Sau đó áp dụng một transaction trên dữ liệu thật: tạo phiên bản mới theo family cho 496 câu, giữ nguyên bản cũ, đáp án, điểm và snapshot; cập nhật nguồn tái sử dụng theo `updateQuestionSources` hiện có. Không chấm lại hoặc tạo tiến độ. Đối chiếu sau commit bằng kết nối chỉ đọc: đủ 496 bản mới, 1.062 trường đúng đề xuất, 0 bỏ qua, bản cũ giữ nội dung/đáp án, cả database và backup qua quick_check và foreign_key_check.

Nếu cần hoàn nguyên, dùng manifest đối chiếu từng câu và tạo phiên bản mới từ nội dung cũ; không phục hồi đè toàn bộ database vì sẽ xóa thay đổi phát sinh sau backup. Cần xác nhận phạm vi hoàn nguyên với người dùng và kiểm tra phiên bản hiện hành trước khi ghi. Backup là ảnh chụp trên cùng volume, không coi là bản sao ngoài hệ thống. Theo quy tắc dự án, push Git cho ghi chú, không chờ/kiểm tra Railway deploy.

## Nhập và soạn công thức toán/vật lý — 09/11/2026

Người dùng đưa ảnh Wđ bị nằm cùng dòng và yêu cầu rà nhập công thức, thêm bộ soạn kiểu MathType, hỗ trợ ký hiệu và copy/paste ngược lại. Không có file Word nguồn của ảnh để xác định chính xác định dạng đã mất ở khâu nào; không tự đổi Wđ cũ thành chỉ số. Mã cũ chỉ hiển thị marker mũ/chỉ số và đọc một số Equation đơn giản, còn từ chối phân số/căn/cấu trúc phức tạp.

Thêm FormulaField dùng chung trong tạo/sửa câu hỏi và sửa từ sổ tay: nút Công thức, xem trước, chọn đúng vùng để chèn/thay, bộ soạn MathLive tải khi mở, mẫu W với đ ở dưới, phân số/căn/vectơ/tổng/tích phân và ký hiệu toán/vật lý. Có ô LaTeX để sửa/dán, copy văn bản có dấu bao và HTML MathML, nút copy MathML; khi clipboard bị chặn hướng dẫn chọn mã. Lỗi panel không làm mất form. Dán HTML Word có sub/sup giữ chỉ số tiếng Việt và chỉ lấy nội dung an toàn. Bộ hiển thị QuestionText đọc `\(...\)`, `\[...\]`, `$...$`, `$$...$$` bằng KaTeX giới hạn expansion/kích thước, không tin HTML/link tùy ý; vẫn đọc marker cũ, thêm W_đ và chỉ số lồng nhau. MathLive/KaTeX/font đóng gói cùng app, không cần CDN.

Word OMML đọc thêm phân số, căn, dấu ngoặc, hàm, vectơ/dấu mũ, tổng/tích phân, giới hạn, ma trận; `w:position` hạ/nâng chữ được giữ thành chỉ số. Ảnh/OLE/MathType nhúng không đọc được vẫn báo rõ, không tự bỏ mất. Hộp nhập file có công cụ soạn/copy; ExamUpload có Thêm câu trực tiếp/Sửa câu vừa tải, dùng cùng QuestionFields, Lưu câu vào đề/Hủy, kiểm tra trùng/giới hạn và khóa gửi/thay nguồn lúc sửa. Nháp chỉ vào server khi lưu đề. Không thêm so khớp đại số cho đáp án ngắn, không migration/chấm lại/sửa câu hoặc snapshot có sẵn. Xuất báo cáo Word/Excel phức tạp không thuộc thay đổi này; bộ soạn có LaTeX/MathML để trao đổi công thức.

QA mới: build/typecheck đạt; focused8/8 kiểm tra parser/render/Word/MathML/điểm cũ, full218/218 backend đạt (31,6giây). E2E liên quan10/10 desktop/mobile đạt (37,5giây), lượt cuối4/4 đạt (22,9giây) gồm xác thực mã lỗi/copy MathML/copy-paste thật và tạo ba dạng câu hỏi; tổng12ca khác nhau. Xác minh gõ bàn phím/chỉ số, mẫu Wđ, phân số, sửa lại đúng vùng, clipboard HTML sub/sup, không nhúng img/script, save/reload/phiên bản cũ, đọc DOCX Equation thật, sửa/thêm câu vào bài ôn, sổ tay và ba đề Săn thưởng cũ;320/390/768/1440px không tràn. Đã xem ảnh desktop/mobile; log `.local/formula-build.log`, `.local/formula-backend-tests.log`, `.local/formula-e2e.log`, `.local/formula-e2e-final.log`, ảnh đã giữ ở `.local/formula-editor-20261109/`. Các lượt đầu lỗi fixture thiếu grade/selector/tải lại về lớp mặc định và lỗi cấu hình menu MathLive trước mount; đã sửa và chạy lại. MathLive focus bất đồng bộ cần test đợi focus thật trước khi gõ, không dùng sleep.

Khởi điểm ad86e93; commit ed88ab5 về điểm cây xuất hiện trong cùng workspace khi làm và được giữ nguyên. Giữ PDF chưa theo dõi ngoài phạm vi. Không thử ghi hoặc chỉnh dữ liệu Railway; test dùng database riêng. Hoàn tất ở commit/push Git, không chờ/kiểm tra Railway deploy. Bản mới cần được phát hành để giao diện production có bộ soạn; push không chứng minh đã deploy.

## Đề xuất điểm cây theo cấp hiển thị — 09/11/2026

Người dùng yêu cầu áp dụng cho mọi học sinh: khi chương hiện cấp 5 thì có đề xuất điểm chăm cây, kể cả phần giờ từ phiên đang mở. Vé Săn thưởng vẫn dựa trên thời gian đã chốt. GET danh sách đề xuất suy ra các mốc chưa có bản ghi cho tất cả học sinh đủ điều kiện, kể cả dữ liệu cũ, không ghi database; khi GV duyệt/từ chối mới ghi quyết định, có kiểm tra quyền và chống trùng nguồn. Heartbeat/learning của học sinh cũng tạo bản ghi cây khi đạt cấp 5; bản ghi đã tạo và các quyết định đã duyệt giữ nguyên nếu cấp sau đó thay đổi. Không thay progress hoặc tự duyệt điểm.

Đối chiếu Railway chỉ đọc lúc thực hiện: 11 Hoàng tại chương I Vật lý 11/2 có cấp 5 và chưa có điểm cây; các học sinh khác đủ cấp tại thời điểm kiểm tra đã có bản ghi. Dữ liệu có thể thay đổi; không chỉnh trực tiếp production. Kiểm thử mới build/typecheck đạt và 218/218 backend đạt trên database riêng. Giữ toàn bộ sửa đổi trình soạn công thức và PDF có sẵn ngoài phạm vi. Push Git không xác nhận Railway đã triển khai.

## Top 10 online vẫn xét lượt rời tab — 09/11/2026

Người dùng báo nhiều bạn10điểm không có tên trong khi9,5điểm có, sau đó chốt **giữ công thức tính và vẫn cho lượt rời tab vào Top10**. Rà mã và dữ liệu Railway chỉ đọc xác định điều kiện cũ `reason IN ('student','teacher','deadline')` loại lượt `tabs` trước khi xếp hạng, không phải comparator ưu tiên thời gian hơn điểm. Bằng chứng riêng ở `.local/online-top10-audit-20261109/`, không đưa dữ liệu bài làm vào Git.

`server/reward-rules.ts` bổ sung `tabs` vào nguồn xét đề xuất, áp dụng khi đọc cả bài đã kết thúc trước đây; `idle` vẫn loại. Giữ mốc8, tối đa10/bài, điểm giảm dần rồi thời gian tăng dần và mốc nộp/ID ổn định. Không chấm lại, không sửa điểm/đáp án/lý do nộp/thời gian hoặc quyết định thưởng đã lưu; không đổi tự nộp/chống tab, cộng giờ học hoặc Săn thưởng. GET không ghi điểm, GV duyệt mới nhận+1. UI nói rõ điều kiện hiện hành; dùng hai skill thiết kế theo AGENTS.

Khởi điểm main/origin main23baf78, giữ file PDF ngoài phạm vi chưa theo dõi. QA mới: build/typecheck đạt; focused2/2, full212/212backend (38,1giây), E2E2/2 desktop/mobile (24,9giây) đạt. Ca mới mô phỏng13bạn10điểm có lượt `tabs` và các lượt9,5nhanh hơn: chọn10điểm trước, đủ tối đa10; vẫn loại `idle`, cấm duyệt ngoài Top10, duyệt lượt `tabs` retry không cộng lặp, điểm/lý do/nộp không đổi và GET không ghi thưởng. Đã xem ảnh mô tả desktop/mobile, không tràn. Bằng chứng riêng và ảnh ở `.local/online-top10-audit-20261109/`. Kiểm thử dùng database riêng, không thử ghi production. Hoàn tất theo quy tắc commit/push Git, không chờ/kiểm tra Railway deploy; backend cần bản mới để điều kiện có hiệu lực.

## Thứ tự danh sách quản lý học sinh — 06/11/2026

Bảng Quản lý lớp → Học sinh sắp xếp tên bằng so sánh tiếng Việt có xử lý số, để 1, 2, 3 đứng trước 10, 12; bộ tìm kiếm giữ thứ tự này. Thay đổi chỉ ở bảng frontend, không sửa tài khoản hoặc dữ liệu học tập. Build/typecheck đạt; Playwright dùng API fixture trên database riêng đạt 2/2 desktop và mobile, bao gồm tìm kiếm. Đẩy Git theo yêu cầu dự án, không xác minh Railway deploy.

## Ẩn tỷ lệ đúng của học sinh khác — 31/10/2026

Người dùng yêu cầu pull dự án và trang học sinh không cho thấy tỷ lệ % của bạn khác. `git pull --ff-only` báo đã cập nhật, khởi điểm main/origin main5f52a3d sạch. Trong Vinh danh Top10, học sinh chỉ xem tỷ lệ đúng của mình; các thẻ bạn khác không có số %, biểu tượng hoặc thanh/nhãn trợ năng chứa tỷ lệ. Giáo viên, kể cả giáo viên chỉ xem, vẫn xem đủ. Vườn chung, số câu đã làm/khắc phục và tiêu chí xếp hạng giữ nguyên.

GET /api/classrooms/:id/honors khi học sinh gọi: server xếp Top10 bằng đúng comparator shared/class-honors hiện có và số sửa sai đã khắc phục, rồi trả thứ hạng, tên/avatar/cấp/số câu đã làm/số khắc phục; chỉ mục của chính người gọi có correct/total/accuracy. Không trả hai số để suy ra tỷ lệ bạn khác. Endpoint giáo viên trả dữ liệu cũ đầy đủ. Client hiểu kết quả server đã xếp; với backend cũ client vẫn xếp dữ liệu cũ nhưng ẩn số % của bạn khác trên màn hình. API backend cũ vẫn trả dữ liệu thô cho tới khi backend mới được triển khai; không thể coi lớp UI mới là bảo vệ API cũ. Không migration hoặc sửa dữ liệu học sinh.

QA mới: build/typecheck đạt; full211/211 backend, 12/12 E2E cộng đồng/vinh danh/quyền riêng tư desktop/mobile và 4/4 E2E riêng cuối đạt. Kiểm tra học sinh khác nhau chỉ thấy dữ liệu % của mình, thứ tự bằng thứ tự GV ngay cả khi tỷ lệ dùng để phân hạng, GV vẫn đủ số liệu, API không lộ correct/total/accuracy của bạn khác, cấm ngoài lớp, chế độ backend cũ ẩn trên UI, thứ hạng 1–3 và 4–10/kể cả nhãn progressbar, kiểm tra320/390/768/1440px. Lượt full đầu210/211 do test cũ bắt học sinh/GV nhận cùng dữ liệu; đã cập nhật theo quyết định mới rồi chạy full lại. Đã xem ảnh desktop/mobile; log `.local/honors-privacy-20261031/`. Không test/ghi dữ liệu thật Railway. Commit/push Git khi hoàn tất; không chờ/kiểm tra Railway deploy theo yêu cầu.

## Xuất câu hỏi thường làm sai theo chương — 28/10/2026

Người dùng chốt tính **cả luyện tập, sửa sai và bài kiểm tra**. Trong Ngân hàng câu hỏi, chọn lớp/chương rồi dùng **Xuất Word** hoặc **Xuất Excel** ở thẻ Thống kê câu hỏi thường sai; xuất toàn chương đang chọn, không phụ thuộc bộ lọc bài hoặc tìm kiếm. Quyền thuộc GV lớp và GV chỉ xem được chia sẻ; học sinh/GV lớp khác không truy cập. Capability canExportMistakeReport tránh hiển thị link hỏng với backend cũ.

GET /api/chapters/:id/mistakes.:format đọc attempts (bao gồm ôn tập đã ghi vào attempts), cộng câu đã trả lời trong exam_runs đã nộp cho đúng lớp/chương, không cộng hai lần ôn tập. Bỏ câu không trả lời, Đ/S có trả lời dở vẫn là sai theo bộ chấm; dùng gradingVersion và snapshot/key của từng bài, không chấm lại/ghi dữ liệu. Tách từng ID/phiên bản câu; lượt sửa sai dùng attempt_question_versions. Câu ≥1 lượt sai được xếp theo lượt sai, số HS sai, tỷ lệ; tỷ lệ = lượt sai / lượt đã trả lời, HS sai là số học sinh khác nhau từng phiên bản. Bản Word/Excel gồm nội dung, phương án, đáp án, phiên bản và các số liệu; tên file có lớp/chương, bảng rỗng có lời giải thích. Ký hiệu mũ/chỉ số được chuyển thành định dạng Word/Excel thực, không in nguyên marker ^/_; lưu lịch sử và dữ liệu thật như cũ.

QA: full210/210 backend đạt, focused3/3 sau sửa metadata/filename đạt; E2E2/2 desktop/mobile đạt, thử xuất file Word/Excel thực trên database riêng và kiểm tra320/390/768/1440px không tràn. Build/typecheck đạt, dùng openpyxl/python-docx từ runtime mở file mẫu, xác minh nội dung, số liệu, freeze/filter và chỉ số trên/dưới. Đã xem ảnh desktop/mobile. Không chạy ca thử/ghi dữ liệu production; log và mẫu giả trong `.local/mistake-report-20261028/`. Dùng redesign-existing-projects/web-design-guidelines, giữ style app; không đổi chức năng hay dữ liệu ngoài phạm vi. Theo yêu cầu còn hiệu lực, hoàn thành thì commit/push Git, không chờ/kiểm tra Railway deploy.

## Tài khoản giáo viên chỉ xem — 27/10/2026

Người dùng yêu cầu một tài khoản xem như thanhphuong nhưng không có quyền chỉnh sửa; đã cung cấp login/mật khẩu. **Đã tạo thật `giaovien-nk`**, tên hiển thị Giáo viên NK (chỉ xem), gắn đúng thanhphuong@greenedu.nk. Không ghi thông tin xác thực vào Git/tài liệu. Chỉ tạo user/mapping trong transaction qua Railway SSH; không sửa lớp, membership, câu hỏi, bài làm, điểm hoặc tài khoản thanhphuong. Không login bằng giáo viên thật để test. Đã xóa script/payload riêng có thông tin cấp tài khoản sau khi tạo.

Khởi điểm main60ae16a sạch. Schema thêm teacher_viewers, danh tính và mật khẩu/phiên riêng; GET tài nguyên dùng phạm vi owner qua các kiểm tra sẵn có, auth giữ ID thật. Mọi ghi bị403 trước handler, trừ tự đổi mật khẩu/đăng xuất. UI readOnly=true dùng giao diện giáo viên, banner chỉ xem và khóa/ẩn điều khiển ghi; filter/xem lịch sử/bài nộp/Excel vẫn được. Vai trò nền student không membership cố ý đóng quyền trên backend cũ, chỉ bản hiểu mapping mới mở chế độ giáo viên chỉ xem. Không đổi role schema/users table hoặc nhân bản dữ liệu. Chi tiết và CLI tạo tái sử dụng ở teacher-viewers.md.

QA mới: full207/207backend đạt (21,3giây), build/typecheck đạt;4/4E2E ngưỡng/Word/top10 cũ đạt trong lượt đầu,2/2E2E viewer desktop/mobile cuối đạt (8,3giây). Kiểm tra owner scope, lớp ngoài403, auth ID thật, POST/PUT/PATCH/DELETE bị chặn và snapshot dữ liệu không đổi, tự đổi mật khẩu không đụng owner, bỏ mapping/mất role owner thì mất quyền, migration/reopen giữ dữ liệu. E2E kiểm tra tìm/xem câu hỏi, nút sửa/import/thêm bị khóa, săn thưởng khóa thao tác, online không có tạo mới, API trực tiếp403 và320/390/768/1440px không tràn. Hai lượt E2E đầu lỗi selector rồi kỳ vọng search: từ khóa “số1” còn khớp Bài1 theo tìm kiếm nhiều từ hiện có; sửa fixture dùng “số4”, không đổi runtime search. Không báo các lượt lỗi là đạt. Log/ảnh `.local/teacher-viewer-20261026/`. Dùng skill thiết kế hiện có, chỉ sửa phân quyền và UI liên quan.

Theo yêu cầu đang có: kiểm thử xong commit/push Git, **không chờ hoặc kiểm tra Railway deploy**. Tạo tài khoản đã hoàn tất; chưa khẳng định quyền xem trên production đã hoạt động khi backend chưa được xác minh, không theo dõi deployment.

## Ngưỡng Săn thưởng, top10 online và tải Word — 26/10/2026

Yêu cầu mới nhất đã chốt: **top10 chỉ ở từng bài kiểm tra online**; Săn thưởng không giới hạn10 bạn, ngưỡng đạt điểm do GV đặt riêng lớp (mặc định8). Giữ điều kiện cấp3/4/5 tương ứng3đề/vé, không còn câu sai trong chương, tỷ lệ đúng từ70%. Online giữ mốc từ8điểm theo yêu cầu ban đầu, chọn tối đa10 theo điểm cao rồi thời gian làm ngắn, chờ GV duyệt +1. Người dùng yêu cầu **xong thì commit/push Git, không quan tâm/chờ/kiểm tra Railway deploy** để tiết kiệm token; quy tắc này thay bước xác minh Railway trong các nhật ký cũ bên dưới. Không tự báo production đã triển khai từ kết quả push.

Khởi điểm main/origin main a730663, sạch. Sửa giới hạn đúng luồng: ExamUpload tải parser Word cùng workspace để tránh chunk importWord cũ bị404 khi chọn file (ảnh người dùng); tên mặc định Hunt giới hạn120ký tự. Thêm bảng classroom_reward_settings và endpoint owner-only, ngưỡng0–10 tối đa1thập phân; chỉ xét lượt nộp mới, không sửa bài/đề xuất/điểm cũ. Giờ Săn thưởng hợp lệ cộng riêng chương và daily ledger đúng một lần, giữ chống tab/idle, cap deadline; thời gian Tuần này tự tổng hợp mọi chương trong lớp qua nguồn sẵn có. Không tính giờ chương khác để lên cấp, không đổi chỉ tiêu luyện tập tuần.

server/reward-rules.ts tính đề xuất online chỉ đọc sau buổi kết thúc, toàn bộ hạng trước lọc học sinh, loại tab/idle và dưới8điểm. GET không tự ghi điểm, gồm đề xuất từ bài cũ đã kết thúc; GV duyệt/từ chối mới lưu learning_rewards nguồn online:{runId}, retry không trùng. Học sinh chỉ thấy của mình, owner-only review kiểm lại top10/buổi kết thúc; không chấm lại hoặc sửa điểm thi. Quyết định đã lưu không mất trạng thái khi ledger vượt500mục. UI Hunt có ngưỡng riêng lớp, online có vùng top10 kèm hạng/điểm/thời gian và nút duyệt; hai trang lọc đúng nguồn. Dùng hai skill thiết kế theo AGENTS, giữ asset/style hiện có.

QA mới: build/typecheck đạt; full205/205backend, gồm migration/reopen, quyền/giá trị/ngưỡng/lớp riêng, áp dụng bài mới và giữ lịch sử, credit Hunt riêng chương/calendar một lần, ranking mỗi bài/tie/top10/own student/no GET writes/manual/idempotent/reject/ledger>500. E2E14/14 desktop/mobile đạt: lớp/practice/tab/idle/mở-khóa-dùng lại-ba đề; ca mới chặn chunk importWord sau mở dialog vẫn đọc DOCX thật và mở Hunt được, lưu ngưỡng, danh sách online duyệt;320/390/768/1440px không tràn. Sau chốt điều kiện8điểm online chạy lại build/full backend và4ca E2E mới; kết quả cuối ghi trong log `.local/reward-rules-20261026/`. Đã xem ảnh desktop/mobile. Không chạy ca thử, ghi điểm hoặc thay dữ liệu thật Railway. Không đưa .local/database/secrets vào Git. Phát hành kết thúc ở push Git theo yêu cầu mới, không theo dõi Railway.

Xác nhận cuối sau chốt mốc8điểm: full205/205backend đạt (50giây),4/4E2E mới desktop/mobile đạt (33,9giây), build/typecheck đạt. Format các file mới/sửa runtime và diff check đạt; giữ định dạng phần test cũ, không format lại toàn bộ learning.test.ts. Fetch xác nhận origin/main cùng a730663 trước chốt phát hành.

## Chấm lượt sửa sai theo đáp án đã cập nhật — 26/10/2026

Người dùng đưa ca nhập -346 đúng với nguồn đã sửa nhưng vẫn ghi sai. Rà Railway bằng SQLite readOnly: lượt correction mới nhất vẫn tham chiếu bản1/khóa -200, trong khi source cùng family bản2 đã là -346 và thêm yêu cầu làm tròn. Đây là lỗi luồng sửa sai khóa cứng bản cũ, không phải dấu trừ/ký tự hoặc tính toán. Kết quả vật lý -200√3≈-346,410, làm tròn -346. Bằng chứng có dữ liệu cá nhân ở `.local/answer-hieu-20261026/audit.json`, không đưa vào Git. Chưa sửa kết quả/sổ tay/điểm thật hoặc chấm lại.

Sửa đúng luồng Làm lại: GET/corrections và chapters/questions?mode=correction trả nguồn mới nhất, giữ id mục cũ và sourceQuestionId để POST /attempts xác thực stale nguồn. Client cũ/marker cũ gặp409 yêu cầu mở lại, không bị ghi sai. Attempts vẫn liên kết mục sửa sai gốc; bảng bổ sung attempt_question_versions giữ source cụ thể dùng chấm trong cùng transaction, dùng lại khi replay để không đổi kết quả cũ sau các lần sửa tiếp. Sổ tay giáo viên đọc lịch sử đúng nguồn của mỗi lượt. Không thay bộ chấm số, không sửa snapshot ôn/thi, không gộp bản nhập độc lập khác lớp.

QA mới build/typecheck/format/diff check đạt; full **202/202 backend đạt (49,2giây)**, **6/6 E2E desktop/mobile đạt (1,5phút)**. Ca -346 tái hiện khóa cũ -200 và bản mới -346; xác nhận marker stale/nguồn khác bị409, không lộ đáp án, rollback nếu lưu metadata lỗi, lịch sử đúng phiên bản và retry không đổi sau bản3, giữ lượt gốc. E2E gồm ca gia tốc, sửa từ sổ tay giáo viên và nhập/sửa/ẩn/hiện rồi học sinh làm lại theo bản mới. Đã xem ảnh nhập -346 được báo khắc phục. Log `.local/answer-hieu-20261026/`.

Các kiểm thử cũ buộc sửa sai theo bản cũ đã cập nhật đúng quy tắc mới, giữ assertion lịch sử/điểm bất biến. Lượt full đầu201/202 còn assertion chủ đề correction cũ, đã sửa rồi chạy full lại; focused34/34 đạt trước lượt full. Lượt test mới đầu chọn phần tử cuối khi fixture cùng timestamp đã đổi tìm đúng selected -345, không sửa runtime vì lỗi đó. Không báo các lượt lỗi là QA đạt. Không reset database, không chạy ca thử trên Railway.

Fetch xác nhận main/origin main cùng6c0b533. Chốt phát hành bản sửa trong phạm vi source/schema bổ sung/test/tài liệu liên quan theo yêu cầu deploy Git còn hiệu lực. Mốc readOnly trước phát hành:78bài đã nộp và30347attempts; không tự đổi điểm, trạng thái correction hoặc trả lời thay học sinh. Chỉ xác nhận production sau khi đối chiếu deployment/source/bundle/schema và hash toàn bộ bản ghi cũ.

Đã push `360aedc167691f1a947a76d8411863e7858141c9`, origin/main khớp; Railway deployment `87bc8291-571b-46e0-89a8-c368680d7572` **SUCCESS**, xác minh26/10 20:42UTC+7. Source5file khớp commit, bundle `/assets/index-Cus_Qeju.js` có sourceQuestionId; metadata table có và foreign_key_check không lỗi. Health200/ok=true/demo=false/quickLogin=false. Hash78bài đã nộp và30347attempts trước rollout không đổi. Báo cáo `.local/answer-hieu-20261026/release-verification.json`; không đăng nhập/thử trả lời bằng tài khoản thật hoặc chấm lại dữ liệu. Học sinh cần tải lại trang và mở lại câu từ sổ tay để bắt đầu lượt theo nguồn mới. Ghi chú xác minh lưu local, không tạo thêm deploy chỉ cho ghi chú.

## Giờ học trong tuần và hình sách/cây ở vườn cá nhân — 26/10/2026

Yêu cầu đúng hai phần trong **Khu vườn của tôi** học sinh: show thời gian đã học trong tuần, tăng hình sách/cây đang quá nhỏ; người dùng yêu cầu deploy Git khi xong. Khởi điểm main7cc06e0, hai ghi chú sau phát hành còn local được giữ. Dùng redesign-existing-projects/web-design-guidelines; giữ UI hiện có và asset knowledge-garden-v1.webp.

API GET /classrooms thêm studyWeek chỉ cho học sinh, dùng studentStudyStatistics.summaries.week sẵn có với req.user.id và đúng lớp; không mở endpoint teacher hoặc trả dữ liệu bạn khác. Tuần thứ Hai–Chủ nhật UTC+7, số liệu từ daily ledger khớp thống kê giáo viên, không suy từ tổng tích lũy. App thêm dòng Tuần này, có giây lẻ và trạng thái chưa có/thiếu lịch sử; polling lớp10giây/focus/online hiện có tự cập nhật. CSS giới hạn student-welcome-hero: khung sách/cây100px→180–300px desktop, mobile hiện220px thay vì ẩn. Không đổi ảnh/luồng khác hoặc cách cộng giờ, không migration/seed production.

QA mới build/typecheck/format/diff check đạt; full **201/201 backend đạt (19giây)**, trong đó ca tuần UTC+7 cắt đúng thứ Hai00:00, cộng nhiều chương đúng lớp, tách lớp/môn và học sinh khác, khớp thống kê giáo viên, không trả tuần học sinh cho teacher. **4/4 E2E desktop/mobile đạt (10,2giây)**: phân biệt tuần/tổng tích lũy, không dữ liệu/0/partial, refresh focus, hình hiện180–300px desktop/220px mobile,320/390/768/1440/1920px không tràn và nút luyện tập vẫn hoạt động. Đã xem ảnh hero hai kích thước; log/ảnh `.local/garden-week-20261026/`. Lượt đầu test mới truyền nhầm chữ ký creditStudyInterval, đã sửa fixture rồi chạy lại; không báo lượt lỗi thành đạt. Không sửa runtime sau build. Dữ liệu kiểm thử dùng database riêng.

Fetch xác nhận main/origin main cùng7cc06e0. Người dùng yêu cầu deploy Git, chốt9file code/test/tài liệu liên quan, giữ ghi chú phát hành săn thưởng có sẵn; không đưa .local/database/secrets/dữ liệu học sinh vào Git. Production chỉ đọc lấy mốc78bài đã nộp trước triển khai, không đăng nhập/ghi dữ liệu thử. Kết quả phát hành ghi tiếp sau khi đối chiếu đúng commit/source/bundle/health và hash bài cũ.

Đã push `6c0b533042ac87a214ee511137b15da1232cc59f`, origin/main khớp. Railway deployment `3ec72db7-4971-48a1-8c39-94db5c607dca` **SUCCESS**; xác minh26/10 20:10UTC+7: source4file khớp commit, health200/ok=true/demo=false/quickLogin=false; entry `/assets/index-DtZDis0r.js` có studyWeek, CSS `/assets/index-pozyiIIT.css` có hình desktop lớn/mobile hiện. Hash78bài đã nộp trước phát hành giữ nguyên. Báo cáo `.local/garden-week-20261026/release-verification.json`; không đăng nhập/ghi dữ liệu thử production. Ghi chú kết quả lưu local, không tạo thêm deploy chỉ để lưu ghi chú.

## Săn thưởng không tự đóng theo thời gian làm bài — 26/10/2026

Người dùng báo sau một thời gian Săn thưởng tự đóng dù giáo viên chưa khóa. Kiểm tra Railway readOnly thấy hai cấu hình 11/2 và11/6 có enabled=1 nhưng hạn chung20phút đã hết; nguồn hiện tại gán closes_at=T+X+Y. Người dùng chốt qua câu hỏi: **Mở đến khi giáo viên khóa; thời gian làm bài tính riêng cho từng lượt của học sinh**. Thay đúng luồng săn thưởng, không đổi kiểm tra online/tab/idle/vé/ba đề/lịch sử và điểm.

Lần mở mới lưu closes_at=0 (API null), capability huntTeacherControlled. Server eligibility/sweep/chống thay cấu hình đang mở hiểu 0 là mở tới giáo viên khóa; deadline mỗi lượt bắt đầu+Y. Dương vẫn là hạn đợt cũ; giữ lượt/bài cũ, không migration tự mở lại hoặc đặt lại deadline. Đợt cũ hết hạn cần giáo viên Mở săn thưởng lại và dùng lại bộ đề đã lưu. Frontend giải thích thời gian riêng từng lượt và không format null thành1970. Quy tắc hiện hành đầu class-management.md.

QA mới: build/typecheck đạt; full **200/200 backend đạt (21,7giây)**, trong đó có ca vào sau hạn20phút cũ vẫn được đủ thời lượng, hai học sinh bắt đầu lệch nhau có hạn riêng, hết giờ chỉ nộp đúng lượt, giáo viên khóa thu bài/chặn lượt mới, giữ hạn dương cũ và lịch sử khi mở lại, sau một ngày vẫn mở. **6/6 E2E desktop/mobile đạt (30giây)**: mở/khóa/dùng lại/xóa đề giữ snapshot, ba đề, trạng thái đợt cũ và lời giải thích giờ riêng; không hiện1970 khi không có hạn chung. Format/diff check đạt; kiểm tra320/390/768/1440px trong ca ba đề. Log `.local/hunt-window-20261026/`; giữ các ghi chú và selector test từ đợt sổ tay có sẵn.

Fetch xác nhận main/origin main cùng06dd445, không có thay đổi remote cần ghép. Theo yêu cầu phát hành Git còn hiệu lực, chốt đúng10file source/test/tài liệu liên quan, không .local/database/dữ liệu học sinh/secrets. Production chỉ đọc lấy mốc78bài đã nộp và2cấu hình săn thưởng cũ trước phát hành; không đăng nhập thử/ghi dữ liệu thật. Chỉ xác nhận đã triển khai sau khi kiểm tra đúng commit, source, bundle và hash dữ liệu. Kết quả phát hành ghi tiếp sau xác minh.

Đã push `7cc06e08fd92fc35d67a53d75fa737634b6a3363`, origin/main khớp; Railway deployment `ba6a918b-9a3b-4d89-80b7-54b9f272ad6f` **SUCCESS**. Xác minh26/10 19:49UTC+7: source4file khớp commit; health200/ok=true/demo=false/quickLogin=false; entry `/assets/index-DNnaRR-P.js`, chunk Learning-HYaMGv8l có capability và lời giải thích mở tới giáo viên khóa cho hai vai trò. Hash78bài đã nộp và toàn bộ2cấu hình săn thưởng cũ giữ nguyên trước-sau; không tự mở các đợt cũ. Báo cáo `.local/hunt-window-20261026/release-verification.json`, baseline cùng thư mục. Ghi chú kết quả phát hành lưu local; không tạo thêm deploy chỉ để lưu ghi chú.

## Thẻ sổ tay hiện ngay đáp án mới — 26/10/2026

Người dùng báo sửa đáp án nhưng thẻ ngoài vẫn cũ, chỉ mở sửa mới thấy mới. Xác nhận nguyên nhân: API notebook trả phiên bản lịch sử còn edit-source trả nguồn mới nhất. Bổ sung sourceQuestion vào endpoint sổ tay giáo viên đã kiểm tra quyền, giữ nguyên các trường lịch sử. StudentNotebook dùng nguồn mới cho nội dung/phương án/đáp án/lời giải; khi khác phiên bản ghi rõ và có details **Câu và đáp án lúc làm bài** để đối chiếu bản cũ. Sau lưu tải lại API, đóng/mở hoặc tải lại trang đều lấy nguồn mới, không cần sửa lại các câu đã lưu trước đợt này. Giữ lịch sử trả lời theo câu gốc; không sửa attempts/corrections/exam_runs/review_sessions hoặc điểm, không đổi luồng sửa sai học sinh. Chỉ sửa app.ts/StudentNotebook và test/tài liệu liên quan; giữ ghi chú phát hành30c8b53 có sẵn.

QA mới: build/typecheck đạt; **33/33 backend** liên quan đạt, bao gồm ba dạng câu, nguồn riêng, quyền, giữ snapshot/lịch sử và rollback. **2/2 E2E desktop/mobile đạt (16giây)** sau khi sửa selector test cho nhãn bao select/textarea bằng getByRole và chọn lại lớp sau reload. Lượt desktop xác nhận riêng1/1 không cộng trùng; lượt đầu backend so key với payload học sinh vốn không có key đã sửa assertion lấy nguồn giáo viên. Hai lượt E2E đầu lỗi selector, không ghi thành đạt. Đã xem ảnh thẻ với đáp án mới, lịch sử trả lời và mục bản cũ; log/ảnh ở `.local/notebook-answer-20261026/`. Không đổi runtime sau build; kiểm thử dùng database riêng.

Trong khi kiểm tra, workspace đã được commit/push bên ngoài bằng `06dd4450b718130c2e9293a4c1021b2c8dbff39b` (không phải lệnh commit của agent); fetch xác nhận main/origin main khớp. Railway deployment `89abf736-8806-485d-a68b-4e95f6ff87f9` **SUCCESS**, xác minh26/10 19:36UTC+7: source app.ts/StudentNotebook khớp commit, bundle `/assets/index-DavIdbWg.js` có sourceQuestion và mục lịch sử, health200/ok=true/demo=false/quickLogin=false. Hash78bài đã nộp trước phát hành giữ nguyên. Production chỉ đọc, không đăng nhập thử/chấm lại/ghi dữ liệu thật. Báo cáo `.local/notebook-answer-20261026/release-verification.json`. Ghi chú QA/phát hành và sửa selector Lời giải cuối cùng còn local; không tạo thêm deploy chỉ để lưu kết quả kiểm tra.

## Phát hành Git theo yêu cầu — 26/10/2026

Người dùng yêu cầu “sau khi xong deploy git”. Fetch xác nhận main/origin main cùng2d78856, không có cập nhật remote cần ghép. Chốt đúng bản tìm kiếm ngân hàng/3đề săn thưởng/sửa câu nguồn từ sổ tay cùng test và tài liệu liên quan. Đã đối chiếu log197/197backend và12/12E2E của lượt phát triển, không báo các kết quả này là chạy mới khi phát hành. Không đưa .local/database/dữ liệu học sinh/secrets vào Git. Trước push Railway đang SUCCESS ở2d78856/deployment2eb81a97-0fd5-4b6c-93b8-64122b07f948.

Lượt này cho phép commit/push và xác minh Railway autobuild, không cho phép thay điểm/bài cũ hoặc chạy dữ liệu thử trên production. Chỉ xác nhận đã triển khai sau khi kiểm tra đúng SHA deployment, health/capability, nguồn chạy và bundle production. Các dòng chưa push/deploy ở mục phát triển bên dưới là trạng thái trước yêu cầu phát hành này.

Kết quả: đã push `30c8b536b12a23462443f71e6d766e23222df484`, origin/main khớp. Railway deployment `5a3b7dc6-bcf9-411e-9aca-9fe38cae35f7` **SUCCESS**, xác minh26/10/2026 19:15UTC+7. Tám file source production khớp SHA-256 nội dung commit; health HTTP200/ok=true/demo=false/quickLogin=false/notebookQuestionEditing=true. Entry `/assets/index-BWx0RyYx.js`, chunks Learning-Bzw24wCQ/QuestionBank-KZMT_EuM có tìm kiếm/notebook-edit/huntPaperSlots. Hai cấu hình đề cũ được giữ ở slot1, không mismatch với settings. Hash toàn bộ id/questions/answers/score/submitted_at của78bài đã nộp trước triển khai không đổi. Không đăng nhập/ghi bài thử hoặc sửa điểm production. Log/API/source/database kiểm tra chỉ đọc, báo cáo `.local/hunt-20261026/release-verification.json`, mốc trước deploy release-baseline.json. Ghi chú xác nhận sau phát hành lưu local; không tạo đợt deploy tiếp chỉ để thay tài liệu.

## Tìm câu, ba đề săn thưởng và sửa nguồn từ sổ tay — 26/10/2026

Yêu cầu mới có đúng ba phạm vi: tìm kiếm ngân hàng; thêm Đề2/3 cho mỗi chương để không dùng một đề lấy3điểm; sửa câu ngay từ sổ tay giáo viên. Người dùng đã chốt qua câu hỏi: **Dùng bản sửa cho lượt mới; giữ bài và điểm cũ**. Không liên quan/chưa cho phép xử lý lại7bài trong audit25/10.

Git lúc bắt đầu clean ở main2d78856, đã chứa merge/bản sửa25/10 và tính năng remote24/10. Đã kiểm tra mã thực tế, không pull/push/commit/deploy hoặc ghi dữ liệu Railway. Thay đổi giới hạn ở QuestionBank/CSS, HuntAccess/Learning/types, StudentNotebook, endpoint question/hunt/migration/helper và test/tài liệu liên quan. Dùng redesign-existing-projects + web-design-guidelines, giữ giao diện chung và thư viện hiện có.

Tìm kiếm lọc câu đã tải theo chương/bài/ẩn, không phân biệt dấu/hoa-thường, nhiều từ khóa AND trên nội dung/phương án/bài/chủ đề/lời giải. Chọn tất cả chỉ phạm vi khớp, đổi từ khóa bỏ lựa chọn. Không gọi tìm toàn hệ thống nếu đang ở bộ lọc chương cụ thể.

Săn thưởng thêm bảng chapter_hunt_papers/3slot; migrate đề cũ vào1, không reset vé/điểm. Chọn Đề1/2/3 theo vé cấp3/4/5 thấp nhất chưa dùng; thiếu đề giữ vé và chặn lượt. Hash đề bỏ ID/tên/lời giải/thứ tự câu/phương án; chặn cấu hình trùng và chặn học sinh dùng lại nội dung từng làm, kể cả legacy. Mở lại cùng đề không xóa dấu đã dùng. Metadata không lộ key; closing/delete/reuse giữ snapshot và toàn bộ lịch sử. API cũ cấu hình Đề1, frontend dùng capability huntPaperSlots cho3vùng; mỗi đề1–100câu, body12MB cho3đề. Callback đọc file được giữ ổn định bằng useMemo để các vùng upload không hủy lần đọc lẫn nhau.

Sổ tay có Sửa câu hỏi, tải latest source trong cùng family (kể cả nguồn riêng của đề), expectedId chống sửa đè. Save tạo phiên bản và cập nhật nguồn chung trong bank/hunt/review_papers/đề chưa bắt đầu, trong một transaction. Không sửa attempts/corrections/review_sessions/exam_runs hoặc tự regrade. Sổ tay vẫn là nội dung lịch sử; nút sửa mở bản mới nhất. Không publish câu riêng hoặc dò theo chữ để cập nhật các bản nhập độc lập/lớp khác. Hai endpoint mới edit-source/notebook-edit đều kiểm tra quyền chủ lớp, item canEditSource tương thích backend cũ. Đặc tả hiện hành ở đầu question-bank.md/class-management.md.

QA mới: TypeScript/Vite build đạt tại `.local/hunt-20261026/build-final`; full backend **197/197 đạt** (21,1giây), bổ sung chạy lại5/5workflow sau nâng body limit, gồm quyền/stale request/snapshot cũ/nguồn tái sử dụng/rollback/migrationkhôngreset/ba vé-ba đề/không tiêu vé khi thiếu-trùng. E2E cuối **12/12 desktop/mobile đạt** (1,1phút), 320/390/768/1440px; đã xem ảnh popup sửa/ba đề và kết quả tìm kiếm. Lượt đầu phát hiện callback upload không ổn định (đã sửa runtime) và getByLabel trùng legend (đổi selector textbox); sau đó ca mobile dùng chung vé đã tiêu từ desktop nên bổ sung3đề riêng, giữ so sánh snapshot theo nội dung nhận ban đầu. Không ghi các lượt lỗi là đã đạt. Log cuối `.local/hunt-20261026/e2e-complete.log`, ảnh `.local/hunt-20261026/e2e-complete/`, backend-final.log và workflows-final.log cùng thư mục. Format/diff check đạt; giữ nguyên format không liên quan của learning.test.ts.

**Chưa push/deploy.** Cần triển khai backend Railway để dùng3đề và sửa nguồn từ sổ tay trong chế độ local5173→Railway. Không reset database local hoặc production, không tạo tiến độ/điểm giả ngoài DB kiểm thử riêng.

## Định dạng câu, thống kê khoảng ngày và rà điểm — 25/10/2026

Yêu cầu mới chỉ trong ba phạm vi: mũ trên/dưới của bài tập/đề kiểm tra; xuất thống kê Từ ngày–Đến ngày gồm thời gian, tỉ lệ đúng, điểm cộng săn điểm và điểm từng bài online; rà báo cáo làm đúng bị chấm sai. Không sửa giao diện chung hoặc dữ liệu thật. Người dùng chọn **chỉ lập danh sách để duyệt trước**, chưa cho chấm lại.

Đã đăng nhập lại CLI và truy vấn Railway bằng SQLite `readOnly:true`. Hai đợt gần nhất lớp11/2 và11/6 có67bài/19câu mỗi bài,1165câu có đáp án/108câu bỏ trống. Điểm lưu khớp bộ chấm cũ; không có khóa đáp án khác nhau theo mã hoặc theo nội dung giữa các em. Nguyên nhân cụ thể: key số thuần so với trả lời có đúng đơn vị. Dự kiến25câu của7học sinh được điều chỉnh; báo cáo riêng (có tên/điểm/mã lượt) tại `.local/exam-audit-20261025/danh-sach-de-nghi-dieu-chinh.md`, CSV và review.json cùng thư mục, bị Git ignore. **Chưa thay điểm/đáp án/sổ tay hoặc snapshot production.** Câu đúng/sai “a=-500.x … ω=10rad/s” có mâu thuẫn đề/lời giải; chưa tự đổi key hay đề nghị đổi điểm câu đó.

Mã local: đọc direct Word vertAlign và Equation chỉ số đơn giản thành `^{…}`/`_{…}`, render React sup/sub an toàn trong luyện/ôn/phòng thi và preview nhập; không diễn giải HTML. Equation phức tạp vẫn báo chưa hỗ trợ. Dữ liệu cũ đã phẳng `x2/π2` không thể khôi phục chắc chắn; cần file Word gốc để đối chiếu trước khi cập nhật. Chấm ngắn nhận thêm đúng đơn vị được đề yêu cầu (giữ mJ/MJ phân biệt), dấu phẩy/chấm, không bỏ suffix tùy ý/không đổi đơn vị. Lượt thi mới lưu `gradingVersion:2` trong snapshot, lượt cũ không có marker tiếp tục dùng cách chấm cũ ở phòng thi/xuất/sổ tay cho tới khi giáo viên duyệt chấm lại; không migration.

Thống kê thêm from/to vào hai endpoint hiện có, xác thực khoảng ngày theo UTC+7. Tính thời gian từ daily history, tỉ lệ lượt đúng trên attempts luyện/ôn/sửa sai, điểm săn điểm theo ngày đạt thưởng tách đã duyệt/chờ duyệt, từng điểm online theo ngày nộp. CSV cùng snapshot bảng khoảng ngày, có BOM/quote/chống công thức và tên lớp/khoảng ngày; vẫn giữ xem ngày/tuần/tháng và thông tin thiếu lịch sử. Backend cũ khóa xuất mới và báo cần cập nhật Railway.

QA mới: build/typecheck đạt tại `.local/question-fixes-20261025/build-final`;42/42 backend liên quan đạt;12/12 E2E desktop/mobile đạt (52,3giây), gồm CSV khớp từng ô/khoảng ngày/cá nhân–cả lớp/BOM/formula/empty/lỗi/refresh/320–1440px, mũ và đáp án có đơn vị. Lượt đầu lỗi quyền sandbox EACCES localhost, chạy lại ngoài sandbox bằng DB riêng đạt; E2E đầu vướng payload thiếu chapterIds/selector trùng của test, đã sửa harness. Không báo các lượt lỗi thành QA đạt. Xác nhận ảnh cận cuối2/2ca đạt (10,6giây), không cộng trùng thành14ca; đã xem ảnh câu hỏi mũ trên/dưới và popup ở390px, ảnh/log tại `.local/question-fixes-20261025/visual-confirmation`.

**Chưa commit/push/deploy.** Fetch phát hiện local main e0648c2 chậm origin/main6528493 hai commit (sao chép lớp/cộng giờ thi/slide); Railway hiện SUCCESS deployment6d119f2c-f5da-447e-874f-2e2cd3d919d9 đúng6528493, không còn trạng thái cũ22/10. Đã đọc diff remote, không pull/checkout hoặc đổi các file ngoài phạm vi người dùng. Trước phát hành phải ghép bản sửa với origin/main mới nhất và kiểm thử phần giao nhau, không deploy nguyên snapshot local cũ làm mất tính năng remote. Không restart/đổi cấu hình/volume Railway.

## Push lại và thử phát hành — 22/10/2026

Theo yêu cầu “deploy lại lên git”, fetch xác nhận main/origin main cùnga683643. Bản sửa CSV đã ở Git; lượt này lưu thêm quyết định bỏ Tailwind/giữ giao diện hiện tại và kết quả Railway chặn build ngày21/10, rồi thử phát hành lại. Không đưa preview đã hủy hoặc .local/database/secrets lên Git. Không đổi runtime từ bản CSV đã kiểm thử; không chạy lại hoặc báo kết quả test cũ thành QA mới. Trước push, Railway vẫn chạy930fdf7; cần xác minh deployment mới và bundle trước khi kết luận đã deploy.

Kết quả22/10: đã push `47daf069202875b823c03d0b1c17ee09aaeacd23`, xác nhận remote khớp. Không có deployment mới sau push; đã thử lại CLI up từ snapshot runtime a683643 sau khi git diff xác nhận runtime không đổi so với47daf06. Railway vẫn từ chối **Deploys have been paused temporarily** (exit1), không có deployment mới được tạo. Bản production vẫn là930fdf7/deployment c1958684-ae97-4222-b75b-1d788d0e37ac. Git đã cập nhật; **bản CSV mới chưa triển khai thành công**. Không coi yêu cầu upload thất bại là đang xếp hàng hoặc tự động sẽ chạy. Cần thử lại sau khi Railway cho phép build; không đổi nguồn/volume/cấu hình hoặc restart dịch vụ đang chạy.

## Giữ giao diện hiện tại, bỏ bản thử Tailwind — 21/10/2026

Người dùng đã xem và quyết định bỏ bản thử, tiếp tục dùng giao diện hiện tại. Đã dừng riêng Vite5181 và chuyển thư mục thử `tailwind-preview/` cùng dependency riêng vào bản lưu bị bỏ trong `.local`, ngoài source và Git. App5173, src, package/lockfile/config chính và database không bị thay đổi. Không đưa Tailwind vào bản chính, không push/deploy. Các mục thử Tailwind bên dưới chỉ là lịch sử đã hủy; không tiếp tục triển khai từ đó. Giữ các ghi chú phát hành CSV/Railway có sẵn.

## Lịch sử đã hủy: bản thử Tailwind riêng — 21/10/2026

Theo yêu cầu thử giao diện Tailwind, tạo `tailwind-preview/` dùng lại `src/main.tsx` và toàn bộ React/nghiệp vụ hiện có, chạy riêng http://localhost:5181. Dependency Tailwind4.3.3/@tailwindcss/vite4.3.3/Vite6.4.4 và lockfile riêng; không đổi package/config/entry/CSS của app5173. CSS Tailwind biên dịch @apply có phạm vi html[data-preview=tailwind], không Preflight toàn cục/CDN. Thanh trên cùng chuyển Tailwind ↔ hiện tại, giữ hash/trang; vị trí thanh được ResizeObserver đo để không bị header/sidebar che. Giữ nav/tab, bộ cây3D và ngưỡng/quyền/cách tính dữ liệu. Thiết kế thử: xanh rừng/nền sáng, header/avatar vừa phải, bảng học sinh gọn, controls/submenu/popup đồng bộ. Chưa được duyệt làm thiết kế chính.

Dùng redesign-existing-projects chính và web-design-guidelines (đọc guideline Vercel mới), ưu tiên semantic/focus/contrast/giảm chuyển động/bảng cuộn trong khung. Yêu cầu thử Tailwind cho phép dùng thư viện mới trong preview, không áp dụng ngoại lệ đó để migrate production. Lần xem ảnh phát hiện thanh so sánh bị fixed header che và chữ lời nhắn tối trên sidebar; đã sửa và xem ảnh cuối.

QA mới: typecheck riêng preview đạt; build cuối Vite6.4.4 đạt; 2/2 E2E desktop/mobile đạt (14,6giây), mỗi ca thử1440/768/390/320px, đổi theme không đổi hash, nav3tab/quản lý học sinh/thống kê/CSV/focus bàn phím, không tràn ngang hoặc lỗiJS. Server3340/SQLite e2e riêng, không ghi Railway. Report/ảnh `.local/tailwind-preview`; các lượt xác nhận trước không cộng trùng. Dependency ban đầu tự resolve peer Vite8; đã pin6.4.4 để khớp app trước build/test cuối. Đã bật Vite nền5181, HTTP200 và proxy health Railway ok=true/demo=false/quickLogin=false; không tự đăng nhập/ghi dữ liệu thật. Preview dùng API/database Railway như5173 nên thao tác form của người dùng vẫn ghi dữ liệu thật. Hướng dẫn `tailwind-preview/README.md`, chạy/dừng `tailwind-preview/start.ps1`. Chưa push/deploy, giữ ghi chú lỗi Railway của lượt trước.

## Phát hành CSV thống kê — 21/10/2026

Theo yêu cầu deploy, chốt bản CSV khớp bảng giáo viên và tên file kèm tên lớp lên main cho Railway tự triển khai. Fetch trước phát hành xác nhận main/origin main cùng930fdf7, không có thay đổi remote cần ghép. Chỉ gồm frontend, test và tài liệu; không sửa backend/database. Đã đối chiếu report của lượt trước: 10/10 E2E thống kê, 2/2 xác nhận tên file, build/diff check đạt; không báo các lượt này thành QA chạy mới khi push. Các ghi chú chưa push bên dưới là trạng thái trước yêu cầu phát hành. Chỉ xác nhận production sau khi kiểm tra SHA deployment và bundle thực tế.

Kết quả phát hành: đã push commit `a683643d311059eea73aa501b38c0b908c3d5e97`, xác nhận origin/main khớp. Railway vẫn chạy deployment `c1958684-ae97-4222-b75b-1d788d0e37ac` của930fdf7, chưa tạo deployment mới. Thử CLI up từ snapshot runtime/build/test trích đúng commit a683643 tại `.local/statistics-csv-20261021/release-a683643` (không dữ liệu/secrets/artifacts lớn), Railway từ chối sau upload: **Deploys have been paused temporarily**, exit1. https://status.railway.com/ ngày21/10 xác nhận sự cố Dashboard/API và builds paused (cập nhật13:40UTC); không coi sự cố20/10 đã resolved là trạng thái mới nhất. Health production vẫn ok=true/demo=false/quickLogin=false. **Chưa deploy thành công**; cần kích hoạt lại deploy sau khi Railway mở build và xác minh bundle mới, không suy push thành công là production đã cập nhật. Không thay source/volume/cấu hình dịch vụ hoặc restart bản đang chạy. Ghi chú kết quả này lưu local để lượt tiếp theo tiếp tục.

## Tên file CSV kèm tên lớp — 21/10/2026

Theo yêu cầu bổ sung, tên file CSV trong thống kê có tên lớp ở trước phạm vi học sinh/kỳ/ngày: ví dụ `greenedu-thong-ke-lop-11-2-ca-lop-day-2026-10-21.csv`. Tên lớp được chuyển không dấu và thay dấu cách, dấu /, ký tự đặc biệt bằng dấu gạch ngang để lưu được trên Windows; nội dung file vẫn giữ nguyên tiếng Việt. Áp dụng cả xuất cả lớp và cá nhân. Giữ toàn bộ thay đổi CSV trước đó; chưa push/deploy.

QA bổ sung: build TypeScript/Vite và diff check đạt; 2/2 E2E desktop/mobile đạt (17,9 giây), xác nhận tên lớp có dấu, / và ♥ được chuẩn hóa, tên file cả lớp/cá nhân đúng và nội dung vẫn khớp bảng. Report `.local/statistics-csv-20261021/filename-report.json`, server3338/SQLite e2e riêng; không ghi dữ liệu Railway.

## CSV thống kê khớp nội dung giáo viên đang xem — 21/10/2026

Xuất CSV trong popup Thống kê thời gian học dùng chính snapshot đang hiển thị và cùng các hàm định dạng ngày/thời gian của giao diện. File gồm lớp/môn/học sinh/kỳ/ngày xem, tổng ngày–tuần–tháng/tích lũy/mốc theo dõi, bảng từng học sinh khi xem cả lớp và bảng thời gian theo kỳ. Giữ thứ tự học sinh và kỳ mới nhất trước như màn hình; thời gian là giờ–phút–giây, ngày theo Việt Nam, kỳ không có lịch sử ghi Chưa có lịch sử. Bỏ dạng dữ liệu thô lặp mỗi học sinh theo từng kỳ, mã nội bộ và giây chưa định dạng. Quyết định này thay mô tả ô thiếu lịch sử để trống ở bản thiết kế cũ.

Giữ BOM UTF-8, escape dấu phẩy/ngoặc kép, chống công thức trong tên và khóa xuất khi tải/lỗi/rỗng. Chỉ sửa frontend của popup; nút xuất tiến độ ở ngoài danh sách học sinh vẫn là báo cáo riêng. Không sửa API/database hoặc thay cách tính thời gian. Local5173 dùng API/database Railway như mặc định; chưa push/deploy.

QA mới: TypeScript/Vite build đạt tại `.local/statistics-csv-20261021/build`; Prettier và diff check đạt. **10/10 E2E desktop/mobile đạt (46,7 giây)**: đối chiếu từng ô CSV với hai bảng trên màn hình cho Ngày/Tuần/Tháng, cả lớp/cá nhân, tổng tích lũy khác 0, kỳ chưa có lịch sử, BOM/escape/chống công thức, tải lại và lỗi/khóa xuất/lớp rỗng. Hai lượt đầu vướng assertion mới của test (cố định giây dù ca desktop đã ghi thêm thời gian; sau đó innerText ở details đóng trả rỗng); đã đổi sang mở Cách tính thời gian và so với giá trị thật, giữ các assertions đầy đủ. Test cũng thay kỳ vọng lời giải thích cũ bằng quy tắc triển khai hiện hành. Không đổi runtime sau build. Report cuối `.local/statistics-csv-20261021/final-report.json`; server3338 và SQLite e2e riêng, không ghi Railway. Đã bật lại frontend local5173, HTTP200 và health proxy ok=true/demo=false/quickLogin=false; chỉ đọc health, không đăng nhập hoặc tạo dữ liệu thật. Chưa commit/push/deploy.

## Lưu bộ thiết kế và tài liệu lên Git — 20/10/2026

Theo yêu cầu “push git”, bổ sung các poster giới thiệu/hồ sơ v1–v8, nguồn icon 3D đã duyệt, tài liệu thiết kế/bàn giao và đề xuất ảnh câu hỏi vào Git. Poster hiện hành là v8; các bản trước giữ làm lịch sử. Bộ icon ứng dụng đã phát hành ở commit 4e0823b và đã xác minh Railway thành công; lượt này chỉ lưu tài liệu/nguồn thiết kế, không sửa runtime hoặc dữ liệu. Các ghi chú “chưa push” trong nhật ký bên dưới mô tả thời điểm trước đợt Git này.

Không chạy lại build/E2E cho đợt chỉ thay tài liệu và artifact; kết quả 12/12 của bản icon bên dưới thuộc lượt kiểm thử trước. Kiểm tra diff và danh sách file trước commit; không đưa .local, database, secrets hoặc file khóa Word lên Git. Đề xuất ảnh câu hỏi vẫn chưa được triển khai.

## Đợt phát hành icon cấp độ 3D — 20/10/2026

Người dùng yêu cầu đưa bộ icon đã duyệt lên remote sau khi trước đó chỉ áp dụng local. Đã fetch và cập nhật main từ13c638e lên b21edc2 (lịch/chỉnh sửa kiểm tra online). Git autostash phát sinh xung đột ở ba tài liệu do cùng thêm đầu trang; đã ghép đủ phần remote và phần local sau khi xác minh phần gốc không đổi. Bản sao trước ghép tại `.local/icon-push-20261020`, autostash1a3150a giữ để khôi phục. Giữ tất cả poster, nguồn thiết kế, đề xuất ảnh câu hỏi và file khóa Word có sẵn ngoài phạm vi commit icon.

Bản phát hành thêm năm WebP320×320 alpha, tổng163.384byte tại public/assets/student-levels-3d-v1; LevelArtwork dùng SVG image, family greenedu-3d, giữ nhãn, cấp/ngưỡng, phạm vi từng chương và animation. QA mới TypeScript/Vite build đạt; 12/12 E2E desktop/mobile đạt (32,5 giây), bổ sung chạy duotone-icons cùng cấp độ/motion/vườn/roster. Server3336, SQLite e2e riêng; không dùng dữ liệu Railway. Đã xem preview thanh cấp desktop/mobile. Report và build `.local/icon-push-20261020`. Không chạy lại backend suite vì phần icon không sửa server.

Commit chỉ gồm phần tích hợp/ảnh tối ưu/test và ghi chú icon trong tài liệu; các bản poster và nguồn PNG lớn vẫn ở workspace. Railway tự triển khai từ main; không dùng deploy SQLite local. Push không đồng nghĩa đã triển khai xong, cần kiểm tra deployment và năm file ảnh production trước khi báo thành công.

Xác nhận sau push: commit `4e0823b561e520aa8b275abe9f9eaa2f93f4cbea` đã có trên origin/main. Railway deployment `c7b6c25e-4c82-40a0-bf8c-6b6084afdf18` SUCCESS, đúng SHA. HTTP health200/ok=true/demo=false/quickLogin=false; cả năm WebP production trả200/image-webp, byte và SHA-256 khớp bộ đã test. Bundle `/assets/index-CjBszAa2.js` chứa family greenedu-3d và đường dẫn ảnh mới. Báo cáo `.local/icon-push-20261020/release-verification.json`. Ghi chú kiểm tra sau phát hành này lưu tại workspace; không tạo thêm đợt deploy chỉ để đổi tài liệu.

## Pull và xác thực thời gian Railway — 20/10/2026

Theo yêu cầu kiểm tra học sinh có hơn một giờ luyện tập hôm nay, đã pull --ff-only từ70b6aae lên b21edc2; working tree ban đầu sạch. Railway CLI chưa đăng nhập, nhưng browser Railway có phiên hợp lệ: zooming-light/production/SangKienKn, deployment16d068c5-55f3-4b41-9bb5-04232376f02a hiển thị ACTIVE/Deployment successful, tiêu đề Schedule online exams and edit prepared exam settings. Health HTTP200/demo:false/quickLogin:false. Không suy SHA deployment từ tên commit.

Đọc trực tiếp /data/greenedu.sqlite bằng node:sqlite DatabaseSync với readOnly:true; không tạo session học, sửa dữ liệu, deploy hoặc push. Đúng Lê Viết Hiếu/Lớp11/2♥/ChươngI: DAO ĐỘNG. Ngày20/10 theo UTC+7 có7023,807giây (1giờ57phút3giây): phiên00:26:32 có3830,239giây,01:31:02 có15,009giây,05:27:59 có3178,559giây. Phiên01:33:02 có11849,616giây nhưng closed_reason=idle, đã bị trừ khỏi ledger. Không có study_sessions đang hoạt động khi kiểm tra khoảng08:20VN. Có5attempts practice trong ngày,4đúng/1sai, từ00:26:36 đến05:28:02. Chính sách lớp nhắc idle60/đóng120giây, tab2/4.

Đối soát tổng days của các control không bị idle/tabs với study_daily_time: toàn bộ các ngày16–20/10 của tài khoản khớp từngms, bao gồm ngày20/10; không thấy cộng trùng ở các tổng đã kiểm tra. PRAGMA quick_check=ok, foreign_key_check không có lỗi. Tuy nhiên tổng progress12517,096giây cao hơn tổng ledger/control giữ lại12397,060giây là120,036giây; chưa xác định được nguồn phần chênh cũ, không quy cho ngày20/10 hoặc tự sửa. Thời gian là heartbeat/tín hiệu tương tác do client gửi, không đồng nghĩa thời gian trả lời thực chất; chưa có log chi tiết từngheartbeat để chứng minh liên tục tập trung/gian lận. Bằng chứng số liệu riêng trong.local/study-audit-20261020.md (không đưa dữ liệu riêng lên Git).

QA mới: node --import tsx --test server/study-history.test.ts đạt9/9, database thử riêng; gồm timezone/midnight/retry/stop/rollback/aggregation/quyền. Không báo các kết quả kiểm thử phiên trước thành mới. Chỉ cập nhật tài liệu, không sửa logic ứng dụng hoặc dữ liệu production.

## Chốt Git theo yêu cầu deploy —20/10/2026

Người dùng yêu cầu “Xong deploy git” sau khi hẹn giờ/chỉnh sửa bài kiểm tra đã hoàn tất. Fetch xác nhận main/origin main cùng13c638e, không có commit remote mới. Lượt này chốt source, migration, test và tài liệu của tính năng lên main cho Railway autobuild; giữ riêng bộ poster chưa commit và phần bàn giao poster ở working tree. Không đưa database/.local/secrets hoặc thay cấu hình Railway.

Build và180/180 backend,4/4 migration xác nhận,6/6 E2E mới và2/2 xác nhận hướng dẫn cuối là của lượt triển khai ngay trước đó, đã đối chiếu report; không chạy lại hoặc báo thành lượt QA mới ở bước Git. API GitHub deployment và health production đều bị HTTP403/CONNECT403 trong môi trường cloud, nên không xác nhận được Railway phát hành. Xác minh commit remote bằng Git; push thành công không đồng nghĩa deployment thành công. Các ghi chú chưa push bên dưới là trạng thái trước yêu cầu phát hành này.

## Pull mới nhất, hẹn giờ và chỉnh sửa kiểm tra —20/10/2026

Yêu cầu mới: pull remote, thêm Hẹn giờ bắt đầu chọn ngày/giờ và sửa thông tin sau tạo. Đã fetch/fast-forward5commit từ9adbcff lên **13c638e**, tiếp nhận điều hướng giáo viên/quản lý lớp, chỉ tiêu tuần/báo cáo và quyền xóa đề mới nhất. Giữ poster chưa commit cùng ba file tài liệu; stash tạm trước pull, ghép cả cập nhật remote và mục poster khi hai file bàn giao xung đột. Không reset hoặc chỉnh dữ liệu thật.

Đã thêm checkbox Hẹn giờ bắt đầu, datetime-local theo UTC+7 và hướng dẫn giờ mở thực tế trong form. Popup sau tạo có lịch xác nhận ngày giờ/Chỉnh sửa thông tin/Đã hiểu; bản nháp thủ công vẫn Bắt đầu ngay/Để sau. Danh sách online hiển thị Đã hẹn giờ/các mốc và Chỉnh sửa thông tin. Form sửa tải đầy đủ nguồn/chương/bài/trọng số/câu upload, giữ ID buổi; đổi/hủy lịch, sửa thông tin, lỗi giữ draft/thử lại, hủy không ghi. Không yêu cầu tải lại file khi chỉ sửa metadata. Đã bắt đầu/đóng/có lượt thi khóa sửa cả API và UI; chủ lớp kiểm tra ở mọi endpoint. Bài hẹn chưa tới giờ được xóa theo popup xác nhận sẵn có.

Backend dùng chung validator/transaction cho tạo và cập nhật, thêm GET `/learning/exams/:id/edit`, POST `/learning/exams/:id/update`, capability examScheduling/examEditing. Migration chỉ thêm scheduled_start_at nullable, giữ dữ liệu cũ và gọi lại an toàn. Bài hẹn giờ chốt snapshot lúc lưu, enabled=1 cùng starts_at/closes_at cố định; started_at là mốc thông báo chuẩn bị có thể ở tương lai. API notice lọc mốc đó, vào phòng kiểm tra giờ server; không cần browser/job mở bài. Tải lại/restart không đổi lịch; vào muộn không kéo dài hạn. Bỏ lịch trả bản nháp, khởi động thủ công như cũ. Câu upload không đổi tái dùng ID, câu thay mới vẫn private; requestId chống gửi lặp, lỗi rollback cả câu/metadata/request. Chi tiết [online-exams.md](online-exams.md), thiết kế đầu [app-design.md](app-design.md).

QA mới: **180/180 backend đạt** bằng CHROMIUM_PATH=/usr/bin/chromium npm test; migration bổ sung kiểm tra mất cột/reopen xác nhận **4/4 đạt** sau đó (không cộng trùng thành184ca). TypeScript/Vite build cuối đạt tại `.local/exam-schedule-final-build`; JS chính437,49kB, phần Learning khoảng46kB; không đổi dependency. Lượt E2E rộng28ca: **26đạt/2lỗi harness** vì popup thông báo hợp lệ che navbar khi test đổi tài khoản sang học sinh. Đã sửa test đóng thông báo bằng Đã hiểu/Để sau trước điều hướng, giữ assertions tự mở/không gọi open/vào phòng/nộp bài. Lượt xác nhận **6/6 desktop/mobile đạt** trên chính SQLite E2E có dữ liệu cũ, gồm tạo/sửa/đổi/bỏ lịch/retry/reload, đề upload không cần tải lại, tự mở không cần giáo viên và nộp bài; kiểm tra input không tràn320/390px. Không coi lượt28 đầu là28/28 hoặc cộng các lượt chồng nhau thành34ca. Đã xem ảnh form hẹn giờ mobile; tinh chỉnh hướng dẫn không còn yêu cầu bấm bắt đầu thủ công khi đã hẹn giờ. Sau tinh chỉnh chữ cuối, build lại và **2/2 desktop/mobile đạt** (`.local/exam-schedule-copy-results/report.json`), đã xem ảnh mới. Không cộng lượt xác nhận trùng thành ca mới.

Config/report/log: `.local/exam-schedule.config.ts`, `.local/exam-schedule-results/report.json`, `.local/exam-schedule-recheck.config.ts`, `.local/exam-schedule-recheck-results/report.json`, `.local/exam-schedule-all-backend.log`, `.local/exam-schedule-migration.log`, `.local/exam-schedule-final-build.log`. Recheck chạy server/index/SEED_DEMO=0 trên `.local/e2e-exam-schedule-1792457645321.sqlite` (cổng3107), không chạy seed fixture lần hai. Lượt đầu cổng3106; không ghi Railway hoặc `.local/greenedu.sqlite`. Các lượt backend thăm dò trước có lỗi test URL/giá trị JSON không biểu diễn được/kỳ vọng mã thiếu câu; đã sửa đúng harness trước lượt full180/180, không bỏ ca hoặc hạ assertions. Lỗi trigger rollback500 trong log là cố ý và có xác nhận dữ liệu giữ nguyên.

Dùng redesign-existing-projects + web-design-guidelines theo AGENTS, giữ stack/nhận diện. Repo skill đã gộp tên cũ, đường dẫn raw cũ404; đọc bản redesign từ lịch sử nguồn chính thức commit e04409a461022e1b9d0e898eac6b9224e2b9dc4e tại `.local/exam-schedule/redesign.md`, lấy guideline Vercel mới. Không phải lý do xin quyền hoặc dừng công việc.

**Chưa commit/push/deploy** cho lượt này: người dùng yêu cầu pull và triển khai tính năng, không yêu cầu phát hành. API/migration/capability cần backend Railway mới; mặc định local vẫn dùng Railway cũ nên build/test riêng chưa làm tính năng xuất hiện production. Giữ nguyên bộ poster chưa commit, không đưa database/.local/secrets vào Git.

## Poster v8: bỏ nhãn GDPT 2018 — 20/10/2026

Theo yêu cầu mới “bỏ gdpt 2018 đi”, đã làm `artifacts/posters/ho-so-san-pham-2026-v8`: bỏ dòng tiêu đề chương trình, đổi đầu cột thành Mục tiêu giáo dục, bỏ ký hiệu/chú thích/liên kết chương trình ở chân trang và tên trong metadata. Căn lại tiêu đề Hỗ trợ tự học và sửa sai. Giữ bảng mục tiêu → hoạt động → minh chứng, luận điểm giáo dục, chữ A3 18,53 pt và hình nhỏ; giữ nguồn đối chiếu tại v7 như lịch sử, không xóa tài liệu. Không tạo minh họa mới.

QA mới: xem render cuối, hai PDF một trang và không còn GDPT/2018 trong chữ/metadata, đủ nội dung còn lại; giữ duy nhất link trải nghiệm, kiểm tra font/ký tự trong trang, PNG 3508 × 4961/300 dpi, QR đúng Railway. Báo cáo `.local/poster-gdpt2018/v8-verification.json`. v8 mới nhất, giữ mọi bản cũ; không sửa app/database/push/deploy hoặc các thay đổi khác.

## Poster v7: ưu tiên căn cứ và logic giáo dục — 20/10/2026

Người dùng yêu cầu chuyển trọng tâm sang luận điểm giáo dục theo GDPT 2018, phản ánh hình chiếm quá nhiều và chữ nhỏ. Đã làm v7 tại `artifacts/posters/ho-so-san-pham-2026-v7`: tiêu đề Hỗ trợ tự học và sửa sai theo CT GDPT 2018; nhu cầu → nhiệm vụ/tiêu chí theo yêu cầu cần đạt → bảng định hướng / cách dùng / minh chứng → giới hạn cấp cây → chức năng và kiểm chứng. Bảng gồm tự chủ/tự học, giao tiếp/hợp tác, giải quyết vấn đề/sáng tạo và đánh giá để điều chỉnh. Nêu vai trò thiết kế nhiệm vụ/đánh giá của giáo viên, không đồng nhất thời gian/cấp cây với năng lực hoặc tuyên bố đã tăng năng lực. Khung hình 210 × 210 chỉ 3,12% trang; chữ nội dung chính A3 18,53 pt. Banner và hình nguồn giữ nguyên, không gọi ImageGen.

Đã nghiên cứu văn bản chương trình tổng thể và môn Vật lí 2018, đối chiếu hoạt động nhóm/phản biện/luyện tập trong tài liệu và mã hiện tại. Trang Bộ có nội dung lập chỉ mục nhưng link tải trực tiếp lỗi/HTML; đã đọc văn bản gốc được đăng lại, ghi rõ cả địa chỉ gốc và bản đối chiếu trong SOURCES.md, không dùng tài liệu GDTX/dự thảo thay chương trình. QA mới: xem render cuối, PDF A0/A3 đúng một trang/đúng khổ/đủ luận điểm, chữ nằm trong trang, đo font, PNG 3508 × 4961/300 dpi, QR đúng Railway. Báo cáo `.local/poster-gdpt2018/v7-verification.json`. v7 mới nhất, giữ bản cũ và các thay đổi có sẵn; không sửa runtime/database/push/deploy hoặc tác vụ khác.

## Khảo sát chèn ảnh vào câu hỏi — 19/10/2026

Người dùng yêu cầu tìm phương án khả thi, chưa yêu cầu triển khai. Đã đọc luồng form/Word/CSV, QuestionInput, lưu phiên bản/snapshot và upload avatar. Hiện parser chặn drawing/Equation, reader chỉ đọc document.xml, validator bỏ trường ảnh. Đề xuất chọn file/kéo thả/Ctrl+V trước, nhập ảnh nhúng Word tiếp theo; media bất biến theo phiên bản, lưu BLOB SQLite ở bước đầu, API bảo vệ ảnh lời giải theo quyền công bố, đồng bộ đề tải riêng. Chi tiết và nguồn chính thức tại [question-images-proposal.md](question-images-proposal.md). Đây là đề xuất, không ghi hỗ trợ ảnh là đã hoàn thành.

Thử nghiệm mới `.local/question-images-feasibility.ts` với ZIP DOCX tổng hợp một PNG: parser hiện tại từ chối như dự kiến; phần thử nghiệm đọc rId1→word/media/chart.png đúng byte/MIME; validator hiện bỏ images. Không kiểm thử Word thực tế phức tạp hoặc clipboard, không sửa runtime/database/push/deploy. Giữ toàn bộ dirty icon3D/poster/tài liệu có sẵn. Không chạy lại backend/E2E cho công việc khảo sát này.

## Poster v6: sửa giọng văn theo góp ý — 19/10/2026

Người dùng nhận xét từ ngữ có hơi hướng AI. Đã viết lại poster tại `artifacts/posters/ho-so-san-pham-2026-v6`: câu chính “CÂY CỦA EM LỚN LÊN KHI EM HỌC.”, giới thiệu làm bài/xem câu sai/theo dõi cây; bốn cụm Vì sao làm? / Cách làm / Học sinh / Giáo viên dùng lời cụ thể, gần cách cô nói với học sinh. Bỏ “Gieo nỗ lực”, “Nuôi tri thức”, “hành trình riêng”, “sửa sai có đích”; kết quả nêu đúng chức năng đã có và dự kiến hỏi ý kiến học sinh. Vẫn ghi AI hỗ trợ viết/kiểm tra mã, tạo minh họa và cô kiểm tra bài tập; không bịa gia sư AI hoặc kết quả khảo sát.

Giữ banner/ảnh cổ thụ/cỡ chữ v5, không gọi ImageGen. QA mới xem render cuối, hai PDF đúng một trang/đúng khổ và đủ chữ mới, kiểm tra bỏ khẩu hiệu cũ, cỡ nội dung A3 14,74 pt và ký tự trong khổ, PNG 3508 × 4961/300 dpi, QR đúng Railway; ảnh nguồn khớp v5. Báo cáo `.local/poster-submission-20261019/v6-verification.json`. v6 mới nhất, giữ các bản trước, có nguồn/README. Không sửa app/database/push/deploy hoặc tác vụ Forms ở thread riêng.

## Poster v5: kiểm tra và chỉnh cỡ chữ — 19/10/2026

Người dùng yêu cầu kiểm tra cỡ chữ. Đã đo PDF A3 v4 bằng pdfplumber: nhãn mục 11,29 pt, mô tả 11,62 pt, chân trang 11,54 pt, chú thích QR 7,83 pt. Làm v5 tại `artifacts/posters/ho-so-san-pham-2026-v5`: nhãn 16,42 pt, nội dung/danh sách/chân trang đồng nhất 14,74 pt, chú thích QR 12,21 pt; câu chủ đạo giữ 42,95 pt. Tăng giãn dòng/độ đậm màu chữ, ngắt lại cột và thu minh họa 600 xuống 540 đơn vị để không đè chữ. Giữ nguyên ảnh cổ thụ/mầm cây và banner; không gọi ImageGen lại. v5 là bản mới nhất để người dùng xem, các bản cũ vẫn giữ.

QA mới: xem render cuối; hai PDF đúng một trang A0 theo mẫu/A3 và đủ nội dung, kiểm tra mọi ký tự nằm trong khổ, đo font trước/sau; PNG 3508 × 4961/300 dpi, QR đúng Railway. Báo cáo `.local/poster-submission-20261019/v5-verification.json`, có README/nguồn dàn trang. Không sửa app/database/push/deploy; giữ thay đổi có sẵn, không can thiệp tác vụ Forms ở thread riêng.

## Poster v4: cổ thụ trên sách, chữ quanh minh họa — 19/10/2026

Theo yêu cầu mới, đã tạo `artifacts/posters/ho-so-san-pham-2026-v4` với minh họa ImageGen mới: cổ thụ mọc từ sách mở, năm mầm cây vui chơi/tưới cây/chơi xích đu quanh gốc. Các cụm Nhu cầu / Ý tưởng / Học sinh chủ động / Giáo viên đồng hành nằm hai bên; giữ thông điệp lớn, banner mẫu nguyên bản, tác giả/đơn vị, năm cấp độ, vòng học, AI hỗ trợ phát triển, kết quả/hướng tiếp tục và QR. Bản v4 thay v3 làm bản mới nhất để xem, không xóa các bản cũ. Có ảnh minh họa RGBA trong assets, prompt đầy đủ và nguồn dàn trang.

QA mới: xem render cuối sau xử lý chữ đè lên lá/sách; hai PDF một trang A0 theo mẫu và A3, đủ chữ/không placeholder; PNG 3508 × 4961/300 dpi, QR đúng Railway, banner khớp nhị phân với PPTX nguồn. Lớp chữ 257 từ; minh họa 1254 × 1254/alpha 0–255. Báo cáo `.local/poster-submission-20261019/v4-verification.json`. Không sửa app/database/push/deploy, giữ thay đổi icon 3D local có sẵn. Tác vụ Google Forms đã chuyển sang thread riêng `01a1545e-1bae-7570-a3de-5a5a37399d75` theo yêu cầu, không tiếp tục ở thread poster.

## Poster v3: ý tưởng gây chú ý trước chi tiết — 19/10/2026

Người dùng yêu cầu ý tưởng phải đủ nổi bật để thu hút trước khi đọc tiếp. Đã làm bản v3 tại `artifacts/posters/ho-so-san-pham-2026-v3`: thông điệp lớn **BIẾN VIỆC HỌC THÀNH MỘT KHU VƯỜN.**, cây Kết Trái phóng lớn và bốn giai đoạn dẫn tới cây trưởng thành. Nhu cầu/chức năng theo vai trò/vòng phản hồi/AI/kết quả và hướng phát triển nằm phía dưới. Giữ nguyên banner mẫu 2026 và thông tin tác giả/đơn vị; không bịa số liệu hiệu quả hoặc AI gia sư. Đây là bản mới nhất, thay v2 về thứ tự hiện hành; tất cả bản trước vẫn giữ.

QA mới: xem render cuối sau sửa chồng cây/đường nối/nhãn; hai PDF một trang A0 theo mẫu và A3, đủ chữ và không placeholder. PNG 3508 × 4961/300 dpi; QR giải mã đúng Railway, banner so khớp nhị phân với PPTX gốc. Báo cáo `.local/poster-submission-20261019/v3-verification.json`. Có nguồn build/README/bản xem nhanh. Không thay app/database/push/deploy; giữ thay đổi icon 3D local và các file có sẵn.

## Poster hồ sơ v2: sáng tạo và đầy đủ hơn — 19/10/2026

Người dùng chưa hài lòng bản đầu và yêu cầu sáng tạo/đầy đủ hơn. Đã làm lại infographic tại artifacts/posters/ho-so-san-pham-2026-v2, giữ nguyên banner2026 và đúng thông tin tác giả/đơn vị. Trục đường nuôi cây5cấp, ba nhu cầu lớp học,8chức năng theo vai trò học sinh/giáo viên, vòng giao bài–học/sửa sai–ghi nhận–phản hồi, vườn/vinh danh, AI hỗ trợ phát triển và kết quả/hướng tiếp tục. Phân biệt kết quả web đã có với giá trị hướng tới, không bịa khảo sát/tăng điểm hoặc gia sưAI đã tích hợp. Nội dung384từ dàn dạng nhãn ngắn, đầy đủ hơn bản đầu206từ.

Đầu ra PDF A0 đúng khổ mẫu2384×3370pt, A3 và PNG3508×4961/300dpi, bản xem nhanh/nguồn build/README. Đã xem render cuối; Pypdf xác nhận đủ1trang/kích thước/tên/chức năng/không placeholder, QR giải mã đúngRailway. QA .local/poster-submission-20261019/v2-verification.json. Giữ tất cả bản cũ và thay đổi icon3D local đang chờ người dùng kiểm tra; không sửa app/database/push/deploy trong lượt poster này.

## Poster một trang theo mẫu hồ sơ 2026 — 19/10/2026

Người dùng gửi ảnh yêu cầu mẫu Canva và đề nghị sửa poster. Đã tìm đúng Mẫu Poster2026.pptx trong thư mục tài liệu Desktop; lấy nguyên banner3975×724 từ media/image1.png, kiểm tra binary không đổi. Gộp bộ3tờ thành1poster tại artifacts/posters/ho-so-san-pham-2026, gồm PDF đúng khổ gốc2384×3370pt (~A0), PDF A3, PNG3508×4961/300dpi, ảnh xem nhanh và nguồn build. Giữ Nguyễn Thị Thanh Phương/THPT Nguyễn Khuyến/thành phố Đà Nẵng, bỏ viền hướng dẫn. Có5mục: bối cảnh-đối tượng, ý tưởng5cấp, AI/cách triển khai, kết quả chức năng và nhận xét/hướng phát triển, QR sản phẩm.

AI chỉ ghi hỗ trợ lập trình/thiết kế; không hứa gia sư AI, không bịa khảo sát/tăng điểm hoặc thành tích giải thưởng. Đã xem bản render cuối sau chỉnh khoảng minh họa–mục2, kiểm tra đủ2PDF1trang/kích thước/tên/tiêu đề/không placeholder; QR ảnh cuối giải mã đúngRailway. QA .local/poster-submission-20261019/verification.json; chi tiết README trong thư mục kết quả. Giữ bộ3poster cũ và thay đổi icon3D local trước đó. Không sửa Canva trực tiếp, không đổi app/database/push/deploy trong lượt này.

## Hiện hành: icon cấp độ 3D đã duyệt, chạy local — 19/10/2026

Người dùng đã duyệt bộ preview và yêu cầu áp dụng, deploy local trước để kiểm tra. Thay hình vẽ trong LevelArtwork bằng SVG image dẫn5WebP public/assets/student-levels-3d-v1 (320×320, alpha trong suốt, tổng163.384byte); giữ svg/g80×80, class/CSS/ARIA/data-level và animation lên cấp/vườn. StudentLevelIcon đổi family greenedu-3d, giữ toàn bộ tên/ngưỡng/phạm vi lớp–môn–chương. Các vị trí dùng chung gồm thẻ chương/mốc cấp, danh sách giáo viên, vườn cá nhân/lớp và vinh danh. Quyết định này thay trạng thái chờ duyệt phía dưới; preview cũ vẫn giữ làm nguồn. Không thay backend/database.

Đã chạy npm run local: Vite nền http://localhost:5173, API/database tiếp tục Railway. Đã mở local trong browser, hiện form đăng nhập; không tự đăng nhập/ghi dữ liệu thật. Health qua proxy ok=true/demo=false/quickLogin=false. **QA mới:** TypeScript/Vite build/diff check đạt; **8/8 E2E desktop/mobile đạt (27,6 giây)** về5file ảnh/URI/mime/kích thước<50KB, đầy đủ5cấp/reload/độc lập theo chương, giáo viên/vườn, animation chỉ khi tăng cấp. Tests dùng server3330 và SQLite e2e riêng, không Railway. Xem ảnh thanh cấp desktop/mobile sau tích hợp; không tràn/đổi hình học. Log/report .local/level-3d-local-20261019. Không chạy backend suite vì không sửa server; cập nhật selector family trong duotone-icons nhưng chưa chạy file đó. Chưa push/deploy Railway. Giữ bộ poster và file khóa Word có sẵn chưa commit.

## Đề xuất chờ duyệt: bộ icon cấp độ 3D — 19/10/2026

Người dùng thích cây trong poster và yêu cầu xem preview trước khi thay bộ hiện tại. Đã tạo artifacts/design/student-levels-3d-preview với5PNG nền trong suốt1254×1254 (Mầm/Chồi/Cây Non/Đơm Hoa/Kết Trái), bảng preview2400×1680 gồm hình lớn/64px/mô phỏng thẻ chương-vườn và nguồn dàn trang. Dùng ImageGen theo ảnh cây poster tham chiếu, giữ hoa trắng/quả vàng phân biệt cấp4/5; dàn chữ riêng. Đã xem ảnh tổng thể và xác nhận cả5PNG RGBA có alpha0–255.

**Chưa được duyệt, chưa áp dụng vào app.** Giữ nguyên LevelArtwork/StudentLevelIcon và ngưỡng cấp; không đổi public/src/server/database, không push/deploy. Khi người dùng duyệt mới tích hợp, cân lại kích thước/nén ảnh và kiểm tra UI thật. Không tự coi preview là quyết định thiết kế hiện hành. Chi tiết tại artifacts/design/student-levels-3d-preview/README.md.

## Bộ poster giới thiệu GreenEdu — 19/10/2026

Đã tạo artifacts/posters/gioi-thieu-2026: 3 poster Nhu cầu → Ý tưởng → Hiện thực hóa, PDF A3 3 trang, PNG3508×4961/300dpi, ảnh tổng thể và nguồn build.py/DESIGN.md/assets. Theo yêu cầu nghiên cứu link https://ieeai.net/top-50: web extractor không mở được, nhưng trình duyệt đã xem trực tiếp Hành trình Việt Nam/COMPETECH/AI-PhysicsBook. Chỉ tham khảo bố cục/mạch vấn đề–giải pháp–triển khai–minh chứng; không sao chép số liệu/hình/logo giải thưởng. Tìm skill trên skills.sh, chọn canvas-design của anthropics/skills và đọc SKILL.md nguồn chính thức; không cài skill. Dùng ImageGen tạo ba minh họa mới; dàn chữ tiếng Việt, logo thật và QR bằng ReportLab, theo PDF skill.

QA mới: xem tổng thể ba trang render; Pypdf xác nhận3trang/tiêu đề; ảnh300dpi đúng khổ; ZXing giải mã QR ảnh cuối đúng https://greenedu.up.railway.app/. Mỗi tờ78–82từ kể cả nhận diện/chân trang. Không bịa số liệu hiệu quả hoặc tuyên bố AI đang có trong sản phẩm. Không sửa ứng dụng/dữ liệu, không push/deploy; giữ poster cũ. Đây là bộ giới thiệu dự án, tách poster hướng dẫn học sinh12/10. Nguồn/giới hạn tại artifacts/posters/gioi-thieu-2026/README.md, QA tại .local/poster-series-20261019/verification.json.

## Phát hành Railway theo yêu cầu — 19/10/2026

Người dùng yêu cầu deploy sau ba thay đổi: quyền xóa bài kiểm tra cho giáo viên, nút Xóa câu hỏi thay Ẩn câu hỏi và nhãn submenu Kiểm tra online. Kiểm tra Git không có commit mới trên origin/main; Railway liên kết SangKienKn / zooming-light / production, tự build nhánh main, volume /data hiện có. Phát hành qua commit/push GitHub, không dùng deploy SQLite local hoặc upload .local/file khóa Word. Không chỉnh cấu hình Railway hoặc dữ liệu thật.

Build release cuối đạt; kiểm thử backend176/176, xóa đề10tình huống qua hai lượt, xóa câu4/4 thuộc các lượt triển khai bên dưới. Lượt menu phát hành mới **6/6 desktop/mobile đạt (16,6 giây)** trên build cuối; report .local/release-menu-20261019-report.json. Trạng thái deployment đối chiếu trong Git/CLI Railway. Các ghi chú chưa push/deploy phía dưới là trạng thái trước yêu cầu phát hành này. Không coi push là đã deploy; xác nhận SHA và trạng thái SUCCESS cùng HTTP health/tài nguyên production sau phát hành.

## Nhãn submenu Kiểm tra online — 19/10/2026

Theo yêu cầu mới, submenu Ôn tập / Săn thưởng / Kiểm tra đổi thành **Ôn tập / Săn thưởng / Kiểm tra online**. Chỉ đổi nhãn tab cho cả giáo viên và học sinh; tiêu đề trang Kiểm tra, lối tắt sidebar học sinh, ID online-exams, URL và chức năng giữ nguyên. Thay nhãn submenu ngắn ở các quyết định lịch sử phía dưới. Giữ các thay đổi xóa bài kiểm tra/xóa câu hỏi chưa push. Cập nhật selector tab/helper trong E2E theo nhãn mới; đây là đổi chữ giao diện, không thêm ca test hoặc sửa backend/database. Kiểm tra mới TypeScript và diff check đạt; không chạy lại E2E cho thay đổi nhãn. Chưa push/deploy.

## Nút Xóa câu hỏi thay Ẩn câu hỏi — 19/10/2026

Theo ảnh người dùng, nút ở mỗi câu đang sử dụng đổi thành **Xóa câu hỏi**, icon thùng rác/màu danger, mở cùng popup và endpoint xóa nhiều câu với danh sách một ID. Popup một câu có tiêu đề Xóa câu hỏi, Hủy/Xác nhận xóa 1 câu và lời giải thích giữ lịch sử; đang xử lý chặn đóng modal/gửi lặp. Không chỉ đổi chữ trên luồng visibility: thao tác đi qua quyền/capability canDeleteQuestions và API `/chapters/:id/questions/delete` có sẵn. Câu ngừng dùng cho lượt học mới, vẫn giữ lượt làm/sổ tay/đề đã lưu; Hiện cả câu đã ẩn và Hiện lại giữ như luồng xóa nhiều câu trước. Không xóa vật lý dữ liệu lịch sử hoặc đổi backend. QA mới: TypeScript/Vite build/diff check đạt; 4/4 E2E desktop/mobile đạt (15,6 giây), gồm xóa một câu, hủy, hiện lại, xóa nhiều câu/cả bài và capability backend cũ. Lượt thăm dò có2 lỗi kỳ vọng tổng số thẻ sau khi phạm vi bài tự làm mới; đã sửa kiểm tra đúng câu biến mất và chọn lại Bài 1, giữ assertions xóa/khôi phục. Report .local/question-delete-20261019/report.json, SQLite/cổng3328 riêng. Cập nhật selector workflow theo nhãn mới, chưa chạy lại toàn file workflow; không chạy lại backend vì không thay server. Giữ phần xóa bài kiểm tra chưa push của lượt trước; chưa push/deploy trong lượt này.

## Xóa bài kiểm tra — 19/10/2026

Giáo viên sở hữu lớp có nút **Xóa bài kiểm tra** ở từng buổi trong mục Kiểm tra, gồm bài online và lịch kiểm tra cũ. Chỉ xóa đề chưa bắt đầu hoặc bài đã kết thúc/đóng; buổi đang thông báo/chờ/đang thi cần Đóng bài thi trước để thu bài. Bài hết hạn tự chốt lượt quá hạn trước khi kiểm tra điều kiện xóa. Không cho học sinh, giáo viên lớp khác hoặc admin thay quyền chủ lớp.

Hộp xác nhận nêu rõ đề và toàn bộ bài làm/điểm/kết quả của buổi sẽ bị xóa vĩnh viễn, gợi ý tải kết quả trước; Hủy là lựa chọn an toàn. Khóa nút/đóng modal khi đang xóa, lỗi giữ modal để thử lại, thành công bỏ đúng buổi/lượt khỏi danh sách và trả focus về Tạo bài kiểm tra. Giữ nguyên ngân hàng câu hỏi, tiến độ, luyện tập/sửa sai và dữ liệu buổi khác. Không thao tác xóa nào đã được thực hiện trên dữ liệu thật trong lượt phát triển này.

POST `/api/learning/exams/:id/delete` kiểm tra teacher/chủ lớp, 409 nếu buổi còn mở hoặc còn lượt active; xóa exam_tab_events, exam_activity, exam_runs, online_exam_sessions, exam_creation_requests và exam_definitions trong một transaction. Lỗi ở bất kỳ bước nào rollback toàn bộ. Không cần migration. Overview thêm capability examDeletion; frontend với backend cũ khóa nút và báo cần cập nhật Railway.

Đợt phát triển bắt đầu từ Git 1b791c3, chỉ có file khóa Word chưa track; giữ nguyên file đó, không đưa vào Git. Đã dùng redesign-existing-projects và web-design-guidelines; lấy guideline mới, xem ảnh hộp xác nhận desktop/mobile. QA mới: **176/176 backend đạt**, TypeScript/Vite build và diff check đạt. E2E lượt rộng 10 ca có8 đạt/2 dừng ở assertion cũ về việc không có tiêu đề lịch sử; sửa assertion sang kiểm tra nhóm buổi chưa có bài làm, giữ các assertions đếm/tham gia/thu bài/Excel phía sau. Chạy xác nhận hai ca desktop/mobile **2/2 đạt (28,1 giây)**; tổng10tình huống xác nhận qua hai lượt, không báo lượt đầu10/10 hoặc cộng thành12. Ca mới xóa desktop/mobile đã đạt từ lượt rộng: hủy/lỗi/thử lại/focus, draft/closed, khóa khi đang mở, student không có nút. SQLite/cổng3326 và build/log/report tại .local/exam-delete-20261019; lỗi SQLite trong test rollback là cố ý, dữ liệu giữ nguyên như assertion. Không push/deploy Railway trong lượt này; local5173 cần backend mới để bật quyền xóa. Bản Word giáo viên chưa cập nhật chức năng này.

## Chốt Git theo yêu cầu push — 19/10/2026

Người dùng yêu cầu push các thay đổi hai mốc chốt tuần (12:00 nhắc nhở, 24:00 chốt cuối) và bỏ nhãn lịch sử chưa đủ kỳ. Fetch không có commit mới trên origin/main. Kết quả kiểm thử ghi dưới là các lượt triển khai trước bước Git, không chạy lại trong bước push. Không đưa database, secrets hoặc file khóa tạm Word lên remote. Các ghi chú chưa push phía dưới thuộc thời điểm trước yêu cầu này; đối chiếu SHA remote trong Git. Push không xác nhận Railway triển khai thành công.

## Thống kê tính từ ngày triển khai — 19/10/2026

Theo yêu cầu mới, ngày/tuần/tháng đầu tiên vẫn hiển thị thời gian đã ghi nhận như bình thường, không gắn nhãn “Lịch sử chưa đủ kỳ”. Bỏ nhãn ở tổng hợp, danh sách từng học sinh và bảng kỳ; CSV ghi “Đã theo dõi” cho cả kỳ bắt đầu giữa chừng. Giữ mốc bắt đầu trong phần Cách tính thời gian. Không thay thời gian thực, không bù dữ liệu trước triển khai; kỳ hoàn toàn trước tracking vẫn là Chưa có lịch sử. Thay quyết định hiển thị partial trong các mục lịch sử phía dưới. Giữ nguyên các sửa đổi báo cáo tuần chưa push của lượt trước; không sửa backend/database hoặc deploy. Kiểm tra mới cho lượt này: TypeScript và git diff --check đạt; không chạy lại backend/E2E vì chỉ bỏ nhãn và đổi lời giải thích/CSV.

## Hiện hành: học bù sau trưa Chủ nhật và hai lần chốt — 16/10/2026

Theo yêu cầu mới, 12:00 Chủ nhật chỉ tạm chốt danh sách cho cô nhắc học sinh chưa đủ chỉ tiêu; tiếp tục cộng thời gian đến 24:00 Chủ nhật rồi chốt lần cuối (UTC+7). Tuần sau bắt đầu đúng 00:00 thứ Hai. UI có lựa chọn danh sách trưa giữ nguyên / kết quả cập nhật hoặc cuối ngày. Không tự gửi tin cho học sinh. Đặc tả [weekly-practice.md](weekly-practice.md) thay quy tắc cũ bỏ chiều Chủ nhật bên dưới.

Migration bổ sung credit trước trưa, snapshot nhắc nhở và cờ tuần được tạo trước trưa; giữ dữ liệu cũ, mở lại tuần đóng trưa nếu chưa hết ngày, không bịa giờ chiều từng bị bản trước loại. Snapshot trưa giữ nguyên cả khi học bù hoặc hủy phiên muộn; kết quả cập nhật vẫn loại giờ vi phạm. Tuần tạo sau trưa không dựng snapshot giả. Chưa push/deploy hoặc thay dữ liệu thật Railway trong lượt đổi này.

QA mới: backend **173/173 đạt**, TypeScript và Vite build đạt; **8/8 E2E desktop/mobile đạt** gồm học bù chuyển sang hoàn thành nhưng snapshot trưa vẫn chưa đạt, cấu hình/lịch sử/backend cũ. Đã xem ảnh mobile; kiểm tra UI giữ label/select, focus, hai danh sách responsive và trạng thái rỗng theo skills hiện có. SQLite/cổng3324 riêng; log .local/weekly-practice-20261016/sunday-backend.log, sunday-build.log và recheck-report.json. Lượt unit thăm dò cần cập nhật kỳ vọng tuần mới lúc 00:00 thứ Hai và tìm đúng học sinh trong fixture nhiều thành viên; bản suite cuối đạt như trên. Bản Word giáo viên chưa cập nhật hai mốc.

## Chốt Git cho báo cáo tuần — 16/10/2026

Người dùng yêu cầu push remote sau khi hoàn thành tính năng luyện tập tối thiểu mỗi tuần. Fetch xác nhận không có commit mới trên origin/main so với HEAD 39fcad4. Đợt chốt gồm mã, kiểm thử, tài liệu báo cáo tuần và bản Word hướng dẫn giáo viên đã bàn giao; không gồm database, dữ liệu học sinh hoặc secrets. Kết quả kiểm thử phía dưới là của lượt triển khai, không chạy lại trong bước Git. Các ghi chú chưa push phía dưới là trạng thái trước yêu cầu này. Đối chiếu SHA Git để xác nhận push; chưa xác nhận Railway triển khai thành công.

## Luyện tập tối thiểu mỗi tuần — 16/10/2026

Yêu cầu mới: giáo viên đặt thời gian luyện tập tối thiểu hằng tuần từ00:00thứHai đến12:00trưaChủnhật, sau hạn chia hai danh sách hoàn thành/chưa hoàn thành. Giữ toàn bộ tài liệu Word và sửa tiêu đề Markdown chưa commit của lượt trước; Git mã39fcad4 trước phát triển. Không push/deploy hoặc sửa Railway/DB local chính trong lượt mới.

Đã triển khai WeeklyPractice trong Cài đặt chung, API chủ lớp, module shared/server weekly-practice và migration bổ sung. Cộng thời gian luyện/ôn/sửa sai theo lớp/môn, cắt interval tại đúng hạn UTC+7, không tính thi hoặc chiều Chủ nhật. Lần cấu hình đầu áp dụng tuần đang mở; thay đổi sau áp dụng tuần sau. Mức/roster từng tuần giữ riêng, hai danh sách có số giây và thời gian còn thiếu, bộ chọn tuần, trạng thái tạm tính/kết thúc và thiếu lịch sử lần đầu. Credit theo session trong transaction ghi giờ; tab/idle loại đúng session, kể cả xác nhận muộn, khóa do giáo viên giữ giờ. Worker và API tự chốt sau hạn; không email hoặc bịa lịch sử những tuần downtime hoàn toàn. Chi tiết [weekly-practice.md](weekly-practice.md).

Đọc lại redesign-existing-projects/web-design-guidelines, lấy guideline mới và giữ React/CSS/nhận diện cũ. Kiểm thử dùng .local/weekly-practice-20261016, cổng3324 và SQLite e2e riêng. **QA mới:** toàn bộ backend **171/171 đạt** (15,7giây), gồm10ca weekly/API về giờ Việt Nam, đúng mốc hạn, khoảng học qua tuần, phân quyền, lớp/roster, lịch sử mức, retry, rollback và hủy phiên muộn. TypeScript và Vite build cuối đạt (main436,59kB). Lượt rộng30E2E có28đạt/2timeout harness vì tạo lớp qua API nhưng UI chưa reload danh sách. Sau thêm reload, lượt xác nhận phát hiện lỗi frontend gửi sai cấu trúc qua helper api; đã sửa thành payload minutes trực tiếp. Bản cuối **6/6 weekly desktop/mobile đạt (10,9giây)** gồm lưu thật/reload/đổi mức giữ tuần cũ, hai danh sách và chọn lịch sử, backend cũ. Không báo lượt đầu30/30; tổng30tìnhhuống được xác nhận qua các lượt, các ca chạy lại không cộng thành số mới. Xem ảnh desktop/mobile sau chỉnh padding, không tràn ngang. Report rộng .local/weekly-practice-20261016/report.json; bản cuối recheck-report.json; log backend.log/build.log. Không dùng kết quả này để khẳng định Railway đã deploy. Backend cần triển khai Railway để API mới hoạt động ở local mặc định; không coi build/test local là đã phát hành. Bản Word11trang cũ chưa có chức năng mới, không tự viết lại bản đã bàn giao.

## Tài liệu Word cho giáo viên — 16/10/2026

Đã tạo `artifacts/documents/GreenEdu_Huong_dan_giao_vien.docx` gồm11trang: tóm tắt menu, tạo lớp/tài khoản học sinh, chương/bài/ngân hàng, ôn tập, cấp độ và ngưỡng phiên, săn thưởng/duyệt điểm, kiểm tra X/Y, nhóm/gia hạn/nộp bài, vườn/thống kê, góp ý/phản biện và xử lý tình huống. Đối chiếu mã39fcad4 và đặc tả hiện hành, không lấy đường dẫn menu lịch sử. File không chứa tài khoản thật, mật khẩu hoặc dữ liệu học sinh. Đây là hướng dẫn sử dụng theo mã hiện có, không xác nhận Railway đã triển khai từng tính năng.

Tạo bằng documents skill/python-docx trong runtime đóng gói; render_docx.py thất bại vì Windows thiếu LibreOffice. Đã dùng Microsoft Word ẩn xuất PDF và Poppler đóng gói tạo ảnh11trang để kiểm tra bố cục, dấu tiếng Việt, bảng và số trang. File PDF/ảnh/script QA ở .local/teacher-guide-20261016, chỉ bàn giao Word. Không sửa mã ứng dụng hoặc database, không chạy lại test chức năng và không tự push cho lượt tạo tài liệu. Đồng thời sửa lại dòng tiêu đề Markdown đầu app-design/class-management bị chèn lệch ở lượt trước, không thay đặc tả.

## Đổi sidebar và vị trí nút Tạo bài ôn — 16/10/2026

## Submenu Quản lý lớp, yêu cầu push remote — 16/10/2026

Mục tiêu mới nhất: ba mục bên trong Quản lý lớp chia submenu giống Ôn tập, hoàn tất push remote. Git sạch ở3f52f10 trước sửa, fetch không có commit mới. Dùng lại redesign-existing-projects và web-design-guidelines, đọc skill và lấy guideline Vercel mới; giữ stack React/CSS/Be Vietnam Pro/Phosphor hiện có.

Đã thêm route class-chapters/class-general, dùng class-settings làm tab Học sinh mặc định. Ba tab có icon/keyboard/ARIA/URL/reload, sidebar cùng active Quản lý lớp. Bỏ nút cuộn class-section-links, chỉ hiện section tương ứng qua hidden. WorkspaceContent nhận contentKey tùy chọn; ba tab quản lý dùng cùng key để không unmount form/roster khi đổi tab, giữ nháp; effect tải cấu hình theo lớp/revision và trạng thái đang ở quản lý, không tải lại khi đổi giữa ba tab. Học sinh không được vào cả ba URL quản lý. Không sửa backend hoặc dữ liệu thật.

Cập nhật helper/đường đi E2E vào Chương học/Cài đặt chung; giữ assertions chức năng, bổ sung giữ nháp, default/ẩn panel, keyboard, route/reload và dock320/390/768/1440. Tests chỉ dùng server3322/SQLite .local/e2e-class-tabs-* riêng; build/config/report tại .local/class-tabs-20261016. **QA mới:** TypeScript/Vite build đạt (main430,63kB). Lượt rộng66ca có60đạt/6lỗi harness:4ca dùng selector toast trước animation và2ca đọc câu ôn trước khi chuyển câu hoàn tất. Đã sửa selector role=status bên trong toast và chờ Câu2/3 trước khi ghi nội dung, không giảm assertions; chạy xác nhận **6/6desktop/mobile đạt** trên cùng build. Tổng66tình huống được xác nhận qua hai lượt, không gọi lượt đầu66/66 hoặc cộng ca trùng. Report .local/class-tabs-20261016/report.json và recheck-report.json; bao phủ submenu/nháp/keyboard/reload/route học sinh, thống kê/CSV, cài ngưỡng, khóa luyện/săn, sắp xếp/chỉnh bài/import và bài ôn. Đã xem ảnh390/1440px; không đổi backend nên không chạy backend suite, không báo toàn bộ E2E repository đạt. Tài liệu app-design/class-management/project-status đã cập nhật; các mô tả không có submenu của lượt trước là lịch sử. Chốt commit/push origin/main theo yêu cầu sau kiểm tra; đối chiếu SHA remote trong Git, không suy Railway deploy từ Git.

## Chốt Git theo yêu cầu người dùng — 16/10/2026

Người dùng đã yêu cầu đẩy remote sau khi sửa menu và bỏ săn thưởng khỏi thẻ chương. Fetch xác nhận HEAD/origin/main cùng9adbcff trước bước chốt, không có commit remote mới. Đợt commit gồm frontend, E2E liên quan và tài liệu thiết kế/bàn giao; không gồm .local/database/secrets. Kết quả TypeScript/build, 38tình huống qua hai lượt và 6/6 xác nhận bổ sung là kết quả các lượt triển khai phía dưới, không chạy lại hoặc coi là kiểm thử mới ở bước Git. Các ghi chú chưa push bên dưới là trạng thái trước yêu cầu này. Đối chiếu Git thực tế để xác nhận commit/push; push không xác nhận Railway deploy thành công.

Bổ sung theo ảnh người dùng gửi “bỏ”: bỏ trạng thái/nút Mở/Khóa săn thưởng khỏi thẻ chương Quản lý lớp, cùng state/modal/import không còn dùng ở App. Giữ quyền luyện tập tại đây; HuntAccess ở Learning/tab Săn thưởng giữ nguyên. Ca E2E upload/khóa/dùng lại/xóa đề chuyển sang tab Săn thưởng để kiểm tra cùng nghiệp vụ; teacher-menu xác nhận thẻ quản lý lớp không còn săn thưởng. QA mới cho bổ sung: TypeScript/Vite build đạt (main430,56kB, build cùng thư mục được cập nhật); **6/6 E2E desktop/mobile đạt (29,2giây)** gồm thẻ không còn săn thưởng, menu/modal và chu trình upload → tham gia → khóa → dùng lại → xóa đề tại Săn thưởng. Lượt thăm dò có2lỗi selector strict trong assertion mới, đã scope vào chapter-list và chạy lại cả6ca đạt. Report .local/teacher-menu-20261016/remove-hunt-report.json, SQLite/cổng riêng như trên; không dùng38ca trước như kết quả mới.

Yêu cầu mới: pull dự án, đổi Ôn tập & kiểm tra thành Ôn tập; tab Săn thưởng/Kiểm tra dùng tên ngắn; đưa Quản lý lớp ra sidebar thay Kiểm tra online; nút Tạo bài ôn nằm trên Bài ôn của lớp. Đã đọc hướng dẫn/tài liệu hiện hành, dùng redesign-existing-projects và web-design-guidelines (lấy guideline Vercel mới). Git sạch trước pull, fast-forward từ bce44bc lên **9adbcff**; giữ toàn bộ tính năng animation/bài ôn từ remote.

Đã chỉnh frontend: sidebar giáo viên năm mục, Quản lý lớp mở thẳng class-settings, Lớp học của tôi chỉ còn vườn/nhóm. Giáo viên mở kiểm tra qua submenu Ôn tập, đúng mục sidebar active khi đổi tab/reload; học sinh giữ shortcut Kiểm tra, không có quyền quản lý lớp. Không đổi ID route/mã phòng hoặc backend. Tạo bài ôn chuyển khỏi WorkspaceHeading vào nội dung trước thư viện, giữ disabled/busy/modal/focus restore. Đặc tả cập nhật ở đầu app-design, review-papers, learning và class-management.

Đã cập nhật nhãn trong E2E/helper điều hướng. Assertions quản lý chương/roster/cài đặt chuyển từ ca tab lớp học sang ca sidebar trực tiếp teacher-menu, không bỏ kiểm tra chức năng. Ca focus submenu chuyển sang Ôn tập vì Quản lý lớp không còn submenu. QA dùng build/server/SQLite riêng tại .local/teacher-menu-20261016, cổng3321; không ghi Railway hoặc database local chính. QA mới: **TypeScript và Vite build đạt**, build tại .local/teacher-menu-20261016/build (main439,56kB). Lượt rộng38ca: **36đạt/2lỗi harness** vì ca submenu cũ vẫn tìm tab Lớp học của tôi khi mở Quản lý lớp. Đã chuyển ca này sang Ôn tập, chạy lại riêng **2/2desktop/mobile đạt (7giây)** trên cùng build. Tổng38tình huống đã đạt qua hai lượt, không báo lượt đầu38/38 hoặc cộng lượt chạy trùng. Bao phủ sidebar theo vai trò, route/reload, vị trí nút/tạo popup/focus, upload/lưu/tiếp tục/làm lại bài ôn, retry/chống trùng, backend cũ, icon, header và portrait320–1024px. Report rộng .local/teacher-menu-20261016/report.json; xác nhận recheck-report.json. Đã xem ảnh review-action desktop/mobile; không tràn hoặc bị dock che. Không chạy backend suite vì không sửa backend, không khẳng định toàn bộ E2E repository đạt.

Frontend local đã chạy tại http://localhost:5173, API/database vẫn Railway theo mặc định. Chưa commit/push/deploy trong đợt này; người dùng chỉ yêu cầu pull và sửa menu. Mã frontend cập nhật bằng HMR; kết quả build/test không xác nhận Railway đã phát hành.

## Chốt Git bản animation — 16/10/2026

Người dùng yêu cầu “Apply” sau khi biết animation đã hoàn tất nhưng chưa push; tiếp tục đưa bản đã kiểm thử lên origin/main để luồng autobuild hiện có nhận mã. Fetch trước chốt xác nhận HEAD/origin/main cùng7444958, không có commit remote mới. Chỉ gồm animation, kiểm thử và tài liệu bên dưới; không đưa .local/database/ảnh test/secrets lên Git. Kết quả32/32 E2E/build là của lượt triển khai15/10, đã đối chiếu report, không chạy lại hoặc báo thành lượt kiểm thử mới trong bước Git. Dùng Git thực tế để xác nhận SHA/push; việc push không xác nhận Railway deploy thành công. Các ghi chú “chưa push” bên dưới là trạng thái trước yêu cầu mới này.

## Áp dụng animation sau khi người dùng duyệt — 15/10/2026

Mục tiêu mới nhất: áp dụng đề xuất animation từ lượt tìm skill. Đã dùng `animate` + `animation-performance` của `emilkowalski/skills`, cùng hai skill thiết kế của dự án. Xem nguồn/cách tải lại tại [design-skills.md](design-skills.md), hành vi hiện hành tại đầu [app-design.md](app-design.md). Không cài thêm dependency hoặc thay backend/schema/database.

- `src/motion.css`, `src/motion.ts`: theo dõi phương thức nhập qua DOM, popup220ms vào/160ms đóng bằng X hoặc backdrop, nút nhấn120ms, reduced motion và bàn phím không chờ chuyển động. Giữ focus trap/restore, khóa cuộn và trạng thái busy trong Modal. Hủy/lưu/thao tác parent unmount vẫn đóng ngay, không trì hoãn lưu/nộp hay timer học/thi.
- `src/MotionToast.tsx`: hiện/ẩn160ms, giữ thời gian thông báo6giây, ngắt/đổi thông báo an toàn và status trợ năng. `App.tsx`: thanh tiến độ chương dùng scaleX, vẫn đúng phần trăm và ARIA. Navbar/header/nhãn hai dòng/badge đỏ giữ vị trí.
- Cây trong thẻ chương Luyện tập có nhịp280ms chỉ khi server trả thời gian tăng qua cấp với cùng ngưỡng. Hook baseline ở App ngăn phát lại khi mở trang, polling, đổi màn hoặc đổi ngưỡng; không tự cộng tiến độ. Chỉ g SVG artwork chuyển động, không thay khung icon. Bỏ transition shadow thẻ lớn và hover trên thiết bị cảm ứng.

**QA mới:** TypeScript/Vite build đạt (`.local/motion-build`, main439,67kB/gzip135,06kB); typecheck và Prettier đạt; `git diff --check` sạch. **32/32 E2E desktop/mobile đạt**, gồm8ca mới motion,6popup sau tạo kiểm tra (busy/retry/lỗi/focus),8portrait/account/nav/badge,6redesign/submenu và4learning-feedback. Lệnh: `npx playwright test --config .local/motion.config.ts e2e/motion.spec.ts e2e/redesign.spec.ts e2e/online-created-popup.spec.ts e2e/portrait-navigation.spec.ts e2e/learning-feedback.spec.ts`. Config/server/data test riêng cổng3105, `.local/e2e-motion-*.sqlite`; không đụng Railway hoặc `.local/greenedu.sqlite`. Report `.local/motion-results/report.json`; đã xem ảnh thẻ chương mobile390px. Không chạy lại backend vì không đổi backend. Không suy60/120fps từ mô phỏng; cần cảm nhận animation trên điện thoại thật. Trình duyệt thiếu `@starting-style` có fallback mở ngay.

Chưa commit/push/deploy trong lượt animation này; yêu cầu mới chỉ “Áp dụng”, AGENTS.md không cho tự push/deploy. Commit remote trước lượt này là7444958; các ghi chú Git hoàn tất bên dưới nói về đợt ôn/thi trước. Thay đổi hiện nằm trong working tree; session sau kiểm tra Git thực tế và tiếp tục theo yêu cầu mới.

## Chốt Git theo yêu cầu người dùng — 15/10/2026

Người dùng yêu cầu push remote sau khi hoàn thiện. Đợt chốt gồm ba tab ôn/thi, bài ôn có tiêu đề/Word/CSV, giữ lịch sử và bản sửa nhập sau xóa/tạo lại bài của lượt trước. Fetch xác nhận main/origin main cùng6163c03 trước commit, không có commit remote mới hoặc thay đổi ngoài phạm vi. Các câu “chưa commit/push” ở các bản ghi dưới là trạng thái trước yêu cầu này. Dùng Git thực tế để xác nhận commit/SHA remote sau chốt. QA là các lượt161backend,80E2E rộng,12xác nhận,2săn hết hạn đã ghi; không chạy lại hoặc cộng kết quả cũ thành lượt mới trong bước Git. Không đưa .local/database/ảnh test/secrets lên Git. Push main cho luồng autobuild hiện có; không tự kết luận Railway deploy thành công từ kết quả Git.

## Tách ba mục ôn/thi, tạo bài ôn theo tiêu đề và upload — 15/10/2026

Yêu cầu mới: **Ôn tập** do giáo viên tạo tiêu đề/tải đề, học sinh chọn tiêu đề để ôn; **Kiểm tra săn thưởng**; **Kiểm tra online**. Đã đọc tài liệu hiện hành và dùng redesign-existing-projects/web-design-guidelines, lấy guideline mới từ Vercel. Git origin/main vẫn `6163c03`; giữ nguyên bản sửa nhập câu hỏi sau xóa/tạo lại bài còn chưa commit ở lượt trước, không ghi đè hoặc reset dữ liệu.

Đã thêm `ReviewLibrary` tải theo nhu cầu, danh sách Bài ôn của lớp/Đang ôn, modal Tạo bài ôn có tiêu đề + Word/CSV/mẫu (nguồn ngân hàng tùy chọn), lỗi/focus/busy/giữ nháp và retry. Học sinh chọn đúng tiêu đề, tiếp tục đúng vị trí/đáp án, hoàn thành/làm lại có phiên mới; tên bài hiện trong Practice. Ôn chương/kỳ giữ ở details Ôn từ ngân hàng. Lớp hết chương đang dùng vẫn hiển thị lịch sử, chặn nút mở phiên để tránh truyền chapter rỗng. Ba tab chung giữ năm icon chính/vị trí/hai dòng/badge; URL lưu tab, giữ mã phòng thi khi reload. HomeTasks trỏ duyệt thưởng sang hunt, lịch thi sang online.

`Learning` chỉ còn săn thưởng/online, phòng thi `ExamRoom` được so sánh với HEAD và giữ nguyên nội dung. Tab săn có quản lý đề `HuntAccess` ngay tại giáo viên, giữ đường Quản lý lớp cũ; Thiết lập chương chứa học kỳ/tỷ lệ, học sinh giữ điều kiện/vé, lịch sử/duyệt điểm săn ở đây. Trạng thái mở dùng `hunt.open ?? examAllowed` đúng với modal, không dùng OR làm đề hết hạn vẫn hiện nút khóa. Online giữ upload/ngân hàng/popup Bắt đầu ngay/Để sau/nhóm buổi thi/thông báo. Lịch thi cũ và lượt cũ còn trong Online; tạo mới UI dùng online, API lịch thi vẫn tương thích.

Backend thêm POST classrooms/:id/review-papers, capability reviewPapers và metadata blueprint source/createdAt. Migration chỉ thêm review_papers/review_paper_sessions, không đổi số cột bảng cũ. Snapshot đề upload và câu private active=0 hỗ trợ attempts/sổ tay/chấm, không phát hành vào ngân hàng active. Giáo viên chủ lớp, chapter active thuộc lớp, toàn bộ câu/type/trùng/tên bài đều được kiểm tra; transaction/retry fingerprint giữ một lần tạo. Học sinh dùng reviews/answer/next/repeat cũ, private repeat lấy snapshot thay lookup ngân hàng active. Giữ gate luyện tập, khóa khi đang thi, phản hồi sai không lộ đáp án và thời gian thật. Chi tiết [review-papers.md](review-papers.md); thiết kế đầu app-design.

QA backend mới: 6/6 ca review-papers riêng đạt, rồi toàn bộ **161/161 backend đạt (32 giây)** bằng `CHROMIUM_PATH=/usr/bin/chromium npm test`; có quyền/rollback toàn bộ, retry, câu riêng, chấm sai/đúng và tiếp tục/làm lại, giới hạn/gate/thi, payload100câu >100KB, migration lặp. Lượt npm test đầu thiếu đường dẫn browser ở dev-proxy (159/161, lỗi parent+subtest), đã dùng Chromium cài sẵn thay vì cài thêm/bỏ ca; proxy4/4 và full161/161 sau đó đạt. Không cộng các lượt trùng nhau. Log `.local/review-library-backend-final.log`. TypeScript/Vite build cuối tại `.local/review-library-build`, JS chính437,68kB/gzip134,37kB, không cảnh báo500kB; không thay dependency/lockfile.

QA giao diện: lượt rộng **80 ca desktop/mobile: 78 đạt, 2 lỗi harness mobile**. Desktop40/40 đạt; mobile còn selector Bắt đầu ôn trùng giữa danh sách và ngân hàng sau dữ liệu desktop, cùng helper sửa sai dùng number cho đề typed và chạm lớp khác. Đã scope nút `.review-bank`, dùng correctAnswer cho dạng mới và chỉ sửa notebook lớp fixture đang xét (tất cả trên DB E2E). **Lượt xác nhận12/12 đạt (51,5giây)** trên chính SQLite E2E có dữ liệu cũ, SEED_DEMO=0: chạy lại2ca lỗi +8ca bài ôn/route/retry/capability +2ca lớp archive hết chương mới. Không gọi lượt80 đầu là80/80 hoặc cộng thành92ca độc lập. Hai ca timer cũ `leaving study or becoming idle`/`deduplicates blur` ngoài lượt rộng như trước; các ca session-policy/class-management và rời tab thi hiện có vẫn chạy. Lịch cũ dùng API fixture, tạo UI online được bao phủ online-management/created-popup; không bỏ assertions để báo xanh. Đã xem ảnh danh sách bài ôn desktop/mobile và submenu390px, giữ chữ/hit target/không tràn.

Sau chỉnh trạng thái săn thưởng hết hạn, build cuối đạt và **2/2 desktop/mobile đạt (8,1giây)**: đề hết hạn hiện Mở săn thưởng/tái dùng đề, đề đang mở hiện Khóa, nhãn đúng với modal. Không thay ExamRoom hoặc cơ chế điểm/vé. Tính theo ca khác nhau, phạm vi là84tìnhhuống UI qua các lượt rộng/xác nhận, không cộng các lượt trùng thành94ca và không báo toàn bộ E2E repository đạt. Chưa QA Safari/thiết bị thật hoặc triển khai Railway.

Config/log/report ở `.local/review-library.config.ts`, `.local/review-library-results/report.json`, `.local/review-library-e2e-final.log`; xác nhận ở `.local/review-library-recheck.config.ts`, `.local/review-library-recheck-results/report.json`, `.local/review-library-e2e-recheck.log`. Cổng3104/SQLite `.local/e2e-review-library-1792090189673.sqlite` riêng; recheck dùng server/index với DB cũ, không chạy e2e/start-server lần hai vì seed fixture trùng. Kiểm tra săn hết hạn ở `.local/review-library-hunt.config.ts`, `.local/review-library-hunt-results/report.json`, `.local/review-library-hunt-check.log`; build cuối `.local/review-library-build-final.log`. Các file .local/DB/ảnh không Git; không sửa Railway hoặc .local/greenedu.sqlite.

Chưa commit/push/deploy trong lượt này; cần backend Railway mới để có bài ôn từ file, UI cũ capability sẽ khóa lưu upload. Người dùng chưa yêu cầu push cho lượt này, không tự phát hành. Việc có code/build/test không xác nhận Railway đã cập nhật. Phần lỗi import bài xóa/tạo lại bên dưới vẫn nằm cùng working tree để giữ cho bước chốt Git sau.

## Sửa nhập câu hỏi sau khi xóa/tạo lại bài — 15/10/2026

Người dùng báo sau khi xóa Bài rồi tạo lại, upload file bị báo bài đã xóa/không thể lưu. Git fetch xác nhận local và origin/main cùng `6163c03`, checkout sạch trước sửa. Đã tái hiện bằng API/SQLite bộ nhớ: bài cũ `Bài 20: Dao động điều hoà` archive, tạo lại `Bài 20 - Dao động điều hòa`, nhập tên cũ hoặc biến thể bị409. Nguyên nhân `resolveQuestionLesson` xét cả tên archive cùng bài đang dùng: exact match có thể chọn bài đã xóa hoặc nhiều tên gây mơ hồ.

Đã sửa resolver ưu tiên các tên chưa archive khi có tên tương đương; chỉ fallback lịch sử nếu không có bài đang dùng tương ứng để giữ chặn tự khôi phục từ file. Không đổi add/archive/schema, không đổi tên hoặc active câu cũ, không sửa dữ liệu thật. Hai bài đang dùng tương đương vẫn phải chọn chính xác; test ambiguity cũ bổ sung bài active thứ hai để kiểm tra đúng điều kiện này.

QA mới: ca tái hiện thất bại trước sửa, sau sửa **19/19 backend liên quan đạt** (`question-lesson-import`, `lesson-management`, `lesson-catalog`, `question-delete`, `question-types`), TypeScript/Vite build đạt tại `.local/lesson-recreate-build`. **10/10 E2E desktop/mobile đạt (33,8 giây)** gồm ca mới xóa bài bằng UI → tạo lại tên tương đương → upload Word theo tên file và CSV chọn bài → reload còn dữ liệu → câu cũ vẫn ẩn, cùng hồi quy xóa hàng loạt, Word50câu/chủ đề và capability cũ. API mới kiểm tra retry/chống trùng, giữ nguyên hàng câu/archive lịch sử và chặn nhập trước tạo lại/sau xóa lại. Config/report tại `.local/lesson-recreate.config.ts`, `.local/lesson-recreate-results/report.json`, cổng3103/SQLite E2E riêng. Không báo toàn bộ backend/E2E repository đã chạy.

Chưa commit/push hoặc triển khai Railway trong lượt sửa này. Theo AGENTS không tự push/deploy khi chưa có yêu cầu cho lượt mới; backend Railway cần được triển khai để bản sửa có hiệu lực. Không chỉnh database Railway hoặc `.local/greenedu.sqlite`. Các bản ghi UI phía dưới thuộc đợt đã push `6163c03`.

## UI/UX ưu tiên công việc, rút gọn chữ — 15/10/2026

Người dùng yêu cầu dùng skill thiết kế tối ưu toàn hệ thống, giảm chữ và đề xuất trước. Đã đọc `redesign-existing-projects` chính + `web-design-guidelines`, lấy guideline Vercel mới; người dùng duyệt bằng **Triển khai**. Cloud ban đầu ở `bca6afd`, fetch/fast-forward11commit lên `bce44bc`; không ghi đè các cập nhật quyền chương, đề săn thưởng, vinh danh hoặc thống kê. Phạm vi đợt này là frontend và kiểm tra giao diện, không thay backend/schema/dữ liệu thật. Quyết định mới nằm đầu [app-design.md](app-design.md).

Đã triển khai PageHeading chỉ giữ tên/thao tác/giải thích cần thiết; bỏ teacher hero, thu student hero, thẻ chương gọn, giữ cấp/tiến độ/trạng thái thật. HomeTasks GET groups+learning, ưu tiên hạn thật/thưởng chờ duyệt, có trạng thái tải/lỗi từng nguồn và retry, không báo trống khi nguồn lỗi. Mục tiêu chỉ chọn chương đang mở. Một nút Nhập câu hỏi → Word/CSV trong modal; lời giải và hướng dẫn mở khi cần, nút xóa nhiều chỉ hiện khi chọn. Quản lý lớp có nút chuyển/focus ba vùng; cài ngưỡng trình bày theo cặp, giữ validation/quyền. Nhóm có SectionTabs bốn mục, bàn phím, giữ nguyên DOM form/file khi ẩn tab và giữ quyền/giới hạn hạn nộp. Popup online ngắn, Bắt đầu ngay/Để sau giữ hành vi lưu riêng với mở thi. Tài khoản/góp ý/đăng nhập bớt lời dẫn trùng; thống kê giữ thông tin thiếu kỳ.

Learning/GroupActivities/QuestionBank tải theo nhu cầu bằng React.lazy. Boundary chỉ bao nội dung để header/nav vẫn dùng được khi tải/lỗi, có Tải lại trang; không dùng lazy cho toàn App để tránh mất khung. Build trước tách khoảng516,60kB JS chính; sau tách436,83kB minified, không còn cảnh báo chunk500kB. CSS/ảnh/font giữ stack cũ. Tất cả build/ảnh/test nằm `.local/ui-clarity-*`, database E2E riêng; không ghi Railway hoặc `.local/greenedu.sqlite`. QA bản cuối `.local/ui-clarity-shipping-build`: **TypeScript/Vite build đạt; 58/58 desktop (5,9phút) + 58/58 mobile (6,6phút) đạt**, JSON báo0unexpected/0flaky/0skipped/0errors ở cả hai lượt. Hai ca timer cũ `leaving study or becoming idle` và `deduplicates blur` ngoài phạm vi lượt này (grep-invert), không báo đã chạy toàn bộ suite/backend. Các ca quản lý phiên/tab/idle mới trong class-management vẫn chạy và đạt. Hai lượt dùng server/cổng3101/3102 và SQLite riêng; log/report tại `.local/ui-clarity-*-final.log`, `.local/ui-clarity-results/`, config tạm `.local/ui-clarity-{desktop,mobile}.config.ts` với cwd repository. Kiểm tra mới gồm năm ca UI clarity: nội dung hiện sớm ở320px, nhập Word/CSV và chọn nhiều, form cài đặt theo cặp/focus, giữ file/note khi đổi tab nhóm bằng bàn phím, lỗi nguồn việc cần làm và lỗi tải chunk/khôi phục. Hồi quy gồm account, navbar/icon/badge, nhóm/deadline/Canva/đọc chéo, Word50câu có chủ đề, dạng câu hỏi/ôn, popup online, thống kê/CSV và toàn luồng giáo viên–học sinh.

Đã xem ảnh cuối Luyện tập390px và Bài nộp nhóm; không còn số chương trang trí trùng/đè badge, cây vẫn hiện rõ, hàng quản lý chương đạt kiểm tra độ gọn sau gom link và đệm8px; nút vẫn44px. Các lượt thăm dò trước còn lỗi locator/đường đi cũ (nút cập nhật đã bỏ, roster chuyển trang, đổi tên/mô tả), đã sửa đúng harness và chạy lại; một timeout portrait khi chạy đồng thời typecheck không tái hiện trong lượt cuối. Không cộng các lượt chồng nhau thành số ca mới. Đã dừng lượt cũ khi người dùng tiếp tục sau gián đoạn và dùng kết quả58+58 mới có đầy đủ report, không dùng JSON lỗi khởi động cũ. Chưa QA Safari/thiết bị thật hoặc kiểm tra deploy Railway. Người dùng yêu cầu push; giao Git bằng commit/push origin/main, kiểm tra SHA remote sau push, không tự kết luận Railway đã phát hành.

## Quản lý chung, khóa luyện tập và đề săn thưởng — 15/10/2026

**Git hoàn tất:** đã commit/push tính năng **5bb72e5** lên origin/main và xác nhận SHA remote đúng **5bb72e5bcb314c139031520aba28bf009b50edf4**. Checkout sạch sau push mã. Các câu “chuẩn bị push” trong phần dưới là ghi trước bước Git này; không thực hiện lại tính năng/test hoặc tự suy Railway đã phát hành. Bản ghi trạng thái này được đẩy bằng commit tài liệu tiếp theo.

Yêu cầu mới: kính lúp xem thống kê cá nhân trong roster, đổi gate Kiểm tra chương thành Luyện tập, thêm gate Săn thưởng với upload/dùng lại/xóa đề, cài ngưỡng nhắc/đóng tab–idle, hoàn tất push remote. Đã đọc tài liệu hiện hành và dùng redesign-existing-projects + web-design-guidelines (guideline nguồn Vercel lấy mới). Giữ các thay đổi thống kê toàn lớp/CSV, kéo thả thứ tự chương, nhãn/icon và tài liệu đang có từ phiên trước; sẽ đưa cùng vào bản push vì đã tích hợp/kiểm thử. Không nhập/sửa dữ liệu Railway hoặc database local chính trong đợt phát triển này.

Thêm kính lúp44px/aria-label tên ở ô thời gian, mở đúng học sinh trong StudentStudyStatistics; toolbar toàn lớp/bộ lọc/CSV vẫn giữ. Quản lý chung giữ phút/cấp và bốn ngưỡng: warningTabs/closeTabs/warningIdleSeconds/closeIdleSeconds, ví dụ2/3lần và30/60giây. Owner-only, validation ngưỡng nhắc nhỏ hơn ngưỡng đóng, lưu cùng phút/cấp trong transaction. Khóa luyện tập thật trên studentcard/GETđề/start/heartbeat/attempts/review, kể cả URL cũ; server kết thúc phiên đang học, **giữ giờ đã ghi khi giáo viên khóa**, không coi giáo viên khóa là vi phạm của học sinh. Săn thưởng/thi chính thức không bị khóa theo quyền luyện tập.

Mở săn thưởng bằng modal Word/CSV1–100câu của đúng chương, tên/Xchuẩn bị/Ylàm/ngưỡng tab. Dùng lại đề có timestamp upload; khóa có checkbox xóa đề cấu hình mặc định bỏ chọn và thu lượt đang active. Chốt snapshot/đảo câu riêng/hạn chung; vào muộn không gia hạn. Retry có requestID không đổi đề/kéo giờ, đang mở không cho thay cấu hình. Xóa đề không xóa snapshot/lịch sử đã làm. Giữ cấp3/tỷ lệ/sổ tay/vé, không tự cấp đủ điều kiện. Endpoint cũ/đề ngân hàng cũ có tương thích; giao diện mới không dùng exam-access để khóa luyện tập. Kiểm tra online/theo lịch dùng quyền/lịch riêng, không gate từng chương nữa.

Tab blur+hidden dedup; trước ngưỡng đóng thì luyện tập pause/không ghi giờ ngoài trang, nhắc bằng popup. Đạt tab/idle đóng phiên/giữ đăng nhập và câu trả lời/sổ tay, **loại giờ của đúng phiên vi phạm** khỏi progress và lịch sử ngày bằng ledger/transaction, giữ mọi phiên trước. Delay/retry offline được lưu chờ, tới muộn sau khi đã có phiên mới vẫn chỉ trừ phiên cũ và không trừ hai lần. Không dùng giờ phiên đang mở để cấp vé/điểm mốc. Worker server và request xử lý hết ngưỡng; polling không tính tương tác. Chỉ pointer/key/wheel/touch thật làm mới activity, không dùng scroll do focus/layout làm giả thao tác. Phòng thi tự nộp đáp án đã lưu; gửi tab vi phạm trước đáp án chưa đồng bộ, sau đóng không nhận thêm. Policy lớp giới hạn tab nếu chặt hơn đề; lượt cũ nhận một grace rollout cho activity, không kéo deadline hoặc đặt lại activity đã có khi restart. Không thêm kỷ luật tài khoản/AI/nhật ký giáo viên đầy đủ. Đọc [class-management.md](class-management.md); giao diện cập nhật đầu [app-design.md](app-design.md).

**QA mới:** TypeScript và Vite build riêng đạt. Toàn bộ backend **154/154 đạt**, gồm8ca quản lý lớp mới về quyền/validation/atomicity, URL cũ, ledger qua nửa đêm/idempotency/replay offline/quyền khác, đề riêng/reuse/xóa/đóng, retry không kéo giờ, idle không hồi sinh/tabcap và migration grace. E2E mới lượt đầu3/8 (lỗi harness statuslocator, hash không remount và eligibility dùng chung giữa project), sửa harness rồi8/8 đạt. Hồi quy lượt đầu58/64: ba ca cũ mỗi platform dùng sai trang roster, CTA Luyện tập khi đã cấp5 và hardcode3101. Sửa đúng harness/quyết định mới, **64/64 desktop/mobile đạt (3,6phút)**. Khi thay ca gate chương cũ đã vô tình bỏ hai ca liền kề, phát hiện và khôi phục nguyên chức năng ôn/ký vé/sổ tay/duyệt thưởng; không xóa coverage để báo xanh. Sau tinh chỉnh giữ giờ khi giáo viên khóa, xử lý offline muộn và tránh scroll tự sinh gia hạn idle, **lượt xác nhận release12/12 đạt (59,3giây)**:8ca UI mới +4ca ôn/hunt đã khôi phục. Không cộng các lượt chồng nhau thành một suite76ca.

Build/config/log/ảnh/databases riêng **.local/class-management-20261015/** và **.local/e2e-class-management-*.sqlite**, server3320; không ghi Railway/.local/greenedu.sqlite. Đã xem ảnh teacher/upload mobile và cập nhật fieldset/legend, kính lúp, giữ layout không tràn; test kiểm tra focus/modal/error/CSV và cũ capability. Có cảnh báo bundleJS>500kB (khoảng515kB minified), build vẫn thành công, chưa tách chunk trong đợt chức năng. Frontend5173 dùng Railway qua HMR; **không tự deploy/restart Railway**, backend cần phiên bản mới để có capability Quản lý chung/Luyện tập/Săn thưởng. Chuẩn bị commit/push theo yêu cầu; không suy runtime Railway đã cập nhật từ kết quả Git. Mã/test/tài liệu Git không gồm database, uploads học sinh, .local hoặc secrets.

## Danh sách học sinh chưa đổi mật khẩu tạm — 14/10/2026, 23:53 UTC+7

Theo yêu cầu liệt kê trong database, đã đọc Railway bằng SQLite readOnly/query_only. Snapshot23:53:02 có85student,27must_change=1 và58must_change=0;27người gồm5ởLớp11/2♥VậtLý và22ởLớp11/6Vậtlí. Cả27không còn bản ghi sessions, nhưng users chỉ có must_change/sessions chỉ token_hash-user_id-expires_at và không có bảng login audit; do logout/cấp lại mật khẩu có thể xóa phiên, không khẳng định “chưa từng đăng nhập” từ việc không có session. Báo đúng là **chưa đổi mật khẩu tạm/đang được yêu cầu đổi**. Không SELECTpassword hoặc token, đăng nhập thay người dùng hay sửa tài khoản. Danh sách tên/tài khoản riêng tại **.local/reports/hoc-sinh-chua-doi-mat-khau-20261014.md**, script/read-result ngoàiGit; không đưa dữ liệu học sinh vào docsGit. Đã đối chiếu27dòng với count và chia lớp5+22. Snapshot sẽ đổi khi đăng nhập/đổi mật khẩu/thêm học sinh; không lấy số51tài khoản cũ làm hiện tại. Không sửa mã/push/deploy; giữ phần UI chưa commit.

## Dau Tay đã đủ điều kiện Săn điểm Chương I — 14/10/2026, 23:36 UTC+7

Sau chẩn đoán thiếu57phút, người dùng yêu cầu **update tài khoản dâu tây để đủ điều kiện**. Đã thông báo điều chỉnh thủ công thời gian riêng ChươngI lên mốc tối thiểu2giờ; kiểm tra mới Railway xác nhận chỉ thiếu thời gian,0bài thi đang active. Sao lưu WAL-safe **/data/backups/dautay-hunt-chapter1-1791995757298.sqlite**, transaction chỉ UPDATE1hàng progress của dautay@greenedu.nk/ChươngI:DAOĐỘNG/Lớp11/2♥VậtLý từ3828,673→**7200giây**. Audit **/data/backups/dautay-hunt-chapter1-1791995757298.json** ghi lý do người dùng/thủ công và before/after. Đây không phải56phút học thực tế hoặc các phiên học mới; không thêm thời gian vào study_daily_time, attempts/corrections/điểm/vé, không thay mốc lớp hoặc chương/tài khoản khác.

Đối chiếu toàn bộ progress chỉ khác đúng1ô và hash40bảng còn lại giữ nguyên; quick_check ok/FK0. Kết nối chỉ đọc độc lập23:36:07 xác nhận **eligible=true**,7200/7200giây,35/44đúng≈79,5%,0câu cần sửa,3vé còn lại,giáo viên đã mở,50câu ngân hàng và0bài thi đang làm; chạy lại không cần thay đổi. Không bắt đầu Săn điểm hoặc dùng vé thay người dùng. Script/ca test/bằng chứng riêng **.local/dautay-hunt-20261014/** ngoàiGit;2/2ca độc lập đạt về dry-run/scope/mốc tối thiểu/idempotency/không hạ giờ/guard sau sửa tên cột fixture. Không sửa mã ứng dụng, deploy/restart/push hoặc .local/greenedu.sqlite. Giữ phần UI thống kê/sắp xếp chưa commit và tài liệu điều chỉnh tỷ lệ từ công việc trước. Snapshot thiếu thời gian bên dưới là trước cập nhật này; eligibility có thể thay đổi nếu học sinh trả lời sai hoặc giáo viên khóa lại.

## Chẩn đoán Dau Tay chưa vào Săn điểm Chương I — 14/10/2026, 23:29 UTC+7

Theo câu hỏi mới, đã đối chiếu mã eligibility hiện hành/Git và đọc Railway qua SSH bằng SQLite **readOnly/query_only**, không đăng nhập học sinh, gọi start/learning API có thể ghi mốc, sửa dữ liệu hoặc deploy. Production đang commit70b6aae. Đúng dautay@greenedu.nk/Lớp11/2♥VậtLý/ChươngI:DAOĐỘNG; snapshot23:29:26 có **3828,673giây (~1giờ3phút48giây)**, lớp đặt60phút/cấp nên Săn điểm cần7200giây/2giờ. Còn3371,327giây (~56phút11giây); thông báo UI làm tròn lên **Cần thêm57phút học**. Đây là điều kiện duy nhất chưa đạt trong eligibility: giáo viên đã mở,35/44lượt đúng≈79,5%≥70%,0câu cần sửa,3vé chưa dùng,50câu đang dùng. Tỷ lệ khác28/31 của lần điều chỉnh trước vì snapshot hiện đã có44lượt; không lấy số cũ làm hiện tại. Không dùng tổng thời gian chương khác để mở ChươngI. Script đọc riêng .local/inspect-dautay-hunt-readonly-20261014.mjs ngoàiGit; dữ liệu trên là ảnh chụp, đọc lại nếu người dùng học thêm/đổi cài đặt. Không thay phần UI thống kê/sắp xếp đang chưa commit; không chạy test vì chỉ chẩn đoán/ghi tài liệu.

## Hiện hành: nút thống kê chung và kéo thả sắp xếp chương — 14/10/2026

Theo ảnh/yêu cầu mới sau pull70b6aae, bỏ nút Thống kê trong từng dòng học sinh và toàn bộ select/cột Vị trí trên thẻ chương. Toolbar Quản lý học sinh thêm **Thống kê** ngay trước **Thêm học sinh**; popup mặc định **Tất cả học sinh**, có chọn một người từ roster đầy đủ (không theo ô tìm kiếm), giữ ngày/tuần/tháng/ngày xem, summary/tích lũy/mốc lịch sử/bảng kỳ. Cả lớp có tổng và bảng từng học sinh, bấm tên chọn người. Popup cả lớp tối đa880px để bảng đủ cột trên desktop; cá nhân giữ kích thước cũ, mobile cuộn bảng trong popup. **Xuất CSV** trong popup theo đúng người/kỳ/ngày, cả lớp xuất từng học sinh; BOM UTF-8/quote/formula guard, giữ null thành ô trống + nhãn lịch sử. Loading/lỗi/lớp rỗng khóa xuất; phản hồi cũ không lấn bộ lọc mới. Xuất CSV tiến độ ngoài toolbar vẫn giữ.

API mới **GET classrooms/:id/study-statistics** chỉ teacher chủ lớp, trả tổng cùng members[id/name/statistics] hiện tại, dùng helper lịch sử cũ đúng lớp/kể cả chương archive, không trả email/mật khẩu hoặc ghi DB. Cá nhân dùng API cũ. Không migration/đổi progress hoặc tạo lịch sử giả. Máy chủ cũ404 báo chờ cập nhật, vẫn chọn cá nhân để dùng API cũ được. Chế độ cả lớp cần backend Railway mới, chưa deploy.

Nút **Sắp xếp** Phosphor Duotone cạnh Thêm chương mở ChapterSort; kéo tay cầm bằng Pointer Events cho chuột/cảm ứng, nút44px/phím lên xuống và live announcement. Nháp giữ snapshot chương lúc mở, chỉ **Lưu thứ tự** gọi endpoint chapters/order có sẵn; Hủy/X/Escape bỏ nháp/khôi phục focus. Lỗi giữ nháp cho retry, busy chặn đóng/gửi lặp; máy chủ thiếu capability/dưới2chương khóa nút. Bỏ cột CSS trống; giữ xóa/thêm bài/access và thứ tự thống nhất toàn app. Đã sửa lỗi key popup trùng Roster gây modal sót sau lưu và nhãn select khó tìm. Không thêm thư viện hoặc đổi dữ liệu học tập. Các mô tả select vị trí/nút thống kê từng dòng phía dưới là lịch sử.

QA mới: TypeScript/build riêng .local/statistics-sort-20261014-final đạt; **14/14 API lịch sử/thứ tự chương đạt**, gồm2ca tổng lớp/quyền/lớp rỗng mới. Lượt E2E trước **22/22 desktop/mobile đạt** gồm4ca trạng thái hoạt động. **Lượt xác nhận cuối18/18 E2E thống kê/sắp xếp đạt (1,1phút)** sau sửa max-width của popup cả lớp: CSV đúng phạm vi/kỳ/ngày/escape, full roster khi tìm kiếm, API cũ/lỗi/retry/rỗng, cập nhật thời gian, drag chuột/cảm ứng, bàn phím/lưu/hủy/focus/thứ tự giữ sau reload và geometry320/390/768/1440. Đo bảng cả lớp desktop không phải cuộn ngang, mobile cuộn riêng và popup/document không overflow. Đã xem ảnh320px/desktop của popup và Quản lý lớp, HMR ChapterSort200/diff check đạt. Không báo toàn bộ suite repository đã chạy. Tất cả test ghi dữ liệu dùng server/SQLite E2E riêng, không Railway hay .local/greenedu.sqlite. Lượt đầu E2E bị dừng sau lỗi key/label, không báo xanh. Giữ phần tài liệu sửa tỷ lệ Dau Tay từ công việc đồng thời, không can thiệp dữ liệu/tác vụ đó.

Frontend chạy localhost5173 với Railway qua npm run local; **chưa commit/push/deploy đợt này**. Backend endpoint cả lớp cần triển khai riêng; capability thứ tự chương vẫn phụ thuộc bản Railway thực tế. Giữ database/file học sinh/secrets và các thay đổi đồng thời; không tự push hay chạy API SQLite local mặc định.

## Điều chỉnh tỷ lệ đúng Dau Tay Chương I — 14/10/2026

Người dùng yêu cầu58,1%→90% ở ChươngI; đã xác nhận tỷ lệ tính từ18/31lượt, không có trường đặt trực tiếp, và người dùng chọn **sửa lượt đã có thành28/31≈90,3%**. Đúng Dau Tay/dautay@greenedu.nk, lớp11/2♥ VậtLý, ChươngI:DAOĐỘNG. Transaction trên Railway chỉ sửa10attempts sai gần nhất: correct=1 và selected=correct_index của đúng revision câu hỏi; giữ31lượt, ID/câu/chế độ/thời điểm. Đây là điều chỉnh thủ công theo yêu cầu, không phải10lượt học mới hoặc bằng chứng học sinh trả lời đúng thực tế. Không tự đánh dấu sổ tay đã sửa, không cộng giờ/điểm/vé hoặc đổi chương/tài khoản khác.

Backup WAL-safe **/data/backups/adjust-dautay-chapter1-accuracy-1791994779779.sqlite**; audit trước/sau từng hàng **/data/backups/adjust-dautay-chapter1-accuracy-1791994779779.json**. So sánh toàn bộattempts với danh sách10thay đổi và hash40bảng còn lại đều đạt, quick_check ok/FK0. Ca script độc lập kiểm tra dry-run/scope/giữ sổ tay/idempotency đạt sau sửa assertion prototype SQLite; kết nối production chỉ đọc mới xác nhận **28/31=90,32258%**, hiển thị90,3%, chạy lại0thay đổi. Script/bằng chứng riêng **.local/dautay-accuracy-20261014/**, khôngGit. Không sửa mã ứng dụng, deploy/restart/push hoặc đăng nhập thử; giữ công việc thống kê/sắp xếp chương đang sửa đồng thời.

## Popup thành công tạo kiểm tra online — 14/10/2026

Người dùng yêu cầu sau lưu online thành công đổi banner thành popup nội dung **Bạn đã tạo bài kiểm tra thành công và lưu vào danh sách. Có thể bắt đầu bất cứ lúc nào ở trong danh sách.**, hai nút **Bắt đầu ngay / Đã hiểu**, hoàn tất push remote. Giữ phần thống kê chưa commit của lượt trước; đã thông báo gom vào đợt push bằng commit riêng, chốt03f8cec trước sửa popup. Git fetch đầu đợt local/originmaincbdecd9; không sửa dữ liệu/DB thật hoặc triển khai lại phần cũ. Đọc current docs/AGENTS/online-exams và dùng lại hai skill thiết kế theo AGENTS, guideline lấy mới.

Learning nhận response.id của create, chỉ online mới lưu popup state id/preparationMinutes/durationMinutes, đóng/reset title form và bỏ banner create cũ. Modal dùng giao diện có sẵn; Đã hiểu/X/Escape/backdrop khi không busy đóng và trả focus về nút tạo. Bắt đầu gọi đúng learning/exams/:id/open với snapshot ID, không dò tên hoặc gọi create lần nữa; giữ X/Y, sau open thành công đóng popup/notice phát thông báo/refresh. Busy khóa hai nút và thao tác đóng modal, có Đang bắt đầu…; lỗi giữ popup + rolealert/retry bằng cùng nút. Failure lúc create giữ form/lỗi và không popup thành công. App đã key Learning theo lớp/page nên đổi ngữ cảnh không mang popup sang lớp khác. Không thay backend, nguồn đề/quyền/snapshot/thi theo lịch hoặc popup học sinh.

QA mới: TypeScript/build **.local/online-created-popup-20261014 đạt**. Lượt E2E đầu18/20 gồm online-created-popup/online-management/online-exams/online-exam-groups desktop/mobile:14ca hồi quy đều qua,4ca popup start/lỗi qua;2ca mới reload giả định giữ lớp/page trong khi App về tổng quan/lớp mặc định. Sửa harness chọn lại learning-class/online; **lượt xác nhận cuối6/6 popup desktop/mobile đạt (34,1giây)**. Không báo một lượt20/20. Helper xác nhận đúng popup và Đã hiểu thay selector banner cũ, giữ assertions nguồn/file/tiến độ/lượt/thông báo; có trùng tên/ID, lỗi open/retry/gate busy/Escape, failure create/no success, ack/no open, geometry320/390/768/1440/reload/focus. Đã xem ảnh desktop/mobile, đúng chữ và2nút. Review theo guideline không còn vấn đề ở phần mới; dùng Modal/button/focus/error có sẵn. Test server/database riêng, không Railway/.local/greenedu.sqlite; không lấy144backend thống kê làm QA mới của đợt frontend này. Local5173 HMR GET Learning.tsx200, diff check đạt. Chốt commit/push origin/main theo yêu cầu, gồm thống kê03f8cec và popup/tài liệu trong commit riêng; fetch lại vẫn chỉ1commit local/0remote trước commit popup. Không tự deploy/restart hoặc xác minh Railway đã phát hành.

## Chốt Git thống kê thời gian theo kỳ — 14/10/2026

Yêu cầu mới sau phần thống kê là đổi popup tạo online và hoàn tất push remote; giữ phần thống kê đã hoàn thành để đưa lên cùng đợt, commit riêng trước popup. Fetch xác nhận HEAD/origin/main cùngcbdecd9, không có commit mới cần ghép; git diff --check đạt. Chỉ docs/server/shared/src/e2e, không database/.local/secrets. QA thống kê là lượt144server/14E2E/6xác nhận ghi ngay dưới, không báo thành lượt chạy mới của phiên Git. Các ghi nhận “chưa commit/push” bên dưới là trước đợt chốt này. Không tự deploy/restart Railway hoặc thao tác dữ liệu thật.

## Thống kê thời gian từng học sinh theo ngày/tuần/tháng — 14/10/2026

Yêu cầu mới: xem thống kê học tập từng học sinh theo ngày/tuần/tháng và hỏi online ở đâu. Đã giải thích nhãn ở Lớp học của tôi → Quản lý lớp → Quản lý học sinh/cột thời gian và dữ liệu cũ chỉ có tổng. Người dùng chọn **Chỉ cần nhãn đang luyện tập hiện có**, không làm presence đăng nhập. Git đầu đợt sạch maincbdecd9 đã push; không triển khai lại phần live trước hoặc chỉnh dữ liệu Dau Tay.

Schema bổ sung study_daily_time với khóa student/chapter/day và credited_ms, index student/day; study_history_tracking lưu mốc bắt đầu duy nhất lúc createApp chạy. Không đổi số cột/schema progress/study_sessions, không backfill/reset/seed tổng cũ. Heartbeat/stop dùng creditStudyInterval giữ cơ chế credit cũ, transaction progress + chia khoảng theo midnightUTC+7 + update/delete cursor phiên. Ghi ms để không mất phần giây qua nhiều nhịp, no duplicate tail sau stop hoặc heartbeat cùng timestamp; rollback cả3 khi lỗi. Khoảng trước mốc rollout thuộc tổng cũ, không biến thành lịch sử: phiên đang lưu qua deploy vẫn được credit tổng đúng nhưng ledger chỉ ghi phần sau mốc bắt đầu. Không sửa quy tắc focus/idle/gap/thi hoặc grantLearningMilestones.

GET classrooms/:id/students/:studentId/study-statistics chỉ giáo viên sở hữu, student còn membership đúng lớp; tổng hợp tất cả chương đúng lớp gồm lưu lịch sử. Filter period day/week/month, date hợp lệ≤todayVN; mặc định day/today, reject mảng/lặp/sai. Shared calendarUTC+7/tuầnMonday/chuyển tháng thật;14day/8week/12month, ba summary theo date, tổng tích lũy và trackingStartedAt. Bucket coverage none=>secondsnull, partial=>lịch sử chưa đủ kỳ, full; không tạo0đại diện dữ liệu chưa ghi. Chỉ query/read, không cộng từ đồng hồ UI hoặc attempts.

Frontend StudentStudyStatistics mở Modal từ Thống kê trong ô thời gian mỗi học sinh, Ngày/Tuần/Tháng + date selector + summary/table/bar theo số giây thật, kỳ mới ở trên; chọn ngày để xem giai đoạn cũ. Chỉ poll5giây khi visible/online, không chồng request/ghi kết quả lớp/ngày/kỳ cũ; lỗi refresh giữ source + alert/retry, đổi nguồn xóa source cũ, offline/reconnect/focus/visibility có xử lý. Backend cũ báo chờ cập nhật/kiểm tra membership, giữ roster. Modal trả focus, labels/pressed/table semantic, mobile summary một cột và geometry320/390/768/1440. Nhãn luyện tập không đổi.

QA mới: TypeScript và build .local/study-statistics-20261014-final đạt; **144/144 server đạt** gồm7ca mới timezone/Monday/leap/month, migration giữ tổng/không lịch sử giả, midnight/retry/stop, inactive/gap/expiry/rollback, scoped aggregation/ms/month/week, quyền/invalid/future/removal và phiên qua rollout. Lượt E2E đầu **14/14 desktop/mobile đạt (1,9phút)** gồm study-statistics/student-activity/class-roster: đổi mode/date/history cũ, livecredit trong modal/lỗi/retry/backend cũ, geometry/focus, giữ roster/live/corrections/honors. Sau bổ sung cutoff rollout chỉ ở backend, build cuối và **6/6 E2E thống kê desktop/mobile đạt (42,9giây)** trên server mới. Đã xem ảnh desktop/mobile, số/thanh/kỳ thiếu rõ. Mọi test server/database riêng, không Railway/.local/greenedu.sqlite; không tạo dữ liệu học giả ở production. Chưa commit/push/deploy; cần backend Railway mới để thêm bảng và bắt đầu lưu lịch sử. Giữ frontend local5173/HMR/API-DB Railway, GET component mới200; git diff --check đạt. Không tự mở API SQLite local chính.

## Dau Tay lớp 11/2: chương3 và4 chưa luyện tập — 14/10/2026

Theo yêu cầu mới, sửa riêng thời gian **Chương III: ĐIỆN TRƯỜNG** và **Chương IV: DÒNG ĐIỆN–MẠCH ĐIỆN** của Dau Tay trong Lớp11/2♥ từ3600 xuống **0giây**. Kiểm tra trước ghi xác nhận cả hai chương đã có0attempts/0corrections và không có phiên học; không cần xóa lịch sử. Transaction chỉ UPDATE2 hàng progress.seconds, giữ chươngI/II mỗi3600giây và toàn bộ các trường/bản ghi khác. Tổng thời gian lớp của tài khoản còn7200giây.

Đúng SQLite Railway `/data/greenedu.sqlite`, service SangKienKn/production. Backup WAL-safe `/data/backups/reset-study-time-dautay-11-2-ch3-ch4-1791969728453.sqlite`, audit trước/sau cùng tên `.json`; COMMIT và kết nối chỉ đọc độc lập xác nhận chươngIII/IV có0giây,0lượt,0sửa sai. Ảnh `.local/dautay-ch3-ch4-zero-20261014.png`. Không sửa mã ứng dụng, deploy/restart/push hoặc database local; giữ công việc có sẵn. Quyết định này thay riêng chươngIII/IV của lần đặt cả4chương thành1giờ trước.

## Chốt Git cập nhật thời gian luyện tập — 14/10/2026

Theo yêu cầu push remote sau khi hoàn tất tính năng, gom backend/API nhẹ, hook/frontend, CSS,3ca server/2ca E2E và tài liệu để commit/push **origin/main**. Fetch trước commit xác nhận HEAD/origin/main cùng7683297, không có commit mới cần ghép; git diff --check đạt. Chỉ9file docs/server/src/e2e, không kèm database/.local/file học sinh/secrets. Trạng thái “chưa commit/push” ở phần triển khai bên dưới là trước yêu cầu chốt Git này.

Phiên Git không chạy lại kiểm thử: TypeScript/build,137/137 server và8/8 E2E là kết quả mới của lượt triển khai ngay trước, không báo thành lượt test mới của phiên push. Push không xác nhận backend Railway đã triển khai; cần phiên bản có student-activity để nguồn cập nhật trực tiếp hoạt động. Không thao tác dữ liệu production hoặc tự deploy/restart.

## Thời gian luyện tập cập nhật trên quản lý học sinh — 14/10/2026

Người dùng làm rõ yêu cầu thống kê: muốn thời gian luyện tập cập nhật ở trang quản lý giáo viên khi một học sinh đang online. Thực hiện cập nhật phiên học hiện có, không tự chọn triển khai báo cáo ngày/tuần/tháng. Git đầu đợt sạch main7683297; giữ các quyết định/data correction đã có. Không sửa dữ liệu Railway hoặc .local/greenedu.sqlite.

Thêm GET classrooms/:id/student-activity teacher/owner-only, no-store; SQL lấy tất cả thành viên hiện tại, tổng progress của mọi chương đúng lớp (khớp roster kể cả lịch sử) và phiên study_sessions đúng lớp. Chỉ trả id/seconds/activeForMs, không email/session ID. TTL min(heartbeat30giây, idle120giây), chỉ khi active; đọc không credit thời gian/xóa dữ liệu. Không đổi heartbeat15giây, quy tắc focus/idle/credit, không migration.

useStudentActivity poll5giây khi visible/online, focus/reconnect/visibility; không chồng request, bỏ kết quả lớp/unmount cũ, trừ round-trip khỏi TTL và tự hết nhãn khi tín hiệu cũ. Bảng giữ đồng bộ đầy đủ30giây cho cấp/câu/khắc phục. Thời gian hiển thị giờ/phút + dòng giây, nhãn xanh Đang luyện tập tại ô thời gian; chỉ lấy số server đã xác nhận và ưu tiên nguồn mới hơn. Nguồn nhẹ làm tròn từng chương giống summary/roster, giữ số giây lẻ trong database. Nhãn là phiên học hoạt động, không phải online tổng quát; học sinh học lớp khác không hiện. Lỗi/mất mạng ẩn nhãn, giữ tổng đã xác nhận; thông báo/Thử lại, 404 ngừng nguồn nhẹ và báo cần backend mới. Đã xem ảnh hàng desktop/mobile, nhãn/thời gian gọn và rõ; mobile giữ bảng cuộn ngang hiện có.

QA cuối: TypeScript và build riêng **.local/live-study-20261014-final đạt**; **137/137 server đạt** gồm3ca mới: quyền/đúng lớp/không lộ session/giây lẻ khớp roster, heartbeat+stop+đọc không credit, mất heartbeat/idle hết hiệu lực. Lượt3ca đầu có2lỗi fixture dùng hàng đầu thay đúng student-demo; sửa tìm ID. TypeScript phát hiện port bị mất narrowing trong closure fixture; sửa const port. E2E đầu7/8 do nguồn nhẹ trả giây lẻ khác summary; chuẩn hóa từng chương, kiểm tra thời gian UI đúng nguồn server. **Lượt cuối8/8 E2E desktop/mobile đạt (1,3phút)** gồm student-activity/class-roster: start/heartbeat/stop tự đồng bộ không reload, lỗi503/404/retry/không mất bảng hoặc dựng trạng thái giả, giữ metric/clock/khắc phục/vinh danh. Test dùng server/database riêng, không Railway. git diff --check đạt, local5173 phục vụ hook mới200 qua HMR. Chưa commit/push/deploy. Cần backend Railway mới cho API; local5173 vẫn dùng API/database Railway thật nên hiện cảnh báo chờ máy chủ khi API chưa có. Không báo đã hoạt động production.

## Chốt Git cho các chỉnh giao diện theo ảnh — 14/10/2026

Người dùng yêu cầu push remote sau các đợt châm ngôn/thẻ/roadmap/Top1, avatar-header1,5× và thu thấp Top3. Gom mã, CSS, test và tài liệu của cả ba đợt để commit/push **origin/main**. Fetch trước commit xác nhận HEAD và origin/main cùng915f7d6, không có commit remote mới cần ghép; git diff --check đạt. Chỉ gồm docs/e2e/src, không kèm .local/database/file học sinh/secrets. Các đoạn “chưa commit/push” bên dưới là trạng thái trước yêu cầu push này.

Phiên chốt Git không chạy lại kiểm thử: QA mới đã chạy ở các lượt giao diện ngay dưới (TypeScript/build,26/26 UI ban đầu, các hồi quy workflow/online đã sửa harness,14/14 header và8/8 xác nhận,14/14 compact-honors cuối). Không báo chúng thành lượt test mới của phiên push hoặc toàn bộ E2E repository đạt. Đây là thay đổi frontend, không thêm backend/migration; push không chứng minh Railway đã phát hành bundle mới. Local5173/HMR/API-DB Railway giữ cấu hình hiện hành; chưa kiểm thử ghi production.

## Điều chỉnh thời gian Dau Tay lớp 11/2 theo yêu cầu — 14/10/2026

Người dùng yêu cầu đặt thời gian học của dautay trong lớp11/2 thành1giờ mỗi chương, sau đó đăng nhập Railway để tiếp tục. Đã xác định duy nhất tài khoản **Dau Tay**, thuộc **Lớp 11/2 ♥ / Vật Lý**, và4 chương đang dùng. Thao tác trực tiếp đúng zooming-light/production/SangKienKn, SQLite `/data/greenedu.sqlite`, qua Console đã đăng nhập; không dùng database local.

Sao lưu WAL-safe `/data/backups/adjust-study-time-dautay-11-2-1791961677559.sqlite`. Transaction có guard tài khoản/membership/danh sách4chương/không có phiên học, chỉ UPDATE4 hàng progress.seconds thành3600; COMMIT thành công. Audit trước/sau tại `/data/backups/adjust-study-time-dautay-11-2-1791961677559.json`. Kết nối chỉ đọc độc lập sau commit xác nhận DAO ĐỘNG, SÓNG, ĐIỆN TRƯỜNG, DÒNG ĐIỆN–MẠCH ĐIỆN đều3600giây, tổng14400giây. Không sửa attempts/corrections/điểm hoặc tài khoản khác. Đây là điều chỉnh dữ liệu thật do người dùng chỉ định, không phải seed/test hay bằng chứng đã học thêm.

Ảnh xác nhận `.local/dautay-time-verified-20261014.png`, không đưa database/ảnh dữ liệu lên Git. Không sửa mã ứng dụng, push, deploy hoặc restart. Giữ toàn bộ thay đổi UI và công việc có sẵn; không báo kết quả kiểm thử cũ thành mới cho thao tác dữ liệu này.

## Thu thấp Top3, bỏ chữ cấp và khoảng trắng thừa — 14/10/2026

Yêu cầu mới theo ảnh Top10: bục quá cao, chỉ icon cấp, bỏ space không cần thiết. Giữ toàn bộ thay đổi local của các đợt ảnh/header chưa commit. ClassHonors bỏ span Cấp+n ở Top3 và4–10; SVG aria-label cấp vẫn có. CSS giảm podium vàng/bạc/đồng188/174/160px desktop,168/156/144px khung≤600; gap người2px, bỏ min-height tên2dòng (tên dài vẫn clamp2/title), avatar44/36px, icon cấp24/22px; giảm padding card/thân, khoảng heading→bục20→10 và danh sách22→12px. Gold padding24/22px giữ crown bên trong; màu/medal/goldframe, ba bục chung chân và comparator/chỉ số/bar giữ nguyên. Không đổi avatar/tên header lớn của đợt trước.

QA mới: TypeScript/build .local/compact-honors-20261014-build đạt; **14/14 E2E desktop/mobile đạt (59,5giây)** gồm class-honors/class-community-layout/learning-feedback. Assertion không còn span cấp và bục vàng≤190px, geometry10 kích thước320–1920/portrait/landscape kiểm tra tên dài/chỉ số một hàng/chung chân/crown không tràn. Có ca hai vai trò/thứ tự khu vực/empty/nguồn lỗi/retry, giữ bar chính xác và các thay đổi thẻ/roadmap trước. Đã xem ảnh mobile390: bục gọn, chỉ icon cấp, số không bị cắt. Test server/database riêng, không ghi Railway/database chính; chỉ frontend. Local5173 HMR, chưa commit/push.

## Avatar/tên tài khoản header phóng1,5lần — 14/10/2026

Theo ảnh mới “avatar, name hơi nhỏ, cần phóng to x1.5”, sửa scoped trong portrait-navigation.css: .topbar .profile avatar34→51px mobile≤700,40→60px màn lớn; tên calc(text-label×1,5)=21px, line-height1,3/text-wrap balance. Nút avatar flex không co, áp dụng ba vai trò; giữ avatar roster/Top10/form tài khoản và chữ vai trò. Giữ mọi thay đổi chưa commit của đợt bốn ảnh trước. Sticky header/offset tự đo ResizeObserver hiện có, scroll-margin focus đổi từ130px cố định sang offset header+16px.

QA mới: TypeScript và build riêng .local/profile-size-20261014-build đạt; **14/14 E2E desktop/mobile đạt (57,6giây)** gồm portrait-navigation/account-popups, có assertion avatar51/60 và tên21px tại320/390/768/1024, không chạm nút tài khoản/không tràn ngang/scroll/menu/modal ba vai trò. Sau chỉnh scroll-margin cuối, build .local/profile-size-20261014-final và **8/8 E2E portrait desktop/mobile đạt (43,8giây)**. Đã xem ảnh student portrait: tên đủ, avatar lớn hơn, nút và chọn lớp tách rõ. Chỉ test trên server/database riêng, không ghi Railway hoặc database local chính; không sửa backend. Local5173 HMR theo chế độ Railway, GET portrait-navigation.css mới200. Chưa commit/push đợt này.

## Hiện hành: bốn ảnh chỉnh thẻ/roadmap/vinh danh, châm ngôn và chữ gọn — 14/10/2026

Yêu cầu mới sau915f7d6: châm ngôn chữ nghiêng/nhạt/ngoặc kép, giảm khoảng20% lượng chữ, đồng thời bốn ảnh có yêu cầu màu thẻ theo tiến độ, nhãn chương gọn, mốc cây lớn dần, Top1 vương miện/viền vàng và thanh tỷ lệ đúng. Git đầu đợt sạch. Dùng tiếp hai skill thiết kế, guideline lấy mới; làm React/CSS/SVG hiện có, không imagegen hoặc thư viện mới. Đã thông báo hiểu giảm số chữ là rút lời dẫn, giữ tên chức năng/số liệu.

Motto dùng q/quote CSS, italic/font-synthesis/opacity0,82 cho lời dẫn động viên trong các trang và16 lời nhắn. Rút lời dẫn tổng quan/mục tiêu/sổ tay/vườn; riêng16 nội dung notes174→136 từ (~22%, đo tách khoảng trắng), vẫn16 chủ đề/8 hình/timer10giây/pause. Giữ headline Gieo nỗ lực… đã duyệt. Thẻ luyện dùng studentLevel/levelStepSeconds thật để xám0giây, màu cũ đang học, xanh cấp5 với viền/header/progress/check; tỷ lệ chưa đủ mốc floor≤99%, CTA Luyện tập/Ôn tập lại/Chờ câu hỏi. Ôn tập lại vẫn practice như cũ, disabled giữ khi thiếu câu/bài.

ChapterTitle rút tiền tố Chương I/số khi nhận được và giữ aria/title đầy đủ; pill bo6px. Timeline nhãn hoàn thành xanh, summary thời gian >mốc cuối đỏ (học thêm, không vi phạm), lượt luyện rút còn lượt. Mốc4 lớn1,2×mốc3, mốc5 lớn1,2×mốc4, cấp5 thêm2quả/tán xanh đậm/dấu hoàn thành trên cây. CSS biến kích thước từng li để tâm vẫn khớp tick/đường; container hẹp base36/height216 để chữ không chạm summary. ClassHonors Top1 crown/viền vàng/khung trong/avatar sáng; hạng4–10 progress đúng xanh/sai đỏ dưới tỷ lệ, không bar khi total0. Comparator, quyền, cấp, điểm, progress/database và snapshot không đổi.

QA mới: TypeScript/build riêng .local/learning-feedback-20261014-verified đạt;6/6 shared comparator đạt. Lượt E2E đầu26/26 desktop/mobile đạt (learning-feedback, student-levels, class-honors, garden-note, app-polish). Đã xem ảnh desktop/mobile; sau ảnh tăng khoảng trống timeline/container và thêm assertion không chạm summary tại320/390/740landscape/768/1440. Lượt hồi quy bổ sung12/18 do selector toàn trang trùng Luyện tập với menu sau rút CTA; đã giới hạn vào chapter-grid. Hai lượt tiếp theo16/18: toàn bộ UI/cấp/Top10 và4ca workflow luyện/sửa/tạo tài khoản mới đạt;2ca online còn dùng bước cũ không xác nhận popup mời thi và chờ Về danh sách dù đã về danh sách sau practice. Đã sửa harness theo UI hiện hành, giữ kiểm tra server tự nộp/ghi giờ/nhóm/Excel và không sửa nghiệp vụ thi; **lượt online cuối2/2 desktop/mobile đạt (42,9giây)**. Không báo một lượt18/18 hoặc toàn bộ E2E repository đạt. Mọi test/fixtures dùng server/database E2E riêng, không ghi Railway/.local/greenedu.sqlite. Không lấy134 backend của đợt trước làm QA mới; không đổi backend đợt này. Ảnh cô lập timeline/Top10 dùng screenshot style tạm ẩn chrome ngoài section để header/dock không che chi tiết; geometry vẫn đo layout thật với chrome.

Local5173 đang chạy/HMR, GET App.tsx/learning-feedback.css trả200; API/DB vẫn Railway. Chỉ frontend nên không cần backend mới cho các chỉnh này. Chưa commit/push/deploy đợt ảnh mới; yêu cầu push của đợt trước đã hoàn tất915f7d6. Tài liệu current nằm đầu app-design/project-status/student-levels; tiếp tục theo yêu cầu mới của người dùng, không dùng mô tả palette/lời dẫn cũ để triển khai lại.

## Hiện hành: danh sách khi tạo chương, đổi vị trí và lối tắt khu vườn — 14/10/2026

Yêu cầu mới: hiển thị chương hiện có lúc tạo, đổi index hiển thị trong Quản lý chương, chương mới cuối danh sách, xóa bên trái đầu tên và Xem tiến độ mở khu vườn trong Lớp học của tôi; hoàn tất rồi push remote. Git đầu đợt sạch, main192f631; đã đọc tài liệu hiện hành và hai skill redesign-existing-projects/web-design-guidelines (guideline lấy mới). Không phục hồi các quyết định cũ đã bị thay.

Frontend: hộp Thêm chương học dùng chung cả hai entry liệt kê tên theo thứ tự đã lưu, danh sách cuộn/nội dung dài/empty state và thông báo vị trí chương mới. Quản lý chương dùng select Vị trí1–N để di chuyển/lưu ngay, khóa trong lúc gửi, lỗi giữ thứ tự cũ và cho thử lại; thành công tải lại nguồn, cập nhật revision/notice. Nút xóa compact44px ngay trước tên, căn đầu tên dài, giữ aria/tooltip/popup archive. Xem tiến độ đổi sang section=classes (tab Khu vườn của lớp), giữ classroom; không chuyển roster khỏi Quản lý lớp.

Backend: migration bổ sung chapter_display_order, backfill từng lớp theo rowid; không đổi chapters3cột hoặc dữ liệu học sinh. Trigger tạo chương đặt cuối lớp kể cả sau reorder/archive. POST classrooms/:id/chapters/order xác thực chủ lớp và permutation toàn bộ chương đang dùng, transaction atomic, reject payload sai/trùng/ngoài lớp/archive/danh sách thiếu do thêm-xóa đồng thời. Thứ tự dùng trong classrooms, learning eligibility/matrix và chapterLevels roster/leaderboard. Giữ tên/ID, progress, attempts, corrections, questions và snapshot cũ. Máy chủ cũ thiếu canReorderChapter chỉ hiện vị trí bị khóa kèm lời báo chờ backend.

QA mới: **134/134 kiểm thử server đạt** (5ca thứ tự mới), TypeScript đạt và Vite build riêng **.local/chapter-order-20261014-final đạt**. E2E lượt đầu12/14: hai lỗi selector mới tìm heading Khu vườn của lớp trong khi giao diện hiện hành dùng region/tab; đã sửa selector đúng region. **Lượt xác nhận cuối18/18 E2E desktop/mobile đạt (1,5phút)** gồm chapter-order/chapter-management/parent-tabs/student-levels: tạo chương/thứ tự sau reload/append/retry/capability/xóa, geometry320/390/768/844landscape/1440, lối tắt Tổng quan, menu và cấp cây/roster. Đã xem ảnh desktop1440/mobile320 và ảnh cuối sau căn icon xóa vào đầu tên dài. Mọi test ghi đều dùng server/database riêng, không ghi Railway hoặc .local/greenedu.sqlite; không dùng kết quả session trước hoặc báo toàn bộ E2E repository đã chạy.

Mã/tài liệu đi cùng đợt push origin/main theo yêu cầu; fetch trước commit xác nhận origin/main vẫn192f631. Không kèm .local/database/file học sinh/secrets. Đã chạy npm run local, frontend5173 ready/API-DB Railway theo mặc định, không khởi động API SQLite local chính. **Đổi vị trí cần backend Railway mới; push không chứng minh đã deploy**, chưa kiểm thử ghi production. Chi tiết hiện hành ở đầu app-design/question-bank/project-status.

## Hiện hành: đưa người vào bục Top3 và thu gọn — 14/10/2026

Yêu cầu sau commit83a19cf: dùng skill để avatar/tên/cấp/chỉ số nằm trong bục, cân diện tích cho mobile/desktop dọc/ngang và push Git. Áp dụng redesign-existing-projects cùng web-design-guidelines (đọc guideline mới). ClassHonors chuyển honors-winner vào honors-step, bỏ huy chương lớn lặp cuối bục, giữ medal số bên avatar/aria hạng. Cụm ba bục max800px/căn giữa, vàng242/bạc226/đồng210px, chung chân, bạc trái/vàng giữa/đồng phải. CSS container-type:inline-size và query khung≤600px dùng218/204/190px, font cqi/cột tỷ lệ rộng hơn; thích ứng landscape có sidebar chứ không chỉ theo viewport. Tên2dòng/title, ba metric icon+số một hàng. Hạng4–10/comparator/quyền/API/thứ tự thống kê→Top10→KếtTrái→vườn giữ nguyên; không thay database hoặc tiến độ.

QA mới: TypeScript/build riêng .local/podium-contained-20261014 đạt. Geometry ca Top10 mở rộng320×740,360×800,390×844,740×320,844×390,768×1024,1024×768,900×1440,1440×900,1920×1080: toàn bộ người/medal nằm trong khung, cao vàng≤260px/cụm≤800px, chênh≥12px, chung chân, metrics cùng hàng/không wrap/không overflow. Lượt đầu phát hiện97,4% wrap ở320px và số4chữ số ở landscape740px; chỉnh chia cột/font theo container, ca desktop qua sau sửa. Đã xem ảnh320px/landscape740px/desktop1440px. **Lượt cuối10/10 E2E desktop/mobile đạt (28giây)**: gồm geometry tất cả kích thước, hai vai trò/thứ tự4khu vực, ít người/rỗng/thiếu metric, nguồn lỗi/retry và focus đổi hạng. Chỉ test trên server/SQLite riêng, không ghi Railway hoặc chạy API local mặc định. Không cần chạy lại backend129test cho thay đổi JSX/CSS này; kết quả129 của đợt trước là lịch sử.

Fetch/pull và push origin/main theo yêu cầu, tài liệu đi cùng mã/test. Giữ file khóa PowerPoint ngoài Git; không đưa .local/secrets/file học sinh. Push chưa chứng minh Railway đã deploy; API honors từ đợt83a19cf vẫn cần backend tương ứng, bố cục mới hiệu lực qua HMR frontend local5173.

## Hiện hành: đồng bộ vinh danh hai vai trò và chuyển Quản lý học sinh — 14/10/2026

**Yêu cầu mới nhất thay quyết định skip roster của commit124cb18/f0ecf42:** giáo viên và học sinh tại Lớp học của tôi/Khu vườn của lớp chỉ thấy **thống kê chung → Vinh danh Top10 → Vinh danh Kết Trái cấp5 → Khu vườn chung**. ClassHonors chuyển vào ClassCommunity dùng chung. Bỏ hai bảng Những người chăm vườn/Bác sĩ cây trồng còn ở trang học sinh; không bỏ thống kê hoặc khung KếtTrái. Giữ huy chương,3 bục vàng/bạc/đồng, hạng4–10 và comparator **MAX cấp chương → câu practice đã làm riêng biệt → tỷ lệ đúng chưa làm tròn → resolved**, bằng cả4 theo tên/ID. Không tạo số liệu/đủ10 người giả.

Giáo viên tab **Quản lý lớp: Quản lý cấp độ → Quản lý chương → Quản lý học sinh**. Đổi tiêu đề roster, chuyển nguyên tìm kiếm/CSV/Thêm học sinh/sổ tay/reset mật khẩu, giữ header đồng hồ/Câu đã khắc phục. Link Xem tiến độ ở Tổng quan dẫn tới Quản lý lớp. Dropdown chọn lớp và menu3tab giữ nguyên; không chuyển danh sách các lớp. Roster tự tải leaderboard đúng lớp,30giây/focus/online/visibility, chặn request chồng/race. Lỗi nguồn khắc phục giữ bảng/dấu— và có Thử lại thống kê.

Backend mới **GET /api/classrooms/:id/honors** dùng cùng tính toán roster nhưng chỉ trả whitelist id/name/avatarId/chapterLevels[level]/answeredQuestions/correct/total. Giáo viên sở hữu và thành viên hiện tại đọc được; người ngoài/lớp khác/đã rời bị403, thiếu phiên401, lớp không có404. Không trả email, mật khẩu, cấp lại mật khẩu hoặc các trường quản trị. GET students vẫn teacher-only. Kết hợp leaderboard có sẵn cho resolved. Không migration/reset/ghi tiến độ. Frontend honors lỗi/máy chủ cũ chỉ báo lỗi/Thử lại riêng, thống kê/KếtTrái/vườn vẫn hiện, không dựng thứ hạng giả.

QA mới: TypeScript và build riêng **.local/shared-honors-20261014-final đạt**, **129/129 server** (2ca API honors mới) và **6/6 comparator Top10 đạt**. Các lượt E2E ban đầu53/54 rồi10/14 có selector cũ cho bảng đã bỏ, heading home/khung vườn cũ; đã cập nhật theo giao diện hiện hành. Ca workflow tạo tài khoản/học/lưu kết quả mới4/4 desktop/mobile đạt sau sửa selector. **Lượt xác nhận cuối60/60 E2E desktop/mobile đạt (2,4phút)** trên build cuối, gồm thứ tự bốn mục hai vai trò,3khung quản lý, API quyền/nguồn lỗi/retry, Top10, tìm kiếm/CSV, workflow học/sửa sai, cấp cây/vườn, menu/keyboard/navbar và xóa chương. Không báo toàn bộ E2E repository đã chạy. Đã xem ảnh student320px/desktop và trang Quản lý lớp; geometry kiểm tra cả320/390/768/1440px, giữ navbar/badge remote. Mọi test ghi dữ liệu đều dùng server/SQLite riêng, không Railway, không đổi .local/greenedu.sqlite.

Đợt này push **origin/main** theo yêu cầu sau fetch kiểm tra remote; tài liệu này đi cùng mã/test. Không đưa .local/database/file học sinh/secrets hoặc file khóa PowerPoint vào Git, không apply stash roster cũ. **Push không xác nhận Railway đã deploy**: API honors mới phải có trên Railway để frontend local/học sinh đọc Top10; chưa báo backend production đã triển khai. Không tự chạy API SQLite local hoặc deploy offline. Các mục skip/roster giữ trang lớp bên dưới là lịch sử trước yêu cầu mới này.

## Chốt phạm vi, pull và bàn giao Git — 14/10/2026

**Đã commit và push mã/tài liệu đợt này lên origin/main: `124cb18caf418f421aeba5a667bc8db614e53f08`.** Đã đối chiếu HEAD local với refs/heads/main trên remote, trùng SHA. Working tree chỉ còn file khóa PowerPoint không đưa vào Git. Bản ghi xác nhận này được gửi bằng commit tài liệu tiếp theo; Railway chưa được xác minh triển khai xong.

Người dùng xác nhận danh sách lớp là Danh sách Học sinh, sau đó **yêu cầu skip việc chuyển danh sách** và pull trước khi push toàn bộ phần đã làm. Đã bỏ thay đổi chuyển roster/honorsOnly: Danh sách Học sinh cùng Top10/vườn giữ ở Lớp học của tôi; Quản lý lớp chỉ có Quản lý chương/Quản lý cấp độ. Các mô tả chuyển roster bên dưới có nhãn lịch sử, không áp dụng lại. Giữ tất cả chỉnh submenu/menu, huy chương/Top10, thống kê/nút icon, màu trạng thái, bỏ cột cây ở bảng effort, quyền nộp nhóm/đại diện và archive chương.

Đã stash phần làm dở trong docs/e2e/server/shared/src rồi **pull fast-forward 8dc5aac → bca6afd** (gồm c92409c), khôi phục và xử lý xung đột ba tài liệu cùng portrait-navigation.spec.ts. Giữ nguyên navbar đầy đủ nhãn/hai dòng/icon không dịch và badge đỏ từ remote, không ghi đè Accounts/SidebarNavigation/portrait-navigation.css. Backup stash `7419e713a6db484d1f27d55a610135aaa736933a` giữ để phục hồi, không tự apply lại phần chuyển roster đã hủy. Stash lần pull13/10 và file khóa PowerPoint vẫn giữ.

QA trước commit: TypeScript/build riêng `.local/push-final-20261014` đạt; **127/127 kiểm thử server và6/6 comparator Top10 đạt**. E2E sau pull có lượt64/66 rồi62/66: hai fixture nhóm dùng lớp demo có học sinh do ca search thêm, sau tách lớp thử đã sửa sang đúng API memberships cho tài khoản có sẵn. **Lượt xác nhận cuối24/24 desktop/mobile đạt (1,4phút)**, chạy cả ca tạo thêm học sinh gây ảnh hưởng, phản biện, nộp nhóm và bảng chăm vườn ba cột. Các ca còn lại trong lượt rộng đạt, bao gồm navbar mới/badge, menu/keyboard, Top10/roster giữ vị trí, cấp cây, popup xóa và modal online. Không báo lượt62/66 là66/66 hoặc toàn bộ E2E repository đã xanh; ca timer cũ ngoài phạm vi vẫn ở báo cáo QA cũ. Không thay dữ liệu thật để làm test xanh; tất cả test trên DB/server riêng.

Đợt này được gom để commit/push **origin/main** theo yêu cầu, không đưa `.local`, database/CSV/file học sinh/secrets hoặc `~$...pptx` vào Git. Push không đồng nghĩa Railway đã deploy: cần xác minh backend mới trước khi báo quyền nộp mọi thành viên/xóa chương đã hoạt động trên production. Không chạy deploy offline hoặc khởi động API SQLite local mặc định.

## Bỏ cột Cây ra hoa trong bảng chăm vườn — 14/10/2026

Theo cột khoanh/gạch trong ảnh, bảng **Những người chăm vườn** chỉ còn Hạng/Học sinh/Thời gian học. Bỏ header/cell Cây ra hoa của bảng effort; bảng sửa sai và thống kê cây/vườn/Top10 giữ nguyên. Không thay comparator/API/dữ liệu; tiêu chí phụ số cây ra hoa khi cùng thời gian vẫn giữ. CSS mobile giới hạn nhãn Cây: cho bảng repairs để ô thời gian sau khi bỏ cột không bị gắn nhãn sai, ô thời gian effort dùng phần còn lại của hàng.

TypeScript/build `.local/ranking-columns-20261014` đạt; **2/2 E2E desktop/mobile mới đạt (6,3giây)**, kiểm tra header bị bỏ/thời gian giữ đúng/nhãn mobile/ties/vườn và không overflow. Test server/DB riêng, không ghi Railway. Chỉ HMR local5173, chưa commit/push; giữ các chỉnh trước và backend Xóa chương còn chờ triển khai.

## Lịch sử trước yêu cầu skip: chuyển roster, đổi tiêu đề và xóa chương — 14/10/2026

Yêu cầu mới “đẩy danh sách lớp sang quản lý lớp” được hiểu là **Danh sách Học sinh/roster** đang ở Lớp học của tôi (đã hỏi phân biệt với danh sách các lớp và thông báo giả định khi chưa có trả lời). Chuyển roster cùng tìm kiếm/CSV/sổ tay/reset mật khẩu/Thêm học sinh xuống tab Quản lý lớp, sau Quản lý cấp độ. **Khu vườn và Vinh danh Top10 giữ ở tab Khu vườn của lớp**, không chuyển bảng vinh danh. Roster tách chế độ honorsOnly; ở trang quản lý tự tải leaderboard cho Câu đã khắc phục, poll30giây/focus/reconnect/visibility và Thử lại riêng khi nguồn lỗi, không giả0. Không thêm bảng danh sách các lớp hoặc chuyển dropdown chọn lớp trên header.

Đổi **Danh sách Chương → Quản lý chương**, **Thời gian tăng cấp → Quản lý cấp độ**. Mỗi chương có nút Xóa chương cạnh Quản lý câu hỏi; modal ghi tên, số bài/câu và hỏi “Bạn có chắc chắn muốn xóa chương … không?”, Hủy/Xóa chương, chặn gửi lại khi busy, lỗi giữ popup, thành công tải lại/thông báo. Quyền canDeleteChapter do API trả; máy chủ cũ chưa có flag thì nút disabled với title chờ cập nhật, không thử gửi endpoint chưa hỗ trợ. Xóa chương đang chọn làm bộ lọc ngân hàng chuyển về chương còn tồn tại.

Backend mới: migration bổ sung bảng archived_chapters, **POST /api/chapters/:id/delete {confirm:true}**, chỉ giáo viên sở hữu lớp. Transaction idempotent giữ audit lần đầu, archive chương, tắt active câu hỏi/khóa mở thi. Không DELETE chapters/questions/lessons/progress/attempts/corrections/tickets/rewards/run/snapshot; không đổi ID hoặc schema chapters3cột. Lọc chương archive khỏi classrooms/learning/ma trận/chọn chương cho bộ ôn/bank mới; chặn thêm/sửa bài/câu và mở kiểm tra lại bằng API. Giữ lịch sử/phiên ôn/thi đã lưu, sổ tay vẫn sửa được; GET /api/chapters/:id trả metadata/summary đúng quyền cho frontend mở sửa sai của chương không còn trong danh sách. GET history câu hỏi vẫn đọc được, không phục hồi câu đã ngừng dùng. Vườn/thành tích lịch sử vẫn giữ. Không có UI khôi phục chương trong đợt này.

QA mới: TypeScript/build `.local/class-management-20261014` đạt; **30/30 kiểm thử API liên quan** đạt (gồm3 ca archive mới: quyền/xác nhận/retry, giữ lịch sử/correction/snapshot, migration/rollback), **32/32 E2E desktop/mobile lượt cuối đạt (1,2phút)**. Kiểm tra roster đúng tab/Top10 giữ chỗ, Hủy/xác nhận/chương đã chọn/capability API cũ, nguồn counts lỗi/Thử lại, search/CSV controls, menu/keyboard/density và không overflow320/390/768/1440/1920px. Đã xem ảnh quản lý lớp, local App.tsx/HMR200, diff check đạt. Kiểm thử ghi dữ liệu chỉ trên server/DB riêng; chưa xóa chương thật Railway hoặc thay database local cũ.

**Chưa commit/push/deploy đợt này. Backend Railway cần triển khai bản mới để Xóa chương dùng được; đổi tiêu đề/chuyển roster đã hiệu lực frontend local5173.** Giữ các chỉnh trước, stash/backup và file khóa PowerPoint; không báo Railway đã cập nhật chỉ vì mã/test có sẵn.

## Thu gọn Top3, huy chương mới và chống tràn bục — 14/10/2026

Theo bốn ảnh mới, thu gọn avatar/tên/cấp/chỉ số của Top3 sát bục, bỏ chiều cao tên cố định gây khoảng trống và giữ tên dài tối đa2dòng/title. Khoảng cuối chỉ số tới bục8px mobile/10px desktop; khung Vinh danh có khoảng24px với vườn phía trên. Dãy chip tiêu chí bị gạch trong ảnh bỏ khỏi phần nhìn thấy, giữ thứ tự dưới dạng văn bản trợ năng; comparator không đổi.

Riêng Top3, ba chỉ số Câu đã làm/Tỷ lệ đúng/Đã khắc phục chỉ hiện icon và số, cùng một hàng; nhãn vẫn có cho trình đọc màn hình và title khi hover. Cột tỷ lệ rộng hơn để97,4% không xuống dòng tại320px, font số thích ứng. Thay glyph Medal nhỏ bằng SVG huy chương riêng có dải ruy băng/vòng viền và số hạng ở tâm: lớn trong bục, nhỏ bên avatar, màu vàng/bạc/đồng đồng bộ bục. Không dùng ảnh bitmap hoặc thư viện mới. Medal/số nằm trọn bục đồng thấp nhất; giữ ba bục cùng chân. **Danh sách hạng4–10 (bao gồm4–7 người dùng yêu cầu giữ) và nhãn/chỉ số của các dòng đó giữ bố cục cũ**; không giảm Top10 hoặc đổi thứ tự/dữ liệu/quyền.

Áp dụng hai skill thiết kế đã có, kiểm tra guideline mới từ nguồn chính thức. TypeScript/build riêng `.local/honors-layout-20261014` đạt; **4/4 E2E desktop/mobile lượt cuối đạt (14,8giây)** trên server/SQLite riêng, tại320/360/390/768/1024/1440/1920px. Đo huy chương trong khung, ba chỉ số cùng hàng/số không wrap, khoảng sát bục, chân/vị trí/độ cao và document không overflow; tên dài, tỷ lệ thập phân, số4chữ số, ít người/rỗng/thiếu metrics/focus đổi hạng đều kiểm tra. Lượt đầu phát hiện97,4% bị wrap ở320px, đã tăng độ rộng cột; khi tăng fixture số4chữ số đã chỉnh dữ liệu ca refresh cho đúng comparator trước lượt cuối. Đã xem ảnh mobile/desktop, HMR ClassHonors.tsx200/diff check đạt. Ảnh export dài vẫn có thể hiện submenu cố định giữa ảnh như các lượt trước; không thay nav thực để xử lý ảnh export. Chưa commit/push/deploy, không ghi dữ liệu Railway, giữ thay đổi trước/file khóa PowerPoint.

## Tách số bài/câu và màu trạng thái chương — 14/10/2026

Danh sách Chương trong Quản lý lớp tách số bài và số câu thành hai nhãn: số bài nền kem/vàng, số câu nền xanh, số đậm hơn chữ. Nhãn Kiểm tra đang mở nền xanh đậm hơn (#cad9c7/chữ #285438), Kiểm tra đang khóa nền đỏ nhạt/chữ đỏ (#fff0ec/#a14c3b), giữ thông tin trạng thái bằng chữ. Giữ số thật, quyền/logic mở khóa và màu nút thao tác; không API/migration mới.

TypeScript/build riêng `.local/chapter-metadata-20261014` đạt; **4/4 E2E desktop/mobile mới đạt (14,6giây)** về mở/khóa chương, điều hướng/density roster và không overflow. Đã xem ảnh viewport desktop/mobile của trang giáo viên, xác nhận nhãn số và hai màu trạng thái. HMR App.tsx200/diff check đạt. Test server/DB riêng, không ghi thử Railway. Local5173 cập nhật, chưa commit/push; giữ thay đổi trước.

## Xóa bài chỉ bằng icon trước tên — 14/10/2026

Danh sách bài trong Quản lý lớp bỏ chữ Xóa bài khỏi từng hàng; nút Trash Duotone đặt trước tên bài, giữ màu/viền danger-outline. Hàng dùng grid44px + phần tên linh hoạt, icon không xuống dưới tên dài; vùng bấm44×44px, aria-label/title chứa tên bài. Giữ số thứ tự/số câu, quyền canManageLessons/busy và modal Hủy/Xóa bài, không đổi API hoặc cách bảo toàn lịch sử.

TypeScript/build riêng `.local/lesson-delete-icon-20261014` đạt; **2/2 E2E desktop/mobile mới đạt (6,7giây)**: icon không có chữ/nằm trước tên/vùng chạm, thêm/trùng/hủy/xóa/khôi phục. Đã xem ảnh mobile; HMR Lessons.tsx200/diff check đạt. Test tạo/xóa trên DB/server riêng, không dữ liệu Railway. Local5173 cập nhật, chưa commit/push; giữ toàn bộ thay đổi trước.

## Màu nhãn quyền kiểm tra của học sinh — 14/10/2026

Nhãn “Chờ giáo viên mở kiểm tra” trong thẻ Săn điểm dùng đỏ nhạt #fff0ec/viền #f4d3c8/chữ #a14c3b, cùng palette thông báo đỏ hiện có và giữ kiểu pill. “Giáo viên đã mở kiểm tra” giữ xanh, tăng độ đậm nền bằng pha20% xanh #497349 vào nền #eaf3e7, chữ xanh đậm #315b3e. Chỉ đổi nhãn theo examAllowed; không đổi nền toàn thẻ, quyền mở/khóa, điều kiện dự thi hoặc API.

TypeScript/build riêng `.local/exam-access-colors-20261014` đạt; **2/2 E2E desktop/mobile mới đạt (12,1giây)**, kiểm tra màu hai trạng thái cùng mở/khóa đúng chương và server từ chối lượt bắt đầu cũ. Đã xem ảnh desktop; HMR CSS200, diff check đạt. Test trên server/SQLite riêng, không ghi thử Railway. Local5173 đã cập nhật; chưa commit/push đợt chỉnh nhỏ này, giữ các thay đổi trước.

## Đổi tên menu lớp và bỏ heading vườn lặp — 14/10/2026

Theo hai ảnh mới: menu chính học sinh đổi **Khu vườn của lớp → Lớp học của tôi**; tab đầu giáo viên đổi **Lớp học của tôi → Khu vườn của lớp**. Giữ tên menu chính/h1 Lớp học của tôi của giáo viên, các route/ID và tab Hoạt động nhóm/Quản lý lớp. Bỏ h2 Khu vườn của lớp cùng dòng “Mỗi bạn một cây, cùng nhau chăm khu vườn của lớp.” trong ClassCommunity embedded của giáo viên; thống kê nằm ngay dưới submenu. Heading/mô tả vườn độc lập của học sinh vẫn giữ. Điều chỉnh này thay tên tab/h2 trong mô tả lịch sử bên dưới.

TypeScript/build riêng `.local/class-labels-20261013` đạt; **16/16 E2E desktop/mobile mới đạt (1,1phút)** về menu/tab, URL/reload/keyboard, icon, heading và bố cục. Đã xem ảnh teacher desktop/student mobile; HMR App.tsx trả200. Test trên server/DB riêng, không ghi thử Railway. Cập nhật helper điều hướng để nhận diện giáo viên bằng menu Ngân hàng câu hỏi vì cả hai vai trò nay có Lớp học của tôi. Chỉ local5173, chưa commit/push đợt này; giữ toàn bộ thay đổi trước và file khóa PowerPoint.

## Vinh danh Top10 trong Lớp học của tôi — 13/10/2026

Theo yêu cầu mới và lựa chọn1 đã trả lời, thêm bảng **Vinh danh Top10** của giáo viên giữa vườn lớp và Danh sách Học sinh: ba bục riêng **bạc/hạng2 bên trái, vàng/hạng1 cao nhất ở giữa, đồng/hạng3 bên phải thấp hơn**; bên dưới là **hạng4–10 (7 học sinh)**. Nếu lớp ít người chỉ hiện người thật, không dựng học sinh/tiến độ để đủ10. Mỗi vị trí có tên/avatar/cấp cây/số câu đã làm/tỷ lệ đúng/câu khắc phục.

Comparator tập trung ở `shared/class-honors.ts`: **MAX cấp chương trong lớp → answeredQuestions (câu practice riêng biệt) → correct/total chưa làm tròn → resolvedCorrections của đúng lớp**; tất cả giảm dần, so từng tiêu chí chỉ khi tiêu chí trước bằng nhau. Cấp không cộng các chương hoặc dùng cấp tổng lớp. Tỷ lệ dùng cùng dữ liệu tổng/correct của roster, không lấy điểm thi. Nếu cả4 bằng nhau, theo tên tiếng Việt rồi ID để ổn định, đánh vị trí1–10. Giao diện nêu rõ quy tắc và thứ tự ưu tiên. Search roster không làm đổi Top10 toàn lớp.

Chỉ frontend, dùng GET students/leaderboard đã có, không migration/API mới hoặc ghi dữ liệu thật. Roster tự tải lại30giây khi visible/online và khi focus/reconnect/visibility; không chồng request hoặc chớp loading ở mỗi poll. Chưa tải đủ counts/cấp thì báo chờ dữ liệu, không lấy total lượt thay answeredQuestions để đoán. Học sinh giữ hai bảng xếp hạng cũ theo yêu cầu trước; không đổi quyền, điểm, cấp hoặc thưởng.

QA mới: TypeScript/build `.local/class-honors-20261013` đạt, **6/6 unit comparator và18/18 E2E desktop/mobile đạt (30giây)**, gồm ưu tiên từng tiêu chí/không làm tròn/MAX chương/ties/Top10, bục cùng chân/đúng độ cao và vị trí, danh sách4–10,320/390/768/1440px không overflow, ít người/rỗng/thiếu metrics, focus cập nhật hạng và tìm roster không lọc vinh danh. Lượt đầu15/16 do fixture class-roster để lại lỗi của chương2 cho test badge mobile; đã thêm cleanup câu fixture riêng rồi chạy lượt18/18 mới. Ảnh private `test-results/class-honors-*/honors-*.png` đã xem, ảnh QA ẩn stickybars chỉ lúc chụp để đánh giá nội dung đầy đủ, không ẩn thanh điều hướng trong app.

Local5173/HMR cập nhật ngay, không thay dist/SQLite thật; test dùng server/DB riêng. Đợt này chưa commit/push, giữ các chỉnh trước và file khóa PowerPoint. Quyền nộp nhóm đang chờ backend Railway như mục bàn giao kế tiếp; Top10 không cần backend mới nếu server hiện có đủ metrics.

## Mọi thành viên nhóm được nộp; đại diện đứng đầu — 13/10/2026

Theo yêu cầu mới, mọi học sinh **hiện còn thuộc lớp và đã được phân vào nhóm** được nộp file/link cho nhóm mình trước hạn. Đại diện không còn là người duy nhất nộp; đổi đại diện không thu hồi quyền của thành viên cũ. Người đã rời lớp, chưa có nhóm, giáo viên hoặc người ngoài lớp vẫn bị chặn. Giữ transaction/version, submitted_by thật, deadline, giới hạn file và idempotency; một thành viên khác dùng lại requestId của người nộp cũ bị409. Không sửa schema/dữ liệu/lịch sử nhóm.

API detail thêm `memberSubmissions: true`; server/UI dùng helper representativeFirst để đưa đại diện lên đầu, giữ thứ tự các thành viên còn lại. Frontend cũng sắp xếp khi API Railway cũ chưa đổi thứ tự, nên phần vị trí hiệu lực ngay qua HMR. Chỉ nhóm mình/đang thuộc lớp thấy form khi còn hạn; nhóm khác trong phản biện không có form. API cũ thiếu capability vẫn cho đại diện nộp, báo quyền mọi thành viên đang chờ cập nhật hệ thống, không gửi thao tác không được hỗ trợ.

TypeScript/build riêng `.local/group-member-submit-20261013` và9/9 kiểm thử server nhóm đạt trên DB riêng. **12/12 E2E nhóm/góp ý/phản biện desktop/mobile đạt (1,1phút)**, gồm thành viên không còn là đại diện nộp file/link, retry, đại diện đầu danh sách sau đổi và tương thích server cũ/khôi phục form khi có capability. Không ghi thử Railway, không tự push/deploy hoặc bật API offline mặc định. **Backend Railway cần triển khai bản mới để quyền nộp mọi thành viên có hiệu lực**; local5173 vẫn dùng backend thật cũ đến khi triển khai. Giữ các chỉnh giao diện trước đó chưa commit.

## Thêm huy chương cho ba hạng đầu — 13/10/2026

Thêm glyph Medal chính thức Phosphor Duotone vào bộ icon chung, hiển thị huy chương vàng/bạc/đồng cho rank1/2/3 trong bảng xếp hạng học sinh. Giữ số hạng ở tâm huy chương, nhãn hover và nền hàng đã chỉnh; rank từ4 vẫn dạng số. Không phục hồi hai bảng giáo viên đã bỏ. TypeScript đạt; Chromium render glyph SVG lấy từ mã icon tại390/1440px xác nhận ba màu khác nhau, icon/số vừa khung. Chỉ HMR local5173, không đổi API/DB; các chỉnh giao diện tiếp theo8dc5aac vẫn chưa commit/push.

## Gọn trang lớp và chuyển câu đã khắc phục vào roster — 13/10/2026

Theo yêu cầu mới, giáo viên **Lớp học của tôi** bỏ hai bảng Những người chăm vườn/Bác sĩ cây trồng và chú thích của chúng. Giữ khu vườn/khung Kết Trái cấp5; bảng xếp hạng ở trang vườn của học sinh vẫn có màu vàng/bạc/đồng đã chỉnh. Danh sách học sinh thêm cột **Câu đã khắc phục**, tiêu đề **Thời gian học** thay bằng Clock Duotone có aria-label/title, số giờ giữ nguyên/căn giữa.

ClassCommunity chuyển kết quả leaderboard đang tải/poll sẵn có lên App theo classroomId, Roster lấy resolvedCorrections từ repairs theo studentId. Không thêm GET hoặc sửa backend: repairs trả mọi thành viên có resolved>0 của lớp, không có trong danh sách là0; trước khi tải thành công hiện—, không giả số0 khi lỗi. Retry của vườn cập nhật cột này; xóa cache khi đổi tài khoản, giữ scope lớp. Không sửa corrections, dữ liệu hoặc CSV.

TypeScript/build riêng `.local/class-roster-20261013` đạt. Kiểm thử hồi quy liên quan22 ca đạt; ca mới đã chỉnh fixture retry cùng requestId (sửa sai đã xong không cho tạo lần sửa mới) và chạy xác nhận riêng. **4/4 ca mới desktop/mobile xác nhận đạt** sau sửa fixture, gồm resolved theo lớp/không tính retry trùng, icon header/ẩn bảng teacher/giữ bảng student và lỗi nguồn dữ liệu không giả0. Có22 ca hồi quy đạt cùng4 ca xác nhận mới (26 ca khác nhau); không báo lượt đầu26/26 vì hai ca fixture lúc đầu thất bại. Local5173/HMR → Railway hiệu lực ngay; test tạo lỗi/khắc phục chỉ trên SQLite/server riêng. Các thay đổi submenu/màu huy chương và đợt này chưa commit/push.

## Nhập 34 học sinh lớp 11/6 Vật lí trên Railway — 13/10/2026

Theo danh sách mới của người dùng, đã tạo **34 tài khoản student mới** và **34 membership** trong lớp có sẵn **Lớp 11/6 · Vật lí**, ID `5f3f9f29-3765-4f1d-bc7f-ff45528132c3`, thuộc cùng giáo viên đang quản lý lớp11/2. Đối chiếu toàn bộ56 tài khoản trước nhập theo email dự kiến và họ tên bỏ dấu: **không có tên/email trùng**. Tên đăng nhập là toàn bộ họ tên viết thường, không dấu/không khoảng trắng, đuôi **@greenedu.nk**; dùng mật khẩu tạm người dùng chỉ định, bắt buộc đổi lần đầu. Không đổi mật khẩu tài khoản cũ hoặc thêm học sinh vào nhóm đã chốt.

Đúng Railway zooming-light/production/SangKienKn, SQLite /data/greenedu.sqlite. Backup WAL-safe **/data/backups/pre-import-11-6-1791908246953.sqlite**, audit **/data/backups/import-11-6-1791908249237.json**. Nhập trong transaction, xác nhận giữ nguyên56 users cũ/tất cả membership cũ và nội dung35 bảng còn lại. Kiểm tra3/3 ca script trên DB riêng đạt; kết nối production mới chỉ đọc xác nhận34 ID duy nhất,34 membership,34 hash mật khẩu tạm đúng và34 cờ must_change=1. Chạy lại kế hoạch:0 tài khoản/0 membership mới; tổng users90, lớp11/6 có34 thành viên, quick_check ok/không vi phạm FK, health200/demo:false/quickLogin:false.

CSV riêng **.local/tai-khoan-lop-11-6.csv** chứa thông tin đăng nhập; script/roster/kết quả ở **.local/import-11-6/**, không Git/public. Không đăng nhập thử học sinh, tạo tiến độ, gửi email, deploy/restart hoặc push trong đợt này. Giữ các chỉnh UI/tài liệu chưa commit có sẵn. Lớp11/2 hiện có48 thành viên theo preflight mới; mô tả Railway chỉ còn một lớp/51 tài khoản ở nhật ký cũ là lịch sử.

## Màu vàng/bạc/đồng cho ba hạng đầu — 13/10/2026

Theo yêu cầu mới, badge và nền hàng/thẻ xếp hạng1/2/3 dùng vàng/bạc/đồng, áp dụng cả bảng chăm vườn và sửa sai, teacher/student và mobile/desktop. Màu dựa `member.rank` qua data-rank, không dựa vị trí hàng; giữ số hạng và nhãn Bạn. TypeScript đạt; Chromium kiểm tra CSS tại390/1440px, ba màu phân biệt và tương phản số ≥4,5:1. Chỉ frontend/HMR local5173, không ghi DB hoặc commit/push; giữ các chỉnh submenu chưa commit trước đó.

## Căn giữa nội dung submenu — 13/10/2026

Theo ảnh người dùng gửi sau redesign, mỗi nút submenu căn giữa cụm chữ/badge bằng `justify-content: center` và `text-align: center` trong `src/redesign.css`, thay căn trái ở mobile. Kiểm tra Chromium với CSS hiện tại tại320/390/768/1440px đạt: cụm chữ/badge nằm giữa nút, lệch dưới1px. Thay đổi CSS cập nhật qua HMR local5173; đợt chỉnh nhỏ này chưa commit/push, không ghi dữ liệu Railway. Commit redesign trước đó8dc5aac đã push origin/main.

## Hiện hành: thu gọn navbar và căn giữa submenu mobile

Theo ảnh mobile mới, submenu Luyện tập và Khu vườn lớp cần căn đều, icon sách nhỏ hơn, navbar tối đa hai dòng và thấp hơn. Tiếp tục trên commit `c92409c` đã push origin/main của đợt preview; không khôi phục menu chỉ hiện tên active.

Dock portrait giảm112→84px + safe area; ô88→64px, vùng chữ52→32px, font thích ứng11–13px và giới hạn hai dòng. Ở≤350px bỏ gap/padding ngang ô để tên Ngân hàng câu hỏi đủ chữ ở320px, không giảm font dưới11px. Icon sách Luyện tập16px + đệm giữ cùng hàng20px; năm ô vẫn đều, icon không dịch chuyển khi chọn. Admin dùng cùng span chữ để áp dụng giới hạn hai dòng nhất quán. Submenu portrait chia ô bằng nhau, cao44px, căn giữa toàn bộ cụm icon/nhãn/badge; giữ badge câu sai trắng/đỏ tròn24px. Cơ chế đo dock/submenu hiện có tiếp tục dự phòng nội dung và focus.

Chỉ frontend và kiểm tra giao diện, không đổi API/DB/số câu. Build riêng `.local/navbar-compact-build`, browser test dùng server/SQLite thử riêng, không ghi dữ liệu Railway. Tiếp tục push theo yêu cầu đã chốt cho đợt chỉnh navbar; cần xác minh Railway triển khai riêng. Thiết kế hiện hành ở đầu [app-design.md](app-design.md).

QA bản cuối: TypeScript/Vite build và diff check đạt; **18/18 E2E portrait-navigation + parent-tabs + redesign desktop/mobile đạt (2 phút)**. Kiểm tra nhãn đủ chữ/tối đa hai dòng ở320/390/768/1024px, dock84px, icon sách16px, tọa độ icon ổn định khi chuyển mọi mục, submenu ô đều44px/căn giữa cả cụm nhãn-badge103, keyboard/deep-link và khoảng đệm/focus/desktop-landscape. Lượt đầu14/18: nhãn Ngân hàng câu hỏi bị cắt tại320px và phép đo Admin dùng vùng chữ thay nội dung; đã nới vùng chữ và đồng bộ span Admin rồi build/chạy lại toàn bộ18ca đạt. Đã xem ảnh mới390px của giáo viên, Luyện tập có badge và Hoạt động nhóm trong Khu vườn lớp. Chưa kiểm tra Safari/thiết bị thật hoặc xác minh deploy Railway.

## Lịch sử: navbar hiện đầy đủ tên, ổn định icon và badge câu sai đỏ — tiếp tục sau preview

Người dùng gửi ảnh mobile navbar chỉ hiện tên mục active; đã xem ảnh và tạo preview5ô đều nhau/all labels bằng ImageGen, chưa sửa code ở bước preview. Sau khi duyệt, người dùng yêu cầu icon không đổi vị trí khi chuyển, badge số câu sai ở Luyện tập chữ trắng/nền tròn đỏ, rồi **push cả thay đổi navbar lên Git remote**.

Checkout cloud đã pull fast-forward24commit lên8dc5aac trước preview, giữ redesign/upstream và năm menu/phụ trên dock. Theo AGENTS đã tải/đọc hai skill thiết kế từ nguồn được ghi trong docs/design-skills.md vì đường dẫn Windows không có trên cloud. Đợt này chỉ đổi src/portrait-navigation.css: giữ flex-grow1 cho cả active/inactive, tất cả tên đều hiện, vùng nhãn52px/font13, nút88px/dock112px + safe area; bỏ flex-grow animation/fade nhãn. Badge nav-count và workspace-tab-count tròn24px, trắng trên đỏ#c62828, giữ vị trí khi chọn. Không thay số câu, dữ liệu, quyền hay API; submenu/đệm dùng cơ chế ResizeObserver hiện có.

Build/test riêng `.local/navbar-full-build`, không sửa dist/production. E2E portrait được cập nhật từ kỳ vọng ẩn tên inactive sang đầy đủ nhãn, kiểm tra tọa độ icon/độ rộng không đổi qua mọi mục. Badge fixture chỉ sửa phản hồi GET trong trình duyệt để kiểm tra103, không ghi tiến độ hoặc câu sai giả vào database. Đợt này sẽ commit/push origin/main theo yêu cầu; push không đồng nghĩa Railway đã deploy thành công.

Kết quả mới: TypeScript/Vite build và diff check đạt; **8/8 portrait-navigation**, **4/4 parent-tabs**, **6/6 redesign** desktop/mobile đạt trên DB riêng. Lượt rộng đầu16/18 đạt, hai ca Admin dừng vì markup Admin không có span nav-label-text; sửa locator theo span nav-label sẵn có và chạy lại toàn bộ8ca portrait đạt. Mã CSS không đổi giữa các lượt. Kiểm tra đủ320/390/768/1024, mọi nhãn không bị cắt, tọa độ icon/độ rộng ô ổn định qua5mục, badge103 tròn/trắng–đỏ ở navbar và submenu, đệm focus/cuối trang/submenu, modal và landscape/desktop. Đã xem ảnh giáo viên và Luyện tập có badge tại390px. Chưa QA Safari/thiết bị thật hoặc xác minh deployment Railway.

## Hoàn tất redesign theo yêu cầu gửi lại — 13/10/2026

Tiếp tục từ bản pull3bb7fcf, giữ tài liệu local về lần xóa Chủ đề1 và các chức năng upstream. Đã cài/đọc `redesign-existing-projects` chính và `web-design-guidelines` kiểm tra, theo nguồn skills.sh; thông tin máy/repo/path trong [design-skills.md](design-skills.md), AGENTS đã dẫn tới. Hai skill đã có, không tiếp tục hỏi người dùng đường dẫn hoặc dùng trạng thái “chưa tìm thấy” của đợt pull.

Đã hoàn tất các mục: submenu một hàng ngay trên dock portrait, đệm nội dung/focus theo chiều cao thực; header mobile và bề mặt thẻ màu vườn; năm icon mới/cây ra hoa dấu+; form online mở từ nút Tạo bài kiểm tra và thông báo lưu thành công/có thể bắt đầu bất cứ lúc nào; bỏ shortcut tạo online ở ôn; card ôn/online cho hai vai trò, metadata có icon/màu; bỏ refresh thừa có auto refresh/Thử lại; căn chapter/card controls; bỏ chữ phụ Hoạt động nhóm; rào gỗ/dây lá trong vườn. Giữ API, DB, cấp/điểm/vé, quyền giáo viên/học sinh và cách bắt đầu/thu bài. Modal giữ focus khi busy đổi; phản hồi GET chậm không ghi đè dữ liệu learning mới hơn.

Thiết kế mới nằm đầu [app-design.md](app-design.md); quy trình online ở [online-exams.md](online-exams.md). Bằng chứng QA và các ca cũ ngoài phạm vi ở [redesign-qa-20261013.md](redesign-qa-20261013.md). TypeScript/build riêng đạt; **72/72 E2E desktop/mobile lượt cuối đạt (4,0phút)** trên server/DB riêng, gồm cả vườn47học sinh và auto refresh không có nút tải lại. Hai ca timer cũ ngoài lượt cuối còn ghi trong báo cáo QA, không báo toàn bộ suite đều xanh. Lượt22/22 ban đầu đã đạt nhưng không dùng làm kết quả bản cuối sau tinh chỉnh.

Local5173 đã khởi động lại bằng `npm run local -- -Force` do dependency Phosphor vừa pull chưa có trong node_modules; giữ API/DB Railway. Build/test/chụp ảnh dùng server3101 và SQLite riêng, không thay dist hoặc DB thật. Người dùng yêu cầu commit/push origin/main sau hoàn thành; không tự deploy offline hoặc suy Railway đã phát hành chỉ từ push. File khóa PowerPoint đang mở, stash phục hồi hai tài liệu và backup local vẫn giữ nguyên, không đưa vào commit.

## Lịch sử trước redesign: pull dự án và giữ ghi chép local — 13/10/2026

Theo yêu cầu mới, đã pull fast-forward `main` lên `3bb7fcf18f5967fd2d42d29d159d9696ac6aa0ed`, đồng bộ origin/main. Trước pull, chỉ hai tài liệu có thay đổi local về xóa hoạt động Chủ đề1; đã sao chép vào `.local/pull-20261013-*` và stash riêng hai file. Khôi phục stash có xung đột do upstream cũng thêm nhiều mục ở đầu tài liệu; đã hợp nhất giữ toàn bộ nội dung upstream và ghi chép local, không còn conflict. Hai tài liệu vẫn là thay đổi chưa commit; stash giữ làm bản phục hồi. File khóa PowerPoint người dùng đang mở giữ nguyên. Không push/deploy/ghi database trong đợt pull.

Yêu cầu chỉnh giao diện13/10 vẫn đang chờ tiếp tục sau pull: submenu một dòng phía trên navbar/không che nội dung, header mobile/thẻ theo chủ đề, bộ cấp và cây ra hoa kèm dấu+, tạo online exam qua button/modal, thiết kế ôn/kiểm tra cho hai vai trò, metadata bài thi có icon/màu, rà soát nút cập nhật, căn nội dung/nút và rào khu vườn. Upstream đã có Duotone/menu5mục/tab/các đợt polish; đọc phần hiện hành trước để tránh làm lại. Hai skill người dùng nêu `redesign-existing-projects`, `web-design-guidelines` được nhắc trong tài liệu upstream nhưng chưa tìm thấy SKILL.md ở repo và các thư mục Codex/agent đã tra cứu trong session này; cần xác định đường dẫn skill trước khi áp dụng. Chưa sửa code UI trong đợt pull, không báo các kết quả test upstream thành test mới.

## Áp dụng bộ icon GreenEdu Duotone đã duyệt — 13/10/2026

Yêu cầu mới nhất “áp dụng đề xuất” phê duyệt bộ icon trong `.local/greenedu-icons-preview.html`. Đã thay44 tên icon UI Lucide đã kiểm kê bằng Phosphor Duotone trong22 module `src`; thêm glyph theo ngữ nghĩa lớp/ngân hàng/ôn/sổ tay/tài khoản/vườn. `src/icons.tsx` tập trung50 mapping, giữ props/ref/size và mặc định aria-hidden cho icon trang trí. Tên button/tab và quyền/luồng hiện có giữ nguyên. Năm SVG StudentLevelIcon thay đúng phong cách preview, còn nguyên nhãn cấp/chương, kích thước roster và geometry timeline. Avatar/logo/ảnh trường/minh họa sách/khu rừng không đổi.

Dependency `@phosphor-icons/react`2.1.10 được ghim trong package/lock. Bản thử import glyph đầy đủ mang cả6 weight, JS chính600311 byte và cảnh báo500KB; bản cuối chỉ nhúng SVG Duotone chính thức core2.1.1, MIT đầy đủ trong `src/icons.tsx`, dùng IconBase chính thức. TypeScript và build riêng `.local/duotone-icons-final-build` đạt, JS chính474998 byte, không còn cảnh báo chunk lớn. Lucide giữ trong dependency vì bản `design-preview` ngoài app còn dùng; `src` không còn import Lucide. Không tạo hàng chục file asset/component icon riêng.

QA mới: **48/48 E2E desktop/mobile đạt (4,1 phút)** trên server3101/database SQLite riêng với build đã hoàn tất. Gồm duotone-icons4, app-polish10, parent-tabs4, account-popups6, workspace-headings4, portrait-navigation6, student-levels4, student-garden6, garden-note4. Ca icon kiểm tra nhãn menu/aria-hidden, glyph đúng chức năng, kích thước và viewport320/390/768/1440,5 cấp cây và tab sổ tay/vườn. Hồi quy kiểm tra cấp theo chương/roster/xếp hạng, vườn đông47 học sinh, API vườn cũ, keyboard/modal/tài khoản/search/trạng thái UI. Có xem ảnh desktop/portrait và5 cấp; screenshot sát thao tác có thể bắt giữa transition, không coi màu giữa transition là trạng thái cuối.

Local5173 trả200 cho icons/StudentLevel mới; Chromium mở trang login với4 icon Phosphor, không có pageerror/requestfailed. Không đăng nhập hoặc ghi thử dữ liệu Railway; E2E dùng DB riêng. Preview cũ giữ để đối chiếu. Không sửa backend, dist, database chính, không push/deploy. Các thay đổi E2E learning/online/student-garden từ tác vụ song song được giữ; kết quả48 ca là lượt chạy mới của đợt icon, không dùng kết quả cũ. Thiết kế hiện hành tại đầu app-design, tiến độ tại đầu project-status.

## Cải thiện UI/UX và thao tác thực bằng hai skill — 13/10/2026

Người dùng cho bắt đầu sau đợt đọc tài liệu, yêu cầu cải thiện UI/UX và function. Áp dụng `redesign-existing-projects` cùng `web-design-guidelines` (đã cài vào Codex skills); không thêm framework/thư viện hoặc backend. Git ban đầu sạch, HEAD `2ab909f`; bản này đã có menu 5 mục/vai trò, tab Quản lý lớp và chuyển quyền chương/cấu hình tăng cấp. Giữ cấu trúc mới, không làm lại theo nhật ký 6/7/9 mục cũ. Trong đợt này có sửa test learning/online-exams/student-garden của tác vụ khác; giữ nguyên, không tính là thay đổi của đợt polish và không commit/push.

Thêm `src/app-polish.css` cuối main: thẻ thường trắng ấm/viền nhẹ, hero grid chữ–hình, thống kê học sinh hai ô trên + sửa sai toàn hàng desktop/mobile một cột, quick actions giáo viên thành hàng gọn; số liệu tabular, bảng/search/focus nhất quán, reduced-motion. Giữ ảnh trường/logo, font, cây cấp, màu đúng/sai/cảnh báo và frame đặc thù. Xem đầu app-design để nắm thiết kế mới. Sửa icon quick action về position:static để CSS mobile cũ không đè mô tả.

Function/UX: GardenGoal bỏ chương chưa có câu và mở trực tiếp chương gợi ý, trạng thái rỗng không hiện mốc giả; hành trình rỗng có hướng dẫn. Menu Luyện tập hiện tổng câu cần sửa, tab Sổ tay có số trong lớp. Roster tìm tên/email không dấu (kể cả đ/d và Unicode), bỏ khoảng trắng dư, có số kết quả/Xóa tìm kiếm. TeacherHome có tải/lỗi/dấu — và Thử lại thống kê, không báo cây=0 khi API lỗi. Skip link cho ba vai trò chuyển focus không đổi hash; modal bẫy focus cả link/controls, bỏ disabled/inert và trả focus; cuộn hành trình tôn trọng reduced-motion.

QA mới: TypeScript và Vite build riêng đạt. Lượt hồi quy `.local/app-polish-verified-build` **34/34 E2E desktop/mobile đạt** gồm app-polish, parent-tabs, account-popups, workspace-headings, portrait-navigation và student-levels. Sau sửa vị trí icon cuối, TypeScript/build `.local/app-polish-final-build` và **10/10 E2E app-polish đạt**; kiểm tra hình học icon không chạm tiêu đề/mô tả tại320/768/1440px trên hai project. `git diff --check` đạt. Lượt đầu có lỗi fixture trùng tên giữa project/URL chưa tải xong; lượt thứ hai có request đang teardown, build thay file trong lúc đọc và assertion portrait cũ. Đã sửa cleanup/fixture/chờ URL, dùng build hoàn tất ở thư mục riêng và chỉnh assertion menu giáo viên theo mã mới. Không lấy lượt lỗi làm pass hoặc QA của tác vụ khác làm kết quả của đợt này.

Ảnh `.local/polish-*-teacher.png`, `polish-*-student.png`, `polish-*-empty.png` đã xem, dùng dữ liệu kiểm thử; không phải dữ liệu lớp thật. Local5173/HMR đang chạy và GET module/CSS mới trả200; API/database vẫn Railway. Không ghi Railway, không chạy backend offline chính, không thay dist, không push/deploy. Chỉ frontend nên hiệu lực ngay qua HMR; không cần backend mới cho các thay đổi này.

## Màu nút theo trạng thái và thao tác — 13/10/2026

Nút `.button.secondary` đang hoạt động có nền xanh lá nhạt thay vì màu xám mặc định của trình duyệt. Mở kiểm tra/mở lại dùng xanh đậm; khóa kiểm tra/đóng bài thi dùng nâu đỏ; thao tác xóa/bỏ câu dùng nâu đỏ nhạt và xác nhận xóa dùng nâu đỏ đậm. Mọi `.button` bị vô hiệu hóa dùng cùng nền xám nhạt, chữ xám và không đổi màu theo loại nút. CSS chung nạp cuối để áp dụng cả giáo viên/học sinh, không đổi nghiệp vụ. Build đạt, 4/4 E2E luồng quyền chương và bài thi desktop/mobile đạt trên DB riêng; đã kiểm tra màu tính toán của 4 loại nút ở trạng thái bật/tắt trên localhost. Thay đổi chỉ local, chưa push theo yêu cầu người dùng.

## Chữ tab portrait không đổi số dòng giữa animation — 13/10/2026

Nhãn tab đang chọn ở dock portrait có vùng cao34px cố định; nội dung chữ chỉ fade-in sau khi transition độ rộng220ms kết thúc (trễ240ms), nên quá trình wrap từ2 dòng sang1 dòng không hiện ra. Icon/khung tab vẫn giữ chuyển màu/độ rộng mượt; nhãn aria vẫn đọc được ngay. `prefers-reduced-motion` hiển thị chữ tức thì và tắt animation. Build và6/6 E2E điều hướng portrait desktop/mobile đạt trên checkout/DB riêng. Thay đổi local, chưa push vì người dùng yêu cầu chỉ push khi được yêu cầu.

## Căn hàng tên học sinh trong bảng xếp hạng — 13/10/2026

Trong cả bảng Những người chăm vườn và Bác sĩ cây trồng, nhãn “Bạn” của học sinh đang đăng nhập đứng trước tên. Mỗi hàng có một ô đầu rộng44px để tất cả tên bắt đầu cùng vị trí, kể cả hàng không có nhãn; icon cấp vẫn đi sau tên. Build TypeScript/Vite và2/2 E2E vườn lớp desktop/mobile đạt với DB thử riêng. Thay đổi đang ở local, chưa push theo yêu cầu mới của người dùng.

## Bỏ nhãn môn lặp trên thẻ chương luyện tập — 13/10/2026

Thẻ chương trong trang luyện tập học sinh không còn dòng nhãn môn viết hoa (ví dụ “TEST”) phía trên tên chương. Tên chương, cấp cây, tiến độ và thao tác giữ nguyên. Thay đổi chỉ ở giao diện, không đụng dữ liệu môn/lớp. Build TypeScript/Vite đạt; ca E2E hành trình cấp học sinh đạt trên server/SQLite thử riêng, không ghi Railway.

## Tab con neo khi cuộn, danh sách lớp gọn hơn — 13/10/2026

Trong portrait ≤1100px, WorkspaceTabs neo ngay dưới header tài khoản/lớp theo chiều cao header đo bằng ResizeObserver; nền kem và tab chọn nâu ấm phân biệt với dock đáy xanh. Chuyển điểm đến ở menu hoặc tab con đưa trang về đầu; vẫn giữ aria/điều hướng bàn phím. Landscape giữ palette và vị trí tab cũ.

Danh sách Chương giáo viên dùng thẻ thấp hơn, nút Thêm bài/Xem danh sách bài cùng hàng; từ1600px dàn hai cột. Bảng học sinh giảm padding, icon cấp thu nhỏ nhẹ nhưng giữ nhãn hỗ trợ và thao tác. Rà soát CSS toàn workspace: font Be Vietnam Pro hiện có được giữ; heading, mục section, caption, nút và form dùng thang chữ/line-height nhất quán, không ép cỡ minh họa/điểm số. Kiểm tra TypeScript/Vite build đạt ở root và checkout sạch; 14/14 E2E trên checkout/DB riêng đạt sau cập nhật ca portrait cho yêu cầu cuộn về đầu. Không ghi dữ liệu Railway trong QA.

## Dock portrait êm hơn, ẩn ảnh nhóm ở landscape — 13/10/2026

Theo góp ý mới, tab portrait không còn translateY/nảy lên. Mọi tab cao 64px và căn giữa cùng trục; tab chọn thu tỷ lệ rộng từ3 xuống2.3, viền/bóng nhẹ hơn, chuyển flex-grow/màu/nền trong220ms và tắt transition khi reduced-motion. Vẫn đủ tab, chỉ mục chọn hiện chữ. Ảnh nhóm học sinh ở heading Hoạt động nhóm ẩn khi orientation landscape, vẫn hiện portrait; heading landscape về một cột, không chừa khoảng ảnh. TypeScript/Vite trên checkout sạch đạt; 10/10 E2E portrait và heading desktop/mobile đạt trên DB riêng, ảnh chụp đã xem. Localhost5173 là frontend Vite dùng API/database Railway theo cấu hình hiện hành; không tạo SQLite local mới.

Đã làm mới frontend localhost5173 bằng `npm run local -- -Force`, xác minh trang/CSS mới trả200 và proxy `/api/health` ok, demo:false, quickLogin:false. Đã push **792c97e** lên origin/main; đồng bộ root bằng mixed reset khi index trống, công việc song song còn nguyên trong working tree. Bản localhost đã chạy, backend Railway không thay đổi trong đợt này.

## Dock portrait hiện đủ mục, chỉ mục chọn có chữ — 13/10/2026

Yêu cầu mới: thanh điều hướng đáy ở phone và cửa sổ PC portrait luôn dàn đủ mục trong một hàng, không cuộn ngang. Các mục chưa chọn chỉ hiện icon; mục chọn hiện icon + chữ và nhô lên 5px trên nền sáng. Tên đầy đủ vẫn ở aria-label để đọc màn hình và automation gọi được nút. Badge Sổ tay sửa sai ở góc dưới icon chưa chọn. Cấu trúc header tài khoản/lớp và menu desktop/landscape không đổi. CSS/markup dùng chung giáo viên, học sinh và nút quản trị. Kiểm tra build/E2E ở checkout push bằng DB riêng; không dùng Railway để ghi dữ liệu.

Trên checkout sạch, TypeScript/Vite build đạt; 6/6 E2E portrait ba vai trò trên desktop/mobile (320,390,768,1024px) và 4/4 E2E parent-tabs đạt. Test xác nhận toàn bộ tab nằm trong dock, không có scroll ngang, nhãn dài không bị cắt ở 320px, tab chọn nhô cao hơn, chuyển tab bằng icon vẫn đúng. Đã xem ảnh portrait giáo viên; chỉ dùng DB kiểm thử riêng.

Đã push **d67b4da** lên origin/main. Đồng bộ root bằng mixed reset khi index trống; các thay đổi song song vẫn nằm trong working tree, checkout push sạch. Chưa xác minh Railway phục vụ bundle mới.

## Vườn cá nhân gọn, biểu tượng cấp ở các bảng và menu rộng hơn — 13/10/2026

Theo góp ý mới, sidebar landscape/desktop nới từ 252 lên 276px (hai breakpoint nhỏ nới 12px), đồng thời dịch phần nội dung tương ứng; dock portrait giữ nguyên. Trang Khu vườn của tôi bỏ thẻ CẤP ĐỘ CỦA BẠN vì timeline cấp theo chương đã nằm trong section Hành trình của tôi. Thẻ cấp trong Tài khoản vẫn giữ. Danh sách Học sinh của giáo viên và hai bảng xếp hạng trong Khu vườn của lớp hiện chuỗi biểu tượng cấp theo thứ tự chương, phân cách bằng vạch dọc; không lặp tên chương/tên cấp trên mặt bảng, nhưng mỗi icon có nhãn đầy đủ khi hover và đọc màn hình. Dữ liệu thời gian/cấp không đổi. Trên checkout push sạch: TypeScript/Vite build đạt; 4/4 E2E cấp cây và 10/10 E2E parent-tabs/portrait desktop/mobile đạt trên DB riêng. Đã xem ảnh vườn cá nhân và bảng học sinh giáo viên; không ghi dữ liệu Railway.

Đã push **506c8a67daee43d9e710affd3effef6da5c6d268** lên origin/main; `git ls-remote` xác nhận đúng SHA và main local/remote 0/0. Đồng bộ root bằng mixed reset khi index trống; các thay đổi song song online/Excel/helper vẫn nằm trong working tree, checkout push sạch. Chưa xác minh runtime Railway của commit mới.

## Hành trình học sinh nằm trong Khu vườn của tôi — 13/10/2026

Theo góp ý tiếp theo của người dùng, bỏ tab Hành trình của tôi ở trang học sinh. Trang Khu vườn của tôi hiện thêm section Hành trình của tôi ngay dưới các thẻ/mốc cây hiện có, chứa timeline cấp theo chương; không lặp lại thống kê tổng. Nút Xem hành trình cuộn đến section này. Hash `#section=progress` cũ chuyển về home, menu học sinh không thêm mục. Giáo viên giữ hai tab Lớp học/Hoạt động nhóm. Kiểm tra trên checkout push: build TypeScript/Vite và 12/12 E2E desktop/mobile về tab, vườn, cấp cây và tiêu đề đạt với DB riêng; nguồn tại root vẫn giữ công việc song song chưa commit. Đợt kết thúc phiên/sổ tay/vườn lớp ngay dưới được gộp cùng lần push này.

Đã push **edd8ebef6ef646f566b4bfb0e9c84341cda3c072** lên origin/main và xác minh Git ls-remote đúng SHA, main local/remote0/0. Đồng bộ main bằng mixed reset sau khi xác nhận index trống, băm đối chiếu33 working files trước/sau đều giữ nguyên;10 file song song trong manifest giữ nguyên hash. Railway GET /api/health sau rollout trả studyExitMode:home và notebookWrongHistory:true; HTML dùng bundle `index-Cf5C6avp.js` có popup mới và section `student-journey`. Chỉ đọc health/asset, không kiểm thử ghi trên Railway.

## Rời phiên học, lịch sử đáp án sai và vườn lớp gộp — 13/10/2026

Theo yêu cầu mới, luyện/ôn/sửa sai kết thúc phiên khi tab ẩn, cửa sổ mất focus, timer gián đoạn do máy ngủ hoặc không tương tác 120 giây. App đưa học sinh về Khu vườn của tôi và mở popup giải thích, **giữ tài khoản đăng nhập**. Đồng hồ dừng, cleanup gửi study/stop active:false; backend hết hạn không cộng đuôi thời gian chưa chứng minh có hoạt động. Cảnh báo từ giây 105 báo kết thúc phiên thay vì đăng xuất. Phòng thi giữ quy tắc cảnh báo rời tab/tự nộp đã chốt; idle 120 giây rời giao diện thi và giữ tài khoản, không thay deadline/đáp án phía server.

Sổ tay xem bởi giáo viên hiển thị các đáp án sai trước đó từ attempts luyện/sửa/ôn và từ bài thi đã công bố, có thời điểm/nguồn, nền đỏ nhạt; route chỉ giáo viên sở hữu lớp và học sinh thuộc lớp. Trang sổ tay học sinh không trả lịch sử này. Khu vườn của lớp hiện khu vườn và hai bảng thành tích trên cùng trang; bỏ tab Xếp hạng riêng, URL cũ dẫn về vườn. Trong khung vườn bỏ tên lớp/dòng sĩ số-môn/đoạn giải thích được khoanh đỏ; biển tên lớp ở cổng vẫn giữ.

Kiểm tra đợt này tại root với server/database riêng: TypeScript/Vite build đạt; 124/124 backend đạt, sau khi bổ sung ca đáp án thi sai thì 4/4 question-types đạt. E2E desktop có hai assertion cũ phải cập nhật (bảng rỗng và màu item active); lượt sau 5/5 parent-tabs/portrait đạt. Mobile 6/6 luồng tập trung đạt (popup rời/idle, sổ tay giáo viên, vườn, menu, sửa sai). Trên checkout push: TypeScript/Vite đạt, 122/122 backend và 10/10 E2E desktop/mobile; 2/2 ca rời tab/idle/ngủ máy chạy lại sau thay đổi cuối đạt. Tất cả dùng DB riêng, không ghi Railway. Công việc song song backend online/Excel/helper trong root được giữ riêng; trạng thái remote và runtime cần đối chiếu Git/health tại thời điểm kiểm tra.

## Bổ sung góp ý lớp học và lỗi mẫu Câu3 — 13/10/2026

Yêu cầu trong lúc chốt đợt ba dạng câu đã gộp vào cùng thay đổi: bỏ dòng lớp/môn/giáo viên dưới tiêu đề Tổng quan giáo viên; bỏ toàn bộ thẻ lớp trùng bộ chọn lớp ở header; đổi hai section thành **Danh sách Chương** và **Danh sách Học sinh**. Bỏ tab/trang Tiến độ học tập giáo viên vì roster đã có tiến trình; lớp còn2 tab Lớp học/Hoạt động nhóm. Callback/hash progress cũ của giáo viên dẫn về classes, student Hành trình giữ nguyên. Không bỏ bộ chọn lớp, tạo lớp/chương/học sinh hoặc dữ liệu. PageHeading cho phép không có mô tả; bỏ note luyện đang giải thích chính sách130 giây cũ.

Người dùng báo Word mẫu Câu3 preview4 hợp lệ nhưng lưu lỗi Chọn một đáp án đúng. Đọc health Railway chỉ nhận ok/demo:false/quickLogin:false/quickAccounts, chưa có capability questionTypes; xác định API còn validator trắc nghiệm cũ, chưa push backend của đợt này. ensureQuestionTypes đọc health trước nhập/tạo/sửa dạng mới và chặn với thông báo cập nhật máy chủ rõ ràng, không gửi write sai kiểu. Không đổi đúng/sai thành trắc nghiệm để né lỗi. Hướng dẫn import đã sửa cho3 dạng. Đúng/sai cho phép mọi số ý đúng **0–4 trong4 ý**;4 ca API mới chạy lại đạt, gồm đủ16 mẫu key0000–1111. Thời điểm xem health chưa chứng minh Railway triển khai mới; cần kiểm tra capability sau push.

QA thêm trên bản cuối: TypeScript/Vite đạt.14 ca UI có12 đạt,2 workflow còn phụ thuộc fixture sửa sai của testcase student-practices bị bỏ bởi grep; chạy lại4 ca student-practices + teacher-creates theo thứ tự có fixture đầy đủ đạt. Tab/heading giáo viên-học sinh desktop/mobile, tạo câu mới/sổ tay và Word mẫu đã kiểm tra; Word mô phỏng capability cũ bị chặn **không POST import**, bỏ stub rồi lưu4 câu thành công. Đã xem ảnh lớp: không còn thẻ lớp/tab Tiến độ, hai tên danh sách đúng. Các lượt vẫn chỉ server/DB riêng, không ghi Railway. Các kết quả122 backend/20 UI/6 clock-review/2 typed-exam trong phần ngay dưới thuộc cùng đợt trước bổ sung UI cuối; không lấy thay cho lượt kiểm tra mới ở đây.

Đã push **7d46ee3cbc6faf06177f2398dd0ad398242084d5** lên origin/main; git ls-remote xác nhận đúng SHA. Đồng bộ main bằng mixed reset sau kiểm tra index trống; tất cả working files giữ nguyên hash,10 file song song không thuộc scope bảo toàn. Các phần mixed backend/online/Excel/helper local giữ trong root, không đưa lên remote. GET /api/health Railway sau push trả questionTypes:true và studyIdleSeconds:120, demo:false/quickLogin:false: API mới đã phục vụ. Chỉ xác minh capability, không chạy ca ghi/seed hoặc nhập mẫu vào dữ liệu thật.

## Ba dạng câu hỏi, sổ tay giáo viên và thời gian học — 13/10/2026

Đợt yêu cầu mới đã triển khai xuyên suốt form tạo/sửa, Word/CSV/xem trước, ngân hàng/phiên bản, luyện/sửa sai/ôn và đề kiểm tra. Câu trắc nghiệm cũ giữ nguyên. Đúng/sai có 2–4 ý, chọn từng ý, chấm cả câu đúng khi tất cả ý đúng; phản hồi từng ý xanh/đỏ sau trả lời, lời giải chỉ mở khi cả câu đúng. Trả lời ngắn tối đa100 ký tự, so khớp Unicode/hoa-thường/khoảng trắng; số thập phân nhận dấu chấm/phẩy, chuẩn hóa bằng chuỗi để không mất độ chính xác. Không chấm tương đương biểu thức hay câu tự luận. Đề thi giữ đáp án/lời giải đến lúc công bố; draft ngắn/ý chưa chọn vẫn lưu, không bị tính là câu đã hoàn thành hoặc mất dấu phẩy khi đang nhập.

Migration thêm questions.kind/correct_answer, giữ mọi câu/attempt/correction/progress cũ. Đáp án chữ lưu JSON trong attempts.selected để SQLite INTEGER affinity không ép chuỗi số; trắc nghiệm vẫn số. Snapshot và bộ chấm dùng chung QuestionAnswer/answerCorrect; API học sinh không gửi key trước trả lời. Word mẫu giữ hai câu trắc nghiệm cũ và thêm đúng/sai, ngắn; CSV mẫu10 cột có Loại câu hỏi, giữ nhập CSV8/9 cột và Word cũ. Script cập nhật template có trong scripts/update-question-template.mjs.

Roster có Xem sổ tay theo từng học sinh, modal chỉ đọc/lọc chương/Cần sửa/Đã khắc phục/Tất cả, gồm phiên bản gốc/lời giải. API kiểm tra giáo viên sở hữu lớp và học sinh thuộc lớp. Số câu đã làm là COUNT DISTINCT question_id ở lượt practice, nên học lại không tăng trùng; export CSV dùng cùng số. Tỷ lệ đúng/điều kiện cũ vẫn dùng các lượt làm. Làm lại bài ở cuối luyện tạo vòng mới; ôn tạo review mới/idempotent, giữ câu còn được sử dụng và lịch sử phiên cũ. Bỏ lời giải thích phụ ở form chủ đề, roster/CSV và note cuối luyện; giữ lời giải học tập/cảnh báo cần thiết.

Clock chỉ mở trong Practice/ôn/sửa sai, gắn chương của câu đang làm; start kiểm tra questionId nếu client gửi. Blur/hidden dừng ngay và cần Tiếp tục học; khoảng timer nhảy do ngủ máy không cộng bù. Không tương tác105 giây cảnh báo,120 giây đăng xuất, kể cả offline; marker ngăn reload tự khôi phục đăng nhập sau idle. Heartbeat/stop lấy giờ server, không cộng gap>30 giây, cửa sổ activity120 giây, phiên hết hạn không hồi sinh; stop từ client đã pause/focus loss không cộng phần đuôi. Ngoài bài tập và trong phòng thi không cộng giờ cây. Phòng thi cảnh báo blur/hidden có dedup, khóa lựa chọn tại ngưỡng cả offline, draft trước ngưỡng đồng bộ rồi nộp; giữ ngưỡng4/config1–10 và không thêm hình phạt. Trình duyệt không cho website ngăn người dùng mở tab ở cấp hệ điều hành; ứng dụng phát hiện mất focus/ẩn và thực thi dừng/khóa. Không sửa lại giờ/chương lịch sử trong dữ liệu thật khi chưa có chứng cứ.

Kiểm tra mới trên checkout push: TypeScript/Vite đạt, **122/122 backend** cuối đạt. **20/20 UI** cuối đạt; sau sửa guard stop, **6/6** clock/idle/ôn làm lại đạt, thêm **2/2** đề kiểu mới autosave decimal/ý chưa đủ/reload/công bố đạt. Tổng24 kịch bản riêng đã xác nhận, không nói24/24 cùng một lượt. Các lượt trước đã sửa lỗi selector label, mô phỏng cả rời/quay tab, URL fragment cần reload và teardown đề thi riêng để tránh khóa kịch bản kế tiếp; một ca API bổ sung bắt guard active=false chưa áp dụng đúng stop, đã sửa và chạy lại toàn backend. Đã xem ảnh câu mới/mobile/sổ tay giáo viên. Tất cả dùng server/SQLite riêng3331 hoặc memory, không ghi Railway/database chính. Root TypeScript và4 ca API mới cũng đã chạy riêng.

Push từ .local/forest-push-checkout chỉ phần thuộc yêu cầu này, không đưa công việc nhóm online/Excel/quyền học sau nộp/local.ps1 song song lên remote. Root có chỉnh cùng file server/app.ts, server/learning.ts, shared/learning.ts, src/Learning.tsx: biến đổi áp dụng riêng cả hai checkout, giữ nhánh công việc sẵn có. Tài liệu chỉ bổ sung phần đầu, giữ nội dung chưa commit. Kết quả push và kiểm tra capability Railway ghi sau khi hoàn tất.

## Căn trái submenu và chuyển nút Tạo hoạt động — 13/10/2026

Góp ý mới đã hoàn tất: các trang có WorkspaceTabs giữ chiều rộng tối đa hiện có nhưng bỏ margin ngang tự căn giữa của main-content, để tab và nội dung bên dưới thẳng cạnh trái với tiêu đề desktop, kể cả màn hình rộng 2200px. Portrait vẫn có khung tab rộng theo nội dung trang; nút tab không giãn lấp hàng, chữ/icon căn trái và hàng xuống dòng bắt đầu từ trái. Áp dụng chung cho các tab giáo viên/học sinh đã gom ở đợt trước.

GroupActivities chuyển nút **Tạo hoạt động** khỏi tiêu đề sang toolbar ngay dưới hàng tìm kiếm/bộ lọc. Nút nằm bên trái, Cập nhật bên phải; toolbar xuống dòng khi cần. Trang chi tiết vẫn có nút tạo và quay về danh sách. Giữ giới hạn giáo viên, trạng thái disabled khi lớp chưa có học sinh, modal và toàn bộ nghiệp vụ/API.

**Kiểm tra mới tại checkout push** .local/forest-push-checkout: TypeScript và Vite build đạt. Lượt đầu **12/12** ca QA bố cục, parent-tabs và groups đạt; sau tinh chỉnh nút tab portrait bám trái, build lại .local/submenu-final-build và **4/4** QA bố cục cuối đạt. QA cuối kiểm tra 90 tổ hợp trang/vai trò/viewport 2200, 1440, 768, 390, 320px trên hai project; cạnh trái tab/panel/tiêu đề desktop, hàng tab xuống dòng, nút tạo dưới filter/mở-đóng modal, học sinh không có nút tạo và không tràn ngang. Regression nhóm đã xác nhận tạo Word/chia nhóm/đổi đại diện, nộp lại/Canva/lịch sử, hết hạn/gia hạn. Đã xem ảnh desktop 2200px và portrait 390px. Server/SQLite riêng cổng3331; không ghi Railway hoặc database chính.

Chỉ push ba file UI GroupActivities/group-activities.css/workspace-tabs.css và phần bổ sung đầu ba tài liệu. 16 file công việc song song được bảo toàn theo .local/submenu-alignment-preserved.json; tài liệu có thay đổi song song giữ phần còn lại. Đã push **8f4cd74f31c5c937d9086658a1f23179bcae3d7b** lên origin/main; git ls-remote xác nhận đúng SHA. Đồng bộ main local bằng mixed reset sau kiểm tra index trống; 16 file song song và phần tài liệu còn lại giữ nguyên từng byte. Runtime Railway chưa xác minh.

## Tab theo trang cha và navbar portrait xanh đậm — 13/10/2026

Yêu cầu12/10 tiếp tục13/10 đã hoàn tất: giáo viên gom Hoạt động nhóm/Tiến độ vào Lớp học của tôi (3 tab), Xếp hạng vào Khu vườn của lớp (2 tab), còn6 sidebar mục. Học sinh gom Hành trình vào Khu vườn của tôi và Xếp hạng vào Khu vườn của lớp (mỗi2 tab), còn7 sidebar mục; Hoạt động nhóm vẫn riêng. Không accordion. WorkspaceContent/WorkspaceTabs/CSS mới, panel dùng lại nội dung cũ; parentPage làm sidebar active, callback dẫn mục con giữ. Tab có aria/roving tabindex/Left-Right/Home-End. Hash section/classroom lưu tab/lớp và khôi phục khi reload, giữ ưu tiên hash learning/workspace/room; học sinh khôi phục section=classes về Home. Không sửa API/database/nghiệp vụ.

Góp ý portrait trong lúc làm đã gộp: nền nav đáy đúng gradient landscape155deg #19442f→#254d36, chữ/icon sáng/active xanh nhạt, border-top2px #88a982 và line giữa mục. Fixed/height/safe area/scroll ngang/header sticky không đổi. e2e/navigation helper đi trang cha rồi tab con khi mục không còn sidebar; sửa assertions warm/portrait về6/7 mục và parent active + child selected.

**Kiểm tra mới đúng checkout push** .local/forest-push-checkout: TypeScript/Vite build .local/warm-journey-push-build đạt. Lượt đầu UI8/12 đạt,4 reload vềHome vì bản cũ chỉ giữ hash học/thi; đã triển khai hash tab/lớp, chạy lại **12/12 UI đạt** (parent-tabs/warm-journey/workspace-headings) trước bổ sung chặn URL classes cho học sinh. Bản cuối28 regression có **22/28 đạt lượt đầu**:6 còn lại do portrait test còn mong button Xếp hạng ở menu thay vì parent+tab và ca URI dùng goto chỉ đổi fragment cùng document, chưa reload để khôi phục. Cập nhật selector đúng yêu cầu và reload thật; **6/6 chạy lại đạt**. Tổng28 kịch bản cuối đã xác nhận, không báo28/28 cùng lượt. Bao gồm parent-tabs54 tổ hợp tab/role/1440-390-768, reload/class/keyboard/role; account/portrait320-390-768-1024/rotate; tạo-nộp nhóm Word/retry/Canva; cấp cây/roster/xếp hạng; ôn clock/sai không lộ lời giải; thi offline/đóng/Excel và online reload/order/close. Không giảm assertion hay đổi nghiệp vụ để vượt test.

Các lượt đều server/SQLite riêng3331; không ghi Railway/database chính. Đã xem ảnh tab nhóm giáo viên desktop và menu portrait xanh đậm; frontend local module WorkspaceTabs200/HMR. Chỉ push App/main/WorkspaceTabs/CSS portrait + helper/test và ba phần tài liệu.16 file công việc song song (14 trước + scripts/local.ps1/docs/dev-railway.md mới thay đổi) bảo toàn theo .local/parent-tabs-preserved.json; không đưa backend/online/Excel/helper local lên remote. Đã push **1fb3d3888768014ad4715dbc7731bb8dfee8d1ae** lên origin/main; git ls-remote xác nhận đúng SHA, main local/remote0/0. Đồng bộ HEAD/index bằng mixed reset sau kiểm tra index trống;16 file công việc song song giữ nguyên hash từng byte. Runtime Railway chưa xác minh.

## Sửa localhost 504 Outdated Optimize Dep — 12/10/2026

Người dùng báo localhost lỗi504 do dependency optimizer. Đã khởi động lại Vite chế độ Railway với `--force`, tạo lại cache bằng optimizer thay vì xóa thư mục. `scripts/local.ps1` bổ sung switch `-Force` (lệnh `npm run local -- -Force`): kiểm tra PID/path/mode của frontend đúng repository, nhận diện Vite đang giữ5173 khi state cũ không còn hợp lệ, chờ tiến trình cũ dừng, kiểm tra readiness bằng PID thực sự giữ cổng. Lượt đầu nhận phản hồi200 từ một Vite khác trong cùng repo và báo ready nhầm dù tiến trình mới lỗi port-in-use; đã sửa kiểm tra chủ cổng và chạy lại thành công. Không dừng ứng dụng khác, không chạy API SQLite hoặc sửa dữ liệu Railway.

QA mới chỉ đọc qua Chrome profile sạch: trang login tải rồi reload đạt,16request dependency đều200, không pageerror/resourceerror; health proxy Railway200 `demo:false/quickLogin:false`. Script `.local/check-vite-refresh.mjs`, log mới có Forced re-optimization và Vite ready; frontend-error log rỗng. Frontend nền5173 và trạng thái đã kiểm tra lại. Tab cũ có thể cần Ctrl+F5 nếu còn giữ module cũ. File CSS Forest/learning-journey hiện đã có, lỗi thiếu CSS ghi ở đợt trước là lịch sử; đợt cache này không kiểm thử toàn bộ theme hoặc sửa các thay đổi song song trong ứng dụng. Chưa commit/push/deploy. Cách xử lý thêm ở docs/dev-railway.md.

## Đăng nhập theo ảnh: tiêu đề trước, form nâng lên, Quên mật khẩu — 12/10/2026

Yêu cầu mới đã hoàn tất: Login đưa h1 trước slogan, h2 form trước badge; xóa hai dòng intro Một nơi để học…/Và để thấy mình… được đánh dấu. Thêm login.css nạp cuối trong main.tsx, chỉ scope login: desktop dùng cùng mốc đầu cho tiêu đề/frame (không margin:auto), mobile bỏ min-height290px/gap dư và căn cạnh trái22px. Giữ mô tả Đăng nhập để tiếp tục…/asset/copyright và luồng auth hiện có.

Thay forgot-hint bằng nút Quên mật khẩu, type=button/aria-haspopup=dialog. Modal dùng component hiện có, thông báo đúng **Liên hệ với giáo viên chủ nhiệm, hoặc admin để cấp lại**; Đã hiểu/Đóng/Escape, focus restore, fields giữ nguyên. Không thêm reset API/email/quyền production, không gọi auth khi chỉ mở/đóng popup.

**Kiểm tra mới đúng checkout push** .local/forest-push-checkout: TypeScript/Vite build .local/warm-journey-push-build và **8/8 E2E** login-layout/account-popups desktop/mobile đạt trên server/SQLite riêng3331. Hai ca login-layout kiểm tra4 viewport320/390/768/1440 mỗi project, h1/h2 trên chữ nhỏ, đoạn xóa không còn, đầu frame khớp desktop/cạnh trái và gap mobile/không tràn. Popup đúng nội dung, Escape/Đã hiểu/focus và fields giữ nguyên, không request ghi trước đăng nhập, sau đó đăng nhập fixture thành công. Health chỉ được stub demo/quickLogin=false trong test để xem layout production; không sửa capability thật. Đã xem ảnh390/1440 và modal, không chạy test trên Railway/database chính.

Push riêng App/main/login.css/test và ba phần tài liệu;14 file công việc song song bảo toàn theo manifest .local/login-layout-preserved.json. Đã push **51d4a2cfb578388640e2ea1d79db5f0f8bd988c0** lên origin/main; git ls-remote xác nhận SHA và main local/remote0/0. Đồng bộ HEAD/index bằng mixed reset sau kiểm tra index trống;14 file song song giữ nguyên hash từng byte. Runtime Railway chưa xác minh.

## Bỏ breadcrumb và nâng cụm tiêu đề trên mọi trang — 12/10/2026

Theo ảnh Xếp hạng, đã mở rộng cách đặt tiêu đề lên đầu từ Home sang tất cả trang giáo viên/học sinh. WorkspaceFrame/WorkspaceHeadingSlot/WorkspaceHeading mới dùng React context/portal: một cụm tiêu đề + chữ nhỏ + mô tả + thao tác ở header desktop, trở lại nội dung trên compact/portrait; không nhân đôi heading. Bỏ breadcrumb/pageNames/homeHeading và CSS Home ẩn/hiện hai bản. Header account/lớp/menu portrait giữ; wrap tại900px, minh họa nhóm gọn ở desktop. PageHeading/App, cộng đồng, nhóm, góp ý (h1), Learning/ExamRoom, thanh Practice đều dùng chung; modal và thẻ hoàn thành giữ nội dung riêng. Không thay backend/API/data; Admin không thuộc yêu cầu và giữ giao diện riêng.

**Kiểm tra mới đúng checkout push** .local/forest-push-checkout: TypeScript/Vite build .local/warm-journey-push-build đạt; **4/4 workspace-headings** kiểm tra88 tổ hợp11 trang×2 vai trò×4 viewport1440/900/390/768 và xoay đạt (không breadcrumb, chỉ1 h1, desktop heading trong header ở y≤40, mobile heading trong main, không tràn). Rà regression **24/26 đạt lượt đầu** account/portrait/warm-journey/learning/online/groups/feedback;2 góp ý thất bại vì test cũ đếm cả nút pause note và mong mục đầu là Góp ý. Đổi selector sang các button.nav-item trực tiếp, không bỏ assertion menu; **2/2 góp ý chạy lại đạt**. Tổng30 ca tương ứng đã xác nhận, không nói26/26 một lượt. Test trang mới từng được ngắt để sửa helper chỉ điều hướng9 mục chính, các utility góp ý/tài khoản dùng nút hiện hành. Không đổi hành vi sản phẩm để né lỗi.

Tất cả trên server/SQLite riêng3331; không ghi Railway/database chính. Đã xem ảnh Xếp hạng học sinh desktop/mobile và Nhóm giáo viên, tiêu đề nâng đúng/controls rõ. Local5173/HMR vẫn chạy/API Railway. Learning và online-exams.spec.ts có task song song: chỉ áp dụng import/wrapper heading và selector tiêu đề/đồng hồ trên cả root/checkout remote, không copy toàn file mixed.14 file song song được bảo toàn theo manifest .local/workspace-heading-preserved.json. Push riêng UI/test/ba phần tài liệu; đã push **42c37f71169b1a1ced91176a6cb852d42c74e8b2** lên origin/main, git ls-remote xác nhận đúng SHA và main local/remote0/0. Đồng bộ HEAD/index bằng mixed reset sau kiểm tra index trống;14 file công việc song song giữ nguyên hash từng byte. Runtime Railway chưa xác minh.

## Đáp án chọn sai đỏ nhạt, đúng xanh — 12/10/2026

Theo ảnh kết quả thi, đã sửa ExamRoom thiếu wrong-choice: lấy kết quả câu hiện tại một lần và gắn class sai cho lựa chọn của học sinh khi câu đã có kết quả sai. Đáp án đúng giữ correct-choice xanh; khi chờ công bố không gắn trạng thái đúng/sai, câu bỏ trống không có lựa chọn sai. styles.css đổi palette wrong-choice chung nền #fff0f0, viền/outline #dda2a2, chữ #9b3f46, ô chữ #c55c66/chữ trắng; thay outline xanh do selected. Dùng chung luyện/ôn/sửa sai/Săn điểm/kết quả thi, không sửa API/điểm/thời điểm công bố.

**Kiểm tra mới đúng checkout push** .local/forest-push-checkout: TypeScript/Vite build .local/warm-journey-push-build và **6/6 E2E** chọn ba luồng learning desktop/mobile đạt trên server/SQLite riêng3331 (practice clock/wrong no-solution; semester/resume/notebook repair; official exam/offline autosave/close/export). Assertion mới xác nhận đáp án chọn đúng/chọn sai/câu bỏ trống/chờ công bố và CSS nền/viền/outline/ô chữ đỏ/đúng xanh. Đã xem ảnh exam-result desktop/mobile. Không ghi thử Railway/database chính, không dùng kết quả cũ thay lượt này.

Learning.tsx có công việc ôn-thi song song: chỉ sửa các dòng result/class trong root và checkout remote, không copy toàn file root để push. Push riêng Learning/styles/test và ba phần tài liệu;14 file công việc song song (Learning gồm chỉnh UI đã chốt) được lưu hash tại .local/answer-colors-preserved.json để bảo toàn sau đồng bộ HEAD/index. Đã push **d85aa9171ed7984c997689cc1bdd66fa8d1ea430** lên origin/main; git ls-remote xác nhận đúng SHA và main local/remote0/0. Đồng bộ HEAD/index bằng mixed reset sau kiểm tra index trống;14 file công việc song song giữ nguyên hash từng byte. Railway deployment/runtime chưa xác minh.

## Lời nhắn sidebar16 câu/8 minh họa — 12/10/2026

Theo ảnh ô lời nhắn, đã thêm GardenNote dùng chung cho giáo viên/học sinh:16 lời nhắn ngắn và8 hình SVG (cáo/cú/đom đóm/rùa/nhím/sóc/thỏ/gấu), cùng icon outline theo chủ đề. Giữ nền mint/chữ nghiêng/hình ở góc dưới; đổi đồng bộ mỗi10 giây và quay vòng, giữ chiều cao ô để menu không nhảy. Hover/focus/tab nền tạm dừng; nút dừng/tiếp tục giữ qua điều hướng, timer/listener cleanup. Fade300ms, reduced-motion tắt. Portrait vẫn ẩn note, menu9 mục/icon gốc/panel xanh không đổi; không sửa nghiệp vụ/API/database.

**Kiểm tra mới trên đúng checkout push** .local/forest-push-checkout: TypeScript/Vite build .local/warm-journey-push-build và **14/14 E2E** garden-note/warm-journey/portrait-navigation đạt với server/SQLite riêng3331. Clock điều khiển kiểm tra9 giây chưa đổi/10 giây đổi, đủ16 câu8 hình/quay vòng, hover/nút pause/đổi trang/tab nền; đo chữ không đè hình/ô không đổi chiều cao, sidebar900px/reduced-motion, desktop/mobile và ba vai trò navigation. Đã xem contact sheet16 câu, minh họa/chữ rõ. Frontend HMR5173 đang chạy, nguồn GardenNote.tsx200; không ghi dữ liệu thật Railway.

Chuẩn bị push riêng GardenNote/App/CSS/test mới và ba phần tài liệu; giữ nguyên14 file công việc song song theo manifest .local/garden-note-preserved.json. Đã push **f35344041f71f814d91fda5b30f65fbceadcd2f8** lên origin/main; git ls-remote xác nhận đúng SHA và main local/remote0/0. Đồng bộ HEAD/index bằng mixed reset sau kiểm tra index trống;14 file song song giữ nguyên hash từng byte. Railway deployment/runtime chưa xác minh. Các lời nhắn một câu cố định phía dưới là lịch sử.

## Trả panel xanh và đưa icon lên đường lượn — 12/10/2026

Yêu cầu mới nhất đã hoàn tất: bỏ màu cam/vàng phủ panel và CTA, trả frame chung/nền art chương/nút về xanh; chỉ giữ nhấn tên chương và progress cam→vàng. Lời nhắc còn thời gian dùng nền #fff6dd, chữ nghiêng, font-synthesis: style, opacity 0.85. ChapterLevelTimeline thêm wrapper roadmap; rail SVG và icon năm cấp dùng chung hình học, icon xen kẽ cao/thấp bám đúng điểm trên đường, current vòng/nhãn xanh, check/khóa giữ nguyên. Menu phẳng/icon Lucide/header trước giữ nguyên. Không đổi API/database/cách tính cấp/clip phần tô.

**Kiểm tra mới đúng checkout push** .local/forest-push-checkout: TypeScript và Vite build .local/warm-journey-push-build đạt; **20/20 E2E** warm-journey/student-levels/portrait-navigation/account-popups desktop/mobile đạt trên DB/server riêng3331. Test xác nhận tâm icon trùng tick X/Y qua năm cấp, tiến độ0/25/100%, panel/nút xanh, nhắc nghiêng/85%, không tràn ngang, menu/header/tài khoản vẫn hoạt động. Đã xem ảnh desktop và mobile Hành trình. Không dùng kết quả cũ thay lượt này. HMR5173/API Railway đang chạy, không ghi thử dữ liệu thật.

Chuẩn bị push riêng năm file UI/test và ba phần tài liệu mới; không gom các thay đổi backend/nhóm online/Excel/luyện sau nộp từ task song song. Manifest .local/green-roadmap-preserved.json lưu hash14 file đó để xác minh sau đồng bộ HEAD/index; không hard reset/force push. Đã push **c910986a0060dbad8e0f7cf472d61eb03349b491** lên origin/main; git ls-remote xác nhận đúng SHA, main local/remote0/0. Đồng bộ HEAD/index bằng mixed reset sau kiểm tra index trống;14 file song song giữ nguyên hash từng byte. Railway deployment/runtime chưa xác minh. Các mục cam-vàng toàn khung/nút phía dưới là lịch sử đã thay.

## Bản góp ý UI và tiêu đề Tổng quan đã push — 12/10/2026

Đã push **`7ea2fab31d52635744ae5d7b73fc87a4663ffd5c`** lên origin/main; git ls-remote xác nhận đúng SHA, main local/remote0/0. Commit23 file UI/asset/test/tài liệu, trả9 mục/icon gốc; giữ khẩu hiệu nhưng gọn theo lựa chọn1, progress/chip/lộ trình cong cam-vàng, sidebar note mint/italic/chậu cây-cáo. Yêu cầu tiếp theo trong lúc đang QA đã gộp vào commit: **bỏ dòng Trang học tập/Khu vườn của tôi ở Tổng quan và đưa khối chào/tiêu đề lên header desktop** cạnh lớp/account; áp dụng giáo viên/học sinh. Portrait giữ account/lớp/dock và chỉ một h1 hiện trong nội dung. Trang nghiệp vụ khác giữ breadcrumb cũ.

Kiểm tra mới trên đúng checkout push `.local/forest-push-checkout`: TypeScript/build `.local/warm-journey-push-build` và **20/20 E2E cuối sau header mới đạt** (warm-journey/student-levels/portrait-navigation/account-popups), DB/server riêng3331. **34/34 trước thêm header** xác nhận clip đường tô/italic/cấp độ/mốc và luồng cũ, ghi riêng không cộng lượt; root34 là trước clip. Đã xem ảnh cuối desktop/mobile, phần tô đúng mốc và0/100%, menu/icon gốc, heading/note rõ. Giữ14 file công việc song song nguyên hash từng byte sau đồng bộ HEAD/index bằng mixed reset (index đã trống); backend/nhóm thi/Excel/luyện sau nộp vẫnlocal, không nằm trong commit. HMR5173/API Railway giữ nguyên, CSS/asset mới200 và không ghi dữ liệu thật. **Deployment/runtime Railway của commit mới chưa xác minh.** Ghi chú chuẩn bị ở dưới là lịch sử.

## Góp ý theo ảnh: trả menu/icon gốc và hành trình cam/vàng — 12/10/2026

Yêu cầu mới thay menu gom nhóm: trả9 mục riêng giáo viên/học sinh, không accordion; khôi phục Lucide gốc toàn bộ vị trí ForestIcon và bỏ mầm/đốm sáng gắn thêm. Giữ cây SVG cấp độ vì có ý nghĩa nghiệp vụ. Thêm `learning-journey.css` dùng chung cho progress-track cam→vàng dày/bo tròn, pill tên chương/nhắc còn bao lâu lên tên cấp; timeline5mốc đường lượn, check đã đạt/current vàng/future xám/khoá. Không đổi thời gian/điểm/tiến độ hay API. Sidebar note mint/chữ nghiêng/vector chậu cây-cáo một góc, asset `garden-note-friends.svg`. Theo trả lời1 của người dùng, **giữ câu khẩu hiệu banner nhưng thu gọn**, mô tả nhỏ hơn/nút luyện màu đồng, giữ nút hành trình viền xanh.

TypeScript/build `.local/warm-journey-build` và **34/34 E2E** warm-journey/student-levels/level-settings/portrait-navigation/account-popups/workflow desktop/mobile trên SQLite/server riêng3330 đạt trước tinh chỉnh cuối đường tô/italic. Đã xem ảnh desktop và các cấp: phát hiện dash của SVG non-scaling-stroke có thể vẽ phần tô vượt mốc khi co chiều ngang; đã đổi clip theo % trục ngang, cần QA lại trên checkout push. Giữ số liệu/aria-valuenow,0% không tô/100% đầy đủ, kiểm thử tick-icon dùng đúng SVG cấp thay vì bắt thêm icon khóa. Bỏ ca grouped-navigation vì sản phẩm không còn accordion; navigation helper vẫn dùng chung cho test cũ. Các test/script/build đều riêng, không Railway/database chính.

Các thay đổi ôn-thi/backend/tài liệu đang có vẫn giữ; Learning chỉ tháo wrapper icon/import Forest, phần nhóm/Excel/luyện sau nộp không thuộc đợt này. Chuẩn bị push riêng UI/asset/test/ba phần tài liệu theo yêu cầu push ngay khi xong đã chốt, không force; kết quả kiểm tra đúng checkout/push/deployment ghi sau thực hiện. Thiết kế hiện hành [app-design.md](app-design.md), các mô tả nhóm menu/Forest lá gắn chung phía dưới là lịch sử đã thay.

## Menu/submenu đã push và xác minh remote — 12/10/2026

Đã push riêng **`f7ccb422822387e9066914ae0e2e0f2c080e0354`** lên `origin/main`, git ls-remote xác nhận đúngSHA. Commit24 file menu/UI/test/tài liệu từ remote9d50b10, không gom backend/nhóm buổi thi/Excel/luyện tập sau nộp của task khác. TypeScript/build và **30/30 E2E mới trên đúng checkout push** (`.local/forest-push-checkout`, port3321/DBriêng) đạt. Lượt đầu29/30 phát hiện race resize lúc mount trước matchMedia listener; đã đồng bộ ngay sau đăng ký listener, build/chạy lại toàn bộ30/30, không sửa assertion để né lỗi. Hình ảnh giáo viên/học sinh/portrait đã xem; lời nhắc12px tự xuống dòng khi sidebar hẹp.

Sau push xác nhận index chưa staged, đồng bộ HEAD/index main bằng mixed reset, không sửa file: main/origin0/0 và **14 file công việc song song giữ nguyên hash từng byte** (manifest `.local/grouped-navigation-preserved.json`). Các thay đổi ôn-thi vẫnlocal unstaged/untracked, gồm assertion online khác và file online-exam-groups dùng helper navigation mới. Frontend5173/HMR tiếp tục chạy; nguồn SidebarNavigation.tsx/CSS200, API/DB Railway không ghi thử. Tài liệu phạm vi/test đã nằm trong commit; mục này ghi SHA thực tế sau push tạilocal. **Deployment/runtime Railway của commit menu chưa xác minh.** Các mục chuẩn bị push ở dưới là lịch sử trước bướcGit cuối.

## Menu trái gom nhóm thành menu/submenu — 12/10/2026

Theo yêu cầu mới, đã thêm `SidebarNavigation`/CSS: giáo viên4 mục chính Tổng quan/Lớp học/Dạy học & kiểm tra/Khu rừng tri thức, học sinh5 mục chính (Khu vườn của tôi/Hành trình/Học tập/Kiểm tra/Cùng lớp). Nhóm lớp gom lớp và hoạt động nhóm; nhóm dạy học gom ngân hàng/ôn-thi/online; nhóm rừng gom tiến độ/vườn/xếp hạng. Học sinh Học tập có luyện/sửa sai, Kiểm tra có ôn-thi/online, Cùng lớp có nhóm/vườn/xếp hạng. Một submenu mở mỗi lần, auto mở nhóm theo trang khi điều hướng từ nội dung, active item/nút cha riêng. Parent có icon Forest/chevron, con dùng chấm/đường nối; lời nhắc sidebar gọn, tiện ích tài khoản vẫn dưới. Admin giữ menu đơn.

Giữ một navigation DOM; portrait≤1100px hoặc viewport≤700px tiếp tục menu compact phẳng, header/dock/safe area như cũ, xoay vẫn giữ route. Nút cha aria-expanded/aria-controls, đóng dùng hidden, Tab/Enter/Space và Escape đưa focus về cha; badge sửa sai hiện cả nhóm và mục con. Không thay API/backend/database, không tạo dữ liệu giả trong người dùng. `e2e/navigation.ts` hỗ trợ mở nhóm trước điều hướng; cập nhật lời gọi navigation trong16 file test hiện có, không đổi assertion nghiệp vụ. File online-exams.spec.ts và online-exam-groups.spec.ts đang có chỉnh sửa từ task ôn-thi: giữ nguyên phần đó, khi push riêng menu dùng bản remote chỉ đổi lời gọi navigation.

Kiểm tra mới trước chuẩn bị push: TypeScript/build `.local/grouped-navigation-build` đạt; **30/30 E2E** grouped-navigation/portrait-navigation/account-popups/workflow/accounts desktop-mobile trên SQLite/server riêng3320 đạt; gồm bấm/đóng/một nhóm, điều hướng nội dung/active, bàn phím/Escape, ba vai trò, portrait320/390/768/1024 và xoay, các trang và các luồng Word/câu hỏi/luyện/sửa sai/tài khoản vẫn hoạt động. Đã xem ảnh submenu giáo viên và các ảnh học sinh/mobile tại `.local/grouped-navigation-*.png`; không chạy kiểm thử trên Railway. Chỉnh lời nhắc một dòng cuối là CSS thuần, được build/kiểm tra lại trong checkout chuẩn bị push. Local5173 đang chạy/HMR, API/DB Railway vẫn như cũ. Theo yêu cầu push ngay sau hoàn thành đã chốt ở lượt trước, chuẩn bị push riêng UI/test/tài liệu từ remote, giữ task ôn-thi và không force; kết quả push và QA trên đúng checkout sẽ ghi sau bước thực hiện.

## Đã push riêng theme Forest — 12/10/2026

Theo yêu cầu push ngay sau hoàn thành, đã commit và push **`9d50b1017937811626156554da183410147959ce`** lên `origin/main`; `git ls-remote` xác nhận đúng SHA. Chuẩn bị từ remote `00a15b9` trong checkout riêng `.local/forest-push-checkout`, giữ commit ntfy, không force. Commit14 file frontend/tài liệu Forest, Learning chỉ ba chỉnh sửa giao diện (import ForestIcon/chữ nhỏ dưới h1/icon thời gian tăng cấp), không đưa phần nhóm thi/Excel/luyện tập sau nộp/backend của task song song lên remote.

**Kiểm tra mới trước push trên đúng checkout riêng:** TypeScript/build `.local/forest-push-build` và12/12 E2E portrait-navigation/account-popups desktop/mobile đạt trên DB/server riêng3310; diff check đạt. Sau push đã đồng bộ HEAD/index của main về commit remote bằng mixed reset sau khi xác nhận index không có phần staged; không đụng file đang làm. Hash xác nhận14 file công việc song song (Learning/backend/shared/test/tài liệu nghiệp vụ) giữ nguyên từng byte, nhánhmain vàorigin/main0/0. Các thay đổi ôn-thi vẫn unstaged/untracked để task đó tiếp tục; không đưa database/secrets/.local lên Git. Tài liệu push trong commit đã tách khỏi các ghi chép ôn-thi chưa commit. **Railway deployment/runtime của commit Forest chưa được xác minh**; push thành công không phải bằng chứng deploy. Ghi chú chưa push Forest bên dưới là lịch sử trước yêu cầu này.

## Đồng bộ chữ nhỏ, màu khung và icon khu rừng tri thức — 12/10/2026

Theo yêu cầu từ ảnh tổng quan giáo viên: chuyển slogan/chữ nhỏ **xuống dưới tiêu đề chính** cho đầu trang giáo viên/học sinh/Admin; cỡ12px desktop,11px≤700px. Áp dụng PageHeading chung, Accounts/ClassCommunity/GroupActivities và learning-heading; giữ mô tả lớp/môn bên dưới. Frame nội dung dùng bốn màu gradient xanh lá/vàng mật ong/xanh trời/tím hoa, viền cùng màu; giữ hiển thị đang chọn/đúng-sai/cảnh báo/cấp cây và những khung nghiệp vụ đặc thù.

Đã tạo `src/forest-theme.css` nạp cuối sau portrait-navigation và `ForestIcon` SVG dùng chung: lá/mầm/đốm sáng, nền mềm nhiều màu, icon nghiệp vụ vẫn nhận biết được. Dùng trong menu cả ba vai trò, thao tác tài khoản portrait, thống kê/thẻ thao tác/lớp/nhóm, mục tiêu học tập, vinh danh/empty state. Icon trang trí aria-hidden, label/tooltip và nút44px giữ nguyên; hover nhẹ và reduced-motion. Header trên phải/menu đáy portrait tiếp tục hoạt động. Chỉ sửa frontend/theme; giữ các thay đổi online/backend/tài liệu đang có từ task song song. Ghi chú thiếu forest-theme.css trong phần bàn giao trước là trạng thái lúc task Forest chưa tạo file; **file đã hoàn tất và checkout hiện tại đã build thành công**.

Kiểm tra **mới đợt Forest**: TypeScript và Vite build riêng `.local/forest-theme-build` đạt; **12/12 E2E portrait-navigation/account-popups desktop/mobile** trên SQLite/server riêng3308 đạt (ba vai trò,320/390/768/1024,neo/đổi lớp/modal/đăng xuất/xoay). Rà soát trình duyệt **48 tổ hợp trang×vai trò×desktop1440/mobile390**, tiêu đề/chữ nhỏ đúng thứ tự, không tràn ngang hoặc lỗiJS; đã xem ảnh tổng quan giáo viên/học sinh, nhóm/ôn-thi và quản trị. QA tại `.local/forest-preview/summary.json` và PNG, script/config riêng `.local/forest-preview.mjs`/`forest-check.config.ts`. Lượt đầu sửa cwd config và accessible name Góp ý học sinh trong script QA rồi chạy lại đạt; không sửa hành vi sản phẩm để vượt test. Không chạy lại backend hoặc báo kết quả120backend/26E2E của đợt khác thành kiểm tra Forest.

`npm run local -- -Action Status` xác nhận frontend5173 đang chạy/HMR; GET nguồn forest-theme.css trả200. API/database vẫn Railway, các kiểm thử/ảnh chỉ dùng database riêng, không ghi dữ liệu thật. **Chưa commit/push/deploy Railway đợt Forest.** Thiết kế hiện hành tại [app-design.md](app-design.md).

## Thông báo deploy Railway tới ntfy/Android — 12/10/2026

**Kết quả thực tế sau triển khai:** đã push riêng4file workflow/tài liệu lên `origin/main`, commit **`00a15b9`**. GitHub Secret đã hoạt động: [lượt gửi thử38204354004](https://github.com/phuocthan/SangKienKn/actions/runs/38204354004) success; Railway deployment **7006554080** cho commit này success lúc **11:35:39 ngày12/10, giờ Việt Nam**; [lượt deployment_status38204421055](https://github.com/phuocthan/SangKienKn/actions/runs/38204421055) success và ntfy cache có tin **GreenEdu - Deploy thành công**, mã00a15b9, receipt `G39hNuM4qeDG` (tin thử receipt `1V4PHgkQZ4aN`). Trạng thái in_progress trước đó được workflow bỏ qua đúng. Đã xác minh chuỗi Railway→Actions→ntfy bằng sự kiện thật; chưa có xác nhận Android từ người dùng.

**Lưu ý Git cho phiên đang sửa app:** commit thông báo đã push từ checkout riêng, **HEAD checkout chính vẫn `f7a655a`**, giữ các thay đổi ứng dụng có sẵn. `.github/workflows/railway-ntfy.yml` và `docs/deploy-notifications.md` ở checkout chính trùng file remote nhưng hiện chưa tracked tại HEAD này; cập nhật nghiệm thu này trong hai tài liệu bàn giao/tiến độ là local, chưa push tiếp để tránh tạo thêm deploy chỉ vì ghi kết quả. Phiên tiếp theo phải đối chiếu/fetch origin/main, giữ các thay đổi app rồi tích hợp commit remote; không reset/clean/stash bỏ dữ liệu. Không suy rằng các thay đổi nhóm/luyện tập/giao diện chưa commit đã được deploy cùng thông báo. Checkout tạm đã hoàn thành nhiệm vụ; mã kênh vẫn ở `.local/ntfy-setup/topic.txt` và trong chat.

Theo yêu cầu triển khai, thêm `.github/workflows/railway-ntfy.yml` và [hướng dẫn ntfy](deploy-notifications.md). Đã kiểm tra GitHub API thật: Actions bật, Railway tạo deployment bởi `railway-app[bot]`, môi trường **`zooming-light / production`**; deployment `7005473243` của `f7a655a` đã có trạng thái success. Workflow nhận `deployment_status`, lọc success/bot/môi trường/không transient, không dùng `states` sai schema; có workflow_dispatch gửi **Test thông báo** riêng. Python inline không checkout/build/deploy hoặc đọc/ghi API/DB GreenEdu; payload chỉ trạng thái/mã commit ngắn/link web, topic/token không in log, kiểm tra receipt ntfy và retry có giới hạn.

Đã cấu hình GitHub Secret `NTFY_TOPIC` bằng kênh ngẫu nhiên 128-bit, mã đăng ký chỉ trong chat và `.local/ntfy-setup/topic.txt` bị Git ignore; chưa dùng NTFY_TOKEN. Người dùng cần cài ntfy/cho phép thông báo và đăng ký kênh trên Android. Kiểm tra mới: **actionlint 1.7.12 và 9/9 ca Python mock đạt**, gồm success/manual/failure/staging/sai bot/transient/secret/token/retry. Không chạy kiểm thử app/DB vì không đổi ứng dụng. Chuẩn bị commit/push chỉ workflow và tài liệu thông báo từ checkout riêng `.local/ntfy-setup/checkout` trên origin/main, giữ toàn bộ thay đổi ứng dụng chưa commit của phiên khác. Trạng thái push, GitHub Actions gửi thật và deployment mới cần đối chiếu sau bước thực hiện, không suy từ 9 ca mock. Không xác nhận Android hiện thông báo nếu chưa có bằng chứng thiết bị thật.

## Gom nhóm buổi thi và mở luyện tập ngay sau nộp — 12/10/2026

Yêu cầu mới: gộp Các buổi kiểm tra online với Lượt thi & kết quả thành nhóm theo buổi; hiện trạng thái, số tham gia/đã nộp, giờ mở/hạn kết thúc, chỉ tải kết quả khi Kết thúc. Người dùng tiếp tục báo sau tự nộp vì rời tab luyện tập hiện lỗi không tính giờ; đã hỏi quy tắc và người dùng chọn **cho luyện tập và tính giờ sau khi đã nộp**, không chờ buổi lớp kết thúc. Checkout đầu đợt `f7a655a` đã push ở đợt trước; **các thay đổi đợt này chưa commit/push/deploy Railway**.

Đã thêm `src/OnlineExamGroups.tsx`: nhóm chính xác examId (không theo tên), badge Chuẩn bị/Đang thi/Kết thúc, thống kê thật, giờ mở/hạn chung; bản chưa bắt đầu ghi Chưa ấn định, trong X phút chờ vẫn Chuẩn bị, nộp sớm không kết thúc cả lớp. Danh sách học sinh/bài nộp xổ trong nhóm; học sinh chỉ lượt mình. Thay hai thẻ rời trên trang online, giữ lịch thi/Săn điểm/báo cáo lớp ở trang cũ. `server/learning.ts` bổ sung serverNow/capability onlineExamGroups/participants/myRun/runs.examId; thống kê toàn bộ lượt buổi và GET lượt theo buổi không bị giới hạn200 lượt overview. GET `/api/learning/exams/:id/results.xlsx` chỉ chủ lớp khi buổi kết thúc, Excel hai sheet metadata/kết quả, có thành viên chưa tham gia và lịch sử người tham gia, không công thức/đáp án/secrets; helper `server/exam-results.ts`, không migration.

Nguyên nhân lỗi luyện tập: learningAnswersLocked xét cả lượt đã nộp có buổi official còn enabled/trước closes_at. Đã đổi sang chỉ lượt active; ôn/luyện/sửa sai/study start mở ngay khi submitted, kể cả reason=tabs, không thay ngưỡng tab hoặc cho đổi đáp án bài đã nộp. Điểm thi official cũng ẩn ở room/overview/GET lượt student đến khi buổi đóng, cùng đáp án/câu sai. Room capability practiceAfterSubmission chỉ nhắc luyện tập khi backend hỗ trợ; frontend chưa có capability nhóm thì báo chờ server, không giả số liệu/link tải.

Kiểm tra **mới của đợt này**: TypeScript và build `.local/online-management-build` đạt; **120/120 backend** trên SQLite trong bộ nhớ/server riêng. **26/26 E2E hồi quy** learning/online-exams/online-management desktop/mobile đạt; **2/2 ca mới** online-exam-groups desktop/mobile đạt sau sửa thao tác test quay đúng lớp/trang khi reload và dùng Về danh sách để thoát phòng đã lưu. Các lượt đầu26/28 rồi0/2 là lỗi điều hướng của test, không báo thành ca mới đã đạt ở lượt đầu. Ca cuối xác minh thực sự heartbeat luyện tập creditedSeconds>0 khi buổi còn mở, nhóm hai buổi trùng tên tách đúng, thống kê1/1 với buổi kia0, student không có export, giáo viên export409 trước đóng và tải XLSX đúng ID sau đóng; đã đọc ZIP và xem ảnh. Output `.local/exam-groups-results` (hồi quy), `.local/exam-groups-final-results` (hai ca mới), ảnh `.local/exam-group-{desktop,mobile}.png`. Backend kiểm tra cả permissions, draft/hết hạn, thu bài trước xuất, absentees, formula-text và điểm không công bố sớm; sửa test4tab xác minh luyện tập/ôn mở, server cộng đúng15giây.

Frontend5173/HMR đang chạy; kiểm tra chỉ đọc mới qua trình duyệt sạch: login/source200, proxy health Railway200 `demo:false/quickLogin:false`, không lỗi JS. **Backend Railway cần deploy mới để sửa lỗi luyện tập/tính giờ, thống kê đầy đủ và xuất Excel riêng buổi có hiệu lực trên local.** Không ghi dữ liệu thật, không chạy API SQLite local mặc định, không seed/reset DB cũ. Không sửa gap offline/ngưỡng tab, focus/nhật ký/AI trong violations-audit. Tài liệu hiện hành: app-design.md, online-exams.md, learning.md, functional-test-cases.md; quyết định luyện tập mới thay quy tắc chờ đóng buổi trong mô tả cũ.

**Task song song lúc kết thúc:** người dùng xác nhận một task khác đang chỉnh giao diện/icon Forest trong cùng repository. Các file App/Accounts/ClassCommunity/GroupActivities/components/main và vị trí eyebrow ở Learning đã đổi sau build/QA trên. Đã giữ toàn bộ, không sửa hoặc hoàn tác thay đổi của task kia. Build cuối checkout hiện thất bại vì `src/main.tsx` import `./forest-theme.css` nhưng file chưa được tạo; cần task Forest hoàn tất file rồi build lại. Kết quả120backend/26hồi quy/2ca mới và build/ảnh nêu trên thuộc bản của đợt ôn-thi trước thay đổi song song, không xác nhận toàn bộ checkout đang chỉnh Forest đã build được. Không tự tạo CSS giả để che lỗi.

## Đưa cập nhật online và hai bộ Word lên remote theo yêu cầu — 12/10/2026

Người dùng yêu cầu **push remote Git**. Đợt Git gom19file: quản lý thi online riêng, hai nguồn đề/radio/multi-chương-bài/upload, phân loại lịch sử lượt, kiểm thử/tài liệu và hai Word3bài×5câu. Fetch xác nhận remote có commit `73543a6` chuyển icon portrait sang top right; đã rebase commit local chưa push lên commit này, giữ CSS/kiểm thử/vị trí mới. Xung đột chỉ ở session-handoff, đã giữ cả hai phần nội dung, không bỏ thay đổi. Không đưa `.local`, database, file học sinh, ảnh QA hoặc secrets vào commit; không force push.

Kiểm tra mới sau ghép: TypeScript, build riêng và **18/18 E2E desktop/mobile** (portrait-navigation/online-exams/online-management) đạt trên SQLite/server riêng3297, output `.local/pre-push-ui-results`; đã xem ảnh390px giáo viên/học sinh với icon bên phải. Backend/shared và mã nghiệp vụ online không đổi qua rebase, kết quả118backend/26E2E ở đợt trước vẫn được ghi là của đợt trước. Đưa bản ghép/tài liệu vào commit để push `origin/main`. Những ghi chú chưa push của đợt online/Word bên dưới là trạng thái trước yêu cầu Git này; kiểm tra Git để biết commit remote hiện hành. Railway đã cấu hình autobuild từ main theo bàn giao, nhưng **kết quả deployment/runtime Railway chưa được xác minh trong đợt push này**. Mặc định frontend5173/API/DB Railway giữ nguyên.

## Sửa vị trí icon portrait thành top right và push để autobuild

Người dùng đính chính **top right**, đồng thời yêu cầu hoàn thành rồi push Git repo để autobuild. Đổi thứ tự grid header: account/avatar bên trái, ba icon Góp ý/Tài khoản/Đăng xuất ở góc trên phải, lớp ở hàng dưới. Giữ neo header/dock, quyền và hành vi; không thay backend hoặc ghi dữ liệu Railway. Cập nhật kiểm thử vị trí icon ở bên phải account và sát lề phải, các mô tả top left bên dưới là lịch sử. Đợt này được đưa vào commit để push `origin/main` theo yêu cầu; trạng thái autobuild/deployment cần phân biệt với kết quả push.

Kiểm tra mới: TypeScript/Vite build riêng `.local/portrait-right-build` và diff check đạt; **6/6 E2E portrait-navigation desktop/mobile** đạt trên database riêng, gồm ba vai trò và portrait320/390/768/1024, neo/click/đổi lớp/modal/đăng xuất/rotate như bộ test hiện có. Đã xem ảnh390px giáo viên xác nhận icon trên phải. Không chạy lại backend hoặc bộ account-popup vì không thay hành vi/API; 12/12 ở đợt trước là bằng chứng của đợt trước. Kết quả deploy Railway chưa được xác minh ở lượt này.

## Tách trang quản lý thi online, nguồn đề bắt buộc và kiểm tra upload — 12/10/2026

Yêu cầu mới theo ảnh: mục riêng ở giáo viên/học sinh, thông báo thi sắp bắt đầu; hai nguồn đề bắt buộc chọn một; kiểm tra upload và chọn nhiều chương/toàn chương/từng bài. Đã thêm navigation **Kiểm tra online / Kiểm tra online**, tái sử dụng Learning với view online; tách khỏi cấp cây/quyền Săn điểm/ôn/ma trận/thưởng. Nút cũ Tạo kiểm tra online dẫn sang trang mới. Banner hiện có vẫn đếm chờ/chuyển đúng lớp/phòng, hash workspace online giữ trang qua reload. Lịch theo giờ/Săn điểm vẫn trang cũ. File App/Learning/ExamBank/ExamUpload và CSS, kiểu shared/learning.

Nguồn đề chuyển từ select mặc định bank sang2radio chưa chọn **Upload file / Chọn từ ngân hàng**, bắt buộc một nguồn. Upload không còn phụ thuộc checkbox chương ở khu khác: chọn ngay trong khối file từ danh mục lớp; thêm tên/số câu đọc thành công, chặn file hỏng/câu trùng, Word5MB/CSV512KB/100câu. Ngân hàng checkbox chương + details bài, toàn chương hoặc nhiều bài riêng độc lập từng chương; hỗ trợ trộn toàn chương1 và bài cụ thể chương2. Chọn từng nguồn giữ draft nhưng payload độc lập. Đã upload thật hai Word15câu của đợt trước thành30câu/two chapters trên testserver.

Backend overview runs thêm delivery bằng EXISTS online_exam_sessions liên kết exam_id, giữ phân quyền/scope, không migration/sửa dữ liệu cũ. Trang mới lọc kết quả online; server cũ thiếu trường hiện lời báo lịch sử chờ cập nhật. **Backend Railway cần deploy để nhận trường này; chưa push/deploy Railway**. Không khẳng định việc đọc file local đã nghiệm thu API production. Các gap offline/ngưỡng tab/focus/AI còn nguyên.

Kiểm tra mới: TypeScript và Vite build riêng `.local/online-management-build` đạt; **118/118 toàn bộ backend** đạt; **26/26 E2E desktop/mobile** (learning/online-exams/online-management) đạt bằng SQLite `.local/e2e-online-management-*.sqlite`, server3297, config/output `.local/online-management.config.ts`/`.local/online-management-results`. Lượt đầu22/26:2ca locator status bắt thêm thông báo đọc file,2ca mobile fixture sửa sai chọnA cho câu đề riêng B/C; sửa test theo thông báo chính và đáp án đã công bố cho student fixture, không sửa quy tắc app, chạy lại26/26. Đã xem ảnh quản lý bank/upload/student desktop/mobile. Sandbox build realpath EPERM, chạy ngoài sandbox qua approval review đạt. Không chạy thử tạo dữ liệu trên Railway hoặc SQLite chính.

Kiểm tra local cuối phát hiện5173 đã dừng; `npm run local` mở lại Vite nền/HMR thành công. Chrome profile riêng chỉ đọc trang đăng nhập/source ExamBank200, không lỗiJS; API health qua local `ok:true/demo:false/quickLogin:false` vẫn Railway. Script kiểm tra ban đầu dùng request URL tương đối khi context không có baseURL nên Invalid URL; sửa absoluteURL và chạy lại đạt. Không đăng nhập/POST dữ liệu thật. Giữ file Word/README/tài liệu từ đợt trước và nhánh main đang behind origin1commit, không tự pull/reset/commit/push. Thiết kế/nghiệp vụ/ca kiểm thử đã cập nhật.

## Mở rộng hai bộ Word thành hai chương, mỗi chương3bài — 12/10/2026

Theo yêu cầu mới, đã cập nhật chính hai file câu hỏi vui ở `artifacts/question-banks/`: mỗi file một chương, mỗi chương3bài, mỗi bài5câu, tổng15câu/file và30câu. Chương1 Đố vui quanh em gồm Đồ vật ngộ nghĩnh/Thế giới động vật/Đố vui số lượng; Chương2 Vui học mỗi ngày gồm Con số vui nhộn/Khoa học quanh em/Cuộc sống mỗi ngày. Giữ10câu trước, thêm20câu mới; backup bản5câu ở `.local/fun-question-banks/before-expansion/`. Mỗi câu có tên bài riêng và đầy đủ4lựa chọn/đáp án/lời giải; số câu1–15 liên tục trong mỗi file.

Kiểm tra mới: parser Word thực của GreenEdu nhận15câu/0lỗi từng file, đúng3bài×5câu. Template hash/section A4 và package không liên quan giữ nguyên. Word ẩn mở read-only xuất PDF, PDFium đóng gói render; đã xem8trang cuối, không lỗi chữ hoặc câu bị tách trang. Script/data/contract/manifest riêng `.local/fun-question-banks/expand.py`, `expanded-bank-data.json`, `artifact-expanded.md`, `expanded-manifest.json`. Khi nhập mỗi file chọn đúng chương và **Bài nhận câu hỏi → Theo tên bài trong file**; chọn một bài có sẵn sẽ gộp toàn bộ15câu, không đúng cấu trúc này. Không thêm heading bài giữa các khối câu vì parser sẽ nối heading vào lời giải trước; nhận diện bằng nhãn Bài học trong từng câu. Chỉ sửa tài liệu/file, chưa nhập dữ liệu Railway/sửa runtime/push/deploy. Mô tả5câu của đợt trước bên dưới là lịch sử đã thay bằng bản15câu.

## Hai file Word câu hỏi vui theo mẫu — 12/10/2026

Theo yêu cầu, đã tạo `artifacts/question-banks/bo-cau-hoi-vui-1-do-vui-quanh-em.docx` và `bo-cau-hoi-vui-2-vui-hoc-moi-ngay.docx`, mỗi file5câu vui/đơn giản,4phương án/một đáp án/lời giải. Dùng trực tiếp mẫu `public/templates/greenedu-cau-hoi-mau.docx`, giữ Arial11/A4 và package không liên quan; mẫu gốc không đổi. Không có topic để tránh cần capability mới; tên Bài học theo chủ đề từng file, có thể chọn Bài nhận câu hỏi khi nhập. Nội dung tổng hợp, không giả là ngân hàng Vật lí11 chính khóa.

Kiểm tra mới bằng `readWordDocument`/`parseQuestionWordText` thực của ứng dụng: mỗi file5câu/0lỗi, đủ lựa chọn/đáp án/lời giải, không hình ảnh/Equation/Track Changes. Renderer đóng gói thiếu LibreOffice; dùng một phiên Word ẩn mở read-only, xuất PDF nội bộ và PDFium đóng gói tạo PNG. Đã xem đủ4trang cuối, cân bố cục3câu trang đầu/2câu trang sau, không tách câu qua trang. QA/script/contract riêng `.local/fun-question-banks/`; không cung cấp PDF/ảnh trung gian. Chỉ tạo file/tài liệu, chưa nhập Railway hoặc ghi dữ liệu thật, không sửa runtime/khởi động lại frontend/API/push/deploy. Giữ các cập nhật bàn giao chạy local từ đợt trước.

## Chạy frontend local trên máy Windows — 12/10/2026

Theo yêu cầu mới, đã chạy frontend tại **http://localhost:5173** trên checkout `D:/WorkSpace/Others/SangKienKn`, HEAD `8faa58c`. API/server và database tiếp tục dùng **https://greenedu.up.railway.app** qua proxy Vite chế độ railway. Checkout ban đầu thiếu dependencies; đã cài187gói bằng `npm ci` theo lockfile, không thay package/lockfile. Sandbox chặn tạo thư mục và kết nối loopback; cài/khởi động lại ngoài sandbox qua approval review thành công. `npm run local` chạy Vite nền/HMR, không khởi động API SQLite local, không build/deploy hoặc push Railway.

Kiểm tra mới chỉ đọc: trang local, Vite client và source `PortraitActions.tsx` đều200; `/api/health` qua proxy local và trực tiếp Railway cùng `ok:true/demo:false/quickLogin:false`, không có tài khoản vào nhanh. `/api/auth/me` local401 khi chưa đăng nhập. Không đăng nhập thử, ghi dữ liệu thật, chạy backend/E2E hoặc reset database. Đã yêu cầu mở trang local trong panel Codex; tool trảqueued. Quản lý frontend bằng `npm run local -- -Action Status/Stop`; các trạng thái deployment Railway ở đợt trước chưa được xác minh lại bằng việc kiểm tra health này.

## Push icon header portrait theo yêu cầu

Sau khi hoàn thành bản icon và 12/12 E2E bên dưới, người dùng yêu cầu **Push git**. Đưa component PortraitActions, App/AdminWorkspace, CSS portrait, E2E và tài liệu liên quan vào commit để push `origin/main`; giữ các commit đã có, không force push và không đưa `.local`/database/ảnh kiểm thử lên Git. Ghi chú “chưa push” của đợt triển khai icon bên dưới là lịch sử trước yêu cầu này. Kết quả Railway tự deploy chưa được xác minh trong đợt Git này.

## Icon Góp ý/Tài khoản/Đăng xuất ở góc trên trái portrait

Yêu cầu tiếp theo: đưa ba thao tác khỏi dock dưới lên top left, neo cùng header tên account, chỉ dùng icon. Đã thêm `src/PortraitActions.tsx` dùng chung App/AdminWorkspace; portrait ≤1100px hiển thị Góp ý/Tài khoản/Đăng xuất bên trái (Admin chỉ hai thao tác có sẵn), account/avatar bên phải và lớp ở hàng dưới. Nút44×44px/icon20px, có aria-label/title và trạng thái trang hiện tại; không hiển thị chữ. Sidebar-bottom ẩn ở portrait, menu chính vẫn fixed dưới; landscape/desktop giữ các nút sidebar cũ và không hiện icon header trùng.

Chỉ sửa frontend, không gọi API/database Railway, chưa push/deploy đợt icon này. Build kiểm tra riêng `.local/portrait-actions-build`; kế thừa quy tắc safe area và khoảng đệm dưới. Mô tả ba thao tác còn trong dock ở đợt portrait đầu tiên dưới đây là lịch sử đã được thay.

Kiểm tra mới: TypeScript/build riêng và diff check đạt; **12/12 E2E** portrait-navigation/account-popups desktop/mobile đạt trên database riêng. Ba vai trò, portrait320/390/768/1024, icon không có chữ và hit-test không bị che khi cuộn, tên/lớp giữ trên, Góp ý/Tài khoản/Đăng xuất chỉ có một nơi hiển thị, đổi lớp, trạng thái trang, mở/đóng modal, landscape/desktop khôi phục sidebar. Đã xem ảnh390px giáo viên/học sinh; không kiểm tra lại production hoặc Safari/thiết bị thật.

## Đưa bản portrait lên Git theo yêu cầu

Sau khi hoàn tất chỉnh giao diện và kiểm thử bên dưới, người dùng yêu cầu **Pushgit remote**. Đợt Git đưa CSS portrait, import CSS, viewport safe area, E2E và ba tài liệu cập nhật vào commit để push `origin/main`. Không đưa database, ảnh kiểm thử hoặc `.local` lên Git. Đối chiếu remote trước push, giữ các commit đã có và không force push. Trạng thái “chưa push” của đợt sửa giao diện bên dưới là lịch sử; xem Git để biết commit hiện hành. Railway đã có cấu hình tự nhận main theo bàn giao trước, nhưng kết quả deploy/runtime Railway chưa được xác minh trong đợt Git này.

## Header neo trên, menu neo dưới khi portrait

Yêu cầu mới của người dùng: khi portrait, luôn neo tên tài khoản/lớp trên header và chuyển thanh navigation đang ở phía trên xuống dưới. Đã thêm `src/portrait-navigation.css`, nạp cuối sau garden.css: portrait ≤1100 px, header sticky/account hiển thị đầy đủ, selector lớp giữ thao tác, dock fixed dưới/cuộn ngang toàn bộ menu và Tài khoản/Góp ý/Đăng xuất. ≤420 px header hai hàng; nội dung chừa 88px + safe area +24px dưới dock. Landscape/desktop giữ sidebar cũ; index.html có viewport-fit=cover. Áp dụng chung giáo viên/học sinh/Admin (Admin không có bộ chọn lớp).

Thay đổi chỉ frontend, không khởi động frontend/API production, không ghi Railway, không push/deploy. Bản trên cloud được build riêng `.local/portrait-navigation-build` để kiểm tra; chưa phải bản frontend trên máy Windows hoặc bản đang phục vụ Railway. Chi tiết giao diện tại [app-design.md](app-design.md), test trong `e2e/portrait-navigation.spec.ts`.

Kiểm tra mới: TypeScript/Vite build riêng và `git diff --check` đạt. **22/22 E2E** trong portrait-navigation/account-popups/workflow đạt trên Chromium desktop/mobile: ba vai trò, viewport portrait320/390/768/1024, cuộn thật/header luôn thấy tên và lớp, nút cuối trang không bị dock che, đổi lớp, cuộn tới menu cuối/Tài khoản/Đăng xuất, modal nằm trên dock, xoay landscape844 và desktop1440 khôi phục sidebar; các luồng Word/CSV/luyện tập/sổ tay/tài khoản/cộng đồng cũ vẫn đạt. Database riêng `.local/e2e-*.sqlite`, không Railway. Đã xem ảnh390px giáo viên/học sinh tại `.local/portrait-navigation-{desktop,mobile}-{role}.png`. Lượt đầu hai ca dừng vì locator avatar khớp cả header và trang Tài khoản; giới hạn locator vào header rồi chạy lại đạt, không phải lỗi ứng dụng. Chưa QA Safari/bàn phím trên thiết bị thật.

## Xóa một hoạt động nhóm trên Railway — 12/10/2026

Theo yêu cầu mới, đã xóa đúng **Chủ đề 1 - Xây dựng và phát triển nhà trường**, ID `1e0eb376-27a4-465f-a837-ea3056e8f669`, thuộc Lớp 11/2. Xóa1 hoạt động/4 nhóm/47 bản ghi phân nhóm trong transaction bật foreign_keys. Hoạt động chưa có sản phẩm/file/lịch sử gia hạn/phản biện nên không có các bản ghi đó cần xóa. Không xóa tài khoản hay membership của lớp.

Sao lưu WAL-safe đầy đủ trước thao tác tại `/data/backups/pre-delete-group-activity-1e0eb376-1791816590989.sqlite`; audit private `/data/backups/delete-group-activity-1e0eb376-1791816590989.json`. Kiểm tra backup khớp dữ liệu sắp xóa, chốt ID/tên/lớp/số bản ghi và đối chiếu hash dữ liệu ngoài phạm vi của37bảng trước commit transaction. Kết nối chỉ đọc mới xác nhận hoạt động không còn, hai hoạt động khác giữ nguyên, lớp11/2 vẫn47membership, backup hash/khóa ngoại/quick_check đạt. Script private `.local/inspect-target-group-activity.cjs`, `.local/delete-target-group-activity.cjs`, `.local/verify-target-group-activity-deletion.cjs`; không đưa database/audit chứa hash hoặc script riêng lên Git.

Lần đọc thực tế này database có2lớp và3hoạt động trước xóa, còn2hoạt động sau xóa; không dùng ghi chép “chỉ một lớp” trước đây làm hiện trạng mới. Railway đang chạy deployment `dd7b7c73-a3d2-4247-a5b5-2b74d6634488`, commit `51d4a2cfb578388640e2ea1d79db5f0f8bd988c0`; checkout local `31507f2` đang sau origin/main13commit, đã đọc schema thật thay vì suy từ mã cũ. Giữ file khóa PowerPoint người dùng đang mở, không pull/reset/commit/push/deploy/restart. Chỉ sửa dữ liệu đã yêu cầu và bổ sung bàn giao; frontend tải lại trang để bỏ hoạt động đã xóa.

## Gom tài liệu hiện hành và commit theo yêu cầu — 12/10/2026

Người dùng yêu cầu cập nhật đầy đủ tài liệu để session sau nắm dự án và commit mọi thay đổi liên quan. Đã đối chiếu Git/mã hiện tại (HEAD trước đợt này `72a7e3b`), đồng bộ bảng tra cứu12/10, README/AGENTS/thiết kế/đặc tả nhóm/báo cáo tài liệu. Bổ sung `docs/feedback-discussion.md`: góp ý riêng học sinh/giáo viên và phản biện sau gia hạn ít nhất một lần rồi hết hạn hiện tại đã có trong mã; không còn ghi chung là chưa triển khai. Chấm/thưởng nhóm, AI và gap offline/focus/nhật ký vẫn giữ là phần còn lại. Backend mới trên Railway chưa được xác minh trong đợt tài liệu.

Phạm vi commit: banner minh họa nhóm/asset WebP/CSS, PowerPoint rework/3 minh họa nguồn/prompt và các tài liệu liên quan. Không đưa `.local`, database, file học sinh hay secrets vào Git. Các kiểm tra frontend/slide của đợt ngay trước được ghi riêng bên dưới; không báo lại thành kiểm thử mới của đợt gom tài liệu. Không deploy Railway trong công việc này.

Kiểm tra tài liệu mới trước commit: 28 Markdown/269 liên kết local có đích, `git diff --check` đạt. Commit dùng nhánh `main`; chưa thực hiện push remote. Sau khi cần đưa lên remote, phải phân biệt bước push với deploy/kiểm tra Railway.

## Minh họa Hoạt động nhóm và slide rework — 12/10/2026

Theo yêu cầu mới, thêm ảnh người dùng đính kèm vào đầu trang **Hoạt động nhóm** của cả giáo viên/học sinh. File PNG gốc1536×1024/2,22MB được tối ưu WebP giữ alpha/tỷ lệ tại `public/assets/group-learning-v1.webp` (284188bytes). Desktop hình bên phải, mobile dưới chữ; nút Tạo hoạt động chuyển vào phần chữ, giữ hành vi. TSX và CSS riêng `src/group-activities.css`, không đổi API/DB. TypeScript/build riêng `.local/group-illustration-build` đạt; kiểm tra trình duyệt4 tổ hợp giáo viên/học sinh×desktop1440/mobile390 bằng API giả lập GET-only đạt: ảnh tải, không tràn ngang, nút tạo mở modal cho giáo viên và không xuất hiện cho học sinh. Đã xem ảnh desktop/mobile tại `.local/group-illustration-preview/`. Không ghi dữ liệu Railway/khởi động API local. `npm run local` đã mở lại frontend5173/HMR, API/database Railway; chưa push/deploy.

Bộ slide rework cũng đã hoàn tất tại `artifacts/presentations/GreenEdu-Thanh-Phuong-Animation-2026.pptx`:9slide ít chữ/hình lớn,60 hiệu ứng gốc Fade/Fly In/Zoom/Wipe và9 chuyển slide. Bố cục Artifact Tool, animation lưu trực tiếp PowerPoint16.0 trên bản sao ẩn, không tác động tài liệu đang mở. Đã mở lại bản lưu kiểm tra60 hiệu ứng, xem ảnh9slide xuất PowerPoint, sửa logo/link trên nền tối, finalizer package/layout/font/import đạt, hash bản cuối khớp bản native và QR đúngRailway. Chưa kiểm tra playback tương tác trực tiếp; không coi render tĩnh là nghiệm thu từng khung animation. Lượt trước dừng vì auto-review hết hạn mức; sau yêu cầu tiếp tục đã chạy lại thành công, không còn chặn. Bản mẫu cũ giữ nguyên. Nguồn/prompt và hướng dẫn ở [README slide](../artifacts/presentations/README.md), file riêng `.local/greenedu-slides/v2/`. Giữ phân biệt gia sư AI dự kiến/số liệu tác động chưa có.

## Slide giới thiệu dự án theo mẫu 2026 — 12/10/2026

Đã đọc trực tiếp `C:/Users/thant/Desktop/SangkienKN/Mẫu Slide 2026.pptx` và tạo bộ **9 slide** tại `artifacts/presentations/GreenEdu-Nguyen-Thi-Thanh-Phuong-2026.pptx`. Giữ khổ20×11,25inch, bố cục/nhận diện/font của mẫu; thay nội dung hướng dẫn bằng GreenEdu. Tác giả: **Nguyễn Thị Thanh Phương, giáo viên Vật lý, THPT Nguyễn Khuyến**, email do người dùng cung cấp. Có logo trường, ảnh giao diện thử nghiệm có chú thích, bộ câu hỏi50câu/10chủ đề và QR/link Railway. Văn bản chỉnh sửa được, ghi chú nguồn/phạm vi trong speaker notes.

Phân biệt AI hỗ trợ phát triển/soạn tài liệu với gia sư AI còn dự kiến; chưa có dữ liệu đo hiệu quả trước/sau nên không tạo kết quả điểm số, phản hồi hay tỷ lệ giả. Quy mô47tài khoản/4chương26bài theo bàn giao, không coi là số học sinh sử dụng tích cực. Một số backend chưa lên Railway được ghi rõ. Đã mở lại bản cuối bằng Artifact Tool, xem cả9slide, kiểm tra package/layout/font/native bullets và tác giả/placeholder, giải mã QR trên render cuối đúngURL. Chưa kiểm tra render trực tiếp bằng Microsoft PowerPoint. Receipt/script/ảnh riêng `.local/greenedu-slides`; nguồn và cách dùng trong [README slide](../artifacts/presentations/README.md). Chỉ tạo tài liệu, không thay ứng dụng/database, không push/deploy. Giữ các thay đổi đồng thời trong repository.

## Kiểm tra online: thông báo trước X phút, làm bài Y phút — 12/10/2026

Yêu cầu mới: giáo viên mở buổi kiểm tra cho cả lớp, tải file hoặc chọn nhiều chương/bài; bấm bắt đầu phát yêu cầu trước X phút, giờ thi thật sau X phút và thời lượng Y phút. Đã bổ sung **Ôn tập & kiểm tra → Tạo kiểm tra online** và form dùng lại ngân hàng/Word–CSV, nhiều chương/bài/trọng số. Cài X0–60 mặc định3, Y1–180 mặc định20, ngưỡng rời tab như trước. Chuẩn bị chỉ lưu bản chờ; bấm bắt đầu mới chốt tập câu chung và lịch T+X/T+X+Y, chưa đủ câu thì rollback toàn bộ. Thời gian chờ bản chuẩn bị không làm buổi hết hạn. Chốt snapshot ngân hàng tại bắt đầu, tải đề dùng câu riêng ẩn; đảo thứ tự riêng cho mỗi lượt, giữ qua reload. Không đảo A/B/C/D.

Thêm banner chuông ở mọi trang học sinh: đúng lớp/môn/tên đề/số câu/thời lượng, đếm chờ rồi đếm còn lại, khóa Chờ mở đề trước giờ, Vào làm/Tiếp tục kiểm tra sau giờ. Poll10 giây khi online/visible và khi trở lại tab, đồng hồ theo server; vào từ banner chọn đúng lớp/phòng, không ép chuyển trang. Thông báo trong app, không email/push ngoài app. Một lượt/buổi, một lượt active/tài khoản, không cần điều kiện ôn/vé. Học sinh vào muộn cùng hạn chung, hết giờ hoặc giáo viên đóng thì thu bài; giữ autosave/tab/công bố như phòng thi cũ. Đóng trong X phút bỏ yêu cầu. Gửi lại bắt đầu không lấy đề khác/kéo giờ/mở lại buổi đã đóng.

Migration bổ sung online_exam_sessions, không sửa dữ liệu cũ; started_at trong bảng phụ ghi T phát yêu cầu, starts_at của đề ghi giờ mở thật. Capability onlineExams khóa UI mới khi Railway còn API cũ. Endpoint exam-notices chỉ cho học sinh/thành viên hiện tại, không chứa câu/đáp án/email; buổi hết/đóng/đã nộp bỏ thông báo. Entry phòng thi ở App gắn lớp, tránh đưa run sang lớp khác. API/frontend tại learning.ts, learning-db.ts, shared/learning.ts, Learning/ExamNotices/App và CSS scoped. Nghiệp vụ [online-exams.md](online-exams.md); thiết kế chính đã cập nhật [app-design.md](app-design.md).

Kiểm thử mới: **116/116 toàn bộ backend** đạt, gồm ba ca API online (X/Y, deadline chung/không gia hạn, scope/privacy, đề chung/reload, thiếu câu rollback, validation, uploaded private, thu bài) và migration/reopen. **14/14 E2E ôn/thi cũ đạt** trong lượt20ca đầu;4ca online dừng vì locator test learning-notice bắt cả hướng dẫn/thông báo, sửa locator theo role status rồi **6/6 E2E online desktop/mobile đạt**, gồm ngân hàng nhiều chương/bài/chờ/reload/hủy, file riêng/vào từ Trang chủ/lưu phòng/thu bài, capability API cũ. Database riêng `.local/e2e-online-exams-*.sqlite`, cổng3293, build/config/output `.local/online-exams-build`, `.local/online-exams.config.ts`, `.local/online-exams-results`. Đã xem ảnh teacher/waiting desktop/mobile; sau QA chuyển note thời gian ra hàng riêng để input gọn.

**Chưa push/deploy/restart hoặc ghi database Railway.** Frontend5173/HMR dùng Railway nên công cụ online đang chờ backend mới. Giữ thay đổi vườn/sổ tay/poster và tài liệu đồng thời; không triển khai lại các phần đó. Không coi bộ test này đã sửa các khoảng trống vi phạm offline/focus/AI trong audit.

Sau QA bố cục, TypeScript/build chạy lại đạt và **6/6 E2E online cuối đạt**, bổ sung ca danh sách lớp cache rỗng vẫn vào đúng lớp từ thông báo. Đã xem ảnh teacher cuối, note giờ riêng hàng không kéo input cao. Có thêm thay đổi đồng thời feedback/group discussion/artifacts presentations trong checkout; giữ nguyên, không thuộc phạm vi đợt online. Kết quả116 backend là của lượt trước các thay đổi đồng thời này, không khẳng định đã nghiệm thu chức năng mới của luồng khác.

Cuối đợt Vite5173 đã dừng; `npm run local` trong sandbox timeout ở kiểm tra loopback, chạy lại ngoài sandbox khởi động frontend thành công. GET source ExamNotices200/có Chờ mở đề; API/database vẫn Railway. Không dừng tiến trình API hoặc reset dữ liệu.

Poster cập nhật 12/10 theo yêu cầu tăng kích cỡ QR: bản hiện hành `artifacts/posters/greenedu-hoc-sinh-qr-lon.png` và PDF A3 cùng tên. Cạnh QR184→250 (+36%), nới banner đầu và thu minh họa để giữ đủ nội dung; logo trường vẫn dưới tên. Đã xem render cuối và ZXing giải mã đúng URL, giữ các bản trước; không đổi ứng dụng/dữ liệu.

Poster cập nhật tiếp 12/10: thêm logo trường ngay dưới tên THPT Nguyễn Khuyến, căn giữa theo tên. Bản hiện hành `artifacts/posters/greenedu-hoc-sinh-qr-logo-truong.png` và PDF A3 cùng tên. Dùng nguyên huy hiệu trong asset trường/CSS crop của website, không tái tạo logo; thu nhẹ minh họa để đủ khoảng. Đã xem render cuối/kiểm tra QR, giữ các bản trước; không đổi ứng dụng/dữ liệu.

Poster học sinh: theo yêu cầu mới 12/10 đưa khối **QUÉT QR, VÀO GREENEDU!**/mã/link lên trên cùng. Bản hiện hành `artifacts/posters/greenedu-hoc-sinh-qr-tren-cung.png` và PDF `greenedu-hoc-sinh-qr-tren-cung-A3.pdf`; giữ bản đầu, đủ nội dung trên một trang A3. Đã xem render toàn trang và giải mã QR trên PNG mới đúng Railway; không sửa ứng dụng/dữ liệu.

## Poster hướng dẫn nhanh cho học sinh — 12/10/2026

Theo yêu cầu mới, tạo `artifacts/posters/greenedu-huong-dan-hoc-sinh.png` (3508×4961px/300dpi), PDF A3 một trang cùng tên và QR riêng `greenedu-qr.png`. Nội dung ít chữ: đăng nhập họ tên viết liền không dấu/mật khẩu tạm theo chỉ dẫn người dùng, đổi mật khẩu đầu tiên, đổi avatar; sáu thẻ Luyện tập/Ôn tập/Kiểm tra/Hoạt động nhóm/Thăm vườn/Xếp hạng và nhắc Sổ tay sửa sai. QR/đường dẫn hướng tới `https://greenedu.up.railway.app/`.

Đã xem trang đăng nhập Railway qua browser, đối chiếu menu trong mã, không đăng nhập/ghi dữ liệu thật. Minh họa mới ImageGen ba học sinh học/chăm cây mọc từ sách, tham khảo asset knowledge-garden hiện có; không dùng ảnh cá nhân. Dàn chữ tiếng Việt/icon/QR riêng bằng ReportLab; PDF chữ và QR vector, link bấm được. Đã xem render toàn trang, giải mã độc lập bằng ZXing-C++ trên ảnh PNG poster cuối và QR riêng, đều đúng URL. Công cụ đọc QR cài riêng `.local/poster-libs`, script/ảnh trung gian `.local/poster-greenedu`, không thêm dependency app. Nguồn và prompt ở `artifacts/posters/README.md`. Không sửa runtime, deploy, push, mật khẩu hoặc database trong công việc poster.

## Vườn gọn hơn, bảng tên lớp/môn và avatar giáo viên — 12/10/2026

Đã giảm vùng cuộn vườn650/550→360/300px, icon84/72→56/46px, ô di chuyển130px, cột desktop108px tối thiểu/mobile3cột, giảm padding/biên độ để tên/avatar sát nhau nhưng không ra rào. Vinh danh cấp5 cũng gọn, cuộn180/160px và2cột mobile; vẫn đủ47người/mỗi người một cây, vinh danh dedup, MAX chương/không sửa cấp hoặc dữ liệu. Theo ảnh đánh dấu và yêu cầu cuối, **bảng tên nhỏ120px nằm giữa cổng rào phía dưới, chỉ có tên lớp/môn hai dòng; avatar giáo viên38px để riêng bên trái, không ghi tên cô**. Bảng/avatar không cuộn cùng học sinh. Đã bỏ dòng ghi chú cấp chương/cuộn dưới vườn. Đây là bố cục hiện hành, không đưa lại bảng lớn ở phía trên.

API garden bổ sung `teacher:{name,avatarId}` đọc teacher lớp và user_avatars sau kiểm tra quyền, không lộ email/secrets hoặc thêm migration. ClassCommunity truyền metadata; nếu server cũ thiếu teacher thì dùng classroom.teacherName và chữ viết tắt. Trang giáo viên dùng avatar tài khoản đang đăng nhập sở hữu lớp để vẫn hiện ảnh thật với backend cũ; học sinh cần API Railway mới để lấy avatar thật. Không lấy avatar học sinh làm giáo viên.

Kiểm tra mới: TypeScript và build riêng `.local/compact-garden-build` đạt;2ca HTTP API cộng đồng/garden đạt (thêm kiểm tra teacher metadata/quyền, cùng file student-levels chạy với bộ lọc không có ca khớp); **6/6 E2E desktop/mobile đạt**, lớp47người/icons/chiều cao/bounds/cuộn/reload/animation/reduced-motion/API cũ và bảng tên/avatar giáo viên. Lượt E2E đầu4đạt/2timeout vì fixture logout không gửi JSON nên phiên teacher còn, đã sửa data:{} và assert response rồi chạy lại6/6 đạt. Build/HTTP sandbox Windows bịEPERM/EACCES, chạy ngoài sandbox trên SQLite riêng3193, không Railway. Ảnh `.local/fenced-garden-{desktop,mobile}.png`/crowd được cập nhật trong lượt này và đã xem; output `.local/compact-garden-results`.

Local5173 đang phục vụ Vite/source mới, GET vite/client và StudentGarden đều200/có bảng tên. Script local status báo stopped vì tiến trình5173 không được trạng thái script nhận diện; thử start báo cổng đã dùng, không dừng tiến trình ngoài script. Chỉ đọc xác minh source mới, không restart API/database. **Chưa push/deploy Railway hoặc ghi dữ liệu thật.** Giữ các thay đổi đồng thời App/Learning/styles và thao tác prune database của session khác. Thiết kế hiện hành app-design.md; không cần triển khai lại vườn từ đầu.

Lượt chỉnh cổng nhỏ/avatar riêng cuối: TypeScript/build riêng chạy lại đạt, **6/6 E2E desktop/mobile đạt** trên SQLite kiểm thử3193. Test xác nhận bảng rộng tối đa120px, nằm giữa và chạm rào dưới, avatar thật tách khỏi bảng, không có tên giáo viên/dòng ghi chú; các ca47người/API cũ vẫn đạt. Đã xem lại ảnh crowd desktop/mobile, cập nhật thiết kế chính và tiến độ. Không chạy lại backend vì lượt cuối chỉ sửa bố cục frontend.

## Lối tắt sổ tay và bỏ giờ dưới cấp hiện tại — 12/10/2026

Theo hai yêu cầu mới, thẻ Ôn tập & kiểm tra thêm nút **Mở sổ tay** ngay dưới “Còn … câu cần sửa trong chương”, mở Sổ tay sửa sai lọc theo chính chương đó. Thêm trường Chương cần sửa/Tất cả chương, phân nhóm lớp/môn; số câu và danh sách cùng đọc bộ lọc. Vào từ sidebar/trang chủ mặc định tất cả. Giữ thao tác Làm lại đúng questionId hiện có và bộ lọc khi quay từ phiên sửa sai. Bỏ span thời gian dưới Cấp độ hiện tại cùng CSS không dùng; giữ icon/tên cấp và tính thời gian thật ở dữ liệu/màn hình khác. Chỉ frontend App/Learning/styles/learning.css, không đổi API, DB hoặc quy tắc Săn điểm.

Kiểm tra mới: TypeScript/build riêng `.local/notebook-shortcut-build` đạt; **2/2 E2E desktop/mobile** mở đúng chương với câu sai ở cả hai chương, chuyển bộ lọc/all/sidebar, không tràn ngang và hồi quy làm lại/sửa sai đạt. Test mở rộng ca student reviews trong e2e/learning.spec.ts; config/output `.local/notebook-shortcut-playwright.config.ts`/`.local/notebook-shortcut-e2e-results`, cổng3283/database `.local/e2e-notebook-shortcut-*.sqlite` riêng. Cổng3193 đã có tiến trình nên chuyển cổng, không dừng tiến trình đó. Lượt chờ đủ hai shortcut cho ảnh desktop chưa đạt vì fixture tạo lỗi API sau khi view mount, chưa đến chu kỳ refresh15giây; thêm thao tác Làm mới vào test, chạy lại2/2 đạt. Đã xem ảnh thẻ/sổ tay cuối. `npm run local` xác nhận frontend5173 đang chạy/HMR. Chưa push/deploy Railway; không ghi dữ liệu thật. Giữ thay đổi đồng thời vườn/teacher avatar/App/server đã có lúc bắt đầu.

## Database chỉ giữ lớp 11/2 Vật lý — 12/10/2026

Theo yêu cầu trực tiếp của người dùng, đã xóa các lớp khác trên **Railway production `/data/greenedu.sqlite`**, chỉ giữ **Lớp 11/2 ♥ · Vật Lý**, ID `89b7ada1-2e2f-4860-aeec-6e1d42e28adb`. Hai lớp đã xóa cùng tên 10A1/Vật Lý, IDs `65251193-cd4c-4688-b335-468c0a856709` và `e3510260-9c23-45de-953a-1ec127967148`; đều không có chương/câu hỏi. Một lớp có hoạt động nhóm: đã xóa 1 submission, 1 file DB, 2 thành viên nhóm, 1 nhóm, 1 hoạt động và 2 membership thuộc hai lớp. Tài khoản người dùng giữ nguyên, không xóa học sinh/giáo viên.

Sao lưu WAL-safe trước transaction **`/data/backups/pre-keep-11-2-physics-1791738158341.sqlite`**, audit **`/data/backups/keep-11-2-physics-1791738158341.json`**. Script private `.local/prune-other-classes.cjs`, không Git. Transaction bật foreign_keys, chốt chính xác ID/số bản ghi, kiểm tra backup chứa đủ dữ liệu sắp xóa và hash nội dung được bảo vệ của **33 bảng** trước commit; giữ toàn bộ dữ liệu lớp 11/2 và ngoài phạm vi. Còn **47 membership, 4 chương, 105 bản ghi câu hỏi, 51 users**. Progress dautay cấp5 bốn chương giữ nguyên. Kết nối chỉ đọc mới sau commit xác nhận một lớp duy nhất, backup còn3 lớp, quick_check ok/không lỗi FK. Lượt thực hiện đầu dừng/rollback trước DELETE do thiếu binding ở câu kiểm tra ID; sửa binding rồi chạy lại với backup mới và thành công.

Không deploy/push/restart, không reset database local hoặc sửa runtime. Frontend5173 dùng dữ liệu Railway, tải lại trang để danh sách lớp cập nhật. Đây là thao tác dữ liệu theo yêu cầu, không phải kết quả test backend/E2E mới.

## Giáo viên chọn nhiều câu/xóa cả bài trong ngân hàng — 11/10/2026

Yêu cầu mới: quản lý ngân hàng tốt hơn, xóa nhiều câu trong bài hoặc cả bài. Đã thêm checkbox từng câu đang dùng, Chọn tất cả trong bài/đang hiển thị, số đã chọn/Bỏ chọn, hai nút Xóa các câu đã chọn và Xóa cả bài ngay trong ngân hàng. Dialog chốt số câu/danh sách hoặc tên bài/số câu, Hủy/Xác nhận, busy khóa đóng và lỗi tại chỗ. Đổi bộ lọc/chương/tải lại bỏ lựa chọn; thành công refresh danh mục/bộ đếm theo callback hiện có và trả bộ lọc về tất cả. Xóa cả bài hoạt động cả bài rỗng, reuse route archiveLesson sẵn có.

API mới POST /api/chapters/:id/questions/delete nhận questionIds (1–5000), capability Chapter.canDeleteQuestions dành riêng teacher; kiểm tra chủ lớp và toàn bộ ID thuộc chương/phiên bản hiện tại trước transaction UPDATE active=0. Payload route giới hạn1MB đủ5000ID; ID thiếu/ngoài chương/phiên bản cũ chặn toàn bộ; lặp/đồng thời cùng ID không cập nhật thêm. Không DELETE vật lý, không migration, giữ phiên bản/attempts/sổ tay/progress và snapshot ôn/thi. API cũ thiếu capability khóa chọn/xóa nhiều câu, báo chờ Railway; nút xóa bài dùng canManageLessons. CSS scoped src/question-bank.css cùng phong cách vườn, checkbox rõ/nút đỏ đất/mobile toàn hàng.

Kiểm tra mới: **112/112 toàn bộ backend**, **10/10 E2E desktop/mobile** (question-delete, lesson-management, question-topics), TypeScript/build riêng `.local/question-delete-build` và diff check đạt. Lượt backend liên quan đầu 30/31 do payload 5001ID bị middleware100KB trả413; thêm parser1MB chỉ route mới để payload5000 hợp lệ, sau đó full suite đạt. E2E cổng3191/database `.local/e2e-question-delete-*.sqlite`, config/output `.local/question-delete-playwright.config.ts`/`.local/question-delete-e2e-results`; đã xem ảnh selection/popup. Kiểm tra lịch sử gồm phiên ôn đã lưu vẫn trả câu và nhận đáp án sau khi câu ngừng dùng, sửa sai/retry không mất. Không ghi/xóa dữ liệu thật Railway.

Sau xem ảnh, đã tăng specificity CSS để nút xóa giữ màu đỏ đất trước theme outline xanh, và checkbox chọn tất cả có trạng thái chọn một phần. Build/TypeScript chạy lại đạt, **4/4 E2E xóa desktop/mobile chạy lại đạt**; ảnh cuối đã xem.

`npm run local` xác nhận Vite5173 vẫn chạy/HMR. **Chưa push/deploy/restart Railway**; xóa nhiều câu trên database thật chờ backend mới. Giữ toàn bộ sửa tài liệu đồng thời đã có lúc bắt đầu (AGENTS/README và docs audit); không đổi việc của luồng khác. Nghiệp vụ question-bank.md, thiết kế app-design.md, ca functional-test-cases.md đã cập nhật.

## Tiếp nhận session mới và kiểm tra tài liệu — 11/10/2026

Đã rà soát **21 Markdown lõi** (AGENTS/README và 19 file docs trước khi thêm báo cáo). Đã đồng bộ mô tả cấp theo chương/mốc giáo viên, vườn toàn lớp/vinh danh riêng, chỉ đúng mới mở lời giải, thêm/xóa bài, đăng nhập/deploy hiện hành và thông số nền CSS. Báo cáo tại [documentation-audit.md](documentation-audit.md), bảng tra cứu hiện hành ở đầu [project-status.md](project-status.md). **Thiết kế chính [app-design.md](app-design.md) đã bổ sung audit vi phạm và các khoảng trống chưa sửa**, không còn chỉ nằm ở báo cáo/bàn giao.

Session mới đọc AGENTS → phần tra cứu hiện hành/project-status → các đợt liên quan tại handoff → app-design và đặc tả chức năng tương ứng. Không phân tích lại toàn bộ đề án hoặc làm lại việc đã hoàn tất; các đợt bên dưới giữ bằng chứng lịch sử, không thay yêu cầu người dùng hay cấp quyền tự deploy. Kiểm tra Git/mã khi tiếp tục; HEAD khi rà soát là e3f85a9, không coi HEAD/PID hoặc kết quả cũ là trạng thái tương lai. Không cộng số test giữa các lượt, không báo chúng thành lần chạy mới.

Đợt này chỉ sửa Markdown: kiểm tra cuối **22 file / 219 liên kết local, không thiếu đích; git diff --check đạt**. Không sửa runtime, chạy lại backend/E2E, deploy/push/restart hoặc ghi Railway. Audit 9 backend / 7 browser đạt + 1 mobile chưa xác nhận là kết quả lượt trước; lỗi offline/focus/AI vẫn chưa sửa. Tiếp tục phần còn thiếu khi được yêu cầu, không dùng checklist lịch sử kế hoạch10:39 để khẳng định thi đã nghiệm thu đầy đủ.

## Nhập câu có chủ đề vào bài đã có — 11/10/2026

Yêu cầu mới: chủ đề chỉ là nhãn tham khảo/phục vụ trộn câu, không ghép vào tên bài hoặc sinh một bài cho mỗi chủ đề. Kiểm tra file Word 50 câu đã tạo: parser giữ `lesson` và `topic` riêng. Cách phân bài trước đây dùng nguyên chuỗi tên; khác `:`, `-`, `·` hoặc `hoà/hòa` có thể làm xuất hiện bài riêng.

Đã thêm **Bài nhận câu hỏi** vào hộp nhập Word/CSV, mặc định bài đang lọc; chọn bài có sẵn sẽ gán toàn bộ câu vào tên bài đó trong bản xem trước và dữ liệu gửi. Chế độ theo file vẫn hỗ trợ nhiều bài, tự ghép tên bài có số tương đương trong cùng chương và liệt kê tên chưa có. Nếu nhiều bài tương đương, chặn để chọn chính xác, không tùy ý gộp. API thêm/sửa/nhập cũng dùng tên có sẵn, kiểm tra trùng sau ghép; retry dùng nội dung đầu vào để không đổi dấu vân tay sau khi tạo bài mới. Chủ đề vẫn lưu riêng, không tham gia danh sách bài. Không đổi câu đã lưu, lịch sử hoặc snapshot, không migration dữ liệu thật.

Xác minh mới: **37/37 backend** (app, catalog, topic, question-lesson-import) đạt trên database riêng; **4/4 E2E desktop/mobile** đạt, nhập Word thật 50 câu/10 chủ đề vào `Bài 1 - Dao động điều hòa` có sẵn, xác nhận danh sách chỉ 1 bài và số câu 50. Đã xem ảnh, kiểm tra không tràn ngang; TypeScript/build riêng đạt. **Chưa push/deploy Railway hoặc xử lý bài trùng đã nhập trước đây.** Frontend local cập nhật bằng HMR; API mới cần triển khai. Hướng dẫn ở `docs/question-bank.md` và `artifacts/question-banks/README.md`.

## Giáo viên cài đặt thời gian tăng cấp — 11/10/2026

Yêu cầu mới nhất: trong trang giáo viên cho cài đặt thời gian tăng cấp, default 60 phút. Đã thêm **Ôn tập & kiểm tra → Thời gian tăng cấp**, cấu hình từng lớp/môn áp dụng mọi chương. Input số nguyên 1–1440 phút, default60, xem trước năm icon/mốc thay ngay khi nhập, nút lưu có busy/validation/thông báo; desktop năm ô, mobile hai cột và cấp5 cả hàng. Không reset draft học kỳ/ma trận khi lưu; reload metadata lớp sau lưu. API cũ thiếu canConfigureLevels thì khóa input/nút, báo chờ server Railway.

Migration bổ sung classroom_level_settings (classroom_id PK, minutes, updated_by, updated_at); POST /api/classrooms/:id/level-settings chỉ teacher sở hữu. shared/student-levels.ts hỗ trợ minutes tùy chọn default60; server/level-settings.ts đọc mốc. Đã nối summary/chapterLevels/learning/roster/xếp hạng/vườn MAX/cây Kết Trái, StudentLevelBadge/timeline/GardenGoal/ChapterGrid và lời giải thích hành trình/thưởng. Với m phút, cấp2–5 ở m/2m/3m/4m, vé3–5 ở 2m/3m/4m, thưởng cây ở4m. Không sửa progress; tăng mốc có thể giảm cấp tính toán nhưng giữ vé đã cấp/dùng và điểm lịch sử, unique nguồn không cấp trùng; đồng bộ vé/thưởng khi học sinh đọc learning/heartbeat như trước.

Kiểm thử mới hoàn thành: **107/107 backend**, **22/22 E2E desktop/mobile** (learning, student-levels, level-settings), TypeScript/build riêng `.local/level-config-build` đạt. Sandbox lượt đầu chặn localhost EACCES nên chạy ngoài sandbox với DB test riêng. Lượt backend đầu ngoài sandbox 105/107: sửa treeLevel export để không nhận Array.map index làm minutes; sửa fixture roster chọn đúng student-demo thay hàng đầu. Chạy toàn bộ lại107/107 đạt. Browser port3181, DB `.local/e2e-level-config-*.sqlite`, config/output `.local/level-config-playwright.config.ts`/`.local/level-config-e2e-results`; không ghi Railway. Ảnh `.local/level-settings-{desktop,mobile}.png` đã xem; sửa margin label để nút/input thẳng hàng desktop sau ảnh đầu. Nghiệp vụ student-levels.md/learning.md, thiết kế app-design.md, ca functional-test-cases.md.

Sau căn margin label, build/TypeScript chạy lại đạt và **4/4 ca cài đặt desktop/mobile chạy lại đạt**. Đã xem lại hai ảnh: input/nút thẳng hàng, mobile đủ năm cấp; ẩn sidebar chỉ trong thao tác chụp card để fixed navigation không che ảnh, không đổi UI app. Các sửa đồng thời `server/lesson-catalog.ts`, `src/QuestionBank.tsx`, `shared/lesson-titles.ts` được giữ nguyên, không thuộc thay đổi cấp độ này.

**Chưa push/deploy/restart Railway.** `npm run local` xác nhận frontend5173 đã chạy, HMR cập nhật. API Railway còn bản cũ nên thao tác lưu chờ deploy backend; không đổi chế độ mặc định sang SQLite offline. Đã giữ file `docs/violations-audit.md` xuất hiện đồng thời từ công việc khác, không chỉnh/commit file đó. Database dautay ở lượt trước không thay đổi trong task này.

## Rà soát vi phạm và xử lý học sinh theo đề án — 11/10/2026

Người dùng yêu cầu kiểm tra đã theo thiết kế ban đầu chưa, không yêu cầu sửa/deploy. Đã đọc bản trích và trực tiếp XML DOCX `(1)` trong Downloads (kỹ năng Documents, chỉ đọc), đối chiếu code Practice/Learning/app/learning/index và quyết định tự nộp lần thứ4. Kết luận cơ chế chính có trong checkout: ôn120 giây + cảnh báo10 + pause130/tiếp tục, ẩn tab không tính giờ; sai vào sổ tay/làm đúng sửa sai mới khắc phục/không lộ lời giải; thi4 cảnh báo thu/khóa, deadline server/worker/teacher close. Mâu thuẫn đề án bảng cuối quá2 tab được giải bằng yêu cầu người dùng lần4. Không có quy định tự trừ điểm kỷ luật/khóa tài khoản; không tự thêm.

Khoảng trống xác nhận: offline4tab giữ event local nhưng UI vẫn chọn thêm, online sync gửi answers trước tabs nên chấm cả đáp án chọn sau lần4; visible blur không được ghi, hidden mới có. Chưa AI Thần Rừng sau lần sai3, chưa nhật ký UI chi tiết/phân loại ngoại lệ; thưởng>=8 vẫn có thể pending khi reason=tabs, đề án không loại thưởng nên cần quyết định chứ không tự đổi. Ưu tiên khóa/ngăn đáp án sau ngưỡng offline, rồi focus/journal/nhắc rõ, trợ giúp sai lặp. Báo cáo bằng chứng/hướng xử lý tại docs/violations-audit.md, learning.md dẫn liên kết.

Kiểm tra mới **9/9 backend liên quan đạt**. E2E audit SQLite riêng cổng3187/build mới `.local/violations-audit-build`, lượt cuối toàn bộ **7 đạt/1 chưa đạt**: desktop idle đạt, online4tab+reload/khóa và hai gap offline/blur xác nhận trên desktop/mobile; ca mobile idle chưa thấy banner ở mốc mô phỏng. Đã điều chỉnh fixture mở chương trước thi (lượt đầu timeout vì đúng gate), clock setup trước timer và chờ study/start; mobile idle vẫn chưa đạt, chưa kết luận lỗi app hay mô phỏng/timing, cần QA điện thoại thật. Trace/code test private `.local/violations-audit*.ts`, `.local/violations-audit-confirmed-results`, `.local/violations-idle-boundary-results`. Các ca gap passing chỉ xác nhận lỗi còn tồn tại, không báo là đã sửa. TypeScript không cần chạy cho audit; build mới/diff check đạt. Không seed/ghi Railway, không sửa code runtime, không deploy/push/restart. Checkout HEAD72e89e2 thay đổi từ công việc khác; giữ nguyên toàn bộ dirty hiện có. API production khác checkout, báo rõ kết luận test không phải nghiệm thu Railway.

## Điều chỉnh dautay cấp 5 theo yêu cầu trực tiếp — 11/10/2026

Người dùng yêu cầu trên database đưa tài khoản **dautay** lên cấp 5 tất cả chương. Đã xác định duy nhất `dautay@greenedu.nk`, student ID `b28150a6-3ad8-499d-9e57-fa501f672af5`, thuộc **Lớp 11/2 ♥ / Vật Lý**, 4 chương I–IV. Vì cấp suy ra từ progress.seconds, đã điều chỉnh thủ công mỗi chương lên **14.400 giây (4 giờ)**; đây là chỉnh tiến độ theo yêu cầu, không phải thời gian heartbeat học thực tế. Chương I trước 189,608 giây, ba chương khác 0. UPSERT dùng MAX để không giảm tiến độ nếu đã vượt mốc; không thêm lớp, attempts, câu hỏi, vé, điểm hoặc tài khoản.

Thao tác Railway `/data/greenedu.sqlite`, backup WAL-safe trước cập nhật **`/data/backups/pre-level5-dautay-1791732842360.sqlite`**, audit **`/data/backups/level5-dautay-1791732842360.json`**; script `.local/set-dautay-level5.cjs` ngoài Git. Transaction kiểm tra đúng 4 ID chương, hash nội dung **30 bảng khác** và mọi progress ngoài phạm vi không đổi; quick_check ok/không lỗi khóa ngoại. Kết nối chỉ đọc mới sau commit xác nhận đủ 4 chương đều >=14.400 giây. Không deploy/push/restart. API khi đọc learning có thể tự đồng bộ vé/thưởng theo quy tắc sẵn có.

Kiểm tra câu hỏi khu vườn trống ngay trước đó: production API garden chưa có members của toàn lớp, chỉ trả trees đạt 14.400 giây/chương; lúc kiểm tra Lớp 11/2 có 47 membership nhưng 0 cây đạt mốc. Frontend mỗi người một cây đã có local nhưng backend tương ứng chưa deploy. Sau điều chỉnh dautay, dữ liệu đủ mốc để API cây cũ trả cây của tài khoản này; toàn bộ danh sách thành viên vẫn cần API mới.

## Đổi sang frame có rào, icon dạo vườn và vinh danh cấp 5 — 11/10/2026

Người dùng sửa ý: không muốn danh sách tầng; cần frame có rào tại vùng trống của Khu vườn của lớp, icon cấp cao nhất/tên/avatar move quanh vườn. Sau đó yêu cầu **frame vinh danh cấp 5 riêng**, còn vườn hiển thị toàn lớp. Đã thay `StudentGarden`/CSS: frame vinh danh Kết Trái ở trên, cảnh vườn rào gỗ bốn phía/cổng/cỏ/lối đi/hoa bên dưới; mỗi thành viên một icon mang tên hai từ cuối/avatar/nhãn cấp cùng di chuyển. Cấp 5 đồng thời ở cả vườn/vinh danh, vinh danh một lần dù nhiều chương đạt. Ưu tiên cấp cao vị trí đầu, không còn nhãn chia tầng. Move theo vùng để tránh chạy ra rào, hover dừng, tắt/bật và reduced-motion; frame cuộn nội bộ desktop650/mobile550 cho lớp đông, rào đứng quanh frame. Mã cấp/API không đổi.

ClassCommunity luôn render hai frame thay white Empty/banner/cây cấp 5 cũ. Khi API Railway chưa trả members, frame/rào vẫn có thông báo chờ, không fake roster/cấp; dùng trees cũ thật để vinh danh sau dedup studentId, avatar null khi chưa có. Giao diện mới qua HMR local5173; **chưa deploy/push Railway, toàn bộ cây/avatar thật vẫn cần backend members đã chuẩn bị lượt trước**. Giữ dữ liệu và thay đổi đồng thời ngân hàng chủ đề/thẻ Săn điểm; không restart offline API.

Kiểm thử dùng SQLite/E2E riêng tại 3179/build `.local/fenced-garden-build`, không ghi Railway. Ca mới xác nhận icon/avatar/tên có chuyển động vị trí, pause/reduced-motion; 47 thành viên còn đủ/cấp5=9, bounds bốn điểm animation không thoát sàn, scroll tới cuối/reload/đổi lớp. Lượt đầu 8 đạt/2 workflow sai kỳ vọng “đang chờ” trong khi API mới đã có học sinh Mầm; đã sửa theo nghiệp vụ mới. Lượt tiếp 8 đạt/2 cuối luồng giáo viên thiếu trạng thái sửa sai demo vì grep bỏ ca học sinh chuẩn bị trạng thái; chạy kèm ca đó theo thứ tự suite hiện có, **12/12 desktop/mobile đạt** (6 garden mới + 2 tương thích cây cũ + 4 practice/teacher workflow). TypeScript/build/diff check cuối đạt; ảnh `.local/fenced-garden-{desktop,mobile}.png` và crowd đã xem. Ảnh mobile ẩn sidebar cố định chỉ khi chụp để tránh overlay trong ảnh toàn trang, không sửa sidebar app. Backend không đổi nên không chạy lại backend lượt này. Thiết kế duy nhất docs/app-design.md.

## Khu vườn mỗi học sinh một cây — 11/10/2026

Theo yêu cầu mới, Khu vườn của lớp đã có `StudentGarden`: mỗi thành viên hiện tại một cây, avatar và hai từ cuối họ tên, nhãn cấp/tên giai đoạn; người hiện tại viền/nhãn Bạn. Tầng cấp cao đứng trên, Kết Trái xuống Mầm; cùng cấp xếp tên, tên ngắn trùng vẫn giữ riêng bằng ID/nhãn họ tên đầy đủ. Cây đung đưa, lá chuyển động nhẹ; nút tắt/bật và reduced-motion. Dùng SVG/Avatar hiện có, không tạo ảnh hoặc dữ liệu tiến độ. Thiết kế tập trung docs/app-design.md, nghiệp vụ docs/student-levels.md.

`GET /api/classrooms/:id/garden` thêm members của toàn bộ membership hiện tại với studentId/studentName/avatarId/level. Cấp lấy MAX giây từng chương thuộc đúng lớp rồi tính bằng studentLevel, không SUM; chưa học/chưa có chương Mầm, người rời lớp không còn. Giữ trees cũ/quyền truy cập, không schema migration hoặc ghi DB. Frontend API cũ vẫn hiện cây cũ kèm thông báo chờ cập nhật server, không lấy cấp tổng từ leaderboard. e2e/workflow.spec.ts cập nhật hai kỳ vọng nhãn SVG cũ sang Cấp 5 · Kết Trái để khớp icon hiện tại.

Kiểm tra mới: **27/27 backend liên quan** (garden/app/student-levels) đạt; sau chuẩn hóa fixture avatar student-1 chạy lại ca garden cũng đạt. **4/4 E2E garden mới + 2/2 tương thích cây cũ** desktop/mobile đạt. TypeScript/build riêng `.local/student-garden-build`/diff check đạt; ảnh `.local/student-garden-desktop.png` và mobile đã xem, không tràn ngang. Server/database E2E riêng tại 3179, không dừng cổng 3101 của công việc khác, không ghi Railway. Tài liệu ca test cập nhật.

**Chưa deploy/push Railway.** Local 5173 nhận frontend qua HMR, nhưng danh sách/avatar/cấp thật cần API members mới trên Railway; hiện API cũ dùng giao diện tương thích. Không tự restart API offline hoặc reset SQLite. Giữ thay đổi đồng thời thẻ Ôn tập & kiểm tra/ngân hàng chủ đề cùng các thay đổi trước trên checkout, không commit/revert chúng.

## Bộ Word 50 câu Bài 1 Vật lí 11 và trộn theo chủ đề — 11/10/2026

Theo yêu cầu tạo bộ đề theo mẫu nhập và lựa chọn tiếp theo “1” (tạo Word **và** bổ sung trộn theo chủ đề), đã tạo `artifacts/question-banks/vat-li-11-chuong-1-bai-1-50-cau.docx`: 50 câu tự biên soạn, 4 phương án/1 đáp án/lời giải, giữ đúng tên `Bài 1: Dao động điều hoà` thuộc Chương I Dao động, sách Kết nối tri thức theo danh mục đã có. 10 nhóm × 5 câu với mã DD11-B1-01…10; nội dung nhận biết dao động, tuần hoàn/điều hòa, li độ, biên độ/quỹ đạo, dạng phương trình, đọc A, tính x đơn giản, đồ thị bằng mô tả/bảng chữ, hình chiếu tròn đều. Không dùng công thức vận tốc/gia tốc/năng lượng/con lắc. Chi tiết nhóm/cách nhập ở `artifacts/question-banks/README.md` và `docs/question-bank.md`.

Mã bổ sung topic tùy chọn (120 ký tự), Word nhận dòng `Chủ đề:`, CSV cũ 8 cột vẫn hợp lệ/thêm cột Chủ đề thứ 9 tùy chọn. Migration thêm `questions.topic DEFAULT ''` giữ câu/ID/lượt làm/tiến độ cũ. Topic đi cùng phiên bản, lịch sử và snapshot; sửa từ client cũ không gửi topic giữ nhãn hiện có, xóa nhãn explicit vẫn được. Trùng nội dung không thể nhập lại chỉ bằng đổi nhãn; fingerprint chống retry vẫn gồm nhãn. Giáo viên xem/sửa ở form/bank/preview. Các thay đổi có sẵn về cấp theo chương/bài/thi được giữ nguyên.

`shared/question-topics.ts` cân bằng các nhóm trong phạm vi chapter/lesson, chuẩn hóa tên chủ đề; chọn nhóm ít dùng và tránh liền nhau khi còn lựa chọn khác. Áp dụng thứ tự luyện tập (chỉ khi có nhãn, không đảo sổ tay), chọn ôn/Săn điểm/tạo đề và thứ tự tập câu cố định thi chính thức. Ma trận theo bài giữ quota, nhóm hết được bù từ nhóm còn lại; không trùng ID. Với bộ này 10/20/23 câu → 1/2/2–3 câu mỗi nhóm; không tránh câu đã gặp giữa các phiên. Phiên đã lưu/resume không bị xáo lại. Câu chưa gắn topic là nhóm chưa phân loại trong bài khi trộn chung; toàn bộ ngân hàng không nhãn giữ cách chọn cũ.

Backend trả `canTagQuestions` trong Chapter. Frontend local chặn xác nhận nhập file có chủ đề khi server cũ thiếu capability, tránh silently mất metadata; form chủ đề cũng disabled trên API cũ. **Chưa deploy/push Railway, chưa nhập bộ 50 câu hoặc ghi dữ liệu production.** API Railway cần được cập nhật trước khi nhập bộ này; không đổi bài học thành 10 bài con để lách. Khi deploy cần giữ nền lesson-catalog/email-domain cùng các thay đổi runtime hiện có đúng scope yêu cầu; không reset database hoặc seed production.

Kiểm thử mới: 103/103 toàn bộ backend trong lượt đầu; sau tinh chỉnh chống trùng/giữ nhãn client cũ, 29/29 ca app/topic chạy lại đạt. TypeScript và build cuối riêng `.local/topic-question-build` đạt. 10/10 E2E desktop/mobile (nhập Word thật, topic/compatibility, ôn resume và thi ma trận) đạt; sau thay đổi cuối 4/4 E2E topic chạy lại đạt. Tất cả dùng database riêng, E2E cổng 3107 qua `.local/topic-e2e.config.ts`; không Railway. Khởi động E2E ban đầu lỗi cwd/tên file chưa thỏa guard, đã sửa cấu hình riêng rồi chạy đạt. Build/loopback sandbox bị EPERM/EACCES, chạy lại với escalation đạt, không tự thay dist đang phục vụ.

Word giữ package mẫu gốc, chỉ thay document.xml và bỏ đường kẻ tiêu đề; mẫu public gốc không đổi. Parser/browser nhận đủ 50 câu không lỗi, 10×5 nhãn tách khỏi lời giải; đã kiểm tra nội dung/đáp án. Renderer đóng gói thiếu LibreOffice Windows; dùng Word COM phiên ẩn đọc-only xuất PDF nội bộ rồi Poppler runtime render và xem 18 trang PNG. Bản render/pdf/script/source JSON/text/audit nằm trong `.local/bai-1-questions`, không phải deliverable. Ảnh E2E `.local/topic-e2e-results` đã lưu. Chưa tạo điểm/tiến độ thật hoặc chạy đăng nhập/tạo dữ liệu Railway.

## Thu gọn thẻ điều kiện Ôn tập & kiểm tra — 11/10/2026

Theo ảnh/yêu cầu mới, đã thiết kế lại thẻ Săn điểm học sinh trong `src/Learning.tsx` và `src/learning.css`: tên chương lên đầu; khung điều kiện ghi **Cấp độ yêu cầu / Cấp 3 · Cây Non** và **Cần vé săn thưởng** kèm số vé còn lại. Cấp/icon/thời gian hiện tại chuyển xuống cuối thẻ trước nút Săn điểm; nút toàn chiều ngang, thẻ cùng hàng căn phần cuối. Bỏ dòng “Cần thêm xx phút học” và mô tả “Từ 2 giờ…” ở giao diện; không hiển thị lại lý do thiếu vé/quyền giáo viên đã có khung/pill. Giữ tỷ lệ đúng, câu cần sửa, lý do tỷ lệ/sửa sai và pill giáo viên mở/chờ mở. Không đổi điều kiện eligible, API, tiêu vé, dữ liệu hoặc quy tắc cấp; bộ lọc câu chữ frontend tương thích lý do của backend Railway cũ.

TypeScript/build riêng `.local/hunt-card-build` đạt; **14/14 E2E learning desktop/mobile** mới đạt trên database riêng. Lượt đầu 12 đạt/2 lỗi file trace ENOENT do thư mục test-results bị thay đổi đồng thời, đã chạy lại toàn bộ với `--output .local/hunt-card-e2e-results` và đạt. Đã xem ảnh `learning-teacher-controls--58ff7-d-stale-starts-are-rejected-{desktop,mobile}/chapter-access-student.png` trong thư mục kết quả riêng, không tràn ngang. Giữ toàn bộ thay đổi chương/bài/cấp/ngân hàng/gộp sửa sai khác trên checkout.

`npm run local` xác nhận frontend **http://localhost:5173/** đang chạy HMR để người dùng xem/test, API/database vẫn Railway. Không push/deploy Railway, không ghi dữ liệu thử production hoặc restart/reset SQLite local.

## Gộp lời nhắc sửa sai lên ô thống kê — 11/10/2026

Kiểm tra mới: 2/2 ca cấp độ desktop/mobile đạt trên build này, đã xem ảnh `.local/correction-card-desktop.png`/`mobile.png`, lời nhắc nằm trong ô thống kê và không tràn ngang. Cổng E2E 3101 có tiến trình khác nên dùng config riêng `.local/correction-playwright.config.ts`, server/database E2E tại 3179; không dừng tiến trình khác. TypeScript/build/diff check đạt, không chạy lại backend vì không đổi nghiệp vụ.

Theo ảnh/yêu cầu mới, đã gộp lời nhắc “Sai một câu, hiểu thêm một điều.” và Mở sổ tay ngay dưới nội dung ô Câu cần sửa sai trên trang chủ học sinh. StudentStats nhận callback optional, Stat hỗ trợ children; chỉ trang chủ hiển thị lời nhắc/nút này. Nội dung dùng số câu của lớp hiện tại, không còn lấy tổng toàn bộ lớp. Bỏ wrapper hai cột/thẻ vàng cạnh StudentLevelCard, khối cấp trải toàn hàng. CSS mới stat-correction-details, giữ các thay đổi đang có và dữ liệu. Thiết kế cập nhật docs/app-design.md. TypeScript/build riêng .local/correction-card-build đạt; kiểm tra hình thức dùng database E2E riêng, không ghi Railway. Local 5173 HMR cập nhật, chưa deploy/push.

## Cấp theo chương và mốc icon; bài/clock/kiểm tra — 11/10/2026

Yêu cầu mới nhất: cấp riêng **lớp → môn → chương**, thanh chia mốc và icon phía trên từng mốc. Đã dùng ChapterLevelTimeline cho khối cấp độ và Hành trình của tôi: 0/1/2/3/4 giờ, Mầm/Chồi/Cây Non/Đơm Hoa/Kết Trái, cấp hiện tại rõ, tiến độ mỗi chương độc lập. GardenGoal chọn một chương chưa hoàn tất, bỏ badge tổng ở thanh tài khoản. Roster/leaderboard trả chapterLevels; UI kèm tên chương, không fallback tổng với API cũ. studentLevel tổng còn để tương thích API, không dùng làm cấp cá nhân UI. Không migration/sửa tiến độ. Thiết kế duy nhất docs/app-design.md; nghiệp vụ docs/student-levels.md.

Các yêu cầu đang làm trước đó cũng đã vào mã: giáo viên Thêm bài/Xóa bài với xác nhận, chống tên trùng chuẩn hóa; archive ẩn câu hiện hành khỏi lượt mới, giữ notebook/attempt/version/snapshot, phục hồi danh mục không tự hiện câu. Practice có đồng hồ HH:MM:SS tạm tính và số API heartbeat đã lưu, dừng khi ẩn/offline/idle/lỗi; server trả creditedSeconds. Luyện tập/ôn chỉ trả/hiện đáp án đúng và lời giải khi đúng; sai/retry/GET phiên cũ được lọc, không tô lựa chọn đúng. Thi chính thức công bố kết quả sau đóng vẫn giữ nguyên.

Giáo viên tạo kiểm tra từ bank với một/nhiều chương, toàn bộ bài/chọn từng bài hoặc Word/CSV có đáp án theo mẫu. Upload nhiều file gắn chương, preview/bỏ câu; backend validate atomic/1–100 câu/chặn trùng, câu riêng active=0, snapshot chấm được. Có requestId chống tạo lại đề/câu, bảng bổ sung exam_creation_requests. Mặc định tạo đóng chờ giáo viên; Mở kiểm tra ngay bật bài, mở những chương xuất hiện trong snapshot, đưa startsAt về hiện tại nếu cần, giữ hạn đóng; không cần điều kiện tự học/vé cho thi chính thức. Chế độ theo lịch vẫn có, gate chương giữ nguyên. Overview thêm examCreation, UI khóa nguồn/mở mới khi backend chưa hỗ trợ, tránh API cũ bỏ qua upload/manualOpen rồi tạo sai đề.

Kiểm tra đợt này: TypeScript/build riêng .local/chapter-milestone-build đạt; 97/97 backend toàn bộ đạt; chạy lại sau khi các module topic đồng thời đã có đủ vẫn 97/97. 18/18 ca learning/student-levels desktop/mobile đạt; bổ sung kiểm tra tâm icon–vạch <2px và chụp trang tiến độ, chạy lại cùng hai ca bài ban đầu 18 đạt/2 lỗi selector chương I khớp II. Đã sửa selector exact heading; lượt tiếp lỗi kỳ vọng câu chữ chống trùng (thực tế “đã có bài cùng tên”), sửa kỳ vọng và 2/2 bài desktop/mobile đạt, tổng 20 ca đã được xác minh. Đã xem ảnh .local/chapter-milestones-desktop.png và .local/chapter-milestones-mobile.png, không tràn ngang. Không ghi dữ liệu Railway.

Lượt xét duyệt đầu bị usage limit, chưa thực thi; sau 21:15 đã thử lại qua chính approval review và được phép chạy, không bỏ qua xét duyệt. Có cập nhật ngân hàng/chủ đề câu hỏi đồng thời trong shared/questions.ts, shared/word-questions.ts, shared/question-topics.ts, server/db.ts, src/QuestionFields.tsx/QuestionBank.tsx và app/learning; giữ toàn bộ. Một lượt E2E bị module question-topics đang chưa tạo xong, không sửa/xóa thay đổi đó; khi module có đủ, kiểm thử bài chạy lại đạt. Khi deploy cần đủ module phụ thuộc hiện tại và thống nhất phạm vi, không chép server/app.ts/learning.ts rồi bỏ module topic.

**Chưa deploy/push Railway.** Frontend local 5173 cập nhật HMR, API/database Railway vẫn bản cũ. Các thao tác giáo viên cần API mới đang khóa/chờ cập nhật. Không restart local API hoặc reset SQLite. HEAD hiện 0b33a1e từ thay đổi bên ngoài session; không revert hoặc commit các thay đổi khác.

## Giáo viên mở kiểm tra theo từng chương — 11/10/2026

Theo yêu cầu mới, đã thêm quyền theo chương vào mã: mặc định khóa với chương cũ/mới; chỉ giáo viên sở hữu lớp mở/khóa tại Ôn tập & kiểm tra. Săn điểm cần thêm quyền này ngoài điều kiện >=2 giờ, >=70%, sửa sai sạch, còn vé. API chặn lượt mới cả khi học sinh dùng trang cũ/gọi trực tiếp; không dùng vé khi bị chặn. Kiểm tra chính thức cần các chương xuất hiện trong snapshot đề được mở, cùng lịch/enabled hiện có; giữ miễn điều kiện thời gian/vé cho thi chính thức. Khóa chương chỉ ngăn lượt mới; giữ bài/đáp án đang làm và retry cùng requestId; muốn thu bài chính thức vẫn dùng Đóng bài thi hiện có. Ôn tập không bị khóa theo quyền mới.

Schema bổ sung chapter_exam_access (chapter_id PK, enabled, updated_by, updated_at), không sửa tiến độ/câu hỏi/mật khẩu. POST /api/chapters/:id/exam-access kiểm tra boolean/vai trò/chủ lớp. Overview trả examAllowed và blockedChapters; frontend có điều khiển riêng, không ghi đè form học kỳ/tỷ lệ. Thiết kế tra cứu duy nhất docs/app-design.md, nghiệp vụ docs/learning.md.

Kiểm thử mới: 91/91 toàn bộ backend, 13/13 ca learning/schema liên quan, 10/10 E2E ôn/thi desktop/mobile, TypeScript/build riêng .local/chapter-exam-access-build đạt. Sau chỉnh thông báo tương thích API cũ ở frontend, build/TypeScript và 2/2 ca quyền chương desktop/mobile chạy lại đạt. Lượt E2E đầu 9/10 do ca mobile kế thừa sổ tay sai từ desktop; đã chuẩn bị lại điều kiện cá nhân trong database E2E riêng và chạy cả bộ lại 10/10. Không ghi dữ liệu Railway. Ảnh quyền giáo viên/học sinh trong test-results/learning-teacher-controls--58ff7-d-stale-starts-are-rejected-{desktop,mobile}/ đã xem; không tràn ngang. Backend test mới gồm mặc định khóa, quyền/trạng thái sai, riêng từng chương, không vượt điều kiện, giữ vé và lượt/đáp án, thi nhiều chương, migration/reopen.

**Chưa deploy/push Railway trong đợt này.** Local 5173 vẫn dùng API Railway cũ: nút giáo viên tạm disabled và thông báo chờ cập nhật server khi response chưa có examAllowed. Chỉ mã frontend HMR đã cập nhật; API production chưa áp dụng gate. Khi được yêu cầu deploy tiếp, đưa server/learning-db.ts, server/learning.ts, shared/learning.ts, src/Learning.tsx cùng các thay đổi lesson-catalog/email-domain đã triển khai trước vào snapshot đúng nền hiện tại; không vô tình đưa tính năng mail/popup khác đang chờ. Không chạy seed/test thật hoặc tự mở quyền production. Sau migration mọi chương mặc định khóa, giáo viên tự mở khi đã học đến chương.

## Sửa lỗi Chrome Outdated Optimize Dep — 11/10/2026

Người dùng báo React JSX runtime 504 với hash cũ 4ea5dd63 trên localhost:5173. HTTP trang/API vẫn 200; log Vite cho thấy các snapshot release trong .local bị quét, thay đổi tsconfig bên trong gây clear cache/full reload. Sửa vite.config.ts: optimizeDeps.entries chỉ index.html của app, watch bỏ qua **/.local/**. Dừng/khởi động lại đúng tiến trình frontend bằng npm run local; cache mới có react/jsx-dev-runtime, không đổi API/database Railway.

TypeScript và diff check đạt. Chrome cài trên máy chạy headless bằng profile riêng xác nhận trang đăng nhập hiển thị, thư viện React/JSX runtime và các dependency đều 200, không pageerror/504. GET auth/me 401 là đúng khi chưa đăng nhập; không đăng nhập thử hoặc ghi dữ liệu Railway. Script kiểm tra riêng .local/check-vite-cache.mjs. Chrome qua CUA không khả dụng nên kiểm tra bằng Chrome độc lập; tab người dùng cần Ctrl+Shift+R để bỏ URL dependency cũ. Không commit/push/deploy Railway.

## Đổi toàn bộ email đăng nhập thành @greenedu.nk — 11/10/2026

Theo yêu cầu “trên database, thay đổi toàn bộ email kể cả đăng nhập thành greenedu.nk”, đã đổi **51/51 tài khoản Railway** (1 Admin, 2 teacher, 48 student) sang **@greenedu.nk**, giữ tên trước @ viết thường. Trước đổi có 50 @greenedu.demo + 1 @gmail.com; dry-run không trùng. **Giữ ID/mật khẩu/hash/name/role/must_change và toàn bộ liên kết**, không reset mật khẩu, thu hồi phiên hoặc gửi email. Email cũ không còn đăng nhập được; nhập tên rút gọn dùng đuôi mới, email đầy đủ được giữ nguyên (không alias email cũ).

Mã shared/login-email.ts thống nhất đuôi cho frontend và backend; server/email-domain.ts là thao tác bảo trì explicit, không tự chạy khi khởi động. Plan kiểm tra email hợp lệ/va chạm, đổi trong BEGIN IMMEDIATE, gọi lại no-op. Seed demo mới, nút điền tài khoản mẫu, README/docs tài khoản và các fixtures liên quan cập nhật .nk; tài khoản custom @greenedu.test chỉ là E2E riêng. Không chuyển database SQLite offline cũ vì đích người dùng yêu cầu là Railway. CSV riêng 46 học sinh .local/tai-khoan-lop-11-2.csv và roster/builder riêng đã đổi đuôi; giữ mật khẩu tạm trong file ngoài Git, không sửa các audit/backup lịch sử.

Đã triển khai gói tối thiểu **.local/email-domain-release-20261011**, dựa trên release chương/bài trước đó, chỉ thêm helper/migration email + cập nhật login/seed/frontend default domain. Giữ API lessons trên Railway, không đưa email chào mừng/account-popup/login-copy đang chờ lên production. Deployment **2f2aa358-1cb0-41d2-bb58-eb24831f4165 SUCCESS**. Không commit/push; GitHub main chưa có cập nhật này hoặc lesson-catalog, khi đồng bộ cần gồm cả hai. Frontend local **http://localhost:5173** vẫn dùng Railway qua HMR; không deploy SQLite local hoặc bật quick login production.

Backup trước triển khai **/data/backups/pre-email-domain-1791721305391.sqlite**; backup ngay trước apply **/data/backups/pre-email-domain-apply-1791721439191.sqlite**. Audit **/data/backups/email-domain-change-1791721439681.json**. Đổi 51, gọi lại 0; kiểm tra 51 user giữ mọi cột ngoài email, **25 bảng còn lại** ngoài users/sessions/study_sessions khớp hash với backup (gồm 4 chương/27 bài, file nhóm và memberships), quick_check ok/FK 0. Xác minh read-only tiếp theo 51/51 @greenedu.nk, 0 email cũ/0 va chạm. Script/kết quả private .local/railway-email-*.mjs, .local/railway-change-login-domain.mjs, .local/railway-email-domain-apply-result.txt.

Kiểm thử mới: **87/87 backend checkout** đạt sau sửa so sánh prototype trong test, **78/78 backend release riêng**, **8/8 E2E đăng nhập desktop/mobile** bằng database riêng; 5 ca mới kiểm tra mọi role, fullname/short, email cũ 401, mật khẩu sai 401, trùng tên chặn toàn bộ và giữ sessions. TypeScript/build release + build frontend .local/email-domain-local-build đạt. Public HTML/JS Railway khớp byte build, JS có greenedu.nk/không có greenedu.demo; health Railway/local ok, demo:false/quickLogin:false. Kết quả .local/email-domain-production-verification.json. Không đăng nhập thử tài khoản thật hoặc tạo tiến độ production. Các ghi chú email .demo bên dưới là lịch sử.

## Tạo Chương/Bài Vật lý 11 trên Railway, kiểm tra local — 11/10/2026

Người dùng yêu cầu deploy local để xem, sau đó đính chính **cập nhật trực tiếp server/database Railway**, **tạo chương và bài trước, câu hỏi cập nhật sau**. Đã nhập vào **Lớp 11/2 ♥ / Vật Lý**, ID 89b7ada1-2e2f-4860-aeec-6e1d42e28adb: **4 chương, 26 bài chính và 1 mục bài tập sóng dừng bổ sung**, tất cả **0 câu hỏi**. Chuyên đề chưa nhập; không tạo bài thi/lịch theo các PPCT sai, câu hỏi/điểm/tiến độ/tài khoản giả.

Mã mới server/lesson-catalog.ts: migration bảng lessons (theo chương/thứ tự dạy/loại/số bài), API danh mục gộp với tên bài từ câu hỏi hiện hành, giữ shape title/questionCount và lịch sử cũ. importCurriculum kiểm tra input/trùng theo lớp/chương, transaction, gọi lại no-op và từ chối ghi đè metadata xung đột. db.ts gọi migration, app.ts đọc trong GET classrooms. Chưa thêm UI/API tạo/nhập bài thủ công; đợt này nhập bằng script riêng đã được yêu cầu. Frontend local: giáo viên mở Xem danh sách bài, học sinh thấy selector kể cả chương 0 câu; chặn luyện tập bài/chương chưa có câu. Thiết kế tại [app-design.md](app-design.md), danh mục tại [physics-11-curriculum-2026-2027.md](physics-11-curriculum-2026-2027.md).

Railway triển khai **backend tối thiểu từ commit production 3c61e2905739f89d813e659a13c2fa31946a2bcc**, gói .local/physics-release-20261011 chỉ đổi runtime server/app.ts, server/db.ts và module mới; **frontend production giữ nguyên**, không đưa thay đổi email/account-popup/login đang chờ lên Railway. Deployment **eb8f32c9-e63f-4c33-b5e3-32b7d1bc212b SUCCESS**. Đúng project zooming-light / production / SangKienKn, SQLite /data/greenedu.sqlite; không commit/push. **GitHub main chưa có API danh mục này**; khi đồng bộ/deploy lần sau cần gồm module/migration/GET mới (dữ liệu lessons vẫn trên volume).

Backup WAL-safe **/data/backups/pre-physics-curriculum-1791720518148.sqlite**, metadata .json cạnh backup; audit /data/backups/physics-curriculum-import-<timestamp>.json. Apply assert đúng service/environment/class/teacher, transaction; chạy lại 0 chương/0 bài mới. Đã so sánh **24 bảng cũ** ngoài chapters/sessions/study_sessions với backup: nội dung/hash không đổi, giữ 51 tài khoản/48 memberships và file nhóm; chỉ thêm 4 chapters/27 lessons, quick_check ok/0 vi phạm FK. Script/kết quả riêng tại .local/railway-physics-import.mjs, .local/railway-physics-*-result.txt, .local/prepare-railway-physics-import.py.

Kiểm tra mới: **82/82 backend checkout, 73/73 backend gói release riêng** đạt; TypeScript/build release và build frontend .local/physics-local-build đạt. 4 lượt UI teacher/student x 1440/390 px bằng server/database in-memory: đủ bài, 0 câu, nút luyện tập disabled, không lỗi JS/tràn ngang; ảnh .local/ui-physics-curriculum và kết quả .local/physics-ui-verification.json. Frontend thật **http://localhost:5173** dùng Railway, health demo:false/quickLogin:false. Đã reload tab giáo viên hiện có, mở Lớp học của tôi, xác nhận 46 học sinh/4 chương và 7 bài Dao động Chưa có câu hỏi; giữ phiên, không tạo lượt làm thử hoặc thay mật khẩu. Tab đang để trang lớp cho người dùng xem. Các đoạn “chưa nhập” bên dưới là lịch sử trước yêu cầu mới.

## Popup avatar và mật khẩu, chạy local để test — 11/10/2026

Theo ảnh trang Tài khoản & bảo mật và yêu cầu mới, đã thu gọn trang giáo viên/học sinh còn thông tin tài khoản và hai nút **Đổi avatar / Đổi mật khẩu**. Click ảnh đại diện trong trang, nút Đổi avatar hoặc avatar trên thanh đầu trang mở trực tiếp popup chọn/tải/lưu ảnh; không cần chuyển trang từ thanh đầu. Popup avatar dùng bộ chọn/quyền/API hiện có, rộng tối đa 760 px và cuộn nội dung. Đóng khi chưa lưu bỏ lựa chọn/ảnh tạm; ảnh đã lưu vẫn giữ. Đổi mật khẩu dùng popup riêng, thành công đóng và báo đã đổi; yêu cầu đổi mật khẩu tạm bắt buộc giữ màn hình riêng hiện có. Trang tài khoản Admin cũng mở đổi mật khẩu qua popup, giữ thông báo thành công trong popup. Không bổ sung avatar cho Admin.

`Modal` dùng chung thêm className tùy chọn và sửa focus để bỏ qua input file ẩn/nút disabled, giữ focus trong popup và trả về nút mở khi đóng. Mã tại `src/App.tsx`, `src/Accounts.tsx`, `src/components.tsx`, `src/garden.css`. Giữ thay đổi đăng nhập/email/backend/import có sẵn; không thay schema/database hoặc ghi dữ liệu Railway trong kiểm thử.

Kiểm tra mới: TypeScript/build riêng `.local/account-popup-build` đạt; **8 E2E avatar/tài khoản có sẵn** đạt trên desktop/mobile. Bộ mới `e2e/account-popups.spec.ts` **6/6 đạt** sau sửa kỳ vọng test focus bỏ qua nút reset đang disabled: mở bằng ảnh/nút/thanh đầu, hủy không lưu, chọn lại không giữ draft, Tab/Escape/focus, form mật khẩu mới khi mở lại, lỗi xác nhận, đổi thành công và đăng nhập bằng mật khẩu mới; Admin mở/đóng. Tất cả dùng database E2E độc lập. Đã xem ảnh desktop/mobile `.local/account-popups-*.png`, `.local/account-avatar-popup-*.png`, `.local/account-password-popup-*.png`.

Theo yêu cầu chạy local để test, `npm run local` xác nhận frontend Vite/HMR **http://localhost:5173/** đang chạy và dùng API/database Railway theo mặc định. Không khởi động backend SQLite local hoặc push/deploy Railway. Bản local được cập nhật qua HMR; kiểm thử không dùng phiên/tài khoản production.

## Phân tích kế hoạch dạy học Vật lý 11 — 11/10/2026

Theo yêu cầu phân tích file `C:/Users/thant/Downloads/KHGD VẠT LÝ 3 KHOI 2026-2027.docx` để tạo Chương/Bài, đã tách phần khối 11 (Kết nối tri thức với cuộc sống), đối chiếu cả hai phương án. Danh mục thường **4 chương/26 bài có số**, thêm một tiết bài tập sóng dừng; chuyên đề tùy chọn **3 chuyên đề/9 bài**. Gộp dòng cùng bài qua nhiều tuần, giữ thứ tự dạy Bài 7 trước 6 và 14 trước 13; không cộng lặp ô TIẾT bị merge. Tổng nguồn: 70 tiết thường + 35 tiết chuyên đề nếu chọn.

Danh mục đầy đủ và đề xuất nhập: [physics-11-curriculum-2026-2027.md](physics-11-curriculum-2026-2027.md); JSON có nguồn/hash, PPCT, yêu cầu cần đạt/mã năng lực, ô bảng gốc và cảnh báo tại [physics-11-curriculum-2026-2027.json](physics-11-curriculum-2026-2027.json). Phát hiện lỗi PPCT `85,56`, `100,101` cuối bảng chuyên đề, cột TIẾT không khớp, HK1 ghi lặp và lịch kiểm tra khác bảng dạy. Chưa tự sửa/ấn định lịch thi. Render đóng gói không chạy được do thiếu LibreOffice runtime; phân tích ô bảng/XML, không có số trang đã xác minh.

Railway SSH **chỉ đọc**, đúng service/environment/database `/data/greenedu.sqlite`: lớp **Lớp 11/2 ♥ / Vật Lý / khối 11**, ID `89b7ada1-2e2f-4860-aeec-6e1d42e28adb`, hiện **0 chương**. App hiện chỉ có `chapters`; bài suy ra từ câu hỏi `questions.lesson`, chưa có bảng/API tạo bài rỗng. Muốn hiển thị đủ cây Chương → Bài trước ngân hàng câu hỏi cần bổ sung lesson độc lập/backfill/bộ nhập có xem trước và chống trùng. Đây là phân tích/danh mục chuẩn bị, **chưa sửa runtime, chưa tạo chương/bài hoặc câu hỏi thật, chưa ghi Railway/deploy/push**. Không tạo câu hỏi/tiến độ giả. Kiểm tra danh mục mới đạt: 26 số bài chính 1–26 duy nhất ở cả hai phương án, 3 chuyên đề/9 bài, tên bài ≤120 ký tự. Không chạy lại test ứng dụng cho thay đổi tài liệu này; giữ toàn bộ thay đổi email/login đang có.

## Tạo danh sách tài khoản học sinh lớp 11/2 — 11/10/2026

Theo danh sách 46 họ tên và mật khẩu tạm người dùng chỉ định, đã **tạo 46 tài khoản student mới trên Railway** và thêm đủ 46 vào lớp **Lớp 11/2 ♥**, môn Vật Lý, ID `89b7ada1-2e2f-4860-aeec-6e1d42e28adb`. Email là toàn bộ họ tên viết thường/bỏ dấu và khoảng trắng, chuyển đ thành d, đuôi `@greenedu.demo`; không trùng nhau hoặc tài khoản cũ. Đặt `must_change=1` cho tất cả tài khoản mới. Không tạo tiến độ, điểm hoặc nhóm, không gửi email cho những địa chỉ đăng nhập demo này.

Thao tác đúng Railway `zooming-light / production / SangKienKn`, SQLite `/data/greenedu.sqlite`; không deploy/restart/push và không nhập database local. Đã dry-run đọc dữ liệu thật trước nhập, sao lưu WAL-safe tại **`/data/backups/pre-import-11-2-1791719190476.sqlite`**, nhập users/memberships trong transaction, giữ nguyên 5 tài khoản cũ. Audit riêng trên volume `/data/backups/import-11-2-1791719191452.json`.

Kiểm tra mới: 3/3 ca script import bằng database độc lập đạt (dry-run, idempotency, giữ mật khẩu cũ, xung đột role/name); xác minh production **chỉ đọc**: đủ 46 tài khoản/email/membership, 46 hash đúng mật khẩu đã yêu cầu, 46 cờ đổi mật khẩu; 5 tài khoản cũ và nội dung 23 bảng khác không đổi so với backup, quick_check ok, không lỗi khóa ngoại; health HTTP 200. Không đăng nhập hoặc tạo tiến độ thử.

Danh sách CSV tiếng Việt UTF-8 BOM và dữ liệu thao tác chỉ nằm trong `.local/` ngoài Git: **`.local/tai-khoan-lop-11-2.csv`**, `.local/class-11-2-roster.json`, `.local/railway-import-11-2-apply-result.json`, `.local/railway-verify-class-11-2-result.json`. CSV có thông tin đăng nhập/mật khẩu tạm; không đưa lên Git/public hoặc chép mật khẩu vào tài liệu. Mã email chào mừng chưa triển khai/cấu hình ở đoạn dưới vẫn giữ nguyên trạng thái.

## Chỉnh lời hướng dẫn đăng nhập — 11/10/2026

Theo ảnh/yêu cầu mới, đã xóa dòng “Nếu chưa có @, tự thêm @greenedu.demo khi đăng nhập.” và liên kết `aria-describedby` tương ứng trong `src/App.tsx`. Dòng dưới nút đăng nhập đổi thành **“Liên hệ giáo viên chủ nhiệm để cấp lại.”**. Chỉ đổi nội dung UI, giữ hành vi đăng nhập hiện có. TypeScript (`npx tsc --noEmit`) mới đạt. Local 5173 đang chạy HMR; giữ phiên Admin đang mở, không đăng xuất hoặc ghi dữ liệu Railway. Chưa push/deploy. Giữ nguyên các thay đổi email/backend/tài liệu có sẵn trên checkout.

## Email xác nhận tài khoản mới — 11/10/2026

Người dùng muốn gửi email tới Gmail của người mới, có giới thiệu theo giáo viên/học sinh; chọn email (không phải lời chào trong app), sau đó yêu cầu phương án đơn giản chỉ để thông báo tạo tài khoản thành công. Đã đề xuất **EmailJS kết nối Gmail cho lượng thư nhỏ**, chuẩn bị mã tích hợp và mẫu thư: xác nhận tạo thành công, một câu giới thiệu vai trò, link/nút mở GreenEdu, nhắc đổi mật khẩu tạm. Chi tiết/cách kết nối tại [welcome-email.md](welcome-email.md), HTML template [emailjs-welcome-template.html](emailjs-welcome-template.html), hình thức tại [app-design.md](app-design.md).

Mã mới `server/welcome-email.ts`: cấu hình opt-in `WELCOME_EMAIL_ENABLED=1`, REST HTTPS EmailJS chỉ ở server, hàng đợi `welcome_emails` thêm bằng migration. Admin tạo teacher/student và giáo viên tạo student ghi queue trong cùng transaction; không gửi cho seed/CLI/Admin/tài khoản cũ, không gửi lại khi thêm membership hoặc cấp lại mật khẩu. Một queue/user, worker claim trước khi gửi và cách lượt ít nhất 2 giây; lưu sent/failed/uncertain, không tự retry kết quả không rõ. Không chứa/gửi mật khẩu/hash/token trong thư. Index xử lý worker và chờ worker khi shutdown. `.env.example` giữ tắt mặc định; không có khóa thật được thêm.

**Chưa cấu hình EmailJS, chưa gửi mail thật, chưa push/deploy backend Railway.** Cần chủ Gmail kết nối trên EmailJS (không gửi mật khẩu qua chat), tạo template, bật non-browser API và đặt SERVICE_ID/TEMPLATE_ID/PUBLIC_KEY (+PRIVATE_KEY nếu yêu cầu) trong Railway Variables, sau đó triển khai backend theo yêu cầu. Frontend local 5173 vẫn dùng backend Railway hiện tại nên chưa có email mới. Chưa có tự đăng ký/Google OAuth; tính năng này gắn vào luồng tạo tài khoản hiện tại, không tự mở đăng ký công khai.

Kiểm thử mới: **20/20** email/tài khoản rồi **76/76 toàn bộ backend**, TypeScript đạt; mock EmailJS và database độc lập, không ghi production hoặc gọi dịch vụ gửi thật. Kiểm tra HTML hai vai trò 640/360 px: link đúng, không tràn ngang; đã xem ảnh `.local/welcome-email-preview-teacher.png`, `-student-mobile.png` và các biến thể. Chưa nghiệm thu inbox/khả năng gửi từ Gmail thật. Giữ các thay đổi có sẵn; không sửa frontend trong yêu cầu này.

## Kiểm tra local và sửa chữ thương hiệu — 11/10/2026

Người dùng phản hồi giao diện Railway chưa giống preview, chữ `greenedu` vẫn thường và yêu cầu chạy local. Git lúc tiếp nhận sạch ở `c32d84b`; kiểm tra mã xác nhận component `Logo` còn chữ thường, đây là chi tiết bị bỏ sót khi áp dụng thiết kế. Đã sửa component chung thành **GreenEdu**, đồng bộ nét đậm cho cả tên ở đăng nhập/sidebar/các vị trí dùng Logo. Không sửa dữ liệu hoặc tự push/deploy đợt này.

`npm run local` xác nhận frontend có sẵn ở **http://localhost:5173/**, dùng API/database Railway. Đã mở tab local trong ứng dụng; HMR hiển thị chữ mới. Tab Railway đang ở màn hình đăng nhập, trong khi ảnh mockup được duyệt là trang chủ học sinh sau đăng nhập; không đăng nhập thử hoặc ghi dữ liệu production. Build/TypeScript mới đạt tại `.local/brand-review-build`; kiểm tra trình duyệt đăng nhập desktop 1312 px/mobile 390 px: chữ GreenEdu, nét 800, không tràn ngang và không log lỗi. Đã khôi phục kích thước trình duyệt; ảnh `.local/brand-local-desktop.png` và `.local/brand-local-mobile.png`. Bản sửa chữ hiện chỉ có local, Railway vẫn dùng commit đã push trước đó.

## Push GitHub và deploy từ main — 11/10/2026

Theo yêu cầu “push lên git để deploy trên Railway”, đã commit và push **`a8336a1058f99807561360449e915c988b9b5bd2`** (`Apply approved warm garden UI and classroom safeguards`) lên **`origin/main`**, repository **https://github.com/phuocthan/SangKienKn**. Fetch trước push xác nhận main không bị lệch; kiểm tra hash toàn bộ file runtime khớp snapshot đã deploy/kiểm thử đợt trước. Commit gồm mã, tài liệu, kiểm thử và prototype riêng; không database/.env/secrets/file học sinh. TypeScript và `git diff --cached --check` chạy lại đạt; không chạy lại bộ backend/E2E vì mã runtime không đổi so với release đã kiểm thử.

Railway đã **tự nhận source GitHub / main / commit a8336a1**, deployment **`c07d72e5-00be-4bf3-bfbd-d9607efc449f` SUCCESS**. Không cần upload CLI hoặc đổi service/volume/cấu hình. Kiểm tra công khai mới: HTML/CSS/JS khớp build, ảnh trường/logo tải và giải mã được, đăng nhập 1440/390 px không lỗi JS/tràn ngang, health `ok:true/demo:false/quickLogin:false`, chưa đăng nhập 401; không ghi dữ liệu production. So sánh khóa bản ghi sau restart: 25 bảng/8 bản ghi được giữ nguyên, integrity ok, không vi phạm khóa ngoại. Kết quả `.local/railway-garden-verification.json` và ảnh `.local/ui-railway-garden/` được cập nhật.

Tài liệu bàn giao/tiến độ được bổ sung bằng commit riêng sau commit mã, không đổi runtime. GitHub main đã có thiết kế mới, các ghi chú “chưa push GitHub/main còn mã cũ” bên dưới là lịch sử. Các lượt push sau vào main sẽ kích hoạt deploy Railway theo nguồn đã kết nối; mặc định phát triển vẫn frontend local 5173/API Railway.

## Deploy Railway thiết kế khu vườn — 11/10/2026

Theo yêu cầu “deploy” sau khi áp dụng ảnh đã duyệt, đã triển khai **https://greenedu.up.railway.app/** bằng Railway CLI từ snapshot mã local, không commit/push GitHub. Đúng project `zooming-light` (`e45def16-099d-454b-a64c-27adf4172a97`), service `SangKienKn` (`d0abfac3-f946-4b3e-8623-a87636bcedc0`), environment `production` (`a515d737-f7a4-4b62-b49a-13a2408e9928`). Deployment **`f313de7d-3787-4dd4-88a7-ca0616abed83` SUCCESS**. CLI đã liên kết checkout với service này. Gói `.local/railway-release-20261011-170511` chứa mã/runtime và ảnh public, không chứa database/.env/log/prototype; manifest/hash tại `.local/railway-release-manifest.json`. Triển khai cả mã hiện tại đã kiểm thử, gồm thiết kế và thay đổi cấp học sinh/chặn lớp trùng có sẵn trên checkout.

Đã xác minh Node production 24.21.0, volume `/data` READY, `DATABASE_PATH=/data/greenedu.sqlite`, `NODE_ENV=production`, `SEED_DEMO=0`, `LOCAL_QUICK_LOGIN=0`; giữ nguyên cấu hình. Backup trước deploy **`/data/backups/pre-garden-2026-10-11T10-04-51.829Z.sqlite`** (2.793.472 byte) trên volume. Sau restart: so sánh đầy đủ nội dung bản ghi ở **25 bảng, 8 bản ghi** với backup không đổi, bao gồm blob avatar/file trong SQLite; bỏ qua sessions/study_sessions có thể biến động. `quick_check=ok`, không vi phạm khóa ngoại. Không chuyển/xóa/reset dữ liệu local hoặc Railway.

Kiểm tra mới đợt deploy: **67/67 backend** bằng database riêng, TypeScript và build riêng `.local/railway-check-build` đạt. Build Railway đạt; HTML trỏ đúng CSS/JS mới và byte của hai asset khớp build local. Health `ok:true/demo:false/quickLogin:false`, phiên chưa đăng nhập 401. Chromium kiểm tra đăng nhập **1440/390 px**: giao diện mới `--green:#315d3e`, khung 26 px, không tràn ngang/lỗi JS; không đăng nhập/ghi dữ liệu thử Railway. Ảnh `.local/ui-railway-garden/`, kết quả `.local/railway-garden-verification.json`, dữ liệu kiểm tra `.local/railway-db-before.json` và `.local/railway-data-after.json`; script `.local/verify-garden-railway.mjs`. Các **40 E2E** và rà soát 4 kích thước ở đoạn áp dụng bên dưới là lượt trước, không chạy lại trong đợt deploy này.

Frontend local 5173/API Railway vẫn là mặc định; prototype 5180 vẫn riêng. Git vẫn có thay đổi chưa commit. **GitHub main chưa có bản thiết kế mới**: lần deploy/redeploy lấy source GitHub cũ sẽ không có thay đổi này; cần đồng bộ mã khi người dùng yêu cầu. Các đoạn “chưa deploy Railway” phía dưới là lịch sử trước đợt này.

## Áp dụng thiết kế khu vườn đã duyệt vào app — 11/10/2026

Người dùng đã duyệt ảnh ImageGen và yêu cầu “áp dụng nó luôn”. Đã đưa thiết kế vào app thật: `src/garden.css` nạp cuối, nền kem/xanh rừng, sidebar bo mềm, nút/khung/bảng/form/modal/đăng nhập đồng bộ cho ba vai trò. Trang chủ học sinh trong `src/App.tsx` có hero + mục tiêu, ba thống kê, chương gọn, hành trình và sổ tay phía dưới; `src/GardenGoal.tsx` dùng thời gian lớp/môn thực để hiển thị mục tiêu lên cấp kế tiếp và cây ra hoa. Không đưa số mẫu 10/15 phút theo ngày hoặc dữ liệu minh họa vào app. Giữ logo, ảnh trường v11, ảnh cây/sách và mọi luồng/chọn bài hiện có; không thay backend/schema/dữ liệu hoặc thay đổi nghiệp vụ cấp cây.

Kiểm tra lượt này: TypeScript và build riêng `.local/warm-garden-build` đạt; **40/40 E2E** desktop/mobile (đăng nhập, cấp học sinh, tài khoản, nhóm, ôn/thi, workflow) đạt bằng database kiểm thử riêng. Rà soát ảnh/bố cục/nội dung tối thiểu 13 px ở **1440/768/390/360 px** đạt, không tràn ngang/lỗi JS. Ảnh tại `.local/ui-warm-garden`, script `.local/warm-garden-review.mjs`; đã xem trang chủ học sinh, giáo viên, đăng nhập, ngân hàng câu hỏi và modal mobile. `e2e/quick-login.spec.ts` cập nhật lời chào mới.

Frontend thật **http://localhost:5173** đang chạy Vite/HMR PID **87756**, API/database Railway theo mặc định hiện tại. Kiểm tra thật chỉ đọc: health khớp Railway, quickLogin:false, phiên chưa đăng nhập 401, đăng nhập hiển thị không lỗi JS, không ghi dữ liệu Railway. Không restart database/backend, không thay `dist`, không commit/push/deploy Railway. Prototype **5180 vẫn là bản minh họa cũ**, không phải app thật; các đoạn “chờ duyệt/chưa áp dụng” bên dưới là lịch sử trước yêu cầu mới. Thiết kế hiện tại tra cứu [app-design.md](app-design.md).

## Ảnh preview khu vườn để chỉnh tiếp — 11/10/2026

Theo yêu cầu mới, đã tạo một mockup desktop bằng ImageGen tích hợp, dùng ảnh `.local/ui-garden-preview/student-home-1440.png` làm tham chiếu. Thiết kế nền kem/xanh rừng, hero cây mọc từ sách, nút và khung đồng bộ, thẻ chương gọn và hành trình cây bên dưới. Đã xem ảnh kết quả để kiểm tra bố cục và chữ; đây là ảnh minh họa để duyệt, không phải giao diện đã triển khai. Ảnh giữ ở `C:/Users/thant/.codex/generated_images/01a128d2-3449-7e63-93dd-f548a9a1e26a/exec-0cadadf8-cb3b-457d-acb5-b26e644ae709.png`, đã hiển thị cho người dùng. Chưa sửa app hoặc bản preview tương tác 5180, chưa deploy/push. Tiếp theo nhận yêu cầu chỉnh ảnh hoặc phê duyệt trước khi áp dụng. Không chạy kiểm thử mã vì đợt này chỉ tạo ảnh và cập nhật bàn giao.

## Preview thiết kế khu vườn để duyệt — 11/10/2026, 16:42

Yêu cầu mới: thiết kế lại sâu hơn gồm button/frame/bố cục, tạo preview để duyệt và sửa **trước khi update**. Người dùng đã đính chính hướng ban đầu thành **khu vườn ấm áp, gần gũi**; đây là hướng hiện tại. Bản tương tác riêng ở **http://localhost:5180**, nguồn [design-preview](../design-preview/README.md), lệnh `npm run preview:design`. Không đưa thiết kế vào `src`, không thay `dist`, không deploy/push; giữ app hiện tại và mặc định frontend local/API Railway.

Preview có Học sinh/Giáo viên/Quản trị/Đăng nhập và các trang tổng quan/luyện tập/sửa sai/ôn thi/lớp/câu hỏi/tiến độ/nhóm, modal minh họa. Nền kem, xanh dịu/vàng đất, sidebar nổi bo mềm, thẻ nhẹ, nút đồng bộ, cây SVG và ảnh/logo hiện có. Thanh preview đổi role, desktop/mobile, palette Vườn xanh/Vườn nắng, bo góc, thoáng/gọn, nền trường; lưu lựa chọn/góp ý thành JSON. Chỉ dữ liệu minh họa trong bộ nhớ, không gọi API/database thật.

Build preview đạt; **68 màn hình/trạng thái** ở 1440/768/390/360 px đạt, không tràn ngang/lỗi JS; thao tác mẫu/tùy chỉnh/lưu JSON đạt, request không gọi API/dịch vụ ngoài. Ảnh `.local/ui-garden-preview/`, script `.local/review-garden-preview.mjs`. Tiếp theo: nhận phản hồi/duyệt, chỉnh riêng preview, chỉ áp dụng lên app khi được yêu cầu. Lựa chọn lưu ở preview không tự được coi là duyệt.

## Mặc định frontend local, API/database Railway — 11/10/2026

Người dùng yêu cầu từ giờ run local để test nhanh nhưng server/database trực tiếp từ Railway, đồng thời lưu quy tắc vào Markdown. Đã cập nhật `AGENTS.md`, [dev-railway.md](dev-railway.md), README và hướng dẫn deploy cũ. **Không tự deploy local sau mỗi thay đổi nữa.** Dùng `npm run local` (nền) hoặc `npm run dev` (terminal), frontend Vite/HMR tại **http://localhost:5173**, proxy `/api` tới **https://greenedu.up.railway.app**. Backend local được giữ riêng qua `npm run dev:offline` và bộ E2E vẫn dùng database riêng.

Frontend đang chạy PID **87756**; quản lý bằng `npm run local -- -Action Status/Stop`. Đã kiểm tra start/dùng lại/stop/start. Đã dừng API local được script deploy quản lý ở 3002; giữ nguyên `.local/greenedu.sqlite` và các backup. Cổng 3001 nếu còn server cũ ngoài script không bị can thiệp; frontend mới không dùng cổng đó. Các trạng thái deploy local bên dưới là lịch sử.

Proxy loopback kiểm tra Origin/cross-site trước khi đổi Host/Origin upstream; giữ HttpOnly/SameSite, bỏ Secure/Domain cookie trên HTTP local, TLS tới Railway vẫn xác minh. Không mở CORS hay sửa server Railway. Chế độ này đăng nhập bằng tài khoản/mật khẩu Railway, quickLogin:false; thao tác người dùng sẽ ghi dữ liệu thật Railway. Không seed hoặc chạy test tạo dữ liệu trên Railway. Sửa backend ở checkout chưa có hiệu lực cho frontend này trước khi triển khai Railway; không tự push/deploy.

TypeScript và build riêng đạt; **4/4 kiểm thử proxy** (`server/dev-proxy.test.ts`) đạt: phiên đăng nhập/cookie/logout trong Chromium, JSON/multipart và chặn Origin lạ/cross-site bằng upstream thử độc lập. Kiểm tra thật chỉ đọc: health local khớp Railway, ok:true/demo:false/quickLogin:false; `/api/auth/me` chưa đăng nhập trả 401; giao diện dùng Vite client, có form đăng nhập, 0 lỗi JS. Không đăng nhập thật/ghi dữ liệu/triển khai Railway; chưa xác minh cấu hình volume/database Railway hoặc dữ liệu sau restart. Ảnh `.local/railway-local-login.png`, script kiểm tra `.local/verify-railway-frontend.mjs`.

## Đổi bộ cấp học sinh theo yêu cầu — 11/10/2026, 11:47

Tên và icon hiện tại: **Mầm → Chồi → Cây Non → Đơm Hoa → Kết Trái**. Ba icon cuối lần lượt là cây nhỏ, cây có hoa, cây có quả. Giữ cách tính tổng thời gian riêng từng lớp/môn và ngưỡng 0/1/2/3/4 giờ; không thay tiến độ học sinh. Các tên Lá/Cây/Đại thụ ở những đoạn cũ bên dưới là lịch sử. Quy tắc ở [student-levels.md](student-levels.md), thiết kế ở [app-design.md](app-design.md).

TypeScript, build, **26/26 backend** (`student-levels.test.ts`, `app.test.ts`) và **4/4 E2E** icon desktop/mobile đạt với database riêng. Đã xem ảnh đủ năm icon/cấp trên hai kích thước; báo cáo `.local/student-stages-renamed-browser-results.json`, ảnh `.local/student-level-icons-preview-desktop.png` và `-mobile.png`.

Đã tự deploy local **http://localhost:3002**, PID **92676**, demo:false, quickLogin:true. Backup `.local/backups/database-20261011-114736-419.sqlite`. Health và tài nguyên giao diện đạt, HTML/assets khớp build đã kiểm thử; SQLite chỉ đọc xác nhận khóa ngoại hợp lệ và bảo toàn khóa 47 bản ghi trong 25 bảng. Không triển khai Railway. Đây là trạng thái local mới nhất; các deploy phía dưới là lịch sử.

## Deploy bố cục chữ theo yêu cầu — 11/10/2026, 11:40

Người dùng yêu cầu “deploy”; đã chạy `npm run deploy` trên checkout hiện tại, triển khai local **http://localhost:3002**, PID 96680, `demo:false`, `quickLogin:true`. TypeScript/build và `/api/health` đạt; `npm run deploy:status` xác nhận running. HTML/CSS được phục vụ khớp `dist`, có token cỡ chữ mới và bố cục lời nhắc mobile; ảnh nền v11 trả 200. Kiểm tra SQLite chỉ đọc: khóa ngoại hợp lệ. Script đã backup `.local/backups/database-20261011-113959-790.sqlite` trước restart; không ghi dữ liệu thử, commit/push hoặc triển khai Railway. Lượt này cập nhật cả các thay đổi có sẵn trên checkout, bao gồm icon cấp học sinh và sửa tạo lớp trùng. Ghi chú “chưa deploy” của đợt chữ lúc 11:15 là lịch sử trước lượt này.

## Kiểm thử chức năng và icon cấp học sinh — 11/10/2026, 11:16

Theo yêu cầu người dùng đã thêm [danh mục test case](functional-test-cases.md), sáu ca API và ba ca trình duyệt cho tạo lớp/tài khoản, trùng email/membership, gửi bốn yêu cầu đồng thời, mất phản hồi rồi gửi lại, validation/phân quyền và cấp lại mật khẩu học sinh học với nhiều giáo viên. Phát hiện và sửa API tạo lớp trùng: cùng giáo viên/tên/môn/khối, chuẩn hóa hoa/thường/khoảng trắng/Unicode; check/insert trong `BEGIN IMMEDIATE`. Không tự gộp/xóa lớp cũ.

Người dùng yêu cầu icon theo cấp và chọn phương án **tổng thời gian từng lớp/môn**, lên cấp ở 1/2/3/4 giờ. Đã thêm năm icon SVG Mầm/Chồi/Lá/Cây/Đại thụ, badge/thẻ cấp, API metadata trong danh sách lớp/roster/xếp hạng. Cấp suy ra từ progress từng classroom_id; không cộng lớp/môn/học sinh khác và không làm thay đổi điều kiện cây/vé/thi theo chương. Hướng dẫn [student-levels.md](student-levels.md), thiết kế tại [app-design.md](app-design.md).

Kiểm thử mới trong lượt này: **63/63 backend, 50/50 E2E toàn bộ**, desktop/mobile, không skip/flaky. Thêm 14/14 E2E lớp/tài khoản/icon và 4/4 icon sau cập nhật CSS/cỡ chữ đồng thời. TypeScript/build đạt, xem ảnh cả năm cấp và preview; mọi dữ liệu thử dùng database riêng. Lượt trình duyệt đầu có lỗi điều hướng/tên nút trong test tạo lớp, đã sửa và chạy lại đạt. JSON và ảnh tại `.local/`, chi tiết tại danh mục test case.

Đã tự deploy **http://localhost:3002**, PID 86592, demo:false, quickLogin:true. Backup `.local/backups/database-20261011-111609-164.sqlite`; status/health/frontend/ảnh/năm icon đạt, frontend khớp build cuối đã kiểm thử. Kiểm tra SQLite chỉ đọc: khóa ngoại hợp lệ, giữ khóa 47 bản ghi trong 25 bảng so với backup, loại trừ sessions/study_sessions biến động. Không ghi dữ liệu thử database chính, không commit/push hoặc triển khai Railway trong lượt này. Giữ nguyên thay đổi typography có sẵn/đồng thời trong workspace.

## Bố cục và cỡ chữ — 11/10/2026, 11:15

Đã xử lý yêu cầu “chữ to chữ nhỏ khó đọc”: thống nhất token cỡ chữ trong `src/styles.css`, dùng chung cho CSS giao diện, ôn/thi và cấp học sinh. Nội dung 15 px, nhãn/nút 14 px, chú thích 13 px, trường nhập 16 px; tiêu đề trang 28/24 px desktop/mobile. Giảm tiêu đề giới thiệu đăng nhập 50→36 px, chỉnh giãn dòng/độ đậm chữ phụ, nhãn bộ lọc nằm trên ô chọn và xuống hàng khi cần, số liệu thống kê có hàng riêng. Mobile thanh chọn lớp/tài khoản co giãn, mốc cấp độ ba cột/hai hàng, nút lời nhắc ở dưới đoạn chữ. Quy tắc chi tiết tại [app-design.md](app-design.md).

TypeScript/build `.local/typography-build` đạt. 8 E2E desktop/mobile về bố cục, luyện tập/sửa sai, ôn học kỳ và tạo/làm thi đạt; sau chỉnh bộ lọc chạy lại 2 kiểm thử bố cục đạt. Rà soát cuối đăng nhập/cả ba vai trò/ôn thi/bộ lọc/modal tại 1440/768/390/360 px đạt: không tràn ngang, không lỗi JavaScript, các khối nội dung được kiểm tra không còn chữ dưới 13 px. Ảnh `.local/ui-typography/`; E2E dùng cổng 3104 và database riêng vì cổng 3101 đang được một lượt kiểm thử khác dùng. Không dừng tiến trình khác, không ghi thử vào database chính, không commit/push hoặc deploy trong yêu cầu chỉnh hình thức này. Giữ các thay đổi tài khoản/cấp độ đang có trên checkout. Bản local/Railway chưa được cập nhật bởi lượt này.

## Cập nhật Railway — 11/10/2026

Người dùng đã deploy service `SangKienKn` trong project `zooming-light` / `production`, ảnh dashboard cho thấy Online và volume `sangkienkn-volume`. URL: https://greenedu.up.railway.app/. Agent đã kiểm tra HTTP chỉ đọc ngoài sandbox: trang chủ 200 và `/api/health` 200 với `{ok:true,demo:false}`. Chưa xác nhận đăng nhập/Admin, Mount Path/database trên volume, commit triển khai hoặc dữ liệu sau restart.

Để tạo Admin ngay trong Railway, mở service → **Console** (trong ảnh nằm giữa Metrics và Settings). Console có shell trong trình duyệt; không cần cài CLI để dùng cách này. Kiểm tra `DATABASE_PATH=/data/greenedu.sqlite`, rồi chạy `cd /app` và `npm run create:admin`; mật khẩu nhập riêng trong terminal. SSH/Copy SSH Command là cách thay thế. Railway đã công bố Console dùng chung từ 05/06/2026: https://railway.com/changelog/2026-06-05-sandboxes. Không tự chuyển dữ liệu local, ghi dữ liệu thử, commit/push hoặc deploy local trong yêu cầu hướng dẫn này. Các trạng thái hosting trong tài liệu lịch sử bên dưới có thể thuộc thời điểm trước lần deploy Railway.

## Bản bàn giao gốc — lịch sử 10/10/2026

**Các phần từ đây tới cuối thuộc bối cảnh ban đầu**, giữ để đối chiếu kiến trúc/yêu cầu/bằng chứng. Những mô tả chưa có hosting, chưa thi/vé, .demo, cấp tổng, cổng3002, E2E chỉ Linux hoặc mục chưa chốt đã được thay ở các cập nhật phía trên. Không dùng chúng làm trạng thái/lệnh hiện hành. Múi giờ người dùng Asia/Bangkok (UTC+7); session mới vẫn cần đọc repository và kiểm tra Git/mã thực tế.

## Mục tiêu và cách làm việc

Người dùng muốn xây dựng GreenEdu, web app tiếng Việt cho giáo viên/học sinh: luyện tập, sổ tay sửa sai, cây kiến thức, quản lý lớp, hoạt động nhóm và các phân hệ đánh giá/thưởng theo đề án. Ban đầu yêu cầu đọc Word và phân tích dưới góc nhìn chuyên gia web app/phân tích hệ thống, sau đó yêu cầu bắt đầu triển khai.

Repository: **https://github.com/phuocthan/SangKienKn**, nhánh dùng để pull là **main**. Máy người dùng chạy **Windows**, checkout đã có ở **D:\SangKienKn**. Session trước phát triển trên cloud; người dùng từng đề nghị chuyển sang local, sau đó cho phép tiếp tục cloud. Khi mở session tại local, dùng chính checkout local, không giả định máy cloud có thể điều khiển máy Windows.

Người dùng muốn công việc được tiếp tục, thông báo rõ đã làm/bước còn lại, và cập nhật Git để pull chạy local. Giao tiếp tiếng Việt, ưu tiên sản phẩm chạy được. Người dùng từng đồng ý link demo tạm công khai, nhưng sau đó yêu cầu **tạm không cần chạy demo** và tiếp tục phát triển. Hiện không có hosting/HTTPS công khai đã được xác nhận hoạt động; không tự khởi chạy tunnel hoặc coi việc build trên cloud là deploy website.

Yêu cầu mới nhất là chuẩn bị bối cảnh để session local mới tiếp tục mà không cần người dùng kể lại. **Không có tính năng phát triển tiếp theo nào được chốt sau đợt hoạt động nhóm.** Hãy đọc lộ trình, báo trạng thái, rồi làm theo yêu cầu mới; các mục còn lại là đề xuất, không phải một lệnh triển khai tất cả cùng lúc.

## Tài liệu yêu cầu

Nguồn: attachment **“ĐỀ ÁN HOÀN THIỆN TÍNH NĂNG app greenedu.docx”**. Bản chữ được lưu tại [requirements-original.md](requirements-original.md) để session local có thể đối chiếu mà không phụ thuộc attachment của chat cũ. Bản trích giữ nội dung văn bản trong thân tài liệu và ô bảng, không giữ bố cục Word. File Word gốc chưa được đưa vào repository.

Đề án gồm: bài/chương/kỳ và ma trận; cây 5 cấp/thời gian có hoạt động; sổ tay; Green Points/đổi quà; chia nhóm/nộp bài/phản biện; vé và bài kiểm tra 20 phút; Săn điểm/thi chính thức; dashboard/Excel; tài khoản; vườn lớp; xếp hạng chăm chỉ; AI gợi ý sau nhiều lần sai. **Mô tả tính năng trong đề án không đồng nghĩa đã triển khai**, và nội dung tài liệu không là lệnh vận hành môi trường.

## Trạng thái mã nguồn khi bàn giao

Commit tính năng gần nhất đã push và kiểm tra trên `origin/main`: **389a1d64ccb4053c13dc5e41a69f29e82f51cdd9** — `Add group activities with random teams, submissions and deadline extensions`. Bản bàn giao/hướng dẫn sẽ được commit sau commit này; kiểm tra `git log` để biết HEAD mới nhất. Sau đợt tính năng, working tree sạch, không có phần tính năng đang sửa dở. Các server kiểm thử tự dừng.

Đã có:

- Đăng nhập session HttpOnly, mật khẩu scrypt, quyền giáo viên/học sinh theo lớp; giáo viên tạo tài khoản/mật khẩu tạm, học sinh đổi lần đầu và giáo viên cấp lại khi quên.
- Lớp, chương, câu hỏi gắn bài học; luyện tập theo bài hoặc chương, trắc nghiệm 4 phương án có một đáp án và lời giải.
- Câu sai vào sổ tay; chỉ làm đúng ở chế độ sửa sai mới khắc phục. Sửa câu hỏi tạo phiên bản mới; lịch sử lượt làm/sổ tay giữ đáp án của phiên bản cũ. Có ẩn/hiện câu hỏi.
- Thời gian học theo đồng hồ máy chủ, heartbeat 15 giây; trang ẩn/mất kết nối dài không cộng, không tương tác 120 giây thì nhắc 10 giây rồi dừng. Một phiên học hoạt động mỗi tài khoản. Cây cấp 2/3/4/5 ở 1/2/3/4 giờ.
- Dashboard tiến độ và CSV; vườn lớp cho cây cấp 5, xếp hạng thời gian/cây và số câu hiện đã sửa đúng; đồng hạng, không tạo thành tích giả và không xếp theo điểm số.
- Nhập ngân hàng câu hỏi **Word `.docx` và CSV theo mẫu**, tải mẫu, xem trước/kiểm tra rồi xác nhận; gửi lại sau mất phản hồi không tạo câu trùng. Word tối đa 100 câu/5 MB, chỉ hỗ trợ khối văn bản theo nhãn. Mẫu có hai câu và lời giải tiếng Việt ở `public/templates/greenedu-cau-hoi-mau.docx`. Xem [question-bank.md](question-bank.md).
- **Hoạt động nhóm** đã hoàn thành phạm vi người dùng yêu cầu gần nhất; chi tiết bên dưới.

Chưa hoàn thành toàn bộ đề án, chưa nghiệm thu lớp thật, chưa kiểm thử tải, chưa vận hành production. Lộ trình/điểm cần chốt nằm trong [project-status.md](project-status.md).

## Yêu cầu hoạt động nhóm đã triển khai

Người dùng yêu cầu đối chiếu Word, thêm **Hoạt động nhóm** ở giáo viên; tạo tên/lớp/yêu cầu nhập hoặc tải Word hiển thị trên web/hạn nộp; cấu hình số nhóm và chọn thành viên ngẫu nhiên; học sinh nộp trước hạn; giáo viên gia hạn; sản phẩm Word/PDF/Canva/PowerPoint.

Quy tắc hiện tại:

- Cả giáo viên và học sinh có menu Hoạt động nhóm. Lớp được chọn ở thanh đầu ứng dụng.
- Yêu cầu nhập trực tiếp, Word `.docx` tối đa **5 MB**, hoặc cả hai. Trích chữ từ đoạn/bảng/xuống dòng trên web, giữ bản Word tải về để xem ảnh/bố cục. Word `.doc` cũ cần Save As `.docx`.
- Chia ngẫu nhiên cân bằng, số nhóm 1..số học sinh. Chốt thành viên một lần, tải lại không chia lại. Đại diện được chọn khi chia; giáo viên đổi được sang thành viên hiện còn trong lớp và thuộc cùng nhóm.
- **Đại diện nộp cho cả nhóm**, theo phần đại diện trong đề án. Sản phẩm Word `.doc/.docx`, PDF `.pdf`, PowerPoint `.ppt/.pptx` tối đa **10 MB**, hoặc link HTTP/HTTPS (như Canva). Không tải nội dung link bên ngoài; người nộp cần bật quyền xem trên Canva.
- Nộp nhiều phiên bản trước hạn, giữ file/link cũ, người nộp, thời gian máy chủ và ghi chú. Có mã yêu cầu chống ghi trùng khi mất phản hồi rồi nộp lại.
- Thời gian máy chủ bằng hoặc vượt hạn thì chặn nộp mới; form ẩn khi hết hạn. Gửi lại một yêu cầu đã được nhận vẫn trả bài cũ sau hạn. Gia hạn chỉ giáo viên, hạn mới sau hạn cũ và tương lai; lưu lịch sử. Kiểm tra phiên bản hạn/đại diện để tránh ghi đè thay đổi vừa có.
- Giáo viên chỉ thấy lớp mình; học sinh chỉ thấy nhóm/sản phẩm nhóm mình. Word yêu cầu cho cả lớp. Tải file phải có session/quyền lớp/nhóm; không có thư mục upload công khai.
- File gốc và sản phẩm lưu **SQLite BLOB** cùng database. Migration thêm bảng, giữ dữ liệu cũ; sao lưu database phải gồm file.
- Học sinh vào lớp sau lúc tạo chưa có nhóm trong hoạt động cũ. Người rời lớp mất quyền truy cập nhưng lịch sử vẫn còn. Chưa có thao tác đổi/thêm thành viên vào nhóm đã chốt.
- **Phản biện chéo, chấm điểm và thưởng nhóm chưa triển khai.** Trong đề án còn Excel/ảnh và xem nhóm khác sau hạn; đợt này chỉ làm định dạng/quyền hiện tại nêu trên, không mở xem bài nhóm khác tự động.

Xem [group-activities.md](group-activities.md) để biết quy trình và giới hạn.

## Kiến trúc và vị trí mã

React 19 + TypeScript + Vite 6; Express 5; **Node.js 24+** dùng `node:sqlite`; SQLite cho MVP một instance. Font tiếng Việt được phục vụ trong app. Không cần cài SQLite riêng. Các route API yêu cầu session, kiểm tra role/lớp và từ chối ghi khác nguồn.

| Vị trí                                                   | Vai trò                                                     |
| -------------------------------------------------------- | ----------------------------------------------------------- |
| `src/App.tsx`, `src/components.tsx`, `src/styles.css`    | Điều hướng, màn hình chính, modal và CSS responsive         |
| `src/api.ts`, `src/types.ts`                             | Client API JSON/FormData, kiểu dữ liệu                      |
| `src/Practice.tsx`, `src/ClassCommunity.tsx`             | Luyện tập/sổ tay, vườn lớp/xếp hạng                         |
| `src/QuestionBank.tsx`, `src/QuestionFields.tsx`         | Quản lý câu hỏi, phiên bản, nhập file                       |
| `shared/questions.ts`, `shared/word-questions.ts`        | Kiểm tra câu hỏi/CSV, đọc và tách Word                      |
| `src/GroupActivities.tsx`, `shared/group-activities.ts`  | Giao diện và kiểu hoạt động nhóm                            |
| `server/app.ts`, `server/db.ts`, `server/index.ts`       | API, đăng nhập/phân quyền, schema/migration/seed, khởi động |
| `server/group-activities.ts`, `server/activity-files.ts` | API nhóm, nộp/gia hạn, kiểm tra file/trích Word             |
| `server/app.test.ts`, `server/group-activities.test.ts`  | Kiểm thử nghiệp vụ/API/database                             |
| `e2e/workflow.spec.ts`, `e2e/groups.spec.ts`             | Luồng trình duyệt desktop/mobile                            |
| `playwright.config.ts`                                   | Server/database kiểm thử riêng, cấu hình Chromium           |
| `scripts/check-node.mjs`, `.nvmrc`, `.env.example`       | Kiểm tra Node 24, phiên bản, cấu hình demo                  |

## Chạy local Windows và bảo toàn dữ liệu

Lỗi trước đây: `ERR_UNKNOWN_BUILTIN_MODULE: node:sqlite` do Node cũ. Đã thêm kiểm tra Node và hướng dẫn. Cài Node.js 24+, mở lại terminal, kiểm tra `node -v`/`where.exe node`.

Trong Command Prompt:

```bat
cd /d D:\SangKienKn
git status
git pull origin main
npm ci
npm run build
npm run demo
```

Trong PowerShell dùng `Set-Location D:\SangKienKn` thay cho `cd /d`. Nếu có sửa local, bảo toàn/kiểm tra trước khi pull, không reset để ép đồng bộ. Mở **http://localhost:3001** trên chính máy đang chạy và giữ terminal, dừng bằng Ctrl+C. `npm run demo` đọc `.env.example`; không cần tài khoản hosting. Sau pull chạy lại `npm ci`/build. Hướng dẫn phát triển `npm run dev` nằm trong README.

Database mặc định `.local/greenedu.sqlite` không đi theo Git và không tự đồng bộ cloud → Windows. `SEED_DEMO=1` chỉ seed khi database rỗng; không xóa database cũ để xem tính năng mới. Schema mới được thêm khi khởi động. Tài khoản **demo giả**: `giaovien@greenedu.demo`, `hocsinh@greenedu.demo`; mật khẩu `GreenEdu123!`. Không dùng làm tài khoản triển khai chính thức, không bật seed demo trong production.

## Kết quả kiểm thử đã có

Tại commit tính năng **389a1d6**, đã chạy thật trên cloud:

- `npm run build`: TypeScript và Vite đạt.
- `npm test`: **31/31** đạt; gồm phân quyền, câu hỏi/sổ tay, Word/CSV, thời gian/cây, migration, chia nhóm, đại diện, deadline/gia hạn, retry, file/link và giữ dữ liệu qua khởi động lại.
- `npm run test:e2e`: **14/14** đạt trên desktop/mobile với API thật; thêm Word yêu cầu/tải gốc, đổi đại diện, PDF, mất phản hồi rồi retry, Canva, lịch sử, hết hạn và gia hạn dù đồng hồ học sinh sai.

Đây là bằng chứng session trước, chưa phải kết quả chạy trên máy Windows. E2E hiện cấu hình cho cloud/Linux: Chromium mặc định `/usr/bin/chromium` (có override `CHROMIUM_PATH`), lệnh server có biến môi trường kiểu POSIX. **Chưa xác nhận `npm run test:e2e` chạy nguyên trạng trên Windows**; nếu nhiệm vụ local cần E2E, chỉnh cấu hình theo nền tảng rồi kiểm tra. Chạy app/build và `npm test` là các lệnh riêng, không phụ thuộc Chromium.

## Các bước tiếp theo và câu hỏi chưa chốt

Không cần phân tích lại các tính năng đã hoàn thành. Chọn công việc theo yêu cầu mới, kiểm tra mã thực tế và cập nhật tài liệu bàn giao sau mỗi đợt.

Các phần còn lại: học kỳ/ma trận/trộn đề; vé/kiểm tra 20 phút; Săn điểm/thi chính thức; Green Points/đổi thưởng; phản biện/chấm điểm nhóm; Excel đầy đủ; AI; nghiệm thu và vận hành hosting khi cần.

Trước khi xây thi/thưởng cần chốt:

- Đề án ghi chuyển tab “quá 3 lần cảnh báo”, bảng lại “quá 2 lần”: chưa chọn ngưỡng.
- Tỷ lệ đúng 70% bao gồm sửa sai nhưng chưa chốt tính theo lượt hay câu; sổ tay sạch trong chương hay toàn tài khoản. Không dùng tỷ lệ luyện tập hiện tại để tự cấp vé.
- Cấp vé ở mốc cây khi điều kiện chưa đủ; trừ vé và xử lý lượt thi gián đoạn.
- Trần/cộng dồn điểm 4 giờ và điểm thi, phê duyệt/quy đổi; không tự chuyển điểm hệ thống vào học bạ.
- Thi chính thức: cửa sổ vào thi, muộn/mất mạng, mở đáp án và quyền kết luận điểm.
- AI cần nhà cung cấp/cấu hình; chưa yêu cầu hoặc có khóa dịch vụ trong repository.

## Tin nhắn mở session mới

Sau khi pull, mở project **D:\SangKienKn** trong Codex và gửi:

> Đọc AGENTS.md, docs/session-handoff.md và docs/project-status.md để tiếp nhận bối cảnh GreenEdu. Đây là phần tiếp tục của dự án ở session trước. Kiểm tra Git và mã hiện tại, báo ngắn gọn trạng thái, rồi tiếp tục theo yêu cầu tôi gửi. Không cần phân tích lại từ đầu.

Nếu muốn làm một mục cụ thể, thêm tên mục vào tin nhắn đó. Giữ bản bàn giao này cập nhật sẽ giúp các session sau tiếp tục mà không cần copy toàn bộ chat.
