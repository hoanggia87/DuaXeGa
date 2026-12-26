import CoreMotion
import SwiftUI
import UIKit

/// Tay cầm nhận nhiều ngón cùng lúc. Dùng UIKit vì cử chỉ SwiftUI không giữ được nhiều nút một lượt.
final class PadView: UIView {
    struct Button { let bit: Int, title: String, icon: String, color: UIColor, shoulder: Bool; var frame = CGRect.zero }
    var onInput: ((Double?, Int) -> Void)?, onTap: (() -> Void)?
    var accent = UIColor.systemRed { didSet { setNeedsDisplay() } }
    var itemIcon = "" { didSet { if itemIcon != oldValue { setNeedsDisplay() } } }
    /// Ống Nitro 0...1, đầy thì nút sáng hẳn lên
    var nitro = CGFloat(0) { didSet { if nitro != oldValue { setNeedsDisplay() } } }
    var tilt = false { didSet { if tilt != oldValue { stick = nil; setNeedsDisplay() } } }
    var tiltX = 0.0 { didSet { if tilt { setNeedsDisplay(stickRect.insetBy(dx: -90, dy: -90)) } } }
    private var buttons: [Button] = [
        .init(bit: Bit.nitro, title: "NITRO", icon: "bolt.fill", color: UIColor(red: 1, green: 0.6, blue: 0.24, alpha: 1), shoulder: false),
        .init(bit: Bit.brake, title: "PHANH", icon: "stop.fill", color: UIColor(red: 1, green: 0.54, blue: 0.48, alpha: 1), shoulder: false),
        .init(bit: Bit.drift, title: "DRIFT", icon: "tornado", color: UIColor(red: 0.44, green: 0.83, blue: 1, alpha: 1), shoulder: false),
        .init(bit: Bit.item, title: "ĐỒ", icon: "gift.fill", color: UIColor(red: 1, green: 0.84, blue: 0.29, alpha: 1), shoulder: false),
        .init(bit: Bit.look, title: "NHÌN SAU", icon: "", color: UIColor(red: 0.79, green: 0.72, blue: 1, alpha: 1), shoulder: true),
        .init(bit: Bit.drift, title: "DRIFT", icon: "", color: UIColor(red: 0.44, green: 0.83, blue: 1, alpha: 1), shoulder: true),
    ]
    private var held: [UITouch: Int] = [:], stick: UITouch?, origin = CGPoint.zero, knob = CGFloat(0), lastBits = 0
    private var radius: CGFloat { min(70, bounds.height * 0.19) }
    private var home: CGPoint { CGPoint(x: safeAreaInsets.left + bounds.width * 0.17, y: bounds.height * 0.63) }
    private var stickRect: CGRect { let c = stick == nil ? home : origin; return CGRect(x: c.x - radius, y: c.y - radius, width: radius * 2, height: radius * 2) }

