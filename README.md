# Đua Xe Gà 🐔

Game đua xe thú chơi chung trên một màn hình lớn, dùng iPhone làm tay cầm. Chạy trong mạng Wi-Fi nhà, tối đa 4 người.

## Chơi online
Mở **https://duaxega.lol/** trên máy tính nối TV, quét mã QR bằng Camera iPhone. Điện thoại nối thẳng với màn hình bằng WebRTC, máy chủ công cộng của PeerJS chỉ giúp hai bên tìm thấy nhau. Nên dùng chung Wi-Fi. Khi không nối thẳng được (điện thoại dùng 4G, Wi-Fi chặn), tín hiệu đi qua trạm dự phòng trong `tram/` chạy trên Cloudflare Workers gói miễn phí; quá hạn mức trong ngày thì trạm nghỉ tới hôm sau. Đưa trạm lên: `npx wrangler@4 deploy -c tram/wrangler.jsonc` (cần Node 22 hoặc 24). Thử: `node tools/tram.mjs https://duaxega.lol/`.

Giới thiệu game: **https://duaxega.lol/gioi-thieu/**. Gặp lỗi hoặc muốn góp ý: **https://duaxega.lol/ho-tro/**.

## Chơi trong mạng nhà (không cần internet)
1. `./run.sh`: trình duyệt tự mở, nhấn **F** để toàn màn hình. Nối máy với TV nếu muốn.
2. Trên iPhone cùng Wi-Fi, quét mã QR:
   - bằng **Camera** thì tay cầm mở ngay trong Safari, không cần cài gì;
   - bằng **app Đua Xe Gà** thì có thêm rung và nghiêng máy để lái.
3. Mỗi người chọn **tay đua** (12 con giáp), rồi chọn **xe** (16 chiếc, có cả mô tô) trong ô màn hình của mình. Mọi người sẵn sàng thì P1 chọn đường đua và bấm **Bắt đầu**.

Tay cầm điện thoại: cần lái đứng yên bên trái, thẻ nhân vật, xe và hạng ở giữa, hai nút theo cung ngón cái bên phải. **ĐỒ** sáng lên khi có món để dùng; **DRIFT** có vòng Nitro quanh nút, đầy thì bốc lửa thành **NITRO**, bấm là phóng. Không có nút ga hay phanh, xe tự chạy.

Bàn phím: **K** thêm người chơi, xe tự chạy, **←/→** hoặc **A/D** lái, **↓/S** phanh, **Space** drift, **↑/W** xả Nitro khi ống đầy, **Shift** dùng đồ, **Q** nhìn sau, **P** tạm dừng, **M** tắt tiếng. Đổi phím trong **Cài đặt**, mục Điều khiển.

Mở trang trên máy tính bảng hoặc điện thoại thì có nút chạm để lái ngay trên màn hình.

Về nhất được 3 sao, nhì 2, ba 1; sao, kỷ lục và giải đấu đang dở lưu trên máy. Có hai giải: Năm Vùng (5 chặng) và Tỉnh Thành (8 chặng), mỗi giải giữ riêng một lượt đang dở.

## Mẹo
- Giữ DRIFT khi đang rẽ. Tia lửa đổi xanh → cam → hồng, nhả ra để vọt.
- Bấm DRIFT ngay trước chữ CHẠY! để xuất phát nhanh.
- Bám sát sau xe khác để núp gió.

## Cài app lên iPhone
`cd ios && DEVELOPMENT_TEAM=<mã team> xcodegen generate && open DuaXeGa.xcodeproj`, cắm iPhone, chọn máy rồi bấm Run. App dùng với bản chạy trong mạng nhà; quét mã của bản online thì app mở Safari. Lần đầu cho phép Camera và Mạng nội bộ.

