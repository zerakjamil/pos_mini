import { CartItem } from '../types/cashier';

interface ReceiptItem {
    name: string;
    quantity: number;
    price: number;
    subtotal: number;
}

interface ReceiptData {
    storeName?: string;
    storePhone?: string;
    storeAddress?: string;
    ledgerLabel?: string;
    transactionNumber: string;
    date?: string;
    cashierName?: string;
    customerName?: string;
    paymentStatus?: string;
    items: ReceiptItem[];
    total: number;
    amountPaid?: number;
    change?: number;
    remainingDebt?: number;
    paperWidth?: '58mm' | '80mm';
    isRtl?: boolean;
    autoPrint?: boolean;
}

export const shouldAutoPrintReceipt = (total: number, receiptMinAmount?: number): boolean => {
    const threshold = Number(receiptMinAmount ?? 5000);
    if (!Number.isFinite(threshold) || threshold <= 0) {
        return true;
    }
    return Number(total) > threshold;
};

export const printThermalReceipt = (data: ReceiptData): boolean => {
    const paperWidth = data.paperWidth === '58mm' ? '58mm' : '80mm';
    const bodyWidthPx = paperWidth === '58mm' ? 210 : 288;
    const win = window.open('', '_blank', `width=${paperWidth === '58mm' ? 300 : 360},height=680`);
    if (!win) {
        return false;
    }

    const dir = data.isRtl ? 'rtl' : 'ltr';
    const alignStart = data.isRtl ? 'right' : 'left';
    const alignEnd = data.isRtl ? 'left' : 'right';
    const dateStr = data.date || new Date().toLocaleString();
    const storeName = data.storeName || 'POS Mini';

    const rowsHtml = data.items
        .map(
            (item) => `
        <tr>
            <td style="text-align:${alignStart}; padding:3px 0; vertical-align:top;">
                <div class="item-name">${escapeHtml(item.name)}</div>
                <div class="item-meta">${item.quantity} × ${Number(item.price).toLocaleString()}</div>
            </td>
            <td style="text-align:${alignEnd}; padding:3px 0; vertical-align:top; white-space:nowrap; font-variant-numeric:tabular-nums;">
                ${Number(item.subtotal).toLocaleString()}
            </td>
        </tr>`
        )
        .join('');

    const statusLabel =
        data.paymentStatus === 'debt'
            ? data.isRtl
                ? 'قەرز'
                : 'Credit (Debt)'
            : data.paymentStatus === 'partial'
              ? data.isRtl
                  ? 'بەشەکی'
                  : 'Partial'
              : data.isRtl
                ? 'نەقد'
                : 'Cash';

    const html = `<!doctype html>
<html dir="${dir}">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(data.transactionNumber)}</title>
  <style>
    @page { size: ${paperWidth} auto; margin: 2mm; }
    * { box-sizing: border-box; }
    body {
      font-family: ${data.isRtl ? "Tahoma, Arial, sans-serif" : "'Courier New', Courier, monospace"};
      font-size: ${paperWidth === '58mm' ? '10.5px' : '11.5px'};
      line-height: 1.35;
      color: #000;
      background: #fff;
      margin: 0 auto;
      padding: 6px;
      width: ${bodyWidthPx}px;
      max-width: 100%;
    }
    .center { text-align: center; }
    .muted { color: #333; font-size: ${paperWidth === '58mm' ? '9.5px' : '10.5px'}; }
    .sep { border: none; border-top: 1px dashed #000; margin: 7px 0; }
    .sep-solid { border: none; border-top: 1px solid #000; margin: 7px 0; }
    .store-name { font-size: ${paperWidth === '58mm' ? '14px' : '16px'}; font-weight: bold; letter-spacing: 0.3px; }
    .item-name { font-weight: 600; word-break: break-word; }
    .item-meta { font-size: ${paperWidth === '58mm' ? '9.5px' : '10px'}; color: #444; font-variant-numeric: tabular-nums; }
    table { width: 100%; border-collapse: collapse; }
    th { border-bottom: 1px solid #000; padding: 3px 0; font-size: 10px; text-transform: uppercase; }
    .row { display: flex; justify-content: space-between; gap: 6px; margin: 2px 0; font-variant-numeric: tabular-nums; }
    .total { font-size: ${paperWidth === '58mm' ? '13.5px' : '15px'}; font-weight: bold; margin: 4px 0; }
    .btns { margin-top: 14px; display: flex; gap: 8px; justify-content: center; }
    button { padding: 6px 14px; cursor: pointer; font-size: 12px; border: 1px solid #333; background: #fff; }
    @media print {
      body { width: 100%; padding: 0; margin: 0; }
      .btns { display: none; }
    }
  </style>
</head>
<body>
  <div class="center">
    <div class="store-name">${escapeHtml(storeName)}</div>
    ${data.ledgerLabel ? `<div class="muted">${escapeHtml(data.ledgerLabel)}</div>` : ''}
    ${data.storeAddress ? `<div class="muted">${escapeHtml(data.storeAddress)}</div>` : ''}
    ${data.storePhone ? `<div class="muted">${escapeHtml(data.storePhone)}</div>` : ''}
  </div>
  <hr class="sep" />
  <div class="row"><span>${data.isRtl ? 'ژمارەی پسوڵە' : 'Receipt #'}</span><span>${escapeHtml(data.transactionNumber)}</span></div>
  <div class="row"><span>${data.isRtl ? 'بەروار' : 'Date'}</span><span>${escapeHtml(dateStr)}</span></div>
  ${data.cashierName ? `<div class="row"><span>${data.isRtl ? 'کاشێر' : 'Cashier'}</span><span>${escapeHtml(data.cashierName)}</span></div>` : ''}
  ${data.customerName ? `<div class="row"><span>${data.isRtl ? 'کڕیار' : 'Customer'}</span><span>${escapeHtml(data.customerName)}</span></div>` : ''}
  <div class="row"><span>${data.isRtl ? 'جۆری پارەدان' : 'Payment'}</span><span>${escapeHtml(statusLabel)}</span></div>
  <hr class="sep-solid" />
  <table>
    <thead>
      <tr>
        <th style="text-align:${alignStart};">${data.isRtl ? 'کاڵا' : 'Item'}</th>
        <th style="text-align:${alignEnd};">${data.isRtl ? 'کۆ' : 'Total'}</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>
  <hr class="sep-solid" />
  <div class="row total">
    <span>${data.isRtl ? 'کۆی گشتی' : 'TOTAL'}</span>
    <span>${Number(data.total).toLocaleString()} IQD</span>
  </div>
  <div class="row">
    <span>${data.isRtl ? 'دراو' : 'Paid'}</span>
    <span>${Number(data.amountPaid ?? 0).toLocaleString()} IQD</span>
  </div>
  ${(data.change ?? 0) > 0 ? `<div class="row"><span>${data.isRtl ? 'گەڕاوە' : 'Change'}</span><span>${Number(data.change).toLocaleString()} IQD</span></div>` : ''}
  ${(data.remainingDebt ?? 0) > 0 ? `<div class="row" style="font-weight:bold;"><span>${data.isRtl ? 'قەرزی ماوە' : 'Debt Due'}</span><span>${Number(data.remainingDebt).toLocaleString()} IQD</span></div>` : ''}
  <hr class="sep" />
  <div class="center muted" style="margin-top:6px;">
    ${data.isRtl ? 'سوپاس بۆ سەردانەکەت' : 'Thank you for shopping with us'}
  </div>
  <div class="btns">
    <button onclick="window.print()">${data.isRtl ? 'چاپکردن' : 'Print'}</button>
    <button onclick="window.close()">${data.isRtl ? 'داخستن' : 'Close'}</button>
  </div>
  ${data.autoPrint ? '<script>window.addEventListener("load", function(){ setTimeout(function(){ window.print(); }, 250); });</script>' : ''}
</body>
</html>`;

    win.document.open();
    win.document.write(html);
    win.document.close();
    win.focus();
    return true;
};

