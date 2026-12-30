import AppKit
import Foundation

// Renders a JSON receipt into ESC * 24-dot double-density bytes with native macOS CoreText
// shaping so Kurdish Sorani RTL glyphs connect cleanly on any 58mm/80mm ESC/POS thermal printer.

struct ReceiptItem: Decodable {
    let name: String
    let quantity: Double
    let unit_type: String?
    let unit_price: Double
    let subtotal: Double
}

struct ReceiptInput: Decodable {
    let store_name: String
    let store_subtitle: String?
    let store_phone: String?
    let transaction_number: String
    let date: String
    let cashier_name: String?
    let customer_name: String?
    let payment_label: String
    let items: [ReceiptItem]
    let total: Double
    let paid: Double
    let change: Double
    let debt_due: Double
    let customer_total_debt: Double?
    let paper_width_mm: Int?
    let adaptive_dither: Bool?
    let show_logo: Bool?
    let footer: String?
}

func fmt(_ v: Double) -> String {
    let f = NumberFormatter()
    f.numberStyle = .decimal
    f.maximumFractionDigits = 0
    f.groupingSeparator = ","
    f.locale = Locale(identifier: "en_US")
    return f.string(from: NSNumber(value: v)) ?? String(Int(v))
}

func fmtQty(_ v: Double, _ unitType: String?) -> String {
    if unitType == "kg" {
        let f = NumberFormatter()
        f.numberStyle = .decimal
        f.minimumFractionDigits = 0
        f.maximumFractionDigits = 3
        f.locale = Locale(identifier: "en_US")
        return "\(f.string(from: NSNumber(value: v)) ?? String(v)) کگم"
    }
    return String(Int(round(v)))
}

guard CommandLine.arguments.count >= 3 else {
    fputs("Usage: escpos_kurdish <input.json> <output.bin>\n", stderr)
    exit(1)
}

let receipt = try JSONDecoder().decode(ReceiptInput.self, from: Data(contentsOf: URL(fileURLWithPath: CommandLine.arguments[1])))
let outPath = CommandLine.arguments[2]

let is58 = (receipt.paper_width_mm ?? 80) == 58
let widthPx = is58 ? 384 : 576
let marginX: CGFloat = is58 ? 10 : 24
let contentW = CGFloat(widthPx) - marginX * 2
let adaptiveDither = receipt.adaptive_dither ?? true
let showLogo = receipt.show_logo ?? (
    receipt.store_name.contains("شەهیدان") || receipt.store_name.lowercased().contains("shahidan")
)

