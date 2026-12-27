# Phase 01: Kiểm tra hình ảnh và kế hoạch nâng cấp

Ngày 25/12/2026, tại commit mới nhất trên `main`. Số đo lấy trên MacBook M1 Pro, Chrome, cửa sổ 1600×900. Phase này không sửa mã game.

## 1. Hiện trạng

### Kiến trúc
**Dự án không dùng React hay Next.js.** Đây là TypeScript thuần + Three.js 0.188 + Vite, có hai trang: `game/index.html` (màn hình lớn) và `game/pad.html` (tay cầm web), kèm app iOS SwiftUI. Không có router, không có component React. Kế hoạch này giữ nguyên kiến trúc đó, không đưa React vào.

| Phần | File | Ghi chú |
|---|---|---|
| Vòng lặp, phòng chờ, HUD, kết quả | `game/src/main.ts` | 246 dòng rất dài, giao diện và vòng lặp nằm chung |
| Giao diện | `game/src/main.css`, `game/src/pad/*` | DOM + CSS; không có `@media` |
| Luật chơi, vật lý, máy lái | `game/src/sim/*` | Tách hẳn khỏi phần vẽ. **Không đụng tới** |
| Dựng cảnh | `render/world.ts`, `terrain.ts`, `places.ts` | 5 đường đua + sân rơm |
| Nhân vật, xe | `render/animals.ts`, `mesher.ts` | 12 con giáp, 16 xe |
| Đồng bộ, camera, hạt | `render/view.ts` | Một camera cho mỗi người |
| Hậu kỳ, lông, lá, nước | `render/soft.ts` | HDR, khử răng cưa 4x, bloom |
| Bục chọn nhân vật | `render/stage.ts` | |
| Âm thanh | `audio.ts` | Tổng hợp tại chỗ, không có file thu |
| Mạng | `net.ts`, `proto.ts`, `server/index.mjs` | WebSocket hoặc WebRTC |

**Không có mô hình hay texture tải từ ngoài.** Mọi thứ dựng bằng code từ khối cầu, hộp, trụ. Ưu điểm: nhẹ (JS nén còn khoảng 290 KB), không vướng bản quyền. Nhược điểm: đây là trần chất lượng lớn nhất hiện nay.

### Số đo

| Đường đua | Dựng cảnh | Tới khung hình đầu | Lệnh vẽ, 1 khung nhìn | Tam giác, 1 khung nhìn |
|---|---|---|---|---|
| Sài Gòn | 101 ms | 229 ms | 206 | 0,59 triệu |
| Bến Thành | 82 ms | 171 ms | 204 | 1,93 triệu |
| Hội An | 144 ms | 324 ms | 176 | 1,34 triệu |
| Miền Tây | 149 ms | 234 ms | 154 | 1,35 triệu |
| Tây Bắc | 301 ms | 425 ms | 158 | 0,66 triệu |

- 4 người chơi: Sài Gòn, Bến Thành, Hội An 60 FPS; Miền Tây 58; **Tây Bắc 55**. Bến Thành vẽ 5,9 triệu tam giác mỗi khung hình. Máy yếu hơn M1 Pro chưa được đo.
- Một xe có thú lông xù (đo với Chuột) tốn **216.000 tam giác**, vì lông vẽ thành 9 lớp chồng nhau và không giảm chi tiết khi ở xa.
- Lông chiếm khoảng 37–42% tam giác ở Bến Thành và Miền Tây. Bỏ lông thì thời gian vẽ cảnh giảm khoảng 30% (4,1 xuống 2,8 ms; 4,3 xuống 3,1 ms). Phép đo ở Sài Gòn bị nhiễu nên không dùng. Đây là thời gian vẽ một khung nhìn, chưa tính hậu kỳ.

## 2. Điểm yếu hình ảnh

Xếp theo mức ảnh hưởng tới cảm giác "cao cấp".