    override init(frame: CGRect) { super.init(frame: frame); isMultipleTouchEnabled = true; backgroundColor = .clear; contentMode = .redraw }
    required init?(coder: NSCoder) { fatalError() }
    override func layoutSubviews() {
        super.layoutSubviews()
        let h = bounds.height, d = min(92, h * 0.25), c = CGPoint(x: bounds.width - safeAreaInsets.right - d * 1.55 - 6, y: h * 0.62), o = d * 0.86
        let at: [CGPoint] = [.init(x: c.x, y: c.y + o * 0.92), .init(x: c.x - o, y: c.y), .init(x: c.x + o, y: c.y), .init(x: c.x, y: c.y - o * 0.92)]
        for i in 0..<4 { buttons[i].frame = CGRect(x: at[i].x - d / 2, y: at[i].y - d / 2, width: d, height: d) }
        let w = bounds.width * 0.22, sh = h * 0.16
        buttons[4].frame = CGRect(x: safeAreaInsets.left + 10, y: 10, width: w, height: sh); buttons[5].frame = CGRect(x: bounds.width - safeAreaInsets.right - w - 10, y: 10, width: w, height: sh)
        setNeedsDisplay()
    }
    private func hit(_ p: CGPoint) -> Int? {
        buttons.indices.map { i -> (Int, CGFloat) in let f = buttons[i].frame, dx = (p.x - f.midX) / (f.width / 2), dy = (p.y - f.midY) / (f.height / 2); return (i, buttons[i].shoulder ? max(abs(dx), abs(dy)) * 1.15 : hypot(dx, dy)) }.filter { $0.1 < 1.35 }.min { $0.1 < $1.1 }?.0
    }
    override func touchesBegan(_ ts: Set<UITouch>, with e: UIEvent?) {
        for t in ts { let p = t.location(in: self); if let b = hit(p) { held[t] = b } else if stick == nil, !tilt, p.x < bounds.width * 0.46 { stick = t; origin = p; knob = 0 } }
        update()
    }
    override func touchesMoved(_ ts: Set<UITouch>, with e: UIEvent?) {
        for t in ts { let p = t.location(in: self); if t === stick { knob = max(-radius, min(radius, p.x - origin.x)) } else if let b = hit(p) { held[t] = b } else { held[t] = nil } } // Trượt ngón giữa các nút
        update()
    }
    override func touchesEnded(_ ts: Set<UITouch>, with e: UIEvent?) { for t in ts { held[t] = nil; if t === stick { stick = nil; knob = 0 } }; update() }
    override func touchesCancelled(_ ts: Set<UITouch>, with e: UIEvent?) { touchesEnded(ts, with: e) }
    private func update() {
        let bits = held.values.reduce(0) { $0 | buttons[$1].bit }; if bits & ~lastBits != 0 { onTap?() }; lastBits = bits
        let v = Double(knob / radius), a = abs(v), x = a < 0.1 ? 0 : (v < 0 ? -1 : 1) * pow((a - 0.1) / 0.9, 1.25)
        onInput?(tilt ? nil : x, bits); setNeedsDisplay()
    }
    override func draw(_ rect: CGRect) {
        let r = stickRect, base = UIBezierPath(ovalIn: r); UIColor.white.withAlphaComponent(0.08).setFill(); base.fill(); UIColor.white.withAlphaComponent(0.25).setStroke(); base.lineWidth = 3; base.stroke()
        let k = tilt ? CGFloat(tiltX) * radius : knob, n = radius * 0.46; accent.setFill(); UIBezierPath(ovalIn: CGRect(x: r.midX + k - n, y: r.midY - n, width: n * 2, height: n * 2)).fill()
        if tilt { text("NGHIÊNG ĐỂ LÁI", CGPoint(x: r.midX, y: r.maxY + 14), 12, .white.withAlphaComponent(0.7)) }
        let on = Set(held.values.map { buttons[$0].bit })
        for b in buttons {
            let p = b.shoulder ? UIBezierPath(roundedRect: b.frame, cornerRadius: 16) : UIBezierPath(ovalIn: b.frame), down = on.contains(b.bit); (down ? b.color : UIColor.white.withAlphaComponent(0.1)).setFill(); p.fill(); b.color.setStroke(); p.lineWidth = 3; p.stroke()
            let full = b.bit == Bit.nitro && nitro >= 1
            if b.bit == Bit.nitro, !down, nitro > 0, let c = UIGraphicsGetCurrentContext() { c.saveGState(); p.addClip(); b.color.withAlphaComponent(full ? 1 : 0.4).setFill(); c.fill(CGRect(x: b.frame.minX, y: b.frame.maxY - b.frame.height * nitro, width: b.frame.width, height: b.frame.height * nitro)); c.restoreGState(); if full { UIColor.white.setStroke(); p.lineWidth = 5; p.stroke() } }
            let ink = down || full ? UIColor.black : b.color; if b.shoulder { text(b.title, CGPoint(x: b.frame.midX, y: b.frame.midY), 15, ink); continue }
            if b.bit == Bit.item, !itemIcon.isEmpty { text(itemIcon, CGPoint(x: b.frame.midX, y: b.frame.midY - 7), 32, ink) }
            else if let i = UIImage(systemName: b.icon, withConfiguration: UIImage.SymbolConfiguration(pointSize: 24, weight: .bold))?.withTintColor(ink.withAlphaComponent(b.bit == Bit.item ? 0.35 : 1), renderingMode: .alwaysOriginal) { i.draw(at: CGPoint(x: b.frame.midX - i.size.width / 2, y: b.frame.midY - i.size.height / 2 - 8)) }
            text(b.title, CGPoint(x: b.frame.midX, y: b.frame.maxY - b.frame.height * 0.23), 12, ink)
        }
    }
    private func text(_ s: String, _ c: CGPoint, _ size: CGFloat, _ color: UIColor) { let f = UIFont.systemFont(ofSize: size, weight: .heavy), a = NSAttributedString(string: s, attributes: [.font: f.fontDescriptor.withDesign(.rounded).map { UIFont(descriptor: $0, size: size) } ?? f, .foregroundColor: color]), z = a.size(); a.draw(at: CGPoint(x: c.x - z.width / 2, y: c.y - z.height / 2)) }
}

struct PadSurface: UIViewRepresentable {
    let link: Link; let accent: UIColor; let item: String; let nitro: CGFloat; let tilt: Bool
    final class Box { let motion = CMMotionManager(); deinit { motion.stopDeviceMotionUpdates() } }
    func makeCoordinator() -> Box { Box() }
    func makeUIView(context: Context) -> PadView { let v = PadView(); v.onInput = { [weak link] x, b in link?.input(x: x, bits: b) }; v.onTap = { [weak link] in link?.haptics.tap() }; return v }
    func updateUIView(_ v: PadView, context: Context) {
        v.accent = accent; v.itemIcon = item; v.nitro = nitro; v.tilt = tilt; let m = context.coordinator.motion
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
