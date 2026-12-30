import { router } from '@inertiajs/react';
import {
    Button,
    Card,
    Col,
    DatePicker,
    Divider,
    Input,
    InputNumber,
    Modal,
    Radio,
    Row,
    Select,
    Space,
    Tag,
    Typography,
    message,
} from 'antd';
import dayjs from 'dayjs';
import { Plus, Send, Settings2, Trash2, UserPlus } from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ReceiptData } from '@/utils/receipt-printer';

const { Text } = Typography;

export interface TransferService {
    name: string;
    step_amount: number;
    fee_per_step: number;
}

interface DebtorOption {
    id: number;
    name: string;
    phone: string;
    card_balance: number;
}

interface MoneyTransferPanelProps {
    services: TransferService[];
    debtors: DebtorOption[];
    canViewProfit: boolean;
    storeInfo: any;
    cashierName?: string;
    createdDebtorId?: number | null;
    onOpenNewDebtor: () => void;
    onCompleted: (tx: string, receiptPayload: ReceiptData) => void;
}

const QUICK_AMOUNTS = [25000, 50000, 75000, 100000, 150000, 250000, 500000, 1000000];

const calcTieredFee = (amount: number, stepAmount: number, feePerStep: number): number => {
    if (amount <= 0 || stepAmount <= 0 || feePerStep <= 0) return 0;
    return Math.ceil(amount / stepAmount) * feePerStep;
};