### Nặng
1. **Xe và nhân vật không hòa vào ánh sáng.** Chúng không đổ bóng và cũng không nhận bóng: trong `makeKart` không mesh nào bật `castShadow`/`receiveShadow`, chỉ có một đốm tối mờ dưới gầm. Xe chạy dưới mái chợ hay trong hầm vẫn được nắng chiếu.
2. **Bóng đổ bị đóng băng.** `shadowMap.autoUpdate = false`, chỉ tính một lần khi dựng cảnh. Vì vậy tàu metro chạy còn bóng thì đứng yên.
3. **Chất liệu gần như một loại.** Hầu hết đồ vật dùng chung `matte` (độ nhám 0,72, chỉ có màu đỉnh). Gỗ, ngói, vải, bê tông, kim loại nhìn như cùng một thứ nhựa.
4. **Nhà cửa là hộp cạnh sắc.** `tubeHouse`, `tower`, `stall` và nhà Hội An dùng `m.box`, không bo cạnh, cửa sổ là miếng dán phẳng. Trong khi nhân vật bo tròn, hai phong cách lệch nhau.
5. **Không có bóng tiếp xúc.** Chỗ nhà chạm đất, dưới mái hiên, giữa các sạp hàng đều sáng đều, nên cảnh trông như đồ vật đặt rời.

### Vừa
6. **Biển hiệu trống.** Biển nhà ống là thanh trắng không chữ, lặp lại suốt đường Sài Gòn; chỉ có 6 mẫu nhà.
7. **Cháy sáng cục bộ.** Lề đường và mái hiên có vệt trắng lóa. Lửa tăng tốc che mất xe phía trước, thấy rõ ở màn hình chờ và ô 4 người.
8. **Mặt đất ngoài đường đơn điệu.** Một texture đốm nhiễu lặp 70 lần, thiếu vật nhỏ sát lề ở tầm mắt.
9. **Camera một kiểu.** Bám đuôi cố định, chỉ có quay quanh lúc xuất phát. Không nghiêng khi vào cua, không có góc riêng khi về đích.
10. **Không chỉnh màu riêng cho từng vùng.** Mỗi nơi có màu trời và nắng riêng nhưng dùng chung một kiểu xử lý màu cuối.
11. **Nhân vật ít biểu cảm.** Có chớp mắt và lắc đầu; khi trúng đòn, vượt xe hay thắng thì mặt không đổi. Tay không cầm vô lăng theo góc lái.

### Giao diện
12. **Font không đi kèm game.** CSS gọi "Baloo 2" nhưng không có file font. Máy Mac rơi về Arial Rounded; Windows hay TV sẽ ra font khác hẳn.
13. **Biểu tượng vật phẩm là emoji** (🥤🥥🟤👒🦆🥁), khác với phong cách 3D và đổi hình theo từng hệ máy. "Vũng Bùn" chỉ là chấm nâu.
14. **HUD là chữ rời trên cảnh.** Vòng đua, thứ hạng, tốc độ không có khung chung. Bản đồ nhỏ đè lên cảnh nên có lúc khó đọc. Ô vật phẩm trống vẫn chiếm chỗ.
15. **Tạm dừng và kết quả giống bảng web.** Người thắng chỉ có một dòng chữ, chưa có bục trao giải. Màn hình tải là chữ trên nền tối.
16. **Chuyển màn bị cắt ngang**, không có hiệu ứng nối giữa phòng chờ, cuộc đua và kết quả.
17. **Lỗi nhỏ:** `@keyframes pop` khai báo hai lần trong `main.css`, cái sau đè cái trước, nên chữ "SẴN SÀNG!" lệch sang trái lúc hiện ra.

### Phần đang tốt, nên giữ
Mặt và mắt nhân vật, lông mềm, bục trống đồng, bầu không khí Hội An lúc hoàng hôn, ruộng bậc thang và mây Tây Bắc, màn chọn đường có xem trước, luồng HDR + bloom, sương mù riêng từng người chơi.

## 3. Định hướng mỹ thuật mới

**"Đồ chơi thủ công Việt Nam, quay như phim hoạt hình."** Mọi thứ như món đồ chơi làm tay: cạnh bo tròn, gỗ sơn, vải nỉ, gốm men, đặt trong ánh nắng thật.

