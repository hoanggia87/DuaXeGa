import CoreMotion
import SwiftUI
import UIKit

/// Tay cầm nhận nhiều ngón cùng lúc. Dùng UIKit vì cử chỉ SwiftUI không giữ được nhiều nút một lượt.
/// Bên trái là cần lái đứng yên một chỗ. Bên phải hai nút theo cung ngón cái: nút lớn DRIFT, ống Nitro đầy thì chính nó thành NITRO bốc lửa; nút ĐỒ nằm chếch phía trên.
final class PadView: UIView {
    private enum Key { case boost, item }
    private struct Hold { let key: Key, bit: Int }
    var onInput: ((Double?, Int) -> Void)?, onTap: (() -> Void)?
    var accent = UIColor.systemRed { didSet { setNeedsDisplay() } }
    /// Mã món đang cầm, rỗng là chưa có
    var item = "" { didSet { if item != oldValue { popAt = CACurrentMediaTime(); refresh() } } }
    var count = 0 { didSet { if count != oldValue { setNeedsDisplay() } } }
    /// Ống Nitro 0...1
    var nitro = CGFloat(0) { didSet { if nitro != oldValue { refresh() } } }
    var tilt = false { didSet { if tilt != oldValue { stick = nil; setNeedsDisplay() } } }
    var tiltX = 0.0 { didSet { if tilt { setNeedsDisplay() } } }
    private var held: [UITouch: Hold] = [:], stick: UITouch?, knob = CGFloat(0), lastBits = 0, popAt = 0.0, clock: CADisplayLink?
    private var full: Bool { nitro >= 1 }
    private let names = ["mia": "Nước Mía", "dua": "Dừa Lăn", "bun": "Vũng Bùn", "non": "Nón Lá", "vit": "Thả Thú", "trong": "Trống Hội"]
    private var big: CGFloat { min(bounds.height * 0.44, bounds.width * 0.21, 230) }
    private var small: CGFloat { big * 0.72 }
    private var boostAt: CGPoint { CGPoint(x: bounds.width - max(safeAreaInsets.right * 0.6, 16) - big / 2 - 8, y: bounds.height - bounds.height * 0.07 - big / 2) }
    private var itemAt: CGPoint { CGPoint(x: boostAt.x - big * 0.56, y: boostAt.y - big * 0.87) }
    private var baseR: CGFloat { min(bounds.height * 0.255, bounds.width * 0.125, 140) }
    private var home: CGPoint { CGPoint(x: max(safeAreaInsets.left, 16) + baseR + 9, y: bounds.height * 0.57) }
    private var reach: CGFloat { baseR * 0.6 }

