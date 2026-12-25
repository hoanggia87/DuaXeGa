import SwiftUI
import UIKit

struct PubPlayer: Decodable, Equatable { let s: Int; let name: String; let char: String; let kart: String; let step: Int; let ready: Bool; let conn: Bool }
struct Cfg: Decodable, Equatable { var mode = "quick", cup: String? = nil, track = "saigon", diff = "normal" }
struct PubState: Decodable, Equatable { let phase: String; let host: Int; let cfg: Cfg; let players: [PubPlayer]; let more: Bool }
struct Hud: Equatable { var item = "", count = 0, rank = 0, lap = "" }

enum Bit { static let gas = 1, brake = 2, drift = 4, item = 8, look = 16 }

/// Giữ kết nối WebSocket tới màn hình lớn, tự nối lại khi rớt mạng.
@MainActor final class Link: ObservableObject {
    enum Status: Equatable { case idle, connecting, online, failed(String) }
    @Published var status: Status = .idle
    @Published var slot = -1
    @Published var state: PubState?
    @Published var hud = Hud()
    @Published var ping = 0
    private var pings: [Double] = []
    @AppStorage("name") var name = ""
    @AppStorage("autoGas") var autoGas = true
    @AppStorage("tilt") var tilt = false
    @AppStorage("lastURL") var lastURL = ""
    let haptics = Haptics()
    private var task: URLSessionWebSocketTask?, timer: Timer?, code = "", ws: URL?, gen = 0
    private var x = 0.0, bits = 0, sentX = 9.0, sentBits = -1, sentAt = 0.0, tick = 0
    private let id: String = { let d = UserDefaults.standard; if let s = d.string(forKey: "id") { return s }; let s = UUID().uuidString; d.set(s, forKey: "id"); return s }()

    var me: PubPlayer? { state?.players.first { $0.s == slot } }
    var isHost: Bool { state?.host == slot && slot >= 0 }
    var racing: Bool { status == .online && state?.phase == "race" }

    /// Nhận cả http://ip:4910/c?r=ABCD (QR) lẫn duaxega://join?h=ip:4910&r=ABCD
    @discardableResult func open(_ text: String) -> Bool {
        guard let c = URLComponents(string: text.trimmingCharacters(in: .whitespacesAndNewlines)) else { return false }
        let q = Dictionary((c.queryItems ?? []).map { ($0.name, $0.value ?? "") }, uniquingKeysWith: { a, _ in a })
        guard let r = q["r"]?.uppercased(), r.count == 4 else { return false }
        let host: String
        if c.scheme == "duaxega" { host = q["h"] ?? "" } else if c.scheme == "http", let h = c.host { host = "\(h):\(c.port ?? 80)" } else { return false }
        guard !host.isEmpty, let u = URL(string: "ws://\(host)/ws") else { return false }
        ws = u; code = r; lastURL = "http://\(host)/c?r=\(r)"; connect(); return true
    }
    private func connect() {
        guard let ws else { return }
        gen += 1; let g = gen; task?.cancel(); status = .connecting; slot = -1
        let t = URLSession.shared.webSocketTask(with: ws); task = t; t.resume()
        send(["t": "join", "r": code, "id": id, "name": name]); listen(t, g)
        timer?.invalidate(); let tm = Timer(timeInterval: 1 / 60, repeats: true) { [weak self] _ in MainActor.assumeIsolated { self?.pump() } }
        RunLoop.main.add(tm, forMode: .common); timer = tm
        UIApplication.shared.isIdleTimerDisabled = true
    }
    func leave() { gen += 1; task?.cancel(); task = nil; timer?.invalidate(); status = .idle; state = nil; slot = -1; UIApplication.shared.isIdleTimerDisabled = false }
    func wake() { if ws != nil, status != .idle, task?.state != .running { connect() } }