| Nguyên tắc | Cụ thể |
|---|---|
| Hình khối | Cạnh nhìn thấy gần đều bo; nhà cửa hơi mập và hơi nghiêng, không thẳng tắp |
| Chất liệu | 6 nhóm: sơn bóng, gỗ, vải, gốm/ngói, kim loại, đất đá. Mỗi nhóm có độ bóng và vân riêng |
| Ánh sáng | Nắng ấm, bóng ngả xanh/tím, có bóng tiếp xúc ở mọi chân vật thể |
| Màu | Mỗi đường 1 màu chủ, 2 màu phụ, 1 màu nhấn. Màu rực nhất dành cho xe, vật phẩm và lối đi |
| Bố cục | Mỗi đường 4–5 "khung hình đáng nhớ", đặt sau khúc cua để lộ ra dần |
| Giao diện | Bảng sơn mài: nền sẫm, viền vàng, góc bo, chữ to; một bộ biểu tượng dựng từ chính mô hình 3D trong game |

| Đường | Màu chủ | Phụ | Nhấn |
|---|---|---|---|
| Sài Gòn | xanh trời | kem, ngọc | đỏ cờ |
| Bến Thành | vàng nghệ | nâu gỗ, xanh rêu | đỏ ớt |
| Hội An | cam hoàng hôn | tím, vàng tường | đèn lồng nhiều màu |
| Miền Tây | vàng lúa | xanh lá, nâu đất | tím bà ba |
| Tây Bắc | xanh lục | trắng mây, vàng ruộng | hồng hoa đào |

## 4. Lộ trình

Bảy phần đúng như yêu cầu, nhưng **nên làm theo thứ tự khác**: 7a → 3 → 2 → 1 → 4 → 5 → 6 → 7b. Lý do: bản 4 người đã ở 55–60 FPS nên phải lấy lại sức máy trước; ánh sáng và chất liệu quyết định cách nhìn mọi mô hình nên phải làm trước khi sửa mô hình.

### 1. Môi trường 3D
- **Sửa:** `render/places.ts`, `world.ts` (`ground`, `roadTex`, `gate`), `mesher.ts`, `terrain.ts` (chỉ phần ngoài lề đường).
- **Tạo:** `render/kit/` gồm `house.ts`, `stall.ts`, `props.ts`, `signs.ts`; `places.ts` tách theo từng đường.
- **Cách làm:** hộp bo cạnh ít tam giác thay `m.box` ở tầm gần; cửa sổ lõm thật; một tấm atlas biển hiệu có chữ Việt (tên tiệm tự đặt); 10–12 mẫu nhà ghép từ các mảnh; vật nhỏ sát lề (chậu cây, thùng xốp, ghế nhựa, dây điện).
- **Được gì:** hết cảm giác hộp ghép, phố có đời sống, mỗi đoạn đường nhận ra được.
- **Rủi ro:** tăng tam giác; vật mới lấn đường hoặc che tầm nhìn. Phải giữ khoảng cách `track.limit` và chụp lại ảnh thẻ chọn đường.

### 2. Nhân vật và đồ vật
- **Sửa:** `render/animals.ts`, `mesher.ts`, hộp quà/vật phẩm trong `view.ts`, `stage.ts`.
- **Tạo:** `render/face.ts` (biểu cảm), tách `animals.ts` thành `heads.ts`, `bodies.ts`, `karts.ts`.
- **Cách làm:** tay bám vô lăng và xoay theo góc lái; 5 biểu cảm (thường, vui, đau, tập trung, thắng) bằng cách đổi mắt, mày, miệng; thêm chi tiết xe (vành, giảm xóc, đèn, tem); làm lại hộp quà và 6 vật phẩm.
- **Được gì:** nhân vật có cảm xúc, xe nhìn gần vẫn đẹp.
- **Rủi ro:** 12 thú × 16 xe = 192 cặp, tay dễ xuyên vô lăng; cần tấm ảnh tổng hợp để soi hết. Phải chụp lại ảnh cho cả web và iOS.

### 3. Chất liệu và ánh sáng
- **Sửa:** `render/mesher.ts` (`matte`, `paint`), `world.ts` (nắng, bóng, `LOOKS`), `soft.ts` (`rim`), `animals.ts`.
- **Tạo:** `render/materials.ts`, `render/shadows.ts`.
- **Cách làm:**
  - Bật `receiveShadow` cho xe: rẻ vì bản đồ bóng đã có sẵn, và sửa được lỗi xe sáng trong hầm và trong chợ.
  - Bóng thật cho xe: vẽ dáng xe từ hướng nắng vào một tấm nhỏ rồi chiếu xuống đường, thay đốm tối. Tránh tính lại cả bản đồ bóng 4096 mỗi khung hình.
  - Tàu metro: tắt bóng đóng băng, dùng cùng cơ chế bóng nhỏ.
  - Bóng tiếp xúc: tính sẵn vào màu đỉnh lúc dựng khối, không tốn thêm khi chạy.
  - Mỗi đỉnh mang mã chất liệu; một shader chung đổi độ bóng và vân theo mã, nên không tăng số lệnh vẽ.
