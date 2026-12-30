import { CartItem } from '../types/cashier';

interface ReceiptItem {
    name: string;
    quantity: number;
    unitType?: 'piece' | 'kg';
    price: number;
    subtotal: number;
}

export interface ReceiptData {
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
    customerTotalDebt?: number;
    paperWidth?: '58mm' | '80mm';
    isRtl?: boolean;
    autoPrint?: boolean;
    preferPopup?: boolean;
}

export interface SaleReceiptPayload {
    transaction_number: string;
    created_at?: string;
    cashier_name?: string;
    customer_name?: string;
    debtor?: { name?: string };
    payment_status?: string;
    total_amount: number;
    amount_paid?: number;
    change_amount?: number;
    debt_due?: number;
    customer_total_debt?: number;
    items?: Array<{
        product_name?: string;
        name?: string;
        unit_type?: 'piece' | 'kg';
        quantity?: number;
        unit_price?: number;
        subtotal?: number;
    }>;
}

export const shouldAutoPrintReceipt = (total: number, receiptMinAmount?: number): boolean => {
    const threshold = Number(receiptMinAmount ?? 5000);
    if (!Number.isFinite(threshold) || threshold <= 0) {
        return true;
    }
    return Number(total) > threshold;
};

export const buildReceiptHtml = (data: ReceiptData, includeButtons: boolean): string => {
    const paperWidth = data.paperWidth === '58mm' ? '58mm' : '80mm';
    const bodyWidthPx = paperWidth === '58mm' ? 210 : 288;
    // Always default receipts to Kurdish RTL (mostly Kurdish with bilingual store subtitle & IQD numbers)
    const isKurdish = data.isRtl !== false;
    const dir = isKurdish ? 'rtl' : 'ltr';
    const alignStart = isKurdish ? 'right' : 'left';
    const alignEnd = isKurdish ? 'left' : 'right';
    const dateStr = data.date || new Date().toLocaleString();
    const storeName = data.storeName || 'مارکێت شەهیدان';

    const kgText = isKurdish ? 'کگم' : 'kg';
    const formatReceiptQty = (qty: number, unitType?: 'piece' | 'kg'): string => {
        const num = Number(qty || 0);
        if (unitType === 'kg') {
            const clean = num.toFixed(3).replace(/\.?0+$/, '');
            return `${clean || '0'} ${kgText}`;
        }
        return String(Math.round(num));
    };

    const rowsHtml = data.items
        .map(
            (item) => `
        <tr>
            <td style="text-align:${alignStart}; padding:3px 0; vertical-align:top;">
                <div class="item-name">${escapeHtml(item.name)}</div>
                <div class="item-meta" style="text-align:${alignStart};"><span dir="ltr">${escapeHtml(formatReceiptQty(item.quantity, item.unitType))} × ${Number(item.price).toLocaleString()}</span></div>
            </td>
            <td style="text-align:${alignEnd}; padding:3px 0; vertical-align:top; white-space:nowrap; font-variant-numeric:tabular-nums;" dir="ltr">
                ${Number(item.subtotal).toLocaleString()}
            </td>
        </tr>`
        )
        .join('');

    const statusLabel =
        data.paymentStatus === 'debt'
            ? isKurdish
                ? 'قەرز'
                : 'Credit (Debt)'
            : data.paymentStatus === 'partial'
              ? isKurdish
                  ? 'بەشەکی'
                  : 'Partial'
              : isKurdish
                ? 'نەقد'
                : 'Cash';

    return `<!doctype html>
<html dir="${dir}">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(data.transactionNumber)}</title>
  <style>
    @page { size: ${paperWidth} auto; margin: 2mm; }
    * { box-sizing: border-box; }
    body {
      font-family: ${isKurdish ? "'Geeza Pro', Tahoma, Arial, sans-serif" : "'Courier New', Courier, monospace"};
      font-size: ${paperWidth === '58mm' ? '10.5px' : '11.5px'};
      line-height: 1.4;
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
    .store-name { font-size: ${paperWidth === '58mm' ? '16px' : '18px'}; font-weight: bold; }
    .item-name { font-weight: 600; word-break: break-word; }
    .item-meta { font-size: ${paperWidth === '58mm' ? '9.5px' : '10px'}; color: #444; font-variant-numeric: tabular-nums; }
    table { width: 100%; border-collapse: collapse; }
    th { border-bottom: 1px solid #000; padding: 3px 0; font-size: 10.5px; }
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
    ${data.storeAddress ? `<div class="muted" dir="ltr">${escapeHtml(data.storeAddress)}</div>` : ''}
    ${data.ledgerLabel ? `<div class="muted">${escapeHtml(data.ledgerLabel)}</div>` : ''}
    ${data.storePhone ? `<div class="muted" dir="ltr">${escapeHtml(data.storePhone)}</div>` : ''}
  </div>
  <hr class="sep" />
  <div class="row"><span>${isKurdish ? 'ژمارەی پسوڵە' : 'Receipt #'}</span><span dir="ltr">${escapeHtml(data.transactionNumber)}</span></div>
  <div class="row"><span>${isKurdish ? 'بەروار' : 'Date'}</span><span dir="ltr">${escapeHtml(dateStr)}</span></div>
  ${data.cashierName ? `<div class="row"><span>${isKurdish ? 'کاشێر' : 'Cashier'}</span><span>${escapeHtml(data.cashierName)}</span></div>` : ''}
  ${data.customerName ? `<div class="row"><span>${isKurdish ? 'کڕیار' : 'Customer'}</span><span>${escapeHtml(data.customerName)}</span></div>` : ''}
  <div class="row"><span>${isKurdish ? 'جۆری پارەدان' : 'Payment'}</span><span>${escapeHtml(statusLabel)}</span></div>
  <hr class="sep-solid" />
  <table>
    <thead>
      <tr>
        <th style="text-align:${alignStart};">${isKurdish ? 'کاڵا' : 'Item'}</th>
        <th style="text-align:${alignEnd};">${isKurdish ? 'کۆ (دینار)' : 'Total'}</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>
  <hr class="sep-solid" />
  <div class="row total">
    <span>${isKurdish ? 'کۆی گشتی' : 'TOTAL'}</span>
    <span dir="ltr">${Number(data.total).toLocaleString()} IQD</span>
  </div>
  <div class="row">
    <span>${isKurdish ? 'پارەی دراو' : 'Paid'}</span>
    <span dir="ltr">${Number(data.amountPaid ?? 0).toLocaleString()} IQD</span>
  </div>
  ${(data.change ?? 0) > 0 ? `<div class="row"><span>${isKurdish ? 'پارەی گەڕاوە' : 'Change'}</span><span dir="ltr">${Number(data.change).toLocaleString()} IQD</span></div>` : ''}
  ${(data.remainingDebt ?? 0) > 0 ? `<div class="row" style="font-weight:bold;"><span>${isKurdish ? 'قەرزی ماوە' : 'Debt Due'}</span><span dir="ltr">${Number(data.remainingDebt).toLocaleString()} IQD</span></div>` : ''}
  ${(data.customerTotalDebt ?? 0) > 0 ? `<div class="row" style="font-weight:bold;"><span>${isKurdish ? 'کۆی گشتی قەرز' : 'Total Balance'}</span><span dir="ltr">${Number(data.customerTotalDebt).toLocaleString()} IQD</span></div>` : ''}
  <hr class="sep" />
  <div class="center" style="margin-top:6px; font-weight:600;">
    ${isKurdish ? 'سوپاس بۆ سەردانەکەت' : 'Thank you for shopping with us'}
  </div>
  ${isKurdish ? `<div class="center muted" dir="ltr" style="margin-top:2px;">Thank you for shopping with us</div>` : ''}
  ${
      includeButtons
          ? `<div class="btns">
    <button onclick="window.print()">${isKurdish ? 'چاپکردن' : 'Print'}</button>
    <button onclick="window.close()">${isKurdish ? 'داخستن' : 'Close'}</button>
  </div>`
          : ''
  }
</body>
</html>`;
};

