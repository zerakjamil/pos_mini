import { Head, router, usePage } from '@inertiajs/react';
import { Alert, Checkbox, Input, Layout, message, Modal, Space } from 'antd';
import React, { useEffect, useState } from 'react';
import { Transaction } from '../../types/cashier';
import SaleHeader from './components/SaleHeader';
import TransactionDetails from './components/TransactionDetails';
import TransactionItemsTable from './components/TransactionItemsTable';
import { usePrintReceipt } from './hooks/usePrintReceipt';
import { useTranslation } from 'react-i18next';
import AppLayout from '@/layouts/app-layout';

const { Content, Footer } = Layout;

interface SalesShowProps {
    sale: Transaction & { status?: string; void_reason?: string | null; id?: number | string };
    canVoid?: boolean;
}

const SalesShow: React.FC<SalesShowProps> = ({ sale, canVoid = false }) => {
    const { printReceipt } = usePrintReceipt();
    const { t } = useTranslation('sale/show');
    const { flash } = usePage().props as any;
    const [voidOpen, setVoidOpen] = useState(false);
    const [voidReason, setVoidReason] = useState('');
    const [restock, setRestock] = useState(true);
    const [voiding, setVoiding] = useState(false);

    useEffect(() => {
        if (flash?.success) message.success(flash.success);
        if (flash?.error) message.error(flash.error);
    }, [flash]);

    const handlePrint = () => {
        printReceipt(sale);
    };

    const handleConfirmVoid = () => {
        if (!voidReason.trim()) {
            message.warning('Enter a reason to void this sale.');
            return;
        }
        setVoiding(true);
        router.post(
            route('sales.void', sale.id),
            { reason: voidReason.trim(), restock },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setVoidOpen(false);
                    setVoidReason('');
                },
                onFinish: () => setVoiding(false),
            }
        );
    };

    return (
        <AppLayout style={{ minHeight: '100vh' }}>
            <Head title={`${t('sales.sale')} ${sale.transaction_number}`} />

            <div className="border-b border-gray-200 bg-white px-4 dark:border-slate-700 dark:bg-slate-900">
                <SaleHeader
                    transactionNumber={sale.transaction_number}
                    onPrint={handlePrint}
                    isVoided={sale.status === 'voided'}
                    onVoid={canVoid && sale.status !== 'voided' ? () => setVoidOpen(true) : undefined}
                />
            </div>

            <Content style={{ padding: '24px' }}>
                <Space direction="vertical" size="large" style={{ width: '100%' }}>
                    {sale.status === 'voided' && (
                        <Alert
                            type="error"
                            showIcon
                            message={`This sale was voided${sale.void_reason ? `: ${sale.void_reason}` : '.'}`}
                        />
                    )}
                    <TransactionDetails sale={sale} />
                    <TransactionItemsTable items={sale.items} totalAmount={sale.total_amount} />
                </Space>
            </Content>

            <Footer style={{ textAlign: 'center' }}>
                {t('app.footer', { year: new Date().getFullYear() })}
            </Footer>

            <Modal
                title={`Void Sale #${sale.transaction_number}`}
                open={voidOpen}
                onCancel={() => setVoidOpen(false)}
                onOk={handleConfirmVoid}
                okButtonProps={{ danger: true, loading: voiding }}
                okText="Void Sale"
            >
                <div className="space-y-3">
                    <div className="text-sm text-gray-600 dark:text-slate-300">
                        Voiding marks this receipt excluded from reports and clears any linked debt balance.
                    </div>
                    <Input.TextArea
                        rows={3}
                        placeholder="Reason (required)"
                        value={voidReason}
                        onChange={(e) => setVoidReason(e.target.value)}
                    />
                    <Checkbox checked={restock} onChange={(e) => setRestock(e.target.checked)}>
                        Return sold items to product stock
                    </Checkbox>
                </div>
            </Modal>
        </AppLayout>
    );
};

export default SalesShow;