- **Được gì:** đây là phần đổi khác nhiều nhất trên mỗi công bỏ ra.
- **Rủi ro:** shader tự viết dễ hỏng khi nâng Three.js; dựng cảnh lâu hơn. Tây Bắc đang lâu nhất.

### 4. Camera và hiệu ứng
- **Sửa:** `render/view.ts` (`camera`, `Particles`), `soft.ts` (`Post`), `main.ts` (chỗ gọi).
- **Tạo:** `render/director.ts` (góc mở màn, về đích, trao giải), bước chỉnh màu trong `soft.ts`.
- **Cách làm:** nghiêng nhẹ khi vào cua; lượn giới thiệu đường trước khi đếm ngược; góc riêng khi về đích; vệt gió khi tăng tốc; giảm và làm trong lửa tăng tốc; bụi, lá, đom đóm theo vùng; bảng màu riêng cho từng đường; hạ ngưỡng cháy sáng ở lề đường.
- **Rủi ro:** nghiêng quá dễ chóng mặt, nhất là trẻ em, nên phải nhẹ và có nút tắt. Đoạn mở màn phải bỏ qua được. Camera ảnh hưởng cảm giác lái nên cần bạn chơi thử rồi mới chốt.

### 5. Giao diện
- **Sửa:** `main.ts` (`lobby`, `setup`, `makeHuds`, `updateHud`, `results`, `setPause`), `main.css`, `pad/*`, `ios/Sources/*.swift` cho đồng bộ.
- **Tạo:** `game/src/ui/` gồm `lobby.ts`, `setup.ts`, `hud.ts`, `results.ts`, `theme.css`; `game/public/fonts/`, `game/public/items/`.
- **Cách làm:** đóng gói font Baloo 2 (giấy phép OFL, có tiếng Việt); chụp vật phẩm 3D làm biểu tượng thay emoji; HUD có khung, bản đồ có nền; bục trao giải 3D cho ba người đứng đầu; màn tải dùng ảnh đường đua; hiệu ứng nối giữa các màn; sửa lỗi `pop`.
- **Rủi ro:** tách `main.ts` dễ làm hỏng luồng nhiều người chơi, nên tách trước, chạy lại toàn bộ bài thử, rồi mới đổi hình. Biểu tượng gửi sang điện thoại hiện là ký tự emoji; đổi sang mã vật phẩm thì **app iOS bản cũ phải cài lại**.

### 6. Chuyển động và tương tác
- **Sửa:** `render/view.ts` (`update`, `event`), `stage.ts`, `main.css`.
- **Tạo:** `render/motion.ts` (lò xo, nén/giãn).
- **Cách làm:** thân xe lún khi phanh và tiếp đất; tai, đuôi, khăn đung đưa theo quán tính; nhân vật ăn mừng hoặc hụt hẫng; hộp quà vỡ thành mảnh; cây và cờ lay khi xe lướt qua; nút bấm có phản hồi.
- **Rủi ro:** chỉ được đổi hình, không đổi vị trí va chạm. Nếu hình lệch xa vị trí thật thì người chơi thấy va chạm sai.

### 7. Hiệu năng
- **Sửa:** `soft.ts` (`SHELLS`, `furry`), `view.ts`, `world.ts` (`inst`, `grass`), `main.ts` (`size`, chỉnh tự động).
- **Tạo:** `render/quality.ts` (Thấp/Vừa/Cao, tự chọn), `tools/bench.mjs`.
- **7a, làm đầu tiên:** lông 9 lớp khi gần, 4 khi vừa, 0 khi xa hoặc khi chia 4 ô; khối cầu ít mặt cho chi tiết nhỏ; bài đo cố định cho 5 đường × 1/2/4 người.
- **7b, làm cuối:** dựng cảnh theo từng phần để không khựng; giảm cỏ theo mức chất lượng; đo lại toàn bộ.
- **Mục tiêu:** 4 người giữ 60 FPS trên máy của bạn sau mỗi phase. Phase nào làm tụt dưới 55 thì phải sửa xong mới đi tiếp.
- **Rủi ro:** thấy lông đổi mức khi xe lại gần; cần chuyển mờ dần.