const PRINT_IFRAME_ID = 'pos-mini-receipt-print-frame';

// Print through a hidden same-origin iframe so Chrome/Edge popup blockers never swallow auto-print.
const printViaIframe = (html: string): boolean => {
    try {
        const existing = document.getElementById(PRINT_IFRAME_ID);
        if (existing) existing.remove();

        const iframe = document.createElement('iframe');
        iframe.id = PRINT_IFRAME_ID;
        iframe.style.position = 'fixed';
        iframe.style.right = '0';
        iframe.style.bottom = '0';
        iframe.style.width = '0';
        iframe.style.height = '0';
        iframe.style.border = '0';
        iframe.setAttribute('aria-hidden', 'true');
        document.body.appendChild(iframe);

        const doc = iframe.contentWindow?.document;
        if (!doc || !iframe.contentWindow) {
            iframe.remove();
            return false;
        }

        doc.open();
        doc.write(html);
        doc.close();

        const targetWin = iframe.contentWindow;
        let printed = false;
        const triggerPrint = () => {
            if (printed) return;
            printed = true;
            try {
                targetWin.focus();
                targetWin.print();
            } catch (err) {
                console.error('Receipt print error:', err);
            }
            setTimeout(() => {
                iframe.remove();
            }, 60000);
        };

        iframe.onload = () => setTimeout(triggerPrint, 120);
        setTimeout(triggerPrint, 350);
        return true;
    } catch (err) {
        console.error('Iframe print failed:', err);
        return false;
    }
};