    override init(frame: CGRect) { super.init(frame: frame); isMultipleTouchEnabled = true; backgroundColor = .clear; contentMode = .redraw }
    required init?(coder: NSCoder) { fatalError() }
    override func layoutSubviews() { super.layoutSubviews(); setNeedsDisplay() }
    override func didMoveToWindow() { super.didMoveToWindow(); refresh() }
    /// Chỉ vẽ liên tục khi có hiệu ứng động, còn lại để máy nghỉ cho đỡ nóng
    private func refresh() {
        setNeedsDisplay(); let need = window != nil && (full || !item.isEmpty)
        if need, clock == nil { let c = CADisplayLink(target: self, selector: #selector(tick)); c.preferredFrameRateRange = .init(minimum: 24, maximum: 30, preferred: 30); c.add(to: .main, forMode: .common); clock = c } else if !need { clock?.invalidate(); clock = nil }
    }
    @objc private func tick() { setNeedsDisplay() }
    /// Bấm lệch vẫn ăn vào nút gần nhất
    private func hit(_ p: CGPoint) -> Key? {
        let b = hypot(p.x - boostAt.x, p.y - boostAt.y) / (big / 2), i = hypot(p.x - itemAt.x, p.y - itemAt.y) / (small / 2)
        return min(b, i) > 1.9 ? nil : b <= i ? .boost : .item
    }
    /// Việc của nút lớn chốt lúc đặt ngón: đang giữ drift mà ống vừa đầy thì vẫn là drift, nhấc ra bấm lại mới xả
    private func press(_ t: UITouch, _ k: Key?) { guard let k else { held[t] = nil; return }; if held[t]?.key != k { held[t] = Hold(key: k, bit: k == .item ? Bit.item : full ? Bit.nitro : Bit.drift) } }
    private func steer(_ p: CGPoint) { knob = max(-reach, min(reach, p.x - home.x)) }
    override func touchesBegan(_ ts: Set<UITouch>, with e: UIEvent?) {
        for t in ts { let p = t.location(in: self); if p.x >= bounds.width * 0.46 { press(t, hit(p)) } else if stick == nil, !tilt { stick = t; steer(p) } }
        update()
    }
    override func touchesMoved(_ ts: Set<UITouch>, with e: UIEvent?) {
        for t in ts { let p = t.location(in: self); if t === stick { steer(p) } else { press(t, p.x >= bounds.width * 0.46 ? hit(p) : nil) } }
        update()
    }
    override func touchesEnded(_ ts: Set<UITouch>, with e: UIEvent?) { for t in ts { held[t] = nil; if t === stick { stick = nil; knob = 0 } }; update() }
    override func touchesCancelled(_ ts: Set<UITouch>, with e: UIEvent?) { touchesEnded(ts, with: e) }
    private func update() {
        let bits = held.values.reduce(0) { $0 | $1.bit }; if bits & ~lastBits != 0 { onTap?() }; lastBits = bits
        let v = Double(knob / reach), a = abs(v), x = a < 0.12 ? 0 : (v < 0 ? -1 : 1) * pow((a - 0.12) / 0.88, 1.25)
        onInput?(tilt ? nil : x, bits); setNeedsDisplay()
    }

    // MARK: Vẽ
    override func draw(_ rect: CGRect) {
        guard let g = UIGraphicsGetCurrentContext() else { return }
        let on = Set(held.values.map(\.key)), now = CACurrentMediaTime(); drawStick(g); drawItem(g, on.contains(.item), now); drawBoost(g, on.contains(.boost), now)
    }
    private func disc(_ c: CGPoint, _ r: CGFloat) -> UIBezierPath { UIBezierPath(ovalIn: CGRect(x: c.x - r, y: c.y - r, width: r * 2, height: r * 2)) }
    private func rgb(_ h: Int, _ a: CGFloat = 1) -> UIColor { UIColor(red: CGFloat(h >> 16 & 255) / 255, green: CGFloat(h >> 8 & 255) / 255, blue: CGFloat(h & 255) / 255, alpha: a) }
    private func mix(_ c: UIColor, _ d: UIColor, _ t: CGFloat) -> UIColor { var r = CGFloat(0), g = r, b = r, a = r, r2 = r, g2 = r, b2 = r; c.getRed(&r, green: &g, blue: &b, alpha: &a); d.getRed(&r2, green: &g2, blue: &b2, alpha: &a); return UIColor(red: r + (r2 - r) * t, green: g + (g2 - g) * t, blue: b + (b2 - b) * t, alpha: 1) }
    /// Nút tròn bóng: sáng từ trên, tối dần xuống dưới, vệt bóng ở đỉnh
    private func ball(_ g: CGContext, _ c: CGPoint, _ r: CGFloat, _ cols: [UIColor], gloss: Bool = true) {
        g.saveGState(); g.setShadow(offset: CGSize(width: 0, height: r * 0.1), blur: r * 0.2, color: rgb(0x0a0418, 0.7).cgColor); cols[1].setFill(); disc(c, r).fill(); g.restoreGState()
        g.saveGState(); disc(c, r).addClip(); let sp = CGColorSpaceCreateDeviceRGB()
        if let d = CGGradient(colorsSpace: sp, colors: cols.map(\.cgColor) as CFArray, locations: [0, 0.62, 1]) { g.drawRadialGradient(d, startCenter: CGPoint(x: c.x, y: c.y - r * 0.64), startRadius: 0, endCenter: CGPoint(x: c.x, y: c.y - r * 0.64), endRadius: r * 1.65, options: .drawsAfterEndLocation) }
        if gloss { disc(CGPoint(x: c.x, y: c.y - r * 0.56), r * 0.34).addClip2(g, stretch: 1.95, about: c.x); if let d = CGGradient(colorsSpace: sp, colors: [UIColor.white.withAlphaComponent(0.5).cgColor, UIColor.white.withAlphaComponent(0).cgColor] as CFArray, locations: nil) { g.drawLinearGradient(d, start: CGPoint(x: 0, y: c.y - r * 0.9), end: CGPoint(x: 0, y: c.y - r * 0.22), options: []) } }
        g.restoreGState()
    }
    private func drawStick(_ g: CGContext) {
        let c = home, R = baseR; mix(accent, .white, 0.1).setStroke(); let rim = disc(c, R + 7); rim.lineWidth = 3; rim.stroke()
        ball(g, c, R, [rgb(0x4d3470), rgb(0x2c1d47), rgb(0x1c1130)], gloss: false); UIColor.white.withAlphaComponent(0.15).setStroke(); let inner = disc(c, R - 2); inner.lineWidth = 2; inner.stroke()
        let slot = UIBezierPath(roundedRect: CGRect(x: c.x - R * 0.76, y: c.y - R * 0.17, width: R * 1.52, height: R * 0.34), cornerRadius: R * 0.17); rgb(0x0a0418, 0.45).setFill(); slot.fill()
        let k = tilt ? CGFloat(tiltX) * reach : knob
        for d in [CGFloat(-1), 1] { let p = UIBezierPath(), x = c.x + d * R * 0.86, w = R * 0.09; p.move(to: CGPoint(x: x - d * w, y: c.y - w * 1.6)); p.addLine(to: CGPoint(x: x, y: c.y)); p.addLine(to: CGPoint(x: x - d * w, y: c.y + w * 1.6)); p.lineWidth = 4; p.lineCapStyle = .round; p.lineJoinStyle = .round; (k * d > reach * 0.12 ? rgb(0xffe27a) : UIColor.white.withAlphaComponent(0.45)).setStroke(); p.stroke() }
        let n = CGPoint(x: c.x + k, y: c.y), r = R * 0.43; ball(g, n, r, [mix(accent, .white, 0.55), accent, mix(accent, .black, 0.38)], gloss: false)
        for q in [CGFloat(0.5), 0.74] { UIColor.white.withAlphaComponent(0.2).setStroke(); let o = disc(n, r * q); o.lineWidth = r * 0.06; o.stroke() }
        if tilt { text("NGHIÊNG ĐỂ LÁI", CGPoint(x: c.x, y: c.y + R + 22), 12, .white.withAlphaComponent(0.8)) }
    }
    private func drawItem(_ g: CGContext, _ down: Bool, _ now: Double) {
        let c = itemAt, has = !item.isEmpty, pop = has ? CGFloat(max(0, 1 - (now - popAt) / 0.35)) : 0, r = small / 2 * (down ? 0.9 : 0.93 + pop * 0.35)
        if has {
            g.saveGState(); g.translateBy(x: c.x, y: c.y); g.rotate(by: CGFloat(now.truncatingRemainder(dividingBy: 8) / 8 * .pi * 2))
            for i in 0..<8 { g.saveGState(); g.rotate(by: CGFloat(i) * .pi / 4); let p = UIBezierPath(); p.move(to: CGPoint(x: -r * 0.2, y: -r)); p.addLine(to: CGPoint(x: -r * 0.34, y: -r * 1.42)); p.addLine(to: CGPoint(x: r * 0.34, y: -r * 1.42)); p.addLine(to: CGPoint(x: r * 0.2, y: -r)); rgb(0xffe27a, 0.4).setFill(); p.fill(); g.restoreGState() }
            g.restoreGState()
        }
        (has ? rgb(0xfff6d8) : UIColor.white.withAlphaComponent(0.18)).setFill(); disc(c, r + 5).fill()
        ball(g, c, r, has ? [rgb(0xfff6c4), rgb(0xffc22e), rgb(0xee7d12)] : [rgb(0x7d61a6), rgb(0x4d3470), rgb(0x2c1d47)])
        if let i = UIImage(named: "i_" + (has ? item : "qua")) { let s = r * 1.16, hop = has ? CGFloat(sin(now * 4.2)) * r * 0.05 : 0; i.draw(in: CGRect(x: c.x - s / 2, y: c.y - s * 0.62 + hop, width: s, height: s), blendMode: has ? .normal : .luminosity, alpha: has ? 1 : 0.35) }
        text(has ? names[item] ?? "ĐỒ" : "ĐỒ", CGPoint(x: c.x, y: c.y + r * 0.62), r * (has ? 0.27 : 0.32), has ? rgb(0x4a2408) : .white.withAlphaComponent(0.8))
        if has { tag("SẴN SÀNG", CGPoint(x: c.x, y: c.y - r * 1.05), r * 0.2) }
        if has, count > 1 { let p = CGPoint(x: c.x + r * 0.86, y: c.y - r * 0.52); UIColor.white.setFill(); disc(p, r * 0.3).fill(); rgb(0xf0553c).setFill(); disc(p, r * 0.26).fill(); text("×\(count)", p, r * 0.27, .white) }
    }
    private func drawBoost(_ g: CGContext, _ down: Bool, _ now: Double) {
        let c = boostAt, r = big / 2 * (down ? 0.82 : 0.86)
        if full {
            if let d = CGGradient(colorsSpace: CGColorSpaceCreateDeviceRGB(), colors: [rgb(0xffb02e, 0.8).cgColor, rgb(0xff6a1c, 0).cgColor] as CFArray, locations: [0.5, 1]) { g.drawRadialGradient(d, startCenter: c, startRadius: 0, endCenter: c, endRadius: r * 1.75, options: []) }
            for (scale, col) in [(CGFloat(1), rgb(0xff4a16)), (0.66, rgb(0xffb52e))] { for i in 0..<18 { flame(g, c, r, i, scale, col, now) } }
        }
        let ring = r + big * 0.055; (full ? rgb(0xfff6d8) : rgb(0x150c28, 0.8)).setStroke(); let o = disc(c, ring); o.lineWidth = big * 0.065; o.stroke()
        if !full, nitro > 0 { let a = UIBezierPath(arcCenter: c, radius: ring, startAngle: -.pi / 2, endAngle: -.pi / 2 + .pi * 2 * nitro, clockwise: true); a.lineWidth = big * 0.05; a.lineCapStyle = .round; rgb(0x7fe4ff).setStroke(); a.stroke() }
        ball(g, c, r, full ? [rgb(0xffd25a), rgb(0xff6f14), rgb(0xcf2408)] : [rgb(0x9fe6ff), rgb(0x2f8fe6), rgb(0x1b57ab)])
        if let i = UIImage(systemName: full ? "flame.fill" : "tornado", withConfiguration: UIImage.SymbolConfiguration(pointSize: r * 0.62, weight: .heavy))?.withTintColor(.white, renderingMode: .alwaysOriginal) { i.draw(at: CGPoint(x: c.x - i.size.width / 2, y: c.y - i.size.height / 2 - r * 0.14)) }
        text(full ? "NITRO" : "DRIFT", CGPoint(x: c.x, y: c.y + r * 0.5), r * 0.32, .white); if full { tag("BẤM!", CGPoint(x: c.x, y: c.y - r * 1.12), r * 0.2) }
    }
    /// Một lưỡi lửa: phía trên cao, phía dưới thấp, mỗi lưỡi bập bùng một nhịp
    private func flame(_ g: CGContext, _ c: CGPoint, _ r: CGFloat, _ i: Int, _ s: CGFloat, _ col: UIColor, _ now: Double) {
        let a = CGFloat(i) * .pi / 9, up = (1 + cos(a)) / 2, wave = CGFloat(sin(now * 11 + Double(i) * 2.4)), h = r * (0.34 + up * 0.36) * ([1, 0.78, 1.12][i % 3]) * (1 + wave * 0.2) * s, w = r * 0.24 * s, y = -r * 0.98, lean = wave * w * 0.5
        g.saveGState(); g.translateBy(x: c.x, y: c.y); g.rotate(by: a); let p = UIBezierPath(); p.move(to: CGPoint(x: -w, y: y + r * 0.1)); p.addCurve(to: CGPoint(x: lean, y: y - h), controlPoint1: CGPoint(x: -w * 1.2, y: y - h * 0.45), controlPoint2: CGPoint(x: -w * 0.1 + lean, y: y - h * 0.5)); p.addCurve(to: CGPoint(x: w, y: y + r * 0.1), controlPoint1: CGPoint(x: w * 0.4 + lean, y: y - h * 0.65), controlPoint2: CGPoint(x: w * 1.4, y: y - h * 0.4)); p.close(); col.setFill(); p.fill(); g.restoreGState()
    }
    private func label(_ s: String, _ size: CGFloat, _ color: UIColor) -> NSAttributedString { let f = UIFont.systemFont(ofSize: size, weight: .heavy); return NSAttributedString(string: s, attributes: [.font: f.fontDescriptor.withDesign(.rounded).map { UIFont(descriptor: $0, size: size) } ?? f, .foregroundColor: color]) }
    private func text(_ s: String, _ c: CGPoint, _ size: CGFloat, _ color: UIColor) { let a = label(s, size, color), z = a.size(); a.draw(at: CGPoint(x: c.x - z.width / 2, y: c.y - z.height / 2)) }
    private func tag(_ s: String, _ c: CGPoint, _ size: CGFloat) { let z = label(s, size, .black).size(), f = CGRect(x: c.x - z.width / 2 - size * 0.6, y: c.y - z.height / 2 - 2, width: z.width + size * 1.2, height: z.height + 4); rgb(0xffe27a).setFill(); UIBezierPath(roundedRect: f, cornerRadius: f.height / 2).fill(); text(s, c, size, rgb(0x4a2408)) }
}
private extension UIBezierPath {
    /// Cắt theo hình tròn đã kéo ngang quanh trục đứng x
    func addClip2(_ g: CGContext, stretch: CGFloat, about x: CGFloat) { apply(CGAffineTransform(translationX: x, y: 0).scaledBy(x: stretch, y: 1).translatedBy(x: -x, y: 0)); addClip() }
}

struct PadSurface: UIViewRepresentable {
    let link: Link; let accent: UIColor; let item: String; let count: Int; let nitro: CGFloat; let tilt: Bool
    final class Box { let motion = CMMotionManager(); deinit { motion.stopDeviceMotionUpdates() } }
    func makeCoordinator() -> Box { Box() }
    func makeUIView(context: Context) -> PadView { let v = PadView(); v.onInput = { [weak link] x, b in link?.input(x: x, bits: b) }; v.onTap = { [weak link] in link?.haptics.tap() }; return v }
    func updateUIView(_ v: PadView, context: Context) {
        v.accent = accent; v.item = item; v.count = count; v.nitro = nitro; v.tilt = tilt; let m = context.coordinator.motion
        if tilt, !m.isDeviceMotionActive, m.isDeviceMotionAvailable {
            m.deviceMotionUpdateInterval = 1 / 60
            m.startDeviceMotionUpdates(to: .main) { [weak v, weak link] d, _ in
                guard let g = d?.gravity, let v, let link else { return }
                // Góc xoay như vô lăng, đúng cho cả hai chiều cầm ngang
                let left = v.window?.windowScene?.interfaceOrientation == .landscapeLeft, a = atan2(left ? g.y : -g.y, hypot(g.x, g.z)), n = abs(a) < 0.04 ? 0 : (a - (a < 0 ? -0.04 : 0.04)) / 0.5, x = max(-1, min(1, n)); v.tiltX = x; link.input(x: x)
            }
        } else if !tilt, m.isDeviceMotionActive { m.stopDeviceMotionUpdates(); link.input(x: 0) }
    }
    static func dismantleUIView(_ v: PadView, coordinator: Box) { coordinator.motion.stopDeviceMotionUpdates() }
}