## 5. Quy tắc chung cho mọi phase
- Không sửa `game/src/sim/`. Bài thử luật chơi phải đạt nguyên trạng.
- Không thêm thư viện. Mọi thứ cần dùng đã có trong Three.js.
- Mỗi phase là một nhánh riêng, có ảnh trước/sau cùng góc, số đo FPS, rồi bạn duyệt mới đưa lên bản online.

## 6. Cần duyệt
1. **Nguồn mô hình.** Đề xuất: tiếp tục dựng bằng code và nâng bộ công cụ. Kết quả sẽ đẹp và đồng nhất hơn rõ rệt, nhưng khó ngang mô hình do họa sĩ 3D làm. Nếu muốn mức đó cho nhân vật thì cần mô hình `.glb` do họa sĩ dựng hoặc mua; game nạp được mà không cần thêm thư viện.
2. **Thứ tự** 7a → 3 → 2 → 1 → 4 → 5 → 6 → 7b.
3. **Máy chạy game.** Các mức trên tính theo M1 Pro. Nếu nhà dùng máy yếu hơn thì mục tiêu phải khác.
4. **App iOS** có đổi giao diện theo ở phần 5 hay chỉ làm web.

## 7. Đã làm: phần 7a và 3 (25/12/2026)

Thời gian vẽ một khung hình, 4 người, 1920×1080, M1 Pro, đo bằng `node tools/bench.mjs`:

| Đường | Trước | Sau |
|---|---|---|
| Sài Gòn | 9,1 ms | 4,2 ms |
| Bến Thành | 13,9 ms | 6,7 ms |
| Hội An | 12,0 ms | 4,9 ms |
| Miền Tây | 12,2 ms | 7,0 ms |
| Tây Bắc | 10,7 ms | 5,3 ms |

- Lông 9/6/3/0 lớp theo cỡ trên màn hình, bỏ phần không có lông; khối cầu nhỏ ít mặt hơn.
- Khử răng cưa chỉ còn ở tấm vẽ cảnh; màu HDR dùng định dạng gọn bằng nửa. Máy đuối thì giảm khử răng cưa trước, rồi mới giảm độ nét.
- `render/materials.ts`: 10 chất liệu trong một shader, bóng thật cho xe, xe nhận bóng của cảnh.
- Bóng tiếp xúc giữa các khối và dưới chân nhà, cây, sạp. Tây Bắc chưa có vì đất dốc.
- Hết lóa trắng ở lề đường; metro không còn để lại bóng đứng yên; lửa mờ dần khi sát camera.

## 8. Đã làm: các phần còn lại và Phase 02 (25/12/2026)

| Đường, 4 người | Ban đầu | Sau 7a+3 | Hiện tại |
|---|---|---|---|
| Sài Gòn | 9,1 ms | 4,2 ms | 5,0 ms |
| Bến Thành | 13,9 ms | 6,7 ms | 7,3 ms |
| Hội An | 12,0 ms | 4,9 ms | 5,1 ms |
| Miền Tây | 12,2 ms | 7,0 ms | 7,6 ms |
| Tây Bắc | 10,7 ms | 5,3 ms | 5,7 ms |

- **Nhân vật:** 5 nét mặt, tay cầm lái, đuôi đung đưa, bánh xe và biển số riêng.
- **Cảnh quan (Phase 02):** cây chuối, tre, dừa nước, bụi, đá, hoa dại; nhà phố nhiều kiểu có biển hiệu; ruộng chín, non và ngập nước; mây, nước và mặt đường vẽ lại; bụi, lá, đom đóm bay; bảng màu riêng cho từng vùng.
- **Camera:** phim giới thiệu đường (bỏ qua được), nghiêng khi vào cua (tắt được), quay ra trước mặt khi về đích.
- **Giao diện:** font Baloo 2, hình vật phẩm 3D thay emoji, bục trao giải 3D, màn tải bằng ảnh đường đua. Mã giao diện vẫn nằm trong `main.ts`, chưa tách thư mục `ui/`.
- **Tối ưu:** vật ở xa không vẽ. Chưa làm: mức chất lượng Thấp/Vừa/Cao tự chọn và dựng cảnh theo từng phần.
- **App iOS:** giữ nguyên giao diện, chỉ cập nhật ảnh nhân vật, xe và đường đua.
- **Chưa thử:** iPhone thật, máy M1 thường, chưa nghe thử âm thanh thật.

