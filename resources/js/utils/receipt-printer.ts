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
    customerName?: string;
    items: ReceiptItem[];
    total: number;
    amountPaid?: number;
    change?: number;
    paymentStatus?: string;
    remainingDebt?: number;
    isRtl?: boolean;
}

export const printThermalReceipt = (data: ReceiptData): void => {
    const win = window.open('', '_blank', 'width=360,height=640');
    if (!win) {
        return;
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
            <td style="text-align:${alignStart}; padding:4px 0;">${escapeHtml(item.name)}</td>
            <td style="text-align:center; padding:4px 4px;">${item.quantity}</td>
            <td style="text-align:${alignEnd}; padding:4px 0; font-variant-numeric:tabular-nums;">${Number(item.subtotal).toLocaleString()}</td>
        </tr>`
        )
        .join('');

    const html = `<!doctype html>
<html dir="${dir}">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(data.transactionNumber)}</title>
  <style>
    @page { size: 80mm auto; margin: 4mm; }
    body {
      font-family: Arial, Tahoma, sans-serif;
      font-size: 12px;
      color: #111;
      margin: 0 auto;
      padding: 8px;
      max-width: 300px;
    }
    .center { text-align: center; }
    .muted { color: #555; font-size: 11px; }
    hr { border: none; border-top: 1px dashed #999; margin: 8px 0; }
    table { width: 100%; border-collapse: collapse; }
    th { border-bottom: 1px solid #333; padding-bottom: 4px; font-size: 11px; }
    .row { display: flex; justify-content: space-between; margin: 3px 0; font-variant-numeric: tabular-nums; }
    .total { font-size: 15px; font-weight: bold; }
    .btns { margin-top: 14px; display: flex; gap: 8px; justify-content: center; }
    button { padding: 6px 14px; cursor: pointer; font-size: 12px; }
    @media print { .btns { display: none; } }
  </style>
</head>
<body>
  <div class="center">
    <div style="font-size:16px; font-weight:bold;">${escapeHtml(storeName)}</div>
    ${data.ledgerLabel ? `<div class="muted">${escapeHtml(data.ledgerLabel)}</div>` : ''}
    ${data.storePhone ? `<div class="muted">${escapeHtml(data.storePhone)}</div>` : ''}
    ${data.storeAddress ? `<div class="muted">${escapeHtml(data.storeAddress)}</div>` : ''}
  </div>
  <hr />
  <div class="row"><span>#</span><span>${escapeHtml(data.transactionNumber)}</span></div>
  <div class="row"><span>${data.isRtl ? 'بەروار' : 'Date'}</span><span>${escapeHtml(dateStr)}</span></div>
  ${data.customerName ? `<div class="row"><span>${data.isRtl ? 'کڕیار' : 'Customer'}</span><span>${escapeHtml(data.customerName)}</span></div>` : ''}
  <hr />
  <table>
    <thead>
      <tr>
        <th style="text-align:${alignStart};">${data.isRtl ? 'بڕگە' : 'Item'}</th>
        <th style="text-align:center;">${data.isRtl ? 'ژ' : 'Qty'}</th>
        <th style="text-align:${alignEnd};">${data.isRtl ? 'کۆ' : 'Total'}</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>
  <hr />
  <div class="row total">
    <span>${data.isRtl ? 'کۆی گشتی' : 'Total'}</span>
    <span>${Number(data.total).toLocaleString()} IQD</span>
  </div>
  <div class="row">
    <span>${data.isRtl ? 'دراو' : 'Paid'}</span>
    <span>${Number(data.amountPaid ?? 0).toLocaleString()} IQD</span>
  </div>
  ${(data.change ?? 0) > 0 ? `<div class="row"><span>${data.isRtl ? 'گەڕاوە' : 'Change'}</span><span>${Number(data.change).toLocaleString()} IQD</span></div>` : ''}
  ${(data.remainingDebt ?? 0) > 0 ? `<div class="row" style="font-weight:bold; color:#b91c1c;"><span>${data.isRtl ? 'قەرزی ماوە' : 'Debt Due'}</span><span>${Number(data.remainingDebt).toLocaleString()} IQD</span></div>` : ''}
  <hr />
  <div class="center muted">${data.isRtl ? 'سوپاس بۆ کڕینەکەت' : 'Thank you for your purchase'}</div>
  <div class="btns">
    <button onclick="window.print()">${data.isRtl ? 'چاپکردن' : 'Print'}</button>
    <button onclick="window.close()">${data.isRtl ? 'داخستن' : 'Close'}</button>
  </div>
</body>
</html>`;

    win.document.open();
    win.document.write(html);
    win.document.close();
    win.focus();
};

export const printReceiptByTransactionNumber = async (
    transactionNumber: string,
    options?: { storeName?: string; storePhone?: string; storeAddress?: string; isRtl?: boolean }
): Promise<void> => {
    try {
        const response = await fetch(`/api/sales/${encodeURIComponent(transactionNumber)}`);
        if (!response.ok) {
            return;
        }
        const sale = await response.json();
        const total = Number(sale.total_amount || 0);
        const paid = Number(sale.amount_paid || 0);
        const remainingDebt = sale.payment_status === 'paid' ? 0 : Math.max(0, total - paid);

        printThermalReceipt({
            storeName: options?.storeName,
            storePhone: options?.storePhone,
            storeAddress: options?.storeAddress,
            ledgerLabel: options?.isRtl ? 'فرۆشگای سەرەکی' : 'Main Store',
            transactionNumber: sale.transaction_number || transactionNumber,
            date: sale.created_at ? new Date(sale.created_at).toLocaleString() : undefined,
            customerName: sale.customer_name || sale.debtor?.name || undefined,
            items: (sale.items || []).map((item: any) => ({
                name: item.product_name || item.name,
                quantity: Number(item.quantity || 1),
                price: Number(item.unit_price || 0),
                subtotal: Number(item.subtotal || 0),
            })),
            total,
            amountPaid: paid,
            change: Number(sale.change_amount || 0),
            paymentStatus: sale.payment_status,
            remainingDebt,
            isRtl: options?.isRtl,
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