    private func listen(_ t: URLSessionWebSocketTask, _ g: Int) {
        t.receive { [weak self] res in
            Task { @MainActor in
                guard let self, g == self.gen else { return }
                switch res {
                case .success(let m): if case .string(let s) = m { self.handle(Data(s.utf8)) }; if g == self.gen { self.listen(t, g) }
                case .failure: self.dropped(g)
                }
            }
        }
    }
    private func dropped(_ g: Int) {
        if case .failed = status { return }
        state = nil; slot = -1; status = .connecting
        Task { try? await Task.sleep(for: .seconds(1)); if g == gen { connect() } }
    }
    private func handle(_ d: Data) {
        guard let m = try? JSONSerialization.jsonObject(with: d) as? [String: Any], let t = m["t"] as? String else { return }
        switch t {
        case "joined": slot = m["s"] as? Int ?? -1; status = .online
        case "err": status = .failed(m["m"] as? String ?? "Không vào được phòng"); gen += 1; task?.cancel(); timer?.invalidate()
        case "s": if let s = try? JSONDecoder().decode(PubState.self, from: d), s != state { if s.phase != "race" { bits = 0; x = 0 }; state = s }
        case "nohost": state = nil
        case "h": hud = Hud(item: m["it"] as? String ?? "", count: m["n"] as? Int ?? 0, rank: m["rk"] as? Int ?? 0, lap: m["lp"] as? String ?? "")
        case "f": haptics.play(m["k"] as? String ?? "", (m["v"] as? NSNumber)?.doubleValue ?? 0)
        case "p": if let ts = (m["ts"] as? NSNumber)?.doubleValue { pings = Array((pings + [CACurrentMediaTime() * 1000 - ts]).suffix(5)); ping = Int(pings.sorted()[pings.count / 2].rounded()) }
        default: break
        }
    }
    private func send(_ m: [String: Any]) { guard let t = task, let d = try? JSONSerialization.data(withJSONObject: m), let s = String(data: d, encoding: .utf8) else { return }; t.send(.string(s)) { _ in } }
    func cmd(_ k: String, _ v: String = "") { send(["t": "c", "k": k, "v": v]) }

    func input(x: Double? = nil, bits: Int? = nil) { if let x { self.x = x }; if let b = bits { let changed = b != self.bits; self.bits = b; if changed { flush() } } }
    private func flush(force: Bool = false) {
        guard racing else { return }
        var b = bits; if autoGas && b & Bit.brake == 0 { b |= Bit.gas }
        let q = (x * 100).rounded() / 100; guard force || b != sentBits || q != sentX else { return }
        sentBits = b; sentX = q; sentAt = CACurrentMediaTime(); send(["t": "i", "x": q, "b": b])
    }
    private func pump() {
        tick += 1; flush(force: CACurrentMediaTime() - sentAt > 0.2)
        if tick % 15 == 0, status == .online { send(["t": "p", "ts": CACurrentMediaTime() * 1000, "l": ping]) }
    }
}

@MainActor final class Haptics {
    private let soft = UIImpactFeedbackGenerator(style: .soft), light = UIImpactFeedbackGenerator(style: .light), heavy = UIImpactFeedbackGenerator(style: .heavy), rigid = UIImpactFeedbackGenerator(style: .rigid), note = UINotificationFeedbackGenerator()
    func tap() { light.impactOccurred(intensity: 0.6) }
    func play(_ k: String, _ v: Double) {
        switch k {
        case "hit": burst(heavy, 4, 0.07)
        case "wall": rigid.impactOccurred(intensity: 0.8)
        case "boost": burst(soft, 5, 0.05)
        case "tier": light.impactOccurred(intensity: min(1, 0.4 + v * 0.2))
        case "item": light.impactOccurred()
        case "count": rigid.impactOccurred(intensity: 0.6)
        case "go", "finish": note.notificationOccurred(.success)
        default: break
        }
    }
    private func burst(_ g: UIImpactFeedbackGenerator, _ n: Int, _ gap: Double) { for i in 0..<n { DispatchQueue.main.asyncAfter(deadline: .now() + Double(i) * gap) { g.impactOccurred(intensity: 1 - Double(i) / Double(n) * 0.6) } } }
}
