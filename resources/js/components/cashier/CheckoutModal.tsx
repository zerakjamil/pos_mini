import React, { useEffect, useState } from 'react';
import { Modal, InputNumber, Input, Button, Radio, Select, Divider, Row, Col, Tag } from 'antd';
import { router, usePage } from '@inertiajs/react';
import { Page } from '@inertiajs/core';
import { useTranslation } from 'react-i18next';
import { PlusCircle, UserPlus, X } from 'lucide-react';

interface DebtorType {
    id: string;
    name: string;
    phone?: string;
    debts_sum_balance?: number;
}

interface CheckoutModalProps {
    visible: boolean;
    total: number;
    amountPaid: number | null;
    change: number;
    paymentType: 'cash' | 'partial' | 'debt';
    selectedDebtor: string | null;
    onAmountPaidChange: (value: number | null) => void;
    onPaymentTypeChange: (type: 'cash' | 'partial' | 'debt') => void;
    onDebtorChange: (debtorId: string) => void;
    onComplete: () => void;
    onCancel: () => void;
    loading: boolean;
}

const CheckoutModal: React.FC<CheckoutModalProps> = ({
    visible,
    total,
    amountPaid,
    change,
    paymentType,
    selectedDebtor,
    onAmountPaidChange,
    onPaymentTypeChange,
    onDebtorChange,
    onComplete,
    onCancel,
    loading,
}) => {
    const { t } = useTranslation();
    const pageProps = usePage<Page<{ debtors: DebtorType[] }>>().props;
    const debtors = (pageProps.debtors || []) as DebtorType[];

    const [selectedDenominations, setSelectedDenominations] = useState<number[]>([]);
    const [quickCustomerOpen, setQuickCustomerOpen] = useState(false);
    const [customerName, setCustomerName] = useState('');
    const [customerPhone, setCustomerPhone] = useState('');
    const [savingCustomer, setSavingCustomer] = useState(false);

    const denominations = [
        { value: 5000, color: '#e6f7ff' },
        { value: 10000, color: '#fff7e6' },
        { value: 25000, color: '#f6ffed' },
        { value: 50000, color: '#fff2e8' },
    ];

    const handleAddDenomination = (amount: number) => {
        const next = [...selectedDenominations, amount];
        setSelectedDenominations(next);
        onAmountPaidChange(next.reduce((sum, value) => sum + value, 0));
    };

    const handleClearDenominations = () => {
        setSelectedDenominations([]);
        onAmountPaidChange(null);
    };

    const handleExactAmount = () => {
        setSelectedDenominations([total]);
        onAmountPaidChange(total);
    };

    useEffect(() => {
        if (!visible) {
            setSelectedDenominations([]);
        }
    }, [visible]);

    const handleQuickCreateCustomer = () => {
        if (!customerName.trim()) return;
        setSavingCustomer(true);
        router.post(
            route('debtors.store'),
            { name: customerName.trim(), phone: customerPhone.trim() || null, stay_back: true },
            {
                preserveScroll: true,
                preserveState: true,
                onSuccess: () => {
                    setQuickCustomerOpen(false);
                    setCustomerName('');
                    setCustomerPhone('');
                },
                onFinish: () => setSavingCustomer(false),
            }
        );
    };

    const remainingDebt = paymentType === 'partial' ? Math.max(0, total - Number(amountPaid || 0)) : paymentType === 'debt' ? total : 0;

    const submitDisabled =
        (paymentType === 'cash' && (!amountPaid || amountPaid < total)) ||
        (paymentType === 'debt' && !selectedDebtor) ||
        (paymentType === 'partial' && (!selectedDebtor || !amountPaid || amountPaid <= 0 || amountPaid >= total));

    return (
        <>
            <Modal
                title={t('cashier.checkout.title')}
                open={visible}
                onCancel={onCancel}
                width={480}
                styles={{ body: { padding: '12px', maxHeight: '72vh', overflowY: 'auto' } }}
                footer={[
                    <Button key="back" onClick={onCancel}>
                        {t('cashier.checkout.cancel')}
                    </Button>,
                    <Button key="submit" type="primary" loading={loading} onClick={onComplete} disabled={submitDisabled}>
                        {t('cashier.checkout.complete')}
                    </Button>,
                ]}
            >
                <div>
                    <div className="mb-2 rounded-md bg-gray-100 p-2 text-lg font-semibold tabular-nums">
                        {t('cashier.checkout.total', { amount: Number(total).toLocaleString('en-US') })}
                    </div>

                    <Divider style={{ margin: '8px 0' }} />

                    <Radio.Group
                        value={paymentType}
                        onChange={(e) => onPaymentTypeChange(e.target.value)}
                        className="mb-3"
                        buttonStyle="solid"
                        style={{ width: '100%' }}
                    >
                        <Radio.Button value="cash" style={{ width: '33.3%', textAlign: 'center' }}>
                            {t('cashier.checkout.paymentType.cash')}
                        </Radio.Button>
                        <Radio.Button value="partial" style={{ width: '33.3%', textAlign: 'center' }}>
                            {t('cards.paymentPartial', 'Partial')}
                        </Radio.Button>
                        <Radio.Button value="debt" style={{ width: '33.4%', textAlign: 'center' }}>
                            {t('cards.paymentDebt', 'Credit')}
                        </Radio.Button>
                    </Radio.Group>

                    {paymentType !== 'cash' && (
                        <div className="mb-3">
                            <label className="mb-1 block text-sm font-medium text-gray-700">
                                {t('cashier.checkout.selectDebtor')}
                            </label>
                            <div className="flex gap-2">
                                <Select
                                    showSearch
                                    style={{ flex: 1 }}
                                    placeholder={t('cashier.checkout.debtorPlaceholder')}
                                    value={selectedDebtor}
                                    onChange={onDebtorChange}
                                    filterOption={(input, option) =>
                                        String(option?.label ?? '').toLowerCase().includes(input.toLowerCase())
                                    }
                                    options={debtors.map((debtor) => ({
                                        value: debtor.id,
                                        label: `${debtor.name}${debtor.phone ? ` (${debtor.phone})` : ''}`,
                                        description: debtor.debts_sum_balance
                                            ? `${t('ledgers.main', 'Main Store')}: ${debtor.debts_sum_balance.toLocaleString()} ${t('common.currency')}`
                                            : undefined,
                                    }))}
                                    optionRender={(option) => (
                                        <div>
                                            <div>{option.label}</div>
                                            {option.data.description && (
                                                <div className="text-xs text-red-600">{option.data.description}</div>
                                            )}
                                        </div>
                                    )}
                                />
                                <Button icon={<UserPlus size={15} />} onClick={() => setQuickCustomerOpen(true)} />
                            </div>
                        </div>
                    )}

                    {paymentType !== 'debt' && (
                        <div>
                            <div className="mb-2">
                                <label className="mb-1 block text-sm font-medium text-gray-700">
                                    {t('cashier.checkout.amountPaid')}
                                </label>
                                <InputNumber
                                    className="w-full"
                                    min={0}
                                    step={1000}
                                    value={amountPaid}
                                    onChange={(value) => {
                                        const num = value === null ? null : Number(value);
                                        onAmountPaidChange(num);
                                        setSelectedDenominations(num ? [num] : []);
                                    }}
                                    addonAfter={t('common.currency')}
                                    style={{ width: '100%', fontSize: '16px' }}
                                    controls={false}
                                />
                            </div>

                            {paymentType === 'cash' && (
                                <>
                                    {selectedDenominations.length > 0 && (
                                        <div className="mb-2 rounded border border-gray-200 bg-gray-50 p-1">
                                            <div className="flex flex-wrap gap-1">
                                                {selectedDenominations.map((amount, index) => (
                                                    <Tag key={index} color="blue">
                                                        {Number(amount).toLocaleString()}
                                                    </Tag>
                                                ))}
                                                <Tag color="red" style={{ cursor: 'pointer' }} onClick={handleClearDenominations}>
                                                    <X size={12} />
                                                </Tag>
                                            </div>
                                        </div>
                                    )}

                                    <Row gutter={[4, 4]} className="mb-2">
                                        {denominations.map((denom) => (
                                            <Col span={12} key={denom.value}>
                                                <Button
                                                    onClick={() => handleAddDenomination(denom.value)}
                                                    style={{
                                                        width: '100%',
                                                        height: '34px',
                                                        backgroundColor: denom.color,
                                                        fontWeight: 'bold',
                                                    }}
                                                >
                                                    <PlusCircle size={15} className="inline me-1" />
                                                    {Number(denom.value).toLocaleString()}
                                                </Button>
                                            </Col>
                                        ))}
                                    </Row>

                                    <Row gutter={[4, 4]} className="mb-2">
                                        <Col span={12}>
                                            <Button type="primary" block onClick={handleExactAmount}>
                                                {t('cashier.checkout.exactAmount')}
                                            </Button>
                                        </Col>
                                        <Col span={12}>
                                            <Button danger block onClick={handleClearDenominations}>
                                                {t('cashier.checkout.clear')}
                                            </Button>
                                        </Col>
                                    </Row>
                                </>
                            )}

                            {paymentType === 'cash' && change > 0 && (
                                <div className="mt-2 rounded-md bg-emerald-50 p-2 text-base font-semibold text-emerald-700 tabular-nums">
                                    {t('cashier.checkout.change')}: {change.toLocaleString()} {t('common.currency')}
                                </div>
                            )}
                        </div>
                    )}

                    {remainingDebt > 0 && (
                        <div className="mt-3 rounded-md border border-amber-300 bg-amber-50 p-2 text-sm text-amber-900">
                            <div className="font-medium">{t('cashier.checkout.debtWarning')}</div>
                            <div className="tabular-nums">
                                {t('cashier.checkout.debtAmount')}:{' '}
                                <strong>{Number(remainingDebt).toLocaleString()} {t('common.currency')}</strong>
                            </div>
                        </div>
                    )}
                </div>
            </Modal>

            <Modal
                title={t('debtors.addNewDebtor')}
                open={quickCustomerOpen}
                onCancel={() => setQuickCustomerOpen(false)}
                onOk={handleQuickCreateCustomer}
                confirmLoading={savingCustomer}
                okText={t('common.save', 'Save')}
                cancelText={t('common.cancel')}
            >
                <div className="space-y-3">
                    <div>
                        <div className="mb-1 text-sm font-medium">{t('debtors.name')}</div>
                        <Input value={customerName} onChange={(e) => setCustomerName(e.target.value)} autoFocus />
                    </div>
                    <div>
                        <div className="mb-1 text-sm font-medium">{t('debtors.phone')}</div>
                        <Input value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} />
                    </div>
                </div>
            </Modal>
        </>
    );
};

export default CheckoutModal;
