import { useRtl } from '@/contexts/RtlContext';
import { printThermalReceipt, sendDirectThermalPrint } from '@/utils/receipt-printer';
import { usePage } from '@inertiajs/react';
import { message } from 'antd';
import { Transaction } from '../../../types/cashier';

export const usePrintReceipt = () => {
    const { isRtl } = useRtl();
    const { storeInfo } = usePage().props as any;

    const printReceipt = (sale: Transaction) => {
        const total = Number(sale.total_amount || 0);
        const paid = Number(sale.amount_paid || 0);
        const paymentStatus = (sale as any).payment_status || sale.payment_method;
        const remainingDebt = paymentStatus === 'paid' ? 0 : Math.max(0, total - paid);

        const data = {
            storeName: storeInfo?.name,
            storePhone: storeInfo?.phone,
            storeAddress: storeInfo?.address,
            ledgerLabel: 'فرۆشگای سەرەکی',
            transactionNumber: sale.transaction_number,
            date: sale.created_at ? new Date(sale.created_at).toLocaleString() : undefined,
            cashierName: (sale as any).cashier_name || undefined,
            customerName: (sale as any).customer_name || undefined,
            paymentStatus,
            items: (sale.items || []).map((item: any) => ({
                name: item.product_name || item.name,
                quantity: Number(item.quantity || 1),
                unitType: (item.unit_type === 'kg' ? 'kg' : 'piece') as 'kg' | 'piece',
                price: Number(item.unit_price || 0),
                subtotal: Number(item.subtotal || 0),
            })),
            total,
            amountPaid: paid,
            change: Number(sale.change_amount || 0),
            remainingDebt,
            paperWidth: (storeInfo?.receiptPaperWidth || '80mm') as '58mm' | '80mm',
            isRtl: isRtl ? true : true,
            autoPrint: true,
        };

        if ((storeInfo?.receiptPrintMode || 'direct') === 'browser') {
            printThermalReceipt({ ...data, preferPopup: true });
            return;
        }

        sendDirectThermalPrint(data).then((res) => {
            if (res.ok) {
                message.success('Receipt printed.');
            } else {
                message.warning(res.error || 'Direct printer unavailable — opening browser print.');
                printThermalReceipt({ ...data, preferPopup: true });
            }
        });
    };

    return { printReceipt };
};