## Lập trình
| Thư mục | Nội dung |
|---|---|
| `game/src/sim` | Luật đua, vật lý, bot. Không phụ thuộc đồ hoạ |
| `game/src/render` | Three.js: thú, thế giới, hiệu ứng |
| `game/src/ui` | Giao diện React: màn hình, HUD, hệ thiết kế (`css/`) |
| `game/src/pad` | Tay cầm web |
| `game/gioi-thieu`, `game/ho-tro`, `game/src/trang` | Trang giới thiệu và trang báo lỗi. Danh sách tay đua, đường đua, món đồ tự lấy từ `sim` lúc build. Phim và ảnh trong `game/public/gioithieu` quay từ game bằng `node tools/trang.mjs quay` (cần ffmpeg, cwebp); thêm bản đồ mới thì chạy `node tools/trang.mjs quay duong:<đường>`. Muốn có nút báo lỗi qua email thì thêm `VITE_MAIL=<địa chỉ>` vào `game/.env.pages` |
| `server` | Phục vụ web và chuyển tiếp WebSocket |
| `ios` | App SwiftUI |

`npm test` kiểm tra luật đua. Khi server đang chạy: `node tools/flow.mjs <thư mục ảnh> [vung|tinh]`, `node tools/pad.mjs <thư mục ảnh>`, `node tools/e2e.mjs <thư mục ảnh> <số người> <saigon|benthanh|hoian|mientay|taybac> <quick|rice>`. Giao diện: `node tools/screens.mjs <thư mục ảnh> [rộng] [cao] [touch|-] [xl]` chụp mọi màn hình, `tools/settings.mjs` thử từng cài đặt, `tools/resume.mjs <thư mục ảnh> [vung|tinh]` thử đua tiếp giải. Đổi hình nhân vật thì chạy lại `node tools/portraits.mjs`.

23 đường đua: Sài Gòn, Chợ Bến Thành, Phố Cổ Hội An, Miền Tây, Đèo Tây Bắc (5 chặng của Giải Năm Vùng), Đà Lạt, Vũng Tàu, Phú Quốc, Cần Thơ, Hạ Long, Tây Ninh, Ninh Thuận, Hà Nội (8 chặng của Giải Tỉnh Thành), Cao Bằng, Lạng Sơn, Yên Bái, Thanh Hóa, Kon Tum, Gia Lai, Phú Yên, Đắk Nông, Bình Thuận, Đồng Nai (10 chặng của Giải Cảnh Đẹp). Danh sách giải ở `CUPS` trong `game/src/sim/track.ts`. Thêm bản đồ mới: một tệp trong `game/src/sim/tracks/`, một tệp trong `game/src/render/maps/`, khai báo ở hai tệp `index.ts`, xem nhanh bằng `node tools/map.mjs <đường> <ảnh.jpg>`. Sửa cảnh đường đua xong thì chạy `node tools/tracks.mjs` để chụp lại ảnh thẻ chọn đường.

`node tools/bench.mjs 4` đo thời gian vẽ của card đồ họa (đóng các bài thử khác trước khi đo). `tools/profile.mjs` soi vật nào tốn nhất, `tools/robust.mjs <thư mục ảnh>` thử độ bền, `tools/sound.mjs` đo tín hiệu âm thanh, `tools/art.mjs <thư mục ảnh>` chụp cố định góc để so trước và sau khi sửa hình.

Âm thanh, nhạc, nhân vật và đường đua đều làm riêng cho game này. Thư viện: three.js, React, PeerJS, ws, qrcode (MIT), font Baloo 2 (OFL), xem `game/public/licenses.txt`.

`./deploy.sh` cập nhật bản online.

## Quảng bá
Đưa đúng đường dẫn cho từng kênh để Google Analytics biết khách đến từ đâu: `duaxega.lol/tiktok`, `/facebook`, `/youtube`, `/zalo` (khai báo ở `FROM` trong `vite.config.js`). Ảnh hiện ra khi chia sẻ: `game/public/og.jpg`, chụp lại bằng `node tools/og.mjs`. Mở bằng điện thoại thì màn chính có nút Đua ngay, vào đua sau một chạm.