const MoneyTransferPanel: React.FC<MoneyTransferPanelProps> = ({
    services,
    debtors,
    canViewProfit,
    storeInfo,
    cashierName,
    createdDebtorId,
    onOpenNewDebtor,
    onCompleted,
}) => {
    const { t } = useTranslation();
    const currency = t('common.currency');

    const [selectedName, setSelectedName] = useState<string>(services[0]?.name || 'FIB');
    const [sendAmount, setSendAmount] = useState<number>(100000);
    const [feeOverridden, setFeeOverridden] = useState<boolean>(false);
    const [manualFee, setManualFee] = useState<number>(0);
    const [recipient, setRecipient] = useState<string>('');
    const [paymentType, setPaymentType] = useState<'cash' | 'partial' | 'debt'>('cash');
    const [selectedDebtor, setSelectedDebtor] = useState<number | null>(null);
    const [amountPaid, setAmountPaid] = useState<number>(0);
    const [dueDate, setDueDate] = useState<string>(dayjs().add(30, 'day').format('YYYY-MM-DD'));
    const [notes, setNotes] = useState<string>('');
    const [submitting, setSubmitting] = useState<boolean>(false);

    // Admin fee rates modal
    const [ratesOpen, setRatesOpen] = useState<boolean>(false);
    const [draftServices, setDraftServices] = useState<TransferService[]>(services);
    const [savingRates, setSavingRates] = useState<boolean>(false);

    useEffect(() => {
        if (services.length > 0 && !services.some((s) => s.name === selectedName)) {
            setSelectedName(services[0].name);
        }
        setDraftServices(services);
    }, [services]);

    useEffect(() => {
        if (createdDebtorId) {
            setSelectedDebtor(createdDebtorId);
        }
    }, [createdDebtorId]);

    const activeService = useMemo(
        () => services.find((s) => s.name === selectedName) || services[0] || { name: 'FIB', step_amount: 25000, fee_per_step: 250 },
        [services, selectedName]
    );

    const autoFee = useMemo(
        () => calcTieredFee(Number(sendAmount || 0), activeService.step_amount, activeService.fee_per_step),
        [sendAmount, activeService]
    );

    const fee = feeOverridden ? Math.max(0, Number(manualFee || 0)) : autoFee;
    const totalCollect = Math.round((Math.max(0, Number(sendAmount || 0)) + fee) * 100) / 100;
    const stepsCount = activeService.step_amount > 0 && sendAmount > 0 ? Math.ceil(sendAmount / activeService.step_amount) : 0;

    useEffect(() => {
        if (paymentType === 'cash') {
            setAmountPaid(totalCollect);
        } else if (paymentType === 'debt') {
            setAmountPaid(0);
        }
    }, [paymentType, totalCollect]);

    const fmt = (v: number) => `${Number(v || 0).toLocaleString('en-US')} ${currency}`;
    const changePreview = paymentType === 'cash' ? Math.max(0, amountPaid - totalCollect) : 0;
    const remainingDebtPreview = paymentType === 'cash' ? 0 : Math.max(0, totalCollect - amountPaid);

    const handleSubmit = () => {
        if (sendAmount <= 0) {
            message.warning(t('transfers.enterAmountError', 'Enter an amount to send.'));
            return;
        }
        if ((paymentType === 'debt' || paymentType === 'partial') && !selectedDebtor) {
            message.warning(t('cards.selectCustomerError', 'Select a customer for credit or partial sales.'));
            return;
        }
        if (paymentType === 'partial' && (amountPaid <= 0 || amountPaid >= totalCollect)) {
            message.warning(t('cards.partialError', 'Enter a deposit between 0 and the total amount.'));
            return;
        }

        const snapshotProvider = activeService.name;
        const snapshotPrincipal = Number(sendAmount);
        const snapshotFee = fee;
        const snapshotTotal = totalCollect;
        const snapshotPaid = paymentType === 'cash' ? totalCollect : paymentType === 'partial' ? amountPaid : 0;
        const snapshotChange = paymentType === 'cash' ? Math.max(0, amountPaid - totalCollect) : 0;
        const snapshotDebt = paymentType === 'cash' ? 0 : Math.max(0, totalCollect - snapshotPaid);
        const snapshotCustomer = debtors.find((d) => d.id === selectedDebtor)?.name;

        setSubmitting(true);
        router.post(
            route('cards.transfer'),
            {
                provider: snapshotProvider,
                send_amount: snapshotPrincipal,
                fee: snapshotFee,
                recipient: recipient.trim() || null,
                payment_type: paymentType,
                amount_paid: paymentType === 'debt' ? 0 : amountPaid,
                debtor_id: paymentType === 'cash' ? null : selectedDebtor,
                due_date: dueDate,
                notes: notes.trim() || null,
            },
            {
                preserveScroll: true,
                onSuccess: (page) => {
                    const tx = (page.props as any)?.flash?.card_transaction_number;
                    if (tx) {
                        const receiptItems = [
                            {
                                name: `${snapshotProvider} Transfer`,
                                quantity: 1,
                                price: snapshotPrincipal,
                                subtotal: snapshotPrincipal,
                            },
                            ...(snapshotFee > 0
                                ? [
                                      {
                                          name: 'Service Fee',
                                          quantity: 1,
                                          price: snapshotFee,
                                          subtotal: snapshotFee,
                                      },
                                  ]
                                : []),
                        ];
                        onCompleted(tx, {
                            storeName: storeInfo?.name,
                            storePhone: storeInfo?.phone,
                            storeAddress: storeInfo?.address,
                            ledgerLabel: 'فرۆشگای کارت · حەواڵە',
                            transactionNumber: tx,
                            cashierName,
                            customerName: snapshotCustomer,
                            paymentStatus: paymentType === 'cash' ? 'paid' : paymentType,
                            items: receiptItems,
                            total: snapshotTotal,
                            amountPaid: snapshotPaid,
                            change: snapshotChange,
                            remainingDebt: snapshotDebt,
                            paperWidth: (storeInfo?.receiptPaperWidth || '80mm') as '58mm' | '80mm',
                            isRtl: true,
                            autoPrint: true,
                        });
                    }
                    setSendAmount(0);
                    setFeeOverridden(false);
                    setManualFee(0);
                    setRecipient('');
                    setNotes('');
                    setPaymentType('cash');
                    setAmountPaid(0);
                    setSelectedDebtor(null);
                },
                onFinish: () => setSubmitting(false),
            }
        );
    };

    const handleSaveRates = () => {
        const cleaned = draftServices
            .map((s) => ({
                name: s.name.trim(),
                step_amount: Math.max(1, Number(s.step_amount || 25000)),
                fee_per_step: Math.max(0, Number(s.fee_per_step || 0)),
            }))
            .filter((s) => s.name.length > 0);

        if (cleaned.length === 0) {
            message.warning(t('transfers.atLeastOneService', 'Add at least one transfer service.'));
            return;
        }

        setSavingRates(true);
        router.put(
            route('cards.transfer-services.update'),
            { services: cleaned },
            {
                preserveScroll: true,
                onSuccess: () => {
                    message.success(t('transfers.ratesSaved', 'Transfer fee rates saved.'));
                    setRatesOpen(false);
                },
                onFinish: () => setSavingRates(false),
            }
        );
    };

    return (
        <>
            <Row gutter={[16, 16]}>
                <Col xs={24} lg={14}>
                    <Card
                        title={
                            <span className="inline-flex items-center gap-2">
                                <Send size={16} />
                                <span>{t('transfers.title', 'Send Money (FIB / QiCard)')}</span>
                            </span>
                        }
                        extra={
                            canViewProfit && (
                                <Button size="small" icon={<Settings2 size={14} />} onClick={() => setRatesOpen(true)}>
                                    {t('transfers.editRates', 'Fee Rates')}
                                </Button>
                            )
                        }
                    >
                        <div className="mb-4">
                            <div className="mb-2 text-xs font-medium text-gray-600 dark:text-slate-300">
                                {t('transfers.selectService', 'Select Service')}
                            </div>
                            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                                {services.map((svc) => {
                                    const active = svc.name === activeService.name;
                                    return (
                                        <button
                                            key={svc.name}
                                            type="button"
                                            onClick={() => {
                                                setSelectedName(svc.name);
                                                setFeeOverridden(false);
                                            }}
                                            className={`rounded-lg border px-3 py-2.5 text-start transition ${
                                                active
                                                    ? 'border-emerald-600 bg-emerald-50 ring-2 ring-emerald-500/40 dark:border-emerald-500 dark:bg-emerald-950/50'
                                                    : 'border-gray-200 hover:border-emerald-500 dark:border-slate-700 dark:bg-slate-800/70'
                                            }`}
                                        >
                                            <div className="font-semibold text-gray-900 dark:text-white">{svc.name}</div>
                                            <div className="mt-0.5 text-[11px] text-gray-600 tabular-nums dark:text-slate-300">
                                                {Number(svc.fee_per_step).toLocaleString('en-US')} / {Number(svc.step_amount).toLocaleString('en-US')} {currency}
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        <div className="mb-4">
                            <div className="mb-2 text-xs font-medium text-gray-600 dark:text-slate-300">
                                {t('transfers.quickAmounts', 'Quick Amounts')}
                            </div>
                            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                                {QUICK_AMOUNTS.map((amt) => {
                                    const active = Number(sendAmount) === amt;
                                    return (
                                        <Button
                                            key={amt}
                                            type={active ? 'primary' : 'default'}
                                            onClick={() => {
                                                setSendAmount(amt);
                                                setFeeOverridden(false);
                                            }}
                                            className="tabular-nums"
                                        >
                                            {amt.toLocaleString('en-US')}
                                        </Button>
                                    );
                                })}
                            </div>
                        </div>

                        <Row gutter={12}>
                            <Col xs={24} sm={14}>
                                <div className="mb-1 text-xs font-medium text-gray-700 dark:text-slate-200">
                                    {t('transfers.amountToSend', 'Amount to Send')} ({currency})
                                </div>
                                <InputNumber
                                    size="large"
                                    style={{ width: '100%' }}
                                    min={0}
                                    step={25000}
                                    value={sendAmount}
                                    onChange={(v) => {
                                        setSendAmount(Math.max(0, Number(v || 0)));
                                        setFeeOverridden(false);
                                    }}
                                    formatter={(v) => `${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
                                    parser={(v) => Number((v || '').replace(/,/g, '')) as any}
                                    addonAfter={currency}
                                />
                            </Col>
                            <Col xs={24} sm={10}>
                                <div className="mb-1 flex items-center justify-between text-xs font-medium text-gray-700 dark:text-slate-200">
                                    <span>{t('transfers.serviceFee', 'Service Fee')}</span>
                                    {feeOverridden && (
                                        <button
                                            type="button"
                                            className="text-blue-600 hover:underline dark:text-blue-400"
                                            onClick={() => setFeeOverridden(false)}
                                        >
                                            {t('transfers.autoReset', 'Auto')}
                                        </button>
                                    )}
                                </div>
                                <InputNumber
                                    size="large"
                                    style={{ width: '100%' }}
                                    min={0}
                                    step={250}
                                    value={fee}
                                    onChange={(v) => {
                                        setFeeOverridden(true);
                                        setManualFee(Math.max(0, Number(v || 0)));
                                    }}
                                    addonAfter={currency}
                                />
                            </Col>
                        </Row>

                        {sendAmount > 0 && (
                            <div className="mt-2 text-xs text-gray-600 tabular-nums dark:text-slate-400">
                                {!feeOverridden
                                    ? `${stepsCount} × ${Number(activeService.fee_per_step).toLocaleString('en-US')} = ${Number(autoFee).toLocaleString('en-US')} ${currency} (${Number(activeService.fee_per_step).toLocaleString('en-US')} ${t('transfers.perEvery', 'per')} ${Number(activeService.step_amount).toLocaleString('en-US')} ${currency})`
                                    : t('transfers.customFeeNote', 'Custom fee override active.')}
                            </div>
                        )}

                        <div className="mt-4">
                            <div className="mb-1 text-xs font-medium text-gray-700 dark:text-slate-200">
                                {t('transfers.recipient', 'Recipient Phone / Account (optional)')}
                            </div>
                            <Input
                                placeholder="0750 XXX XXXX"
                                value={recipient}
                                onChange={(e) => setRecipient(e.target.value)}
                            />
                        </div>
                    </Card>
                </Col>

                <Col xs={24} lg={10}>
                    <Card title={t('transfers.summaryTitle', 'Transfer Summary')}>
                        <div className="space-y-3">
                            <div className="rounded-md border border-gray-200 bg-gray-50 p-3 text-sm tabular-nums dark:border-slate-700 dark:bg-slate-800/80">
                                <div className="flex justify-between">
                                    <span className="text-gray-600 dark:text-slate-300">{t('transfers.amountToSend', 'Amount to Send')}</span>
                                    <strong className="text-gray-900 dark:text-white">{fmt(sendAmount)}</strong>
                                </div>
                                <div className="mt-1.5 flex justify-between text-emerald-700 dark:text-emerald-400">
                                    <span>
                                        {canViewProfit
                                            ? t('transfers.feeProfit', 'Service Fee (Your Profit)')
                                            : t('transfers.serviceFee', 'Service Fee')}
                                    </span>
                                    <strong>+{fmt(fee)}</strong>
                                </div>
                                <Divider style={{ margin: '8px 0' }} />
                                <div className="flex justify-between text-base font-bold text-gray-900 dark:text-white">
                                    <span>{t('transfers.totalToCollect', 'Total to Collect')}</span>
                                    <span>{fmt(totalCollect)}</span>
                                </div>
                            </div>

                            <Radio.Group
                                value={paymentType}
                                onChange={(e) => setPaymentType(e.target.value)}
                                buttonStyle="solid"
                                className="w-full"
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
                                <div className="space-y-2">
                                    <div className="flex gap-2">
                                        <Select
                                            showSearch
                                            style={{ flex: 1 }}
                                            placeholder={t('cashier.checkout.debtorPlaceholder')}
                                            value={selectedDebtor}
                                            onChange={setSelectedDebtor}
                                            filterOption={(input, option) =>
                                                String(option?.label ?? '').toLowerCase().includes(input.toLowerCase())
                                            }
                                            options={debtors.map((d) => ({
                                                value: d.id,
                                                label: `${d.name}${
                                                    d.card_balance > 0 ? ` — ${t('cards.nav.debts', 'Card Debt')}: ${d.card_balance.toLocaleString()}` : ''
                                                }`,
                                            }))}
                                        />
                                        <Button icon={<UserPlus size={15} />} onClick={onOpenNewDebtor} />
                                    </div>

                                    <DatePicker
                                        style={{ width: '100%' }}
                                        value={dueDate ? dayjs(dueDate) : null}
                                        onChange={(d) => setDueDate(d ? d.format('YYYY-MM-DD') : '')}
                                        placeholder={t('debts.dueDate')}
                                    />
                                </div>
                            )}

                            {paymentType !== 'debt' && (
                                <div>
                                    <div className="mb-1 text-xs text-gray-600 dark:text-slate-300">
                                        {t('cashier.checkout.amountPaid')}
                                    </div>
                                    <InputNumber
                                        style={{ width: '100%' }}
                                        min={0}
                                        value={amountPaid}
                                        onChange={(v) => setAmountPaid(Number(v || 0))}
                                        formatter={(v) => `${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
                                        parser={(v) => Number((v || '').replace(/,/g, '')) as any}
                                        addonAfter={currency}
                                    />
                                </div>
                            )}

                            {changePreview > 0 && (
                                <div className="rounded border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm text-emerald-900 tabular-nums dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200">
                                    {t('cashier.checkout.change')}: <strong>{fmt(changePreview)}</strong>
                                </div>
                            )}

                            {remainingDebtPreview > 0 && (
                                <div className="rounded border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 tabular-nums dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
                                    {t('cards.willRecordDebt', 'Recorded as Card Store debt')}:{' '}
                                    <strong>{fmt(remainingDebtPreview)}</strong>
                                </div>
                            )}

                            <Input
                                placeholder={t('debtors.notes')}
                                value={notes}
                                onChange={(e) => setNotes(e.target.value)}
                            />

                            <Button
                                type="primary"
                                size="large"
                                block
                                icon={<Send size={15} />}
                                loading={submitting}
                                disabled={sendAmount <= 0}
                                onClick={handleSubmit}
                                style={{ backgroundColor: '#047857' }}
                            >
                                {t('transfers.complete', 'Complete Transfer')}
                            </Button>
                        </div>
                    </Card>
                </Col>
            </Row>

            <Modal
                title={t('transfers.editRatesTitle', 'Money Transfer Fee Rates')}
                open={ratesOpen}
                onCancel={() => setRatesOpen(false)}
                onOk={handleSaveRates}
                confirmLoading={savingRates}
                okText={t('common.save', 'Save')}
                cancelText={t('common.cancel')}
                width={560}
            >
                <div className="mb-3 text-xs text-gray-600 dark:text-slate-300">
                    {t(
                        'transfers.ratesHint',
                        'For every step amount sent, the system charges the fee once (rounded up). Example: 250 IQD per 25,000 IQD means 100,000 IQD charges 1,000 IQD profit.'
                    )}
                </div>

                <div className="space-y-2.5">
                    {draftServices.map((svc, idx) => (
                        <Row key={idx} gutter={8} align="middle">
                            <Col span={8}>
                                <Input
                                    placeholder="FIB"
                                    value={svc.name}
                                    onChange={(e) =>
                                        setDraftServices((prev) =>
                                            prev.map((item, i) => (i === idx ? { ...item, name: e.target.value } : item))
                                        )
                                    }
                                />
                            </Col>
                            <Col span={7}>
                                <InputNumber
                                    style={{ width: '100%' }}
                                    min={0}
                                    step={250}
                                    addonBefore={t('transfers.feeShort', 'Fee')}
                                    value={svc.fee_per_step}
                                    onChange={(v) =>
                                        setDraftServices((prev) =>
                                            prev.map((item, i) =>
                                                i === idx ? { ...item, fee_per_step: Number(v || 0) } : item
                                            )
                                        )
                                    }
                                />
                            </Col>
                            <Col span={7}>
                                <InputNumber
                                    style={{ width: '100%' }}
                                    min={1}
                                    step={5000}
                                    addonBefore="/"
                                    value={svc.step_amount}
                                    onChange={(v) =>
                                        setDraftServices((prev) =>
                                            prev.map((item, i) =>
                                                i === idx ? { ...item, step_amount: Number(v || 25000) } : item
                                            )
                                        )
                                    }
                                />
                            </Col>
                            <Col span={2}>
                                <Button
                                    danger
                                    size="small"
                                    disabled={draftServices.length <= 1}
                                    icon={<Trash2 size={14} />}
                                    onClick={() => setDraftServices((prev) => prev.filter((_, i) => i !== idx))}
                                />
                            </Col>
                        </Row>
                    ))}
                </div>

                <Button
                    className="mt-3"
                    size="small"
                    icon={<Plus size={14} />}
                    onClick={() => setDraftServices((prev) => [...prev, { name: '', step_amount: 25000, fee_per_step: 250 }])}
                >
                    {t('transfers.addService', 'Add Service')}
                </Button>
            </Modal>
        </>
    );
};

export default MoneyTransferPanel;
