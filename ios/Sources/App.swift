import AVFoundation
import SwiftUI

final class Delegate: NSObject, UIApplicationDelegate {
    static var mask: UIInterfaceOrientationMask = .portrait
    func application(_ a: UIApplication, supportedInterfaceOrientationsFor w: UIWindow?) -> UIInterfaceOrientationMask { Self.mask }
    @MainActor static func lock(landscape: Bool) {
        mask = landscape ? .landscape : .portrait
        for s in UIApplication.shared.connectedScenes.compactMap({ $0 as? UIWindowScene }) { s.windows.forEach { $0.rootViewController?.setNeedsUpdateOfSupportedInterfaceOrientations() }; s.requestGeometryUpdate(.iOS(interfaceOrientations: landscape ? .landscapeRight : .portrait)) { _ in } }
    }
}
@main struct DuaXeGaApp: App {
    @UIApplicationDelegateAdaptor(Delegate.self) var delegate
    @StateObject private var link = Link()
    @Environment(\.scenePhase) private var phase
    var body: some Scene {
        WindowGroup {
            Root().environmentObject(link).preferredColorScheme(.dark).statusBarHidden().persistentSystemOverlays(.hidden).fontDesign(.rounded)
                .onOpenURL { link.open($0.absoluteString) }.onChange(of: phase) { _, p in if p == .active { link.wake() } }
                .onAppear { if let u = ProcessInfo.processInfo.environment["JOIN"] { link.open(u) } }
        }
    }
}
let ink = Color(red: 0.106, green: 0.078, blue: 0.157), gold = Color(red: 1, green: 0.784, blue: 0.227)
let slotColors: [Color] = [Color(red: 0.886, green: 0.271, blue: 0.184), Color(red: 0.184, green: 0.498, blue: 0.878), Color(red: 0.184, green: 0.639, blue: 0.353), Color(red: 0.627, green: 0.29, blue: 0.816)]
struct Animal: Identifiable { let id: String, name: String, tag: String }
let animals: [Animal] = [.init(id: "chuot", name: "Chuột Nhắt", tag: "Nhỏ mà bốc"), .init(id: "trau", name: "Trâu Mộng", tag: "Nặng, khó xô"), .init(id: "ho", name: "Hổ Vằn", tag: "Nhanh, dũng mãnh"), .init(id: "meo", name: "Mèo Mướp", tag: "Dễ lái"), .init(id: "rong", name: "Rồng Con", tag: "Vua tốc độ"), .init(id: "ran", name: "Rắn Lục", tag: "Vua drift"), .init(id: "ngua", name: "Ngựa Tía", tag: "Phi nước đại"), .init(id: "de", name: "Dê Núi", tag: "Leo dốc khỏe"), .init(id: "khi", name: "Khỉ Con", tag: "Bẻ lái khéo"), .init(id: "ga", name: "Gà Đông Tảo", tag: "Cân bằng"), .init(id: "cho", name: "Cún Vàng", tag: "Trung thành"), .init(id: "heo", name: "Heo Ủn Ỉn", tag: "Lì đòn")]

let karts: [Animal] = [.init(id: "cacom", name: "Cá Cơm", tag: "Cân bằng"), .init(id: "saigon", name: "Sài Gòn 60", tag: "Êm và nhanh"), .init(id: "cua", name: "Cua Biển", tag: "Bẻ lái khéo"), .init(id: "rali", name: "Rali Sương", tag: "Drift đẹp"), .init(id: "voi", name: "Voi Bản Đôn", tag: "Bánh khủng"), .init(id: "nguasat", name: "Ngựa Sắt", tag: "Mô tô chắc"), .init(id: "com", name: "Xe Ga Cốm", tag: "Bốc, dễ lái"), .init(id: "catlua", name: "Cắt Lửa", tag: "Nhanh nhất"), .init(id: "caocao", name: "Cào Cào", tag: "Nhảy nhót"), .init(id: "ghe", name: "Ghe Ba Lá", tag: "Drift dài"), .init(id: "xichlo", name: "Xích Lô", tag: "Vào cua gắt"), .init(id: "congnong", name: "Công Nông", tag: "Nặng, lì đòn"), .init(id: "chuon", name: "Chuồn Chuồn", tag: "Nhẹ, dễ lái"), .init(id: "dua", name: "Vỏ Dưa Hấu", tag: "Bứt tốc"), .init(id: "guoc", name: "Guốc Mộc", tag: "Dễ làm quen"), .init(id: "phao", name: "Pháo Tre", tag: "Phóng thẳng")]

