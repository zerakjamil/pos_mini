using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Drawing.Printing;
using System.Globalization;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Web.Script.Serialization;

// Silent direct ESC/POS thermal receipt printer for Windows.
// Uses built-in .NET System.Drawing (shapes Kurdish Sorani RTL natively via GDI+)
// and winspool.drv RAW printing so zero browser print dialog ever appears.
// Compile with: csc.exe /target:exe /out:POSMiniPrint.exe /r:System.Drawing.dll /r:System.Web.Extensions.dll POSMiniPrint.cs

namespace POSMiniPrint
{
    public class ReceiptItem
    {
        public string name { get; set; }
        public double quantity { get; set; }
        public string unit_type { get; set; }
        public double unit_price { get; set; }
        public double subtotal { get; set; }
    }

    public class ReceiptInput
    {
        public string store_name { get; set; }
        public string store_subtitle { get; set; }
        public string store_phone { get; set; }
        public string transaction_number { get; set; }
        public string date { get; set; }
        public string cashier_name { get; set; }
        public string customer_name { get; set; }
        public string payment_label { get; set; }
        public List<ReceiptItem> items { get; set; }
        public double total { get; set; }
        public double paid { get; set; }
        public double change { get; set; }
        public double debt_due { get; set; }
        public double customer_total_debt { get; set; }
        public int paper_width_mm { get; set; }
        public bool adaptive_dither { get; set; }
        public bool show_logo { get; set; }
        public string footer { get; set; }
        public string printer_name { get; set; }
    }

    static class RawPrinterHelper
    {
        [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
        public class DOCINFO
        {
            [MarshalAs(UnmanagedType.LPWStr)] public string pDocName;
            [MarshalAs(UnmanagedType.LPWStr)] public string pOutputFile;
            [MarshalAs(UnmanagedType.LPWStr)] public string pDataType;
        }

        [DllImport("winspool.Drv", EntryPoint = "OpenPrinterW", SetLastError = true, CharSet = CharSet.Unicode)]
        public static extern bool OpenPrinter(string szPrinter, out IntPtr hPrinter, IntPtr pd);

        [DllImport("winspool.Drv", SetLastError = true)]
        public static extern bool ClosePrinter(IntPtr hPrinter);

        [DllImport("winspool.Drv", EntryPoint = "StartDocPrinterW", SetLastError = true, CharSet = CharSet.Unicode)]
        public static extern bool StartDocPrinter(IntPtr hPrinter, int level, [In, MarshalAs(UnmanagedType.LPStruct)] DOCINFO di);

        [DllImport("winspool.Drv", SetLastError = true)]
        public static extern bool EndDocPrinter(IntPtr hPrinter);

        [DllImport("winspool.Drv", SetLastError = true)]
        public static extern bool StartPagePrinter(IntPtr hPrinter);

        [DllImport("winspool.Drv", SetLastError = true)]
        public static extern bool EndPagePrinter(IntPtr hPrinter);

        [DllImport("winspool.Drv", SetLastError = true)]
        public static extern bool WritePrinter(IntPtr hPrinter, IntPtr pBytes, int dwCount, out int dwWritten);

        public static bool SendBytes(string printerName, byte[] bytes, out string error)
        {
            error = null;
            IntPtr hPrinter;
            if (!OpenPrinter(printerName, out hPrinter, IntPtr.Zero))
            {
                error = "Could not open printer '" + printerName + "' (err " + Marshal.GetLastWin32Error() + ")";
                return false;
            }
            try
            {
                var di = new DOCINFO { pDocName = "POS Mini Receipt", pDataType = "RAW" };
                if (!StartDocPrinter(hPrinter, 1, di))
                {
                    error = "StartDocPrinter failed (err " + Marshal.GetLastWin32Error() + ")";
                    return false;
                }
                try
                {
                    if (!StartPagePrinter(hPrinter))
                    {
                        error = "StartPagePrinter failed (err " + Marshal.GetLastWin32Error() + ")";
                        return false;
                    }
                    try
                    {
                        IntPtr pUnmanaged = Marshal.AllocCoTaskMem(bytes.Length);
                        try
                        {
                            Marshal.Copy(bytes, 0, pUnmanaged, bytes.Length);
                            int written;
                            if (!WritePrinter(hPrinter, pUnmanaged, bytes.Length, out written))
                            {
                                error = "WritePrinter failed (err " + Marshal.GetLastWin32Error() + ")";
                                return false;
                            }
                        }
                        finally { Marshal.FreeCoTaskMem(pUnmanaged); }
                    }
                    finally { EndPagePrinter(hPrinter); }
                }
                finally { EndDocPrinter(hPrinter); }
            }
            finally { ClosePrinter(hPrinter); }
            return true;
        }
    }

