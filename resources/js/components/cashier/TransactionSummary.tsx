import React from 'react';
import { Button, Divider, Typography } from 'antd';
import { useTranslation } from 'react-i18next';
import { CartItem } from '@/types/cashier';
import { formatQty, roundWeight } from '@/utils/cashier-utils';

const { Title } = Typography;

interface TransactionSummaryProps {
    cartItems: CartItem[];
    total: number;
    onCheckout: () => void;
    onClearCart: () => void;
}

const TransactionSummary: React.FC<TransactionSummaryProps> = ({ cartItems, total, onCheckout, onClearCart }) => {
    const { t } = useTranslation();
    const currency = t('common.currency');
    const kgLabel = t('weight.kgUnit', 'kg');

    const totalPieces = cartItems
        .filter((i) => i.unit_type !== 'kg')
        .reduce((sum, item) => sum + Number(item.quantity || 0), 0);
    const totalKg = roundWeight(
        cartItems
            .filter((i) => i.unit_type === 'kg')
            .reduce((sum, item) => sum + Number(item.quantity || 0), 0)
    );

    const qtyParts: string[] = [];
    if (totalPieces > 0) qtyParts.push(`${Math.round(totalPieces)} ${t('productCalc.pcs', 'pcs')}`);
    if (totalKg > 0) qtyParts.push(formatQty(totalKg, 'kg', kgLabel));

    return (
        <div className="flex h-full flex-col">
            <div className="mb-4 flex-grow">
                <div className="mb-4 flex items-baseline justify-between gap-2">
                    <Title level={4} style={{ margin: 0 }}>{t('cashier.summary.total')}:</Title>
                    <Title level={3} style={{ margin: 0 }} className="tabular-nums">
                        {Number(total).toLocaleString('en-US')} {currency}
                    </Title>
                </div>

                <Divider />

                <div className="mb-4 space-y-1 text-sm tabular-nums">
                    <p>{t('cashier.summary.items')}: {cartItems.length}</p>
                    <p>
                        {t('cashier.summary.totalQuantity')}: {qtyParts.length > 0 ? qtyParts.join(' · ') : '0'}
                    </p>
                </div>
            </div>

            <div className="mt-auto flex flex-col gap-2">
                <Button
                    type="primary"
                    size="large"
                    block
                    onClick={onCheckout}
                    disabled={cartItems.length === 0}
                >
                    {t('cashier.cart.checkout')}
                </Button>

                <Button
                    danger
                    size="large"
                    block
                    onClick={onClearCart}
                    disabled={cartItems.length === 0}
                >
                    {t('cashier.cart.clear')}
                </Button>
            </div>
        </div>
    );
};

export default TransactionSummary;