export const printThermalReceipt = (data: ReceiptData): boolean => {
    if (data.preferPopup) {
        const paperWidth = data.paperWidth === '58mm' ? '58mm' : '80mm';
        const win = window.open('', '_blank', `width=${paperWidth === '58mm' ? 300 : 360},height=680`);
        if (win) {
            win.document.open();
            win.document.write(buildReceiptHtml(data, true));
            win.document.close();
            win.focus();
            if (data.autoPrint) {
                setTimeout(() => {
                    try {
                        win.print();
                    } catch {
                        // ignore
                    }
                }, 250);
            }
            return true;
        }
    }

    return printViaIframe(buildReceiptHtml(data, false));
};

function getCsrfHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
    };
    const meta = document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement | null;
    if (meta?.content) {
        headers['X-CSRF-TOKEN'] = meta.content;
    }
    const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);
    if (match?.[1]) {
        headers['X-XSRF-TOKEN'] = decodeURIComponent(match[1]);
    }
    return headers;
}

export interface DirectPrintResult {
    ok: boolean;
    method?: string;
    printer?: string;
    fallback?: boolean;
    error?: string;
}

export const sendDirectThermalPrint = async (data: ReceiptData): Promise<DirectPrintResult> => {
    try {
        const res = await fetch('/sales/print-direct', {
            method: 'POST',
            credentials: 'same-origin',
            headers: getCsrfHeaders(),
            body: JSON.stringify({
                transaction_number: data.transactionNumber,
                date: data.date,
                store_name: data.storeName,
                store_subtitle: data.storeAddress,
                store_phone: data.storePhone,
                cashier_name: data.cashierName,
                customer_name: data.customerName,
                payment_status: data.paymentStatus || 'paid',
                paper_width: data.paperWidth || '80mm',
                total: Number(data.total || 0),
                amount_paid: Number(data.amountPaid ?? 0),
                change: Number(data.change ?? 0),
                debt_due: Number(data.remainingDebt ?? 0),
                customer_total_debt: Number(data.customerTotalDebt ?? 0),
                items: data.items.map((i) => ({
                    name: i.name,
                    quantity: Number(i.quantity || 1),
                    unit_type: i.unitType === 'kg' ? 'kg' : 'piece',
                    price: Number(i.price || 0),
                    subtotal: Number(i.subtotal || 0),
                })),
            }),
        });
        if (!res.ok) {
            let errText = `HTTP ${res.status}`;
            try {
                const body = await res.json();
                if (body?.error) errText = String(body.error);
            } catch {
                // keep HTTP status text
            }
            return { ok: false, fallback: true, error: errText };
        }
        return (await res.json()) as DirectPrintResult;
    } catch (err) {
        return { ok: false, fallback: true, error: err instanceof Error ? err.message : 'Network error' };
    }
};