## 9. Đã làm: Phase 03, nhân vật và đồ vật (25/12/2026)

- **Mô hình:** dự án không có tệp GLB, bộ xương hay đoạn chuyển động nào. Nhân vật vẫn dựng bằng code, nay có khớp thật: tai, hai tay, hai chân, đầu, thân, đuôi, khăn (`render/gear.ts`). Tay tự với tới vô lăng hoặc ghi đông.
- **Tạo hình:** 12 dáng người khác nhau, trang phục riêng, hoa văn sau gáy vì khi chơi chỉ thấy lưng. Miệng đổi theo cảm xúc; thêm nét ngạc nhiên và chớp mắt.
- **Chuyển động** (`render/actor.ts`): các lớp động tác trộn theo trọng số, lò xo cho phần theo đà. Lái, drift, tăng tốc, bay, tiếp đất, trúng đòn, ngoái nhìn, ném, thả bẫy, nhận đồ, thắng, thua, đứng chờ, chạy, nhảy.
- **Đồ vật:** hộp quà và bông lúa có quầng sáng, lấp lánh, nảy ra khi xuất hiện; món vừa nhận hiện trên đầu; sao quay khi choáng; vịt lạch bạch; dừa kéo bụi; nón lá vỡ thành mảnh.
- **Số đo 4 người:** Sài Gòn 5,7, Bến Thành 7,8, Hội An 5,8, Miền Tây 8,5, Tây Bắc 6,4 ms. Miền Tây vượt mục tiêu 8 ms một chút.
- **Muốn lên mức cao hơn:** cần mô hình `.glb` có xương do họa sĩ dựng (một thân chung, 12 đầu, khoảng 15 nghìn tam giác mỗi con). Three.js đã có sẵn bộ nạp.

## 10. Đã làm: Phase 04, giao diện (25/12/2026)

- **Kiến trúc:** giao diện màn hình lớn chuyển sang React trong `game/src/ui/`. `main.ts` chỉ còn trận đấu, mạng và khung hình 3D; hai bên nói chuyện qua `ui/store.ts` (`ui.set` đẩy trạng thái, `act` gọi lệnh). Số liệu HUD mỗi khung hình đi thẳng tới phần tử qua `ui/hud/bus.ts`, không dựng lại React. `ui/store.ts` có `holes`: các ô giao diện mà cảnh 3D phải vẽ vào.
- **Hệ thiết kế** (`ui/css/`): bảng giấy bồi màu kem, bóng mềm nhiều lớp, nền tím đêm, nút vàng nổi khối; mào gà làm dấu hiệu riêng; biểu tượng tự vẽ. Mọi cỡ theo rem co theo màn hình.
- **Màn mới:** màn chính, vào chơi, cài đặt, thắng (sao, kỷ lục, pháo giấy), thua (động viên kèm mẹo). Thêm "Đua tiếp giải" và lưu sao, kỷ lục từng đường.
- **Cài đặt:** âm lượng nhạc và hiệu ứng, 4 mức hình, toàn màn hình, nghiêng khung hình, đổi phím, tự giữ ga, cỡ chữ, ít chuyển động, tương phản cao.
- **Chơi trên điện thoại, máy tính bảng:** có cần lái và nút chạm ngay trên màn hình.
- **Số đo 4 người:** Sài Gòn 5,6, Bến Thành 7,4, Hội An 5,6, Miền Tây 8,0, Tây Bắc 6,3 ms.

## 11. Đã làm: Phase 05, cảm giác chơi (25/12/2026)