func drawLogo(_ cg: CGContext, cx: CGFloat, topY: CGFloat, size: CGFloat) {
    let s = size / 240.0
    cg.saveGState()
    cg.translateBy(x: cx - size / 2, y: topY)
    cg.scaleBy(x: s, y: s)
    cg.setStrokeColor(NSColor.black.cgColor)
    cg.setFillColor(NSColor.black.cgColor)
    cg.setLineCap(.round)
    cg.setLineJoin(.round)

    cg.setLineWidth(10)
    cg.strokeEllipse(in: CGRect(x: 12, y: 12, width: 216, height: 216))
    cg.setLineWidth(3)
    cg.strokeEllipse(in: CGRect(x: 26, y: 26, width: 188, height: 188))

    cg.setLineWidth(8)
    cg.move(to: CGPoint(x: 48, y: 112))
    cg.addLine(to: CGPoint(x: 84, y: 64))
    cg.addLine(to: CGPoint(x: 108, y: 94))
    cg.addLine(to: CGPoint(x: 136, y: 54))
    cg.addLine(to: CGPoint(x: 192, y: 112))
    cg.strokePath()

    cg.setLineWidth(9)
    cg.move(to: CGPoint(x: 62, y: 118))
    cg.addLine(to: CGPoint(x: 178, y: 118))
    cg.addLine(to: CGPoint(x: 165, y: 168))
    cg.addLine(to: CGPoint(x: 75, y: 168))
    cg.closePath()
    cg.strokePath()

    cg.setLineWidth(8)
    cg.move(to: CGPoint(x: 88, y: 118))
    cg.addLine(to: CGPoint(x: 102, y: 94))
    cg.move(to: CGPoint(x: 152, y: 118))
    cg.addLine(to: CGPoint(x: 138, y: 94))
    cg.strokePath()

    cg.setLineWidth(6)
    cg.move(to: CGPoint(x: 94, y: 133))
    cg.addLine(to: CGPoint(x: 98, y: 153))
    cg.move(to: CGPoint(x: 120, y: 133))
    cg.addLine(to: CGPoint(x: 120, y: 153))
    cg.move(to: CGPoint(x: 146, y: 133))
    cg.addLine(to: CGPoint(x: 142, y: 153))
    cg.strokePath()

    let attrs: [NSAttributedString.Key: Any] = [
        .font: NSFont(name: "Arial-BoldMT", size: 15) ?? NSFont.boldSystemFont(ofSize: 15),
        .foregroundColor: NSColor.black,
    ]
    let str = NSAttributedString(string: "RAWANDUZ", attributes: attrs)
    let sz = str.size()
    cg.saveGState()
    cg.translateBy(x: 120 - sz.width / 2, y: 186 + sz.height / 2)
    cg.scaleBy(x: 1, y: -1)
    str.draw(at: .zero)
    cg.restoreGState()

    cg.restoreGState()
}

func makeFont(_ size: CGFloat, bold: Bool = false) -> NSFont {
    let names = bold ? ["GeezaPro-Bold", "Arial-BoldMT", "Tahoma-Bold"] : ["GeezaPro", "ArialMT", "Tahoma"]
    for n in names { if let f = NSFont(name: n, size: size) { return f } }
    return bold ? NSFont.boldSystemFont(ofSize: size) : NSFont.systemFont(ofSize: size)
}

func makeAttrs(_ size: CGFloat, bold: Bool = false, align: NSTextAlignment = .center, rtl: Bool = true) -> [NSAttributedString.Key: Any] {
    let p = NSMutableParagraphStyle()
    p.alignment = align
    p.baseWritingDirection = rtl ? .rightToLeft : .leftToRight
    p.lineBreakMode = .byWordWrapping
    return [.font: makeFont(size, bold: bold), .foregroundColor: NSColor.black, .paragraphStyle: p]
}

struct Line {
    let text: String
    let size: CGFloat
    let bold: Bool
    let align: NSTextAlignment
    let rtl: Bool
    let spaceAfter: CGFloat
    var isSep: Bool = false
}

let sTitle: CGFloat = is58 ? 28 : 38
let sSub: CGFloat = is58 ? 17 : 22
let sBody: CGFloat = is58 ? 17 : 21
let sMeta: CGFloat = is58 ? 15 : 20
let sTotal: CGFloat = is58 ? 22 : 28

var lines: [Line] = [
    Line(text: receipt.store_name, size: sTitle, bold: true, align: .center, rtl: true, spaceAfter: 4),
]
if let sub = receipt.store_subtitle, !sub.isEmpty {
    lines.append(Line(text: sub, size: sSub, bold: false, align: .center, rtl: false, spaceAfter: 4))
}
if let phone = receipt.store_phone, !phone.isEmpty {
    lines.append(Line(text: "Tel: \(phone)", size: sMeta - 2, bold: false, align: .center, rtl: false, spaceAfter: 6))
}
lines.append(Line(text: "", size: 1, bold: false, align: .center, rtl: true, spaceAfter: 10, isSep: true))
lines.append(Line(text: "ژمارەی پسوڵە:  \u{2066}\(receipt.transaction_number)\u{2069}", size: sMeta, bold: false, align: .right, rtl: true, spaceAfter: 7))
lines.append(Line(text: "بەروار:  \u{2066}\(receipt.date)\u{2069}", size: sMeta, bold: false, align: .right, rtl: true, spaceAfter: 7))
if let c = receipt.cashier_name, !c.isEmpty {
    lines.append(Line(text: "کاشێر:  \(c)", size: sMeta, bold: false, align: .right, rtl: true, spaceAfter: 7))
}
if let cust = receipt.customer_name, !cust.isEmpty {
    lines.append(Line(text: "کڕیار:  \(cust)", size: sMeta, bold: false, align: .right, rtl: true, spaceAfter: 7))
}
lines.append(Line(text: "جۆری پارەدان:  \(receipt.payment_label)", size: sMeta, bold: true, align: .right, rtl: true, spaceAfter: 8))
lines.append(Line(text: "", size: 1, bold: false, align: .center, rtl: true, spaceAfter: 10, isSep: true))