export const salePayloadToReceiptData = (
    sale: SaleReceiptPayload,
    options?: {
        storeName?: string;
        storePhone?: string;
        storeAddress?: string;
        paperWidth?: '58mm' | '80mm';
        isRtl?: boolean;
        ledgerLabel?: string;
        preferPopup?: boolean;
    }
): ReceiptData => {
    const total = Number(sale.total_amount || 0);
    const paid = Number(sale.amount_paid || 0);
    const remainingDebt =
        sale.debt_due !== undefined
            ? Number(sale.debt_due || 0)
            : sale.payment_status === 'paid'
              ? 0
              : Math.max(0, total - paid);

    return {
        storeName: options?.storeName,
        storePhone: options?.storePhone,
        storeAddress: options?.storeAddress,
        ledgerLabel: options?.ledgerLabel ?? (options?.isRtl === false ? 'Main Store' : 'فرۆشگای سەرەکی'),
        transactionNumber: sale.transaction_number,
        date: sale.created_at ? new Date(sale.created_at).toLocaleString() : undefined,
        cashierName: sale.cashier_name || undefined,
        customerName: sale.customer_name || sale.debtor?.name || undefined,
        paymentStatus: sale.payment_status,
        items: (sale.items || []).map((item) => ({
            name: item.product_name || item.name || '',
            quantity: Number(item.quantity || 1),
            unitType: item.unit_type === 'kg' ? 'kg' : 'piece',
            price: Number(item.unit_price || 0),
            subtotal: Number(item.subtotal || 0),
        })),
        total,
        amountPaid: paid,
        change: Number(sale.change_amount || 0),
        remainingDebt,
        customerTotalDebt: sale.customer_total_debt !== undefined ? Number(sale.customer_total_debt || 0) : undefined,
        paperWidth: options?.paperWidth,
        isRtl: options?.isRtl,
        autoPrint: true,
        preferPopup: options?.preferPopup,
    };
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
        preferPopup?: boolean;
        isRtl?: boolean;
        onSkipped?: (sale: SaleReceiptPayload) => void;
        onError?: (reason: string) => void;
    }
): Promise<boolean> => {
    try {
        const response = await fetch(`/sales/receipt/${encodeURIComponent(transactionNumber)}`, {
            credentials: 'same-origin',
            headers: { Accept: 'application/json' },
        });
        if (!response.ok) {
            options?.onError?.(`HTTP ${response.status}`);
            return false;
        }
        const sale = (await response.json()) as SaleReceiptPayload;
        const total = Number(sale.total_amount || 0);

        if (!options?.force && !shouldAutoPrintReceipt(total, options?.receiptMinAmount)) {
            options?.onSkipped?.(sale);
            return false;
        }

        return printThermalReceipt(salePayloadToReceiptData(sale, options));
    } catch (err) {
        console.error('Failed to fetch receipt:', err);
        options?.onError?.(err instanceof Error ? err.message : 'Network error');
        return false;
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
            unitType: i.unit_type === 'kg' ? 'kg' : 'piece',
            price: i.price,
            subtotal: i.subtotal ?? i.price * i.quantity,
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