    class Program
    {
        static string Fmt(double v)
        {
            return Math.Round(v).ToString("#,0", CultureInfo.InvariantCulture);
        }

        static string FmtQty(double v, string unitType)
        {
            if (unitType == "kg")
            {
                return v.ToString("0.###", CultureInfo.InvariantCulture) + " کگم";
            }
            return Math.Round(v).ToString("0", CultureInfo.InvariantCulture);
        }

        static string DetectPrinter(string preferred)
        {
            var printers = new List<string>();
            foreach (string p in PrinterSettings.InstalledPrinters)
            {
                printers.Add(p);
            }
            if (printers.Count == 0) return null;

            if (!string.IsNullOrWhiteSpace(preferred))
            {
                foreach (var p in printers)
                {
                    if (string.Equals(p, preferred.Trim(), StringComparison.OrdinalIgnoreCase)) return p;
                }
                foreach (var p in printers)
                {
                    if (p.IndexOf(preferred.Trim(), StringComparison.OrdinalIgnoreCase) >= 0) return p;
                }
            }

            string[] hints = { "pos-80", "pos80", "printer-80", "ax81", "axis", "xprinter", "thermal", "receipt", "epson tm", "bixolon", "star tsp", "pos-58", "pos58", "58mm", "80mm" };
            foreach (var p in printers)
            {
                if (IsVirtualPrinter(p)) continue;
                foreach (var h in hints)
                {
                    if (p.IndexOf(h, StringComparison.OrdinalIgnoreCase) >= 0) return p;
                }
            }

            var defaultSettings = new PrinterSettings();
            if (!string.IsNullOrWhiteSpace(defaultSettings.PrinterName) && !IsVirtualPrinter(defaultSettings.PrinterName))
            {
                return defaultSettings.PrinterName;
            }
            foreach (var p in printers)
            {
                if (!IsVirtualPrinter(p)) return p;
            }
            return null;
        }

        static bool IsVirtualPrinter(string name)
        {
            if (string.IsNullOrWhiteSpace(name)) return true;
            string n = name.ToLowerInvariant();
            return n.Contains("pdf") || n.Contains("xps") || n.Contains("onenote") || n.Contains("fax") || n.Contains("send to");
        }

        static void DrawLogo(Graphics g, float cx, float topY, float size)
        {
            float s = size / 240f;
            var state = g.Save();
            g.TranslateTransform(cx - size / 2f, topY);
            g.ScaleTransform(s, s);
            g.SmoothingMode = SmoothingMode.AntiAlias;

            using (var pen10 = new Pen(Color.Black, 10f) { LineJoin = LineJoin.Round, StartCap = LineCap.Round, EndCap = LineCap.Round })
            using (var pen8 = new Pen(Color.Black, 8f) { LineJoin = LineJoin.Round, StartCap = LineCap.Round, EndCap = LineCap.Round })
            using (var pen6 = new Pen(Color.Black, 6f) { LineJoin = LineJoin.Round, StartCap = LineCap.Round, EndCap = LineCap.Round })
            using (var pen3 = new Pen(Color.Black, 3f))
            {
                g.DrawEllipse(pen10, 12, 12, 216, 216);
                g.DrawEllipse(pen3, 26, 26, 188, 188);
                g.DrawLines(pen8, new[] { new PointF(48, 112), new PointF(84, 64), new PointF(108, 94), new PointF(136, 54), new PointF(192, 112) });
                g.DrawPolygon(pen8, new[] { new PointF(62, 118), new PointF(178, 118), new PointF(165, 168), new PointF(75, 168) });
                g.DrawLine(pen8, 88, 118, 102, 94);
                g.DrawLine(pen8, 152, 118, 138, 94);
                g.DrawLine(pen6, 94, 133, 98, 153);
                g.DrawLine(pen6, 120, 133, 120, 153);
                g.DrawLine(pen6, 146, 133, 142, 153);
            }
            using (var font = new Font("Arial", 15f, FontStyle.Bold, GraphicsUnit.Pixel))
            using (var sf = new StringFormat { Alignment = StringAlignment.Center })
            {
                g.DrawString("RAWANDUZ", font, Brushes.Black, new RectangleF(0, 178, 240, 24), sf);
            }
            g.Restore(state);
        }