- **Nguyên tắc:** `game/src/sim/` không đổi. `render/feel.ts` chỉ đọc trận đấu, so mỗi xe với khung hình trước rồi phát tín hiệu (nhún, bay, chạm, tiếp đất, lên hạng, tụt hạng, trượt, xuất phát). Hình, tiếng và HUD cùng nghe một tín hiệu nên luôn khớp nhau.
- **Camera:** lò xo cho cú đẩy, nhún và phóng gần; rung bằng sóng mượt, va nhẹ thì rung rất ít. Màn chính có 4 góc máy lần lượt. Bật "ít chuyển động" thì tắt hết các cú đẩy camera.
- **Hạt:** tối đa 820 hạt dùng chung; lúc về đích có 239–335 hạt. Vòng sáng, hạt bay về xe khi nhận đồ, bụi tiếp đất, tia lửa khi chạm tường, bùn, pháo giấy và pháo hoa khi thắng.
- **Giao diện:** thông báo ngắn xếp hàng, không đè lên chữ lớn; điểm đếm tăng dần, sao hiện từng cái, màn tải có mẹo và thú nhún nhảy.
- **Âm thanh:** tiếng lốp rít khi drift, va, tiếp đất, nhận đồ, thắng, thua, kỷ lục, nút bấm. Tất cả theo hai thanh âm lượng và nút tắt tiếng.
- **Số đo 4 người, chạy xen kẽ với bản Phase 04 trên cùng máy (6 lượt):** Miền Tây 8,6 so với 8,2 ms; Tây Bắc 6,3 so với 6,1 ms. Máy đang chạy nhiều việc khác thì số đo có thể gần gấp đôi, nên luôn đo xen kẽ hai bản khi so sánh.
- **Chưa thử:** iPhone thật, máy M1 thường, chưa nghe thử âm thanh thật.

## 12. Đã làm: Phase 06, tối ưu và kiểm tra (25/12/2026)

- **Nơi tốn thật sự:** hộp quà 8 nghìn tam giác vẽ đủ mọi hộp cho từng ô màn hình; vật gộp dài cả bản đồ không bao giờ được cắt bỏ; vật ở xa vẫn vẽ đủ chi tiết. React không vẽ lại lần nào trong 12 giây đua nên không cần sửa.
- **`render/lod.ts`:** bản nhẹ cho vật ở xa, dùng chung đỉnh với bản gốc, chỉ thêm bảng chỉ số; vật dài chia ô. So ảnh cùng góc, độ giống từ 0,983 đến 1,000, thấp nhất là hộp quà bị ép dùng bản nhẹ ở sát mặt.
- **Số đo 4 người, xen kẽ với bản Phase 05:** Sài Gòn 5,1 còn 4,9; Bến Thành 6,9 còn 6,0; Hội An 5,2 còn 4,9; Miền Tây 7,5 còn 6,9; Tây Bắc 5,7 còn 5,5 ms. Tam giác giảm 22–31%. Miền Tây theo mức hình: Nhẹ 4,5, Vừa 6,2, Đẹp nhất 11,2 ms.
- **Đổi đường:** trước làm khựng 180–370 ms, nay dưới 1 ms, cảnh dựng sau một nhịp. Tạm dừng thì ngừng vẽ.
- **Ảnh:** đổi sang WebP, 2,5 MB còn 0,5 MB. App iPhone vẫn dùng ảnh PNG riêng.
- **Độ bền:** mất card đồ họa thì tự dừng rồi dựng lại đúng trận đang chạy; không có WebGL 2 thì có lời báo; có màn chờ khi mở trang.
- **Điện thoại:** mức Tự động khởi đầu nhẹ hơn. Máy yếu thì giảm khử răng cưa, vật ở xa, rồi mới giảm độ nét. Sửa bố cục khi còn thanh địa chỉ Safari.
- **Công cụ mới:** `tools/profile.mjs` (soi chỗ tốn), `tools/robust.mjs` (độ bền), `tools/sound.mjs` (đo tín hiệu âm thanh).

## 13. Đã làm: duyệt hình lần cuối (25/12/2026)

- **Ảnh trước và sau:** `docs/hinh/truoc-sau-ui.jpg`, `docs/hinh/truoc-sau-world.jpg` (trái là trước, phải là sau).
- **Đã sửa:** màn chính luôn thấy mặt tay đua và không còn bị kéo ngang; lửa ống xả có hình khối (`render/flame.ts`); bóng xe mềm; đèn lồng lụa Hội An; trời Miền Tây xanh; sương Tây Bắc có chiều sâu; tranh tường trong hầm Sài Gòn; bục thắng có mặt trống đồng; màn thua có cảnh riêng; HUD, bản đồ nhỏ và nút tạm dừng rõ hơn.
- **Bẫy cần nhớ:** `setViewOffset` của Three.js đổi `camera.aspect`. Gọi xong phải gán lại `aspect`. `tools/aspect.mjs` kiểm tỉ lệ hình ở mọi màn.

