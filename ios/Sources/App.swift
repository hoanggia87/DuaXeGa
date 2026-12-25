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
let animals: [Animal] = [.init(id: "ga", name: "Gà Đông Tảo", tag: "Cân bằng"), .init(id: "trau", name: "Trâu Mộng", tag: "Nặng, khó xô"), .init(id: "raica", name: "Rái Cá", tag: "Vua drift"), .init(id: "tete", name: "Tê Tê", tag: "Lì đòn"), .init(id: "vooc", name: "Voọc Chà Vá", tag: "Bẻ lái khéo"), .init(id: "saola", name: "Sao La", tag: "Nhanh nhất"), .init(id: "coc", name: "Cóc Tía", tag: "Bứt tốc"), .init(id: "meo", name: "Mèo Mướp", tag: "Dễ lái")]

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
        ZStack {
            PadSurface(link: link, accent: UIColor(slotColors[max(0, link.slot) % 4]), item: link.hud.item + (link.hud.count > 1 ? "×\(link.hud.count)" : ""), tilt: link.tilt).ignoresSafeArea()
            VStack(spacing: 2) { Text("#\(link.hud.rank)").font(.system(size: 38, weight: .black)).foregroundStyle(gold); Text(link.hud.lap).bold(); Text("\(link.ping) ms").font(.caption2).opacity(0.5); Spacer(); Button("Tạm dừng") { link.cmd("pause") }.font(.footnote.bold()).buttonStyle(.bordered).tint(.white) }.padding(.vertical, 12).frame(maxWidth: 110)
        }.defersSystemGestures(on: .all)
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
        }.padding(24).sheet(isPresented: $scan) { Scanner { s in scan = false; if let u = URL(string: s), u.scheme == "https", u.host?.hasSuffix(".github.io") == true { UIApplication.shared.open(u) } else { bad = !link.open(s) } }.ignoresSafeArea() }
    }
}
struct Lobby: View {
    @EnvironmentObject var link: Link
    var body: some View {
        let s = link.state!, me = link.me, c = slotColors[max(0, link.slot) % 4]
        ScrollView { VStack(alignment: .leading, spacing: 14) {
            HStack { Text("P\(link.slot + 1)").font(.title2.weight(.black)).padding(.horizontal, 12).padding(.vertical, 7).background(c, in: .rect(cornerRadius: 10)); TextField("Tên của bạn", text: link.$name).padding(11).background(.white.opacity(0.12), in: .rect(cornerRadius: 10)).submitLabel(.done).onSubmit { link.cmd("name", link.name) }; Button { link.leave() } label: { Image(systemName: "xmark.circle.fill").font(.title2) }.tint(.white.opacity(0.6)) }
            if s.phase == "lobby" {
                LazyVGrid(columns: [GridItem(.adaptive(minimum: 80), spacing: 8)], spacing: 8) { ForEach(animals) { a in
                    let on = me?.char == a.id, used = s.players.contains { $0.s != link.slot && $0.char == a.id }
                    Button { link.haptics.tap(); link.cmd("char", a.id) } label: { VStack(spacing: 1) { Image(a.id).resizable().scaledToFit(); Text(a.name).font(.system(size: 12, weight: .bold)); Text(a.tag).font(.system(size: 10)).opacity(0.7) }.lineLimit(1).minimumScaleFactor(0.7).padding(5).background(.white.opacity(on ? 0.2 : 0.08), in: .rect(cornerRadius: 14)).overlay(RoundedRectangle(cornerRadius: 14).stroke(on ? c : .clear, lineWidth: 3)) }.buttonStyle(.plain).disabled(used).opacity(used ? 0.3 : 1)
                } }
                if link.isHost {
                    seg("Chế độ", [("quick", "Đua nhanh"), ("cup", "Giải đấu"), ("rice", "Giành Lúa")], s.cfg.mode, "mode")
                    if s.cfg.mode == "quick" { seg("Đường đua", [("lang", "Làng Quê"), ("cho", "Chợ Nổi"), ("pho", "Phố Cổ"), ("deo", "Đèo Mây")], s.cfg.track, "track") }
                    seg("Đối thủ", [("easy", "Dễ"), ("normal", "Vừa"), ("hard", "Khó")], s.cfg.diff, "diff"); Button("XUẤT PHÁT") { link.cmd("start") }.buttonStyle(Big())
                } else { Button(me?.ready == true ? "Đã sẵn sàng ✓" : "Sẵn sàng") { link.cmd("ready") }.buttonStyle(Big(alt: me?.ready == true)); Text("P1 sẽ chọn đường đua và bấm xuất phát.").font(.footnote).opacity(0.7) }
                Toggle("Tự ga (chỉ cần lái)", isOn: link.$autoGas); Toggle("Nghiêng điện thoại để lái", isOn: link.$tilt)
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