export const printReceiptByTransactionNumber = async (
    transactionNumber: string,
    options?: {
        storeName?: string;
        storePhone?: string;
        storeAddress?: string;
        paperWidth?: '58mm' | '80mm';
        receiptMinAmount?: number;
        force?: boolean;
        isRtl?: boolean;
        onSkipped?: (sale: any) => void;
    }
): Promise<void> => {
    try {
        const response = await fetch(`/api/sales/${encodeURIComponent(transactionNumber)}`);
        if (!response.ok) {
            return;
        }
        const sale = await response.json();
        const total = Number(sale.total_amount || 0);

        if (!options?.force && !shouldAutoPrintReceipt(total, options?.receiptMinAmount)) {
            options?.onSkipped?.(sale);
            return;
        }

        const paid = Number(sale.amount_paid || 0);
        const remainingDebt = sale.payment_status === 'paid' ? 0 : Math.max(0, total - paid);

        printThermalReceipt({
            storeName: options?.storeName,
            storePhone: options?.storePhone,
            storeAddress: options?.storeAddress,
            ledgerLabel: options?.isRtl ? 'فرۆشگای سەرەکی' : 'Main Store',
            transactionNumber: sale.transaction_number || transactionNumber,
            date: sale.created_at ? new Date(sale.created_at).toLocaleString() : undefined,
            cashierName: sale.cashier_name || undefined,
            customerName: sale.customer_name || sale.debtor?.name || undefined,
            paymentStatus: sale.payment_status,
            items: (sale.items || []).map((item: any) => ({
                name: item.product_name || item.name,
                quantity: Number(item.quantity || 1),
                price: Number(item.unit_price || 0),
                subtotal: Number(item.subtotal || 0),
            })),
            total,
            amountPaid: paid,
            change: Number(sale.change_amount || 0),
            remainingDebt,
            paperWidth: options?.paperWidth,
            isRtl: options?.isRtl,
            autoPrint: true,
        });
    } catch {
        // Silent failure if popup blocked or offline print unavailable
    }
};

export const printReceipt = (data: {
    cartItems: CartItem[];
    total: number;
    amountPaid?: number | null;
    change?: number;
    transactionNumber: string;
}): void => {
    printThermalReceipt({
        transactionNumber: data.transactionNumber,
        items: data.cartItems.map((i) => ({
            name: i.name,
            quantity: i.quantity,
            price: i.price,
            subtotal: i.price * i.quantity,
        })),
        total: data.total,
        amountPaid: data.amountPaid ?? 0,
        change: data.change ?? 0,
        autoPrint: true,
    });
};

export const openCashDrawer = (): void => {
    // Hardware cash drawer kick requires a USB/ESC-POS bridge.
};

function escapeHtml(value: string): string {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}