struct Root: View {
    @EnvironmentObject var link: Link
    var body: some View {
        ZStack { ink.ignoresSafeArea()
            if link.racing { PadScreen() } else if link.status == .online, link.state != nil { Lobby() } else { Join() }
        }.onChange(of: link.racing) { _, r in Delegate.lock(landscape: r) }
    }
}
struct PadScreen: View {
    @EnvironmentObject var link: Link
    var body: some View {
        let c = slotColors[max(0, link.slot) % 4]
        GeometryReader { q in
            ZStack {
                RadialGradient(colors: [c.opacity(0.42), .clear], center: .init(x: 0.5, y: 0.45), startRadius: 0, endRadius: q.size.width * 0.5)
                PadSurface(link: link, accent: UIColor(c), item: link.hud.item, count: link.hud.count, nitro: CGFloat(link.hud.nitro) / 20, tilt: link.tilt)
                VStack(spacing: q.size.height * 0.04) {
                    RacerCard(me: link.me, hud: link.hud, color: c, h: q.size.height * 0.74).frame(width: min(q.size.width * 0.28, 320), height: q.size.height * 0.74).allowsHitTesting(false)
                    Button { link.cmd("pause") } label: { Label("Tạm dừng", systemImage: "pause.fill").font(.subheadline.weight(.heavy)).padding(.horizontal, 18).padding(.vertical, 9).background(LinearGradient(colors: [Color(red: 0.353, green: 0.255, blue: 0.502), Color(red: 0.227, green: 0.153, blue: 0.349)], startPoint: .top, endPoint: .bottom), in: .capsule) }.buttonStyle(.plain)
                }.offset(x: -q.size.width * 0.01)
            }
        }.ignoresSafeArea().defersSystemGestures(on: .all)
    }
}
/// Thẻ giữa tay cầm: hạng hiện tại, số vòng, nhân vật và xe đã chọn
struct RacerCard: View {
    let me: PubPlayer?, hud: Hud, color: Color, h: CGFloat
    var body: some View {
        let medal = [gold, Color(red: 0.91, green: 0.94, blue: 0.98), Color(red: 1, green: 0.67, blue: 0.42)], tint = hud.rank >= 1 && hud.rank <= 3 ? medal[hud.rank - 1] : Color(red: 1, green: 0.94, blue: 0.81)
        ZStack {
            RoundedRectangle(cornerRadius: 16).fill(RadialGradient(colors: [color, color.opacity(0.45)], center: .init(x: 0.5, y: 0.62), startRadius: 0, endRadius: h * 0.75)).background(ink, in: .rect(cornerRadius: 16)).overlay(RoundedRectangle(cornerRadius: 16).strokeBorder(Color(red: 1, green: 0.965, blue: 0.88), lineWidth: 4))
            if let me {
                Image(me.char).resizable().scaledToFit().frame(height: h * 0.6).offset(x: h * 0.05, y: -h * 0.04)
                Image("k_" + me.kart).resizable().scaledToFit().frame(height: h * 0.62).offset(x: -h * 0.03, y: h * 0.17)
                Text(me.name).font(.system(size: h * 0.075, weight: .heavy)).lineLimit(1).shadow(color: .black.opacity(0.6), radius: 2, y: 1).padding(.horizontal, 12).frame(maxHeight: .infinity, alignment: .bottom).padding(.bottom, h * 0.03)
            }
            HStack(alignment: .top) {
                VStack(spacing: -h * 0.03) { Text("HẠNG").font(.system(size: h * 0.055, weight: .heavy)); Text(hud.rank > 0 ? "\(hud.rank)" : "–").font(.system(size: h * 0.25, weight: .black)).foregroundStyle(tint).shadow(color: ink, radius: 0, y: 3).contentTransition(.numericText()).animation(.spring(duration: 0.35), value: hud.rank) }
                Spacer()
                if !hud.lap.isEmpty { Text(hud.lap.contains("bông") ? hud.lap : "Vòng \(hud.lap)").font(.system(size: h * 0.06, weight: .heavy)).padding(.horizontal, 9).padding(.vertical, 3).background(ink.opacity(0.8), in: .capsule) }
            }.padding(h * 0.05).frame(maxHeight: .infinity, alignment: .top)
        }
    }
}
struct Big: ButtonStyle { var alt = false; func makeBody(configuration c: Configuration) -> some View { c.label.font(.title3.weight(.heavy)).frame(maxWidth: .infinity).padding(.vertical, 15).background(alt ? Color.white.opacity(0.13) : gold, in: .rect(cornerRadius: 16)).foregroundStyle(alt ? .white : ink).opacity(c.isPressed ? 0.7 : 1) } }
struct Join: View {
    @EnvironmentObject var link: Link
    @State private var scan = false; @State private var bad = false
    var body: some View {
        VStack(spacing: 18) {
            Spacer(); Image("ga").resizable().scaledToFit().frame(height: 210); Text("ĐUA XE GÀ").font(.system(size: 42, weight: .black)).foregroundStyle(gold)
            Group { switch link.status { case .connecting: HStack { ProgressView(); Text("Đang nối tới màn hình lớn…") }; case .online: Text("Màn hình lớn vừa ngắt, đang chờ…"); case .failed(let m): Text(m).foregroundStyle(.orange); default: Text(bad ? "Mã này không phải của Đua Xe Gà." : "Quét mã QR trên màn hình lớn để vào phòng.") } }.multilineTextAlignment(.center).opacity(0.85)
            Spacer(); Button { bad = false; scan = true } label: { Label("Quét mã QR", systemImage: "qrcode.viewfinder") }.buttonStyle(Big())
            if link.status != .idle, link.status != .online { Button("Huỷ") { link.leave() }.buttonStyle(Big(alt: true)) } else if !link.lastURL.isEmpty { Button("Vào lại phòng cũ") { link.open(link.lastURL) }.buttonStyle(Big(alt: true)) }
        }.padding(24).sheet(isPresented: $scan) { Scanner { s in scan = false; if let u = URL(string: s), u.scheme == "https", u.host == "duaxega.lol" || u.host?.hasSuffix(".github.io") == true { UIApplication.shared.open(u) } else { bad = !link.open(s) } }.ignoresSafeArea() }
    }
}
struct Lobby: View {
    @EnvironmentObject var link: Link
    var body: some View {
        let s = link.state!, me = link.me, c = slotColors[max(0, link.slot) % 4]
        ScrollView { VStack(alignment: .leading, spacing: 14) {
            HStack { Text("P\(link.slot + 1)").font(.title2.weight(.black)).padding(.horizontal, 12).padding(.vertical, 7).background(c, in: .rect(cornerRadius: 10)); TextField("Tên của bạn", text: link.$name).padding(11).background(.white.opacity(0.12), in: .rect(cornerRadius: 10)).submitLabel(.done).onSubmit { link.cmd("name", link.name) }; Button { link.leave() } label: { Image(systemName: "xmark.circle.fill").font(.title2) }.tint(.white.opacity(0.6)) }
            if s.phase == "lobby" {
                let step = me?.step ?? 0, wait = s.players.filter { !$0.ready }.map(\.name).joined(separator: ", ")
                HStack(spacing: 6) { ForEach(Array(["Tay đua", "Xe đua", "Đường đua"].enumerated()), id: \.0) { i, t in Text("\(i + 1) \(t)").font(.footnote.bold()).frame(maxWidth: .infinity).padding(.vertical, 8).background(i == step ? gold : .white.opacity(0.08), in: .rect(cornerRadius: 10)).foregroundStyle(i == step ? ink : .white.opacity(0.7)) } }
                if step < 2 {
                    LazyVGrid(columns: [GridItem(.adaptive(minimum: 80), spacing: 8)], spacing: 8) { ForEach(step == 0 ? animals : karts) { a in
                        let on = (step == 0 ? me?.char : me?.kart) == a.id, used = step == 0 && s.players.contains { $0.s != link.slot && $0.char == a.id }
                        Button { link.haptics.tap(); link.cmd(step == 0 ? "char" : "kart", a.id) } label: { VStack(spacing: 1) { Image(step == 0 ? a.id : "k_" + a.id).resizable().scaledToFit(); Text(a.name).font(.system(size: 12, weight: .bold)); Text(a.tag).font(.system(size: 10)).opacity(0.7) }.lineLimit(1).minimumScaleFactor(0.7).padding(5).background(.white.opacity(on ? 0.2 : 0.08), in: .rect(cornerRadius: 14)).overlay(RoundedRectangle(cornerRadius: 14).stroke(on ? c : .clear, lineWidth: 3)) }.buttonStyle(.plain).disabled(used).opacity(used ? 0.3 : 1)
                    } }
                    Button(step == 0 ? "Chọn tay đua này" : "Chọn xe này") { link.cmd("ok") }.buttonStyle(Big())
                } else if link.isHost {
                    seg("Chế độ", [("quick", "Đua nhanh"), ("cup", "Giải đấu"), ("rice", "Giành Lúa")], s.cfg.mode, "mode")
                    if s.cfg.mode == "quick" { LazyVGrid(columns: [GridItem(.adaptive(minimum: 150), spacing: 10)], spacing: 10) { ForEach([Animal(id: "saigon", name: "Sài Gòn", tag: ""), Animal(id: "benthanh", name: "Chợ Bến Thành", tag: ""), Animal(id: "hoian", name: "Phố Cổ Hội An", tag: ""), Animal(id: "mientay", name: "Miền Tây", tag: ""), Animal(id: "taybac", name: "Đèo Tây Bắc", tag: ""), Animal(id: "dalat", name: "Đà Lạt", tag: ""), Animal(id: "vungtau", name: "Vũng Tàu", tag: ""), Animal(id: "phuquoc", name: "Phú Quốc", tag: ""), Animal(id: "cantho", name: "Cần Thơ", tag: ""), Animal(id: "halong", name: "Hạ Long", tag: ""), Animal(id: "tayninh", name: "Tây Ninh", tag: ""), Animal(id: "ninhthuan", name: "Ninh Thuận", tag: ""), Animal(id: "hanoi", name: "Hà Nội", tag: ""), Animal(id: "caobang", name: "Cao Bằng", tag: ""), Animal(id: "langson", name: "Lạng Sơn", tag: ""), Animal(id: "yenbai", name: "Yên Bái", tag: ""), Animal(id: "thanhhoa", name: "Thanh Hóa", tag: ""), Animal(id: "kontum", name: "Kon Tum", tag: ""), Animal(id: "gialai", name: "Gia Lai", tag: ""), Animal(id: "phuyen", name: "Phú Yên", tag: ""), Animal(id: "daknong", name: "Đắk Nông", tag: ""), Animal(id: "binhthuan", name: "Bình Thuận", tag: ""), Animal(id: "dongnai", name: "Đồng Nai", tag: "")]) { t in
                        let on = s.cfg.track == t.id
                        Button { link.haptics.tap(); link.cmd("track", t.id) } label: { VStack(spacing: 4) { Image("t_" + t.id).resizable().aspectRatio(16 / 9, contentMode: .fit); Text(t.name).font(.footnote.bold()).padding(.bottom, 6) }.frame(maxWidth: .infinity).background(on ? gold : .white.opacity(0.08)).foregroundStyle(on ? ink : .white).clipShape(.rect(cornerRadius: 14)).overlay(RoundedRectangle(cornerRadius: 14).stroke(on ? gold : .clear, lineWidth: 3)) }.buttonStyle(.plain)
                    } } }
                    if s.cfg.mode == "cup" { seg("Giải", [("vung", "Năm Vùng · 5 chặng"), ("tinh", "Tỉnh Thành · 8 chặng"), ("canh", "Cảnh Đẹp · 10 chặng")], s.cfg.cup ?? "vung", "cup") }
                    seg("Đối thủ", [("easy", "Dễ"), ("normal", "Vừa"), ("hard", "Khó")], s.cfg.diff, "diff")
                    if wait.isEmpty { Button("XUẤT PHÁT") { link.cmd("start") }.buttonStyle(Big()) } else { Text("Đang chờ \(wait) chọn xong…").opacity(0.8) }
                } else { Text("Xong! Chờ P1 chọn đường đua và bấm xuất phát.").opacity(0.8) }
                if step > 0 { Button("Quay lại") { link.cmd("back") }.buttonStyle(Big(alt: true)) }
                Toggle("Nghiêng điện thoại để lái", isOn: link.$tilt)
            } else if link.isHost {
                if s.phase == "pause" { Button("Chơi tiếp") { link.cmd("resume") }.buttonStyle(Big()); Button("Đua lại") { link.cmd("restart") }.buttonStyle(Big(alt: true)) } else { Button(s.cfg.mode == "cup" ? (s.more ? "Chặng tiếp theo" : "Kết thúc") : "Đua lại") { link.cmd("next") }.buttonStyle(Big()) }
                Button("Về phòng chờ") { link.cmd("lobby") }.buttonStyle(Big(alt: true))
            } else { Text(s.phase == "pause" ? "Đang tạm dừng. Chờ P1 bấm chơi tiếp." : "Xem kết quả trên màn hình lớn nhé!") }
        }.padding(16) }.tint(c).scrollDismissesKeyboard(.immediately)
    }
    func seg(_ t: String, _ l: [(String, String)], _ cur: String, _ k: String) -> some View { VStack(alignment: .leading, spacing: 5) { Text(t).font(.caption.bold()).opacity(0.7); Picker(t, selection: Binding(get: { cur }, set: { link.cmd(k, $0) })) { ForEach(l, id: \.0) { Text($0.1).tag($0.0) } }.pickerStyle(.segmented) } }
}
struct Scanner: UIViewControllerRepresentable {
    let found: (String) -> Void
    func makeUIViewController(context: Context) -> VC { let v = VC(); v.found = found; return v }
    func updateUIViewController(_ v: VC, context: Context) {}
    final class VC: UIViewController, AVCaptureMetadataOutputObjectsDelegate {
        var found: ((String) -> Void)?; private let s = AVCaptureSession(); private var layer: AVCaptureVideoPreviewLayer?
        override func viewDidLoad() {
            super.viewDidLoad(); view.backgroundColor = .black
            AVCaptureDevice.requestAccess(for: .video) { ok in DispatchQueue.main.async { ok ? self.start() : self.note("Hãy bật quyền Camera cho Đua Xe Gà trong Cài đặt.") } }
        }
        private func note(_ t: String) { let l = UILabel(frame: view.bounds.insetBy(dx: 30, dy: 30)); l.autoresizingMask = [.flexibleWidth, .flexibleHeight]; l.numberOfLines = 0; l.textAlignment = .center; l.textColor = .white; l.text = t; view.addSubview(l) }
        private func start() {
            guard let d = AVCaptureDevice.default(for: .video), let i = try? AVCaptureDeviceInput(device: d), s.canAddInput(i) else { return note("Không mở được camera.") }
            let o = AVCaptureMetadataOutput(); s.addInput(i); s.addOutput(o); o.setMetadataObjectsDelegate(self, queue: .main); o.metadataObjectTypes = [.qr]
            let p = AVCaptureVideoPreviewLayer(session: s); p.videoGravity = .resizeAspectFill; p.frame = view.bounds; view.layer.addSublayer(p); layer = p; let s = self.s; DispatchQueue.global().async { s.startRunning() }
        }
        override func viewDidLayoutSubviews() { super.viewDidLayoutSubviews(); layer?.frame = view.bounds }
        override func viewWillDisappear(_ a: Bool) { super.viewWillDisappear(a); let s = self.s; DispatchQueue.global().async { s.stopRunning() } }
        func metadataOutput(_ o: AVCaptureMetadataOutput, didOutput m: [AVMetadataObject], from c: AVCaptureConnection) { if let t = (m.first as? AVMetadataMachineReadableCodeObject)?.stringValue, let f = found { found = nil; f(t) } }
    }
}