        class LineItem
        {
            public string Text;
            public float Size;
            public bool Bold;
            public StringAlignment Align;
            public bool Rtl;
            public float SpaceAfter;
            public bool IsSep;
        }

        static byte[] RenderReceipt(ReceiptInput r)
        {
            bool is58 = r.paper_width_mm == 58;
            int widthPx = is58 ? 384 : 576;
            float marginX = is58 ? 10f : 24f;
            float contentW = widthPx - marginX * 2f;
            bool showLogo = r.show_logo || (!string.IsNullOrEmpty(r.store_name) && (r.store_name.Contains("شەهیدان") || r.store_name.ToLowerInvariant().Contains("shahidan")));

            float sTitle = is58 ? 26f : 36f;
            float sSub = is58 ? 16f : 21f;
            float sBody = is58 ? 16f : 20f;
            float sMeta = is58 ? 14f : 19f;
            float sTotal = is58 ? 21f : 26f;

            var lines = new List<LineItem>
            {
                new LineItem { Text = r.store_name ?? "POS Mini", Size = sTitle, Bold = true, Align = StringAlignment.Center, Rtl = true, SpaceAfter = 4 }
            };
            if (!string.IsNullOrWhiteSpace(r.store_subtitle))
                lines.Add(new LineItem { Text = r.store_subtitle, Size = sSub, Bold = false, Align = StringAlignment.Center, Rtl = false, SpaceAfter = 4 });
            if (!string.IsNullOrWhiteSpace(r.store_phone))
                lines.Add(new LineItem { Text = "Tel: " + r.store_phone, Size = sMeta - 2, Bold = false, Align = StringAlignment.Center, Rtl = false, SpaceAfter = 6 });

            lines.Add(new LineItem { IsSep = true, SpaceAfter = 10 });
            lines.Add(new LineItem { Text = "ژمارەی پسوڵە:  \u2066" + r.transaction_number + "\u2069", Size = sMeta, Align = StringAlignment.Far, Rtl = true, SpaceAfter = 6 });
            lines.Add(new LineItem { Text = "بەروار:  \u2066" + r.date + "\u2069", Size = sMeta, Align = StringAlignment.Far, Rtl = true, SpaceAfter = 6 });
            if (!string.IsNullOrWhiteSpace(r.cashier_name))
                lines.Add(new LineItem { Text = "کاشێر:  " + r.cashier_name, Size = sMeta, Align = StringAlignment.Far, Rtl = true, SpaceAfter = 6 });
            if (!string.IsNullOrWhiteSpace(r.customer_name))
                lines.Add(new LineItem { Text = "کڕیار:  " + r.customer_name, Size = sMeta, Align = StringAlignment.Far, Rtl = true, SpaceAfter = 6 });
            lines.Add(new LineItem { Text = "جۆری پارەدان:  " + (r.payment_label ?? "نەقد"), Size = sMeta, Bold = true, Align = StringAlignment.Far, Rtl = true, SpaceAfter = 8 });

            lines.Add(new LineItem { IsSep = true, SpaceAfter = 10 });
            if (r.items != null)
            {
                foreach (var it in r.items)
                {
                    string q = FmtQty(it.quantity, it.unit_type);
                    lines.Add(new LineItem { Text = it.name + "   —   \u2066" + q + " × " + Fmt(it.unit_price) + " = " + Fmt(it.subtotal) + " IQD\u2069", Size = sBody, Bold = true, Align = StringAlignment.Far, Rtl = true, SpaceAfter = 8 });
                }
            }
            lines.Add(new LineItem { IsSep = true, SpaceAfter = 10 });
            lines.Add(new LineItem { Text = "کۆی گشتی:  \u2066" + Fmt(r.total) + " IQD\u2069", Size = sTotal, Bold = true, Align = StringAlignment.Far, Rtl = true, SpaceAfter = 8 });
            lines.Add(new LineItem { Text = "پارەی دراو:  \u2066" + Fmt(r.paid) + " IQD\u2069", Size = sBody, Align = StringAlignment.Far, Rtl = true, SpaceAfter = 6 });
            if (r.change > 0)
                lines.Add(new LineItem { Text = "پارەی گەڕاوە:  \u2066" + Fmt(r.change) + " IQD\u2069", Size = sBody, Align = StringAlignment.Far, Rtl = true, SpaceAfter = 6 });
            if (r.debt_due > 0)
                lines.Add(new LineItem { Text = "قەرزی ماوە:  \u2066" + Fmt(r.debt_due) + " IQD\u2069", Size = sBody, Bold = true, Align = StringAlignment.Far, Rtl = true, SpaceAfter = 6 });
            if (r.customer_total_debt > 0)
                lines.Add(new LineItem { Text = "کۆی گشتی قەرز:  \u2066" + Fmt(r.customer_total_debt) + " IQD\u2069", Size = sBody, Bold = true, Align = StringAlignment.Far, Rtl = true, SpaceAfter = 6 });

            lines.Add(new LineItem { IsSep = true, SpaceAfter = 10 });
            lines.Add(new LineItem { Text = r.footer ?? "سوپاس بۆ سەردانەکەت", Size = sBody + 1, Bold = true, Align = StringAlignment.Center, Rtl = true, SpaceAfter = 4 });
            lines.Add(new LineItem { Text = "Thank you for shopping with us", Size = sMeta - 2, Align = StringAlignment.Center, Rtl = false, SpaceAfter = 14 });

            float logoSize = showLogo ? (is58 ? 112f : 144f) : 0f;
            float totalH = 12f + (showLogo ? logoSize + 10f : 0f);

            using (var tmp = new Bitmap(widthPx, 10))
            using (var mg = Graphics.FromImage(tmp))
            {
                foreach (var ln in lines)
                {
                    if (ln.IsSep) { totalH += 12f + ln.SpaceAfter; continue; }
                    using (var font = new Font("Tahoma", ln.Size, ln.Bold ? FontStyle.Bold : FontStyle.Regular, GraphicsUnit.Pixel))
                    using (var sf = new StringFormat { Alignment = ln.Align, FormatFlags = ln.Rtl ? StringFormatFlags.DirectionRightToLeft : 0 })
                    {
                        var sz = mg.MeasureString(ln.Text, font, (int)contentW, sf);
                        totalH += (float)Math.Ceiling(sz.Height) + ln.SpaceAfter;
                    }
                }
            }

            int heightPx = (int)Math.Ceiling(totalH) + 16;
            using (var bmp = new Bitmap(widthPx, heightPx, PixelFormat.Format32bppArgb))
            using (var g = Graphics.FromImage(bmp))
            {
                g.Clear(Color.White);
                g.TextRenderingHint = System.Drawing.Text.TextRenderingHint.AntiAliasGridFit;
                float y = 12f;
                if (showLogo)
                {
                    DrawLogo(g, widthPx / 2f, y, logoSize);
                    y += logoSize + 10f;
                }
                using (var dashPen = new Pen(Color.Black, 1.5f) { DashPattern = new[] { 4f, 6f } })
                {
                    foreach (var ln in lines)
                    {
                        if (ln.IsSep)
                        {
                            y += 6f;
                            g.DrawLine(dashPen, marginX, y, marginX + contentW, y);
                            y += 6f + ln.SpaceAfter;
                            continue;
                        }
                        using (var font = new Font("Tahoma", ln.Size, ln.Bold ? FontStyle.Bold : FontStyle.Regular, GraphicsUnit.Pixel))
                        using (var sf = new StringFormat { Alignment = ln.Align, FormatFlags = ln.Rtl ? StringFormatFlags.DirectionRightToLeft : 0 })
                        {
                            var sz = g.MeasureString(ln.Text, font, (int)contentW, sf);
                            float h = (float)Math.Ceiling(sz.Height);
                            g.DrawString(ln.Text, font, Brushes.Black, new RectangleF(marginX, y, contentW, h + 4), sf);
                            y += h + ln.SpaceAfter;
                        }
                    }
                }

                // Convert to ESC * 24-dot double density with optional adaptive density
                int[] rowCounts = new int[heightPx];
                if (r.adaptive_dither)
                {
                    for (int row = 0; row < heightPx; row++)
                    {
                        int cnt = 0;
                        for (int x = 0; x < widthPx; x++)
                        {
                            var c = bmp.GetPixel(x, row);
                            double lum = 0.299 * c.R + 0.587 * c.G + 0.114 * c.B;
                            if (lum < 200) cnt++;
                        }
                        rowCounts[row] = cnt;
                    }
                }

                var ms = new MemoryStream();
                ms.Write(new byte[] { 0x1B, 0x40, 0x1B, 0x33, 24 }, 0, 5);
                for (int bandY = 0; bandY < heightPx; bandY += 24)
                {
                    ms.Write(new byte[] { 0x1B, 0x2A, 33, (byte)(widthPx & 0xFF), (byte)((widthPx >> 8) & 0xFF) }, 0, 5);
                    for (int x = 0; x < widthPx; x++)
                    {
                        for (int k = 0; k < 3; k++)
                        {
                            byte b = 0;
                            for (int bit = 0; bit < 8; bit++)
                            {
                                int row = bandY + k * 8 + bit;
                                if (row < heightPx)
                                {
                                    bool allow = true;
                                    if (r.adaptive_dither)
                                    {
                                        int rc = rowCounts[row];
                                        if (rc > 140) allow = ((x + row) % 2) == 0;
                                        else if (rc > 75) allow = ((x + row) % 3) != 0;
                                    }
                                    if (allow)
                                    {
                                        var c = bmp.GetPixel(x, row);
                                        double lum = 0.299 * c.R + 0.587 * c.G + 0.114 * c.B;
                                        if (lum < 200) b |= (byte)(1 << (7 - bit));
                                    }
                                }
                            }
                            ms.WriteByte(b);
                        }
                    }
                    ms.WriteByte(0x0A);
                }
                ms.Write(new byte[] { 0x1B, 0x32, 0x1B, 0x64, 0x04, 0x1D, 0x56, 0x41, 0x03 }, 0, 9);
                // Optional RJ11 cash drawer kick pulse (ESC p 0 25 250) on cash/partial sales when enabled
                if (r.debt_due <= 0)
                {
                    ms.Write(new byte[] { 0x1B, 0x70, 0x00, 0x19, 0xFA }, 0, 5);
                }
                return ms.ToArray();
            }
        }