## 14. Đã làm: 8 bản đồ tỉnh thành (25/12/2026)

- **Ảnh:** `docs/hinh/ban-do-moi.jpg`. **Cấu trúc:** mỗi bản đồ tự chứa mọi thứ (màu trời, địa hình, nhạc, địa danh) theo kiểu `MapArt` trong `render/maps/index.ts`. Đồ dùng chung ở `render/maps/kit.ts`. `tayninh` mượn hàm của `dalat`, `ninhthuan` của `vungtau`, `halong` của `phuquoc`.
- **Giải đấu:** hai giải khai báo ở `CUPS` trong `sim/track.ts`: Năm Vùng (5 chặng cũ) và Tỉnh Thành (8 bản đồ mới). Mỗi giải lưu riêng lượt đang dở (`progress.saves`); bản lưu cũ tự chuyển thành Giải Năm Vùng.
- **Số đo 4 người, M1 Pro (ms):** Đà Lạt 7,1, Vũng Tàu 5,2, Phú Quốc 5,7, Cần Thơ 6,0, Hạ Long 5,4, Tây Ninh 6,0, Ninh Thuận 5,8, Hà Nội 6,4.
- **Phỏng theo, chưa đối chiếu được ảnh thật:** tượng đài Quảng trường 16 Tháng 4, cổng Mộc Bài, cổng Nghinh Phong, cổng Vườn quốc gia Phú Quốc, cảng Tuần Châu, màu Dinh Bảo Đại.
- **Khác thật có chủ ý:** dây cầu Bãi Cháy tỏa ra hai mép để không chắn đường chạy; khoảng cách địa lý được nén lại; khe hở Cầu Hôn và Tháp Rùa phóng to cho dễ thấy.


## 15. Đã làm: 10 bản đồ cảnh đẹp và tay cầm mới (27/12/2026)

- **Bản đồ:** `docs/hinh/ban-do-canh-dep.jpg`. Cao Bằng, Lạng Sơn, Yên Bái, Thanh Hóa, Kon Tum, Gia Lai, Phú Yên, Đắk Nông, Bình Thuận, Đồng Nai, gom thành Giải Cảnh Đẹp (`canh`, 10 chặng). `langson` và `yenbai` mượn hàm của `caobang`, `dongnai` của `daknong`.
- **Số đo 4 người, M1 Pro (ms):** Cao Bằng 6,6, Lạng Sơn 6,8, Yên Bái 7,2, Thanh Hóa 5,3, Kon Tum 5,9, Gia Lai 5,8, Phú Yên 5,5, Đắk Nông 5,7, Bình Thuận 5,8, Đồng Nai 7,9 (nặng nhất, sát mức 8). Dựng cảnh 427–559 ms.
- **Phỏng theo, chưa đối chiếu được ảnh thật:** tượng đài Chi Lăng, thành nhà Mạc, cổng chợ Kỳ Lừa, dáng đồi Móng Ngựa.
- **Tay cầm:** `docs/hinh/tay-cam-moi.jpg`. Cần lái đứng yên; nút DRIFT thành NITRO khi ống đầy; nút ĐỒ có hiệu ứng sẵn sàng; thẻ giữa có nhân vật, xe, hạng, vòng. Bỏ nút phanh và hai nút trên. Nút vẽ ở `pad/keys.ts` và `pad/keys.css`, dùng chung cho điện thoại (`pad.ts`) và nút chạm khi chơi một mình (`Touch.tsx`); bản iOS vẽ lại trong `Pad.swift`.
- **Luật nút lớn:** việc của nút chốt lúc đặt ngón xuống. Đang giữ drift mà ống đầy thì vẫn là drift; nhấc ra bấm lại mới xả. Ống đầy thì phải xả rồi mới drift tiếp được.
- **Không còn nút lùi:** người chơi kẹt hơn 2,5 giây thì được đặt lại giữa đường như máy (`sim/race.ts`).