for it in receipt.items {
    let q = fmtQty(it.quantity, it.unit_type)
    lines.append(Line(text: "\(it.name)   —   \u{2066}\(q) × \(fmt(it.unit_price)) = \(fmt(it.subtotal)) IQD\u{2069}", size: sBody, bold: true, align: .right, rtl: true, spaceAfter: 8))
}

lines.append(Line(text: "", size: 1, bold: false, align: .center, rtl: true, spaceAfter: 10, isSep: true))
lines.append(Line(text: "کۆی گشتی:  \u{2066}\(fmt(receipt.total)) IQD\u{2069}", size: sTotal, bold: true, align: .right, rtl: true, spaceAfter: 8))
lines.append(Line(text: "پارەی دراو:  \u{2066}\(fmt(receipt.paid)) IQD\u{2069}", size: sBody, bold: false, align: .right, rtl: true, spaceAfter: 7))
if receipt.change > 0 {
    lines.append(Line(text: "پارەی گەڕاوە:  \u{2066}\(fmt(receipt.change)) IQD\u{2069}", size: sBody, bold: false, align: .right, rtl: true, spaceAfter: 7))
}
if receipt.debt_due > 0 {
    lines.append(Line(text: "قەرزی ماوە:  \u{2066}\(fmt(receipt.debt_due)) IQD\u{2069}", size: sBody, bold: true, align: .right, rtl: true, spaceAfter: 7))
}
if let totalDebt = receipt.customer_total_debt, totalDebt > 0 {
    lines.append(Line(text: "کۆی گشتی قەرز:  \u{2066}\(fmt(totalDebt)) IQD\u{2069}", size: sBody, bold: true, align: .right, rtl: true, spaceAfter: 7))
}
lines.append(Line(text: "", size: 1, bold: false, align: .center, rtl: true, spaceAfter: 12, isSep: true))
lines.append(Line(text: receipt.footer ?? "سوپاس بۆ سەردانەکەت", size: sBody + 1, bold: true, align: .center, rtl: true, spaceAfter: 4))
lines.append(Line(text: "Thank you for shopping with us", size: sMeta - 2, bold: false, align: .center, rtl: false, spaceAfter: 16))

func measure(_ line: Line) -> CGFloat {
    if line.isSep { return 12 + line.spaceAfter }
    let ns = NSAttributedString(string: line.text, attributes: makeAttrs(line.size, bold: line.bold, align: line.align, rtl: line.rtl))
    return ceil(ns.boundingRect(with: NSSize(width: contentW, height: 4000), options: [.usesLineFragmentOrigin, .usesFontLeading]).height) + line.spaceAfter
}

let logoSize: CGFloat = showLogo ? (is58 ? 112 : 144) : 0
let headerTopGap: CGFloat = 12
let heightPx = Int(ceil(headerTopGap + (showLogo ? logoSize + 10 : 0) + lines.reduce(0) { $0 + measure($1) })) + 16

let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: widthPx, pixelsHigh: heightPx,
    bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false,
    colorSpaceName: .deviceRGB, bytesPerRow: widthPx * 4, bitsPerPixel: 32)!