        static int Main(string[] args)
        {
            var js = new JavaScriptSerializer();
            if (args.Length >= 1 && args[0] == "--detect")
            {
                string preferred = args.Length >= 2 ? args[1] : null;
                string found = DetectPrinter(preferred);
                var all = new List<string>();
                foreach (string p in PrinterSettings.InstalledPrinters) all.Add(p);
                Console.WriteLine(js.Serialize(new { found = !string.IsNullOrEmpty(found), printer = found, printers = all }));
                return 0;
            }

            if (args.Length < 1 || !File.Exists(args[0]))
            {
                Console.WriteLine(js.Serialize(new { ok = false, error = "Receipt JSON file missing" }));
                return 1;
            }

            try
            {
                string json = File.ReadAllText(args[0], Encoding.UTF8);
                var receipt = js.Deserialize<ReceiptInput>(json);
                if (receipt.paper_width_mm == 0) receipt.paper_width_mm = 80;
                string printerName = DetectPrinter(receipt.printer_name);
                if (string.IsNullOrEmpty(printerName))
                {
                    Console.WriteLine(js.Serialize(new { ok = false, error = "No Windows printer installed" }));
                    return 1;
                }

                byte[] escBytes = RenderReceipt(receipt);
                string err;
                if (!RawPrinterHelper.SendBytes(printerName, escBytes, out err))
                {
                    Console.WriteLine(js.Serialize(new { ok = false, error = err, printer = printerName }));
                    return 1;
                }
                Console.WriteLine(js.Serialize(new { ok = true, bytes = escBytes.Length, printer = printerName }));
                return 0;
            }
            catch (Exception ex)
            {
                Console.WriteLine(js.Serialize(new { ok = false, error = ex.Message }));
                return 1;
            }
        }
    }
}
