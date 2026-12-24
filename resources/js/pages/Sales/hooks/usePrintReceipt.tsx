import { useRtl } from '@/contexts/RtlContext';
import { printThermalReceipt } from '@/utils/receipt-printer';
import { usePage } from '@inertiajs/react';
import { Transaction } from '../../../types/cashier';

export const usePrintReceipt = () => {
    const { isRtl } = useRtl();
    const { storeInfo } = usePage().props as any;

    const printReceipt = (sale: Transaction) => {
        const total = Number(sale.total_amount || 0);
        const paid = Number(sale.amount_paid || 0);
        const paymentStatus = (sale as any).payment_status || sale.payment_method;
        const remainingDebt = paymentStatus === 'paid' ? 0 : Math.max(0, total - paid);

        printThermalReceipt({
            storeName: storeInfo?.name,
            storePhone: storeInfo?.phone,
            storeAddress: storeInfo?.address,
            ledgerLabel: isRtl ? 'فرۆشگای سەرەکی' : 'Main Store',
            transactionNumber: sale.transaction_number,
            date: sale.created_at ? new Date(sale.created_at).toLocaleString() : undefined,
            cashierName: (sale as any).cashier_name || undefined,
            customerName: (sale as any).customer_name || undefined,
            paymentStatus,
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
            paperWidth: storeInfo?.receiptPaperWidth || '80mm',
            isRtl,
            autoPrint: true,
        });
    };

    return { printReceipt };
};