let gctx = NSGraphicsContext(bitmapImageRep: rep)!
NSGraphicsContext.saveGraphicsState()
NSGraphicsContext.current = gctx
let cg = gctx.cgContext
cg.translateBy(x: 0, y: CGFloat(heightPx))
cg.scaleBy(x: 1, y: -1)
cg.setFillColor(NSColor.white.cgColor)
cg.fill(CGRect(x: 0, y: 0, width: widthPx, height: heightPx))

var y: CGFloat = headerTopGap
if showLogo {
    drawLogo(cg, cx: CGFloat(widthPx) / 2, topY: y, size: logoSize)
    y += logoSize + 10
}

for line in lines {
    if line.isSep {
        y += 6
        cg.saveGState()
        cg.setStrokeColor(NSColor.black.cgColor)
        cg.setLineWidth(1.5)
        cg.setLineDash(phase: 0, lengths: [6, 10])
        cg.move(to: CGPoint(x: marginX, y: y))
        cg.addLine(to: CGPoint(x: marginX + contentW, y: y))
        cg.strokePath()
        cg.restoreGState()
        y += 6 + line.spaceAfter
    } else {
        let attrs = makeAttrs(line.size, bold: line.bold, align: line.align, rtl: line.rtl)
        let ns = NSAttributedString(string: line.text, attributes: attrs)
        let h = ceil(ns.boundingRect(with: NSSize(width: contentW, height: 4000), options: [.usesLineFragmentOrigin, .usesFontLeading]).height)
        cg.saveGState()
        cg.translateBy(x: marginX, y: y + h)
        cg.scaleBy(x: 1, y: -1)
        ns.draw(in: NSRect(x: 0, y: 0, width: contentW, height: h))
        cg.restoreGState()
        y += h + line.spaceAfter
    }
}
NSGraphicsContext.restoreGraphicsState()

let raw = rep.bitmapData!
var rowCounts = [Int](repeating: 0, count: heightPx)
if adaptiveDither {
    for row in 0..<heightPx {
        var cnt = 0
        for x in 0..<widthPx {
            let idx = (row * widthPx + x) * 4
            let lum = 0.299 * Double(raw[idx]) + 0.587 * Double(raw[idx + 1]) + 0.114 * Double(raw[idx + 2])
            if lum < 200 { cnt += 1 }
        }
        rowCounts[row] = cnt
    }
}

var esc = Data([0x1B, 0x40, 0x1B, 0x33, 24])
for bandY in stride(from: 0, to: heightPx, by: 24) {
    esc.append(contentsOf: [0x1B, 0x2A, 33, UInt8(widthPx & 0xFF), UInt8((widthPx >> 8) & 0xFF)])
    for x in 0..<widthPx {
        for k in 0..<3 {
            var b: UInt8 = 0
            for bit in 0..<8 {
                let row = bandY + k * 8 + bit
                if row < heightPx {
                    var allow = true
                    if adaptiveDither {
                        let c = rowCounts[row]
                        if c > 140 { allow = ((x + row) % 2) == 0 }
                        else if c > 75 { allow = ((x + row) % 3) != 0 }
                    }
                    if allow {
                        let idx = (row * widthPx + x) * 4
                        let lum = 0.299 * Double(raw[idx]) + 0.587 * Double(raw[idx + 1]) + 0.114 * Double(raw[idx + 2])
                        if lum < 200 { b |= UInt8(1 << (7 - bit)) }
                    }
                }
            }
            esc.append(b)
        }
    }
    esc.append(0x0A)
}
esc.append(contentsOf: [0x1B, 0x32, 0x1B, 0x64, 0x04, 0x1D, 0x56, 0x41, 0x03])
if receipt.debt_due <= 0 && !receipt.transaction_number.hasPrefix("TEST-") {
    esc.append(contentsOf: [0x1B, 0x70, 0x00, 0x19, 0xFA])
}
try esc.write(to: URL(fileURLWithPath: outPath))
print("OK \(widthPx)x\(heightPx) \(esc.count)")
