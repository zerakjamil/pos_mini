import MoneyTransferPanel, { type TransferService } from '@/components/cards/MoneyTransferPanel';
import { useRtl } from '@/contexts/RtlContext';
import AppLayout from '@/layouts/app-layout';
import { printThermalReceipt, sendDirectThermalPrint, shouldAutoPrintReceipt, type ReceiptData } from '@/utils/receipt-printer';
import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    Button,
    Card,
    Col,
    DatePicker,
    Divider,
    Empty,
    Input,
    InputNumber,
    Modal,
    Radio,
    Row,
    Select,
    Space,
    Statistic,
    Table,
    Tag,
    Typography,
    message,
} from 'antd';
import dayjs from 'dayjs';
import { CreditCard, Plus, Trash2, UserPlus } from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

const { Title, Text } = Typography;

interface CardItem {
    id: number;
    provider: string;
    name: string;
    cost_price: number | null;
    sell_price: number;
    unit_profit: number | null;
    stock: number;
    reorder_level: number;
}

interface DebtorOption {
    id: number;
    name: string;
    phone: string;
    card_balance: number;
}

interface CartEntry {
    card_id: number;
    provider: string;
    name: string;
    cost_price: number;
    sell_price: number;
    stock: number;
    quantity: number;
    serial_or_pin: string;
}

interface RecentSale {
    id: number;
    transaction_number: string;
    total_amount: number;
    total_profit: number | null;
    payment_status: string;
    customer_name: string | null;
    created_at: string;
    items: Array<{ card_name: string; quantity: number; sell_price: number; subtotal: number }>;
}

interface Props {
    cards: CardItem[];
    debtors: DebtorOption[];
    recentSales: RecentSale[];
    transferServices?: TransferService[];
    canViewProfit?: boolean;
    todayStats: {
        sales_count: number;
        revenue: number;
        cost: number | null;
        profit: number | null;
        outstanding_debt: number | null;
    };
}

const DEFAULT_TRANSFER_SERVICES: TransferService[] = [
    { name: 'FIB', step_amount: 25000, fee_per_step: 250 },
    { name: 'QiCard', step_amount: 25000, fee_per_step: 250 },
    { name: 'FastPay', step_amount: 25000, fee_per_step: 250 },
    { name: 'ZainCash', step_amount: 25000, fee_per_step: 250 },
];

export default function CardsCashier({
    cards,
    debtors,
    recentSales,
    transferServices = DEFAULT_TRANSFER_SERVICES,
    canViewProfit = false,
    todayStats,
}: Props) {
    const { t } = useTranslation();
    const { isRtl } = useRtl();
    const { flash, storeInfo, auth } = usePage().props as any;

    const [activeMode, setActiveMode] = useState<'cards' | 'transfer'>('cards');
    const [selectedProvider, setSelectedProvider] = useState<string>('all');
    const [search, setSearch] = useState('');
    const [cart, setCart] = useState<CartEntry[]>([]);
    const [paymentType, setPaymentType] = useState<'cash' | 'partial' | 'debt'>('cash');
    const [selectedDebtor, setSelectedDebtor] = useState<number | null>(null);
    const [amountPaid, setAmountPaid] = useState<number>(0);
    const [dueDate, setDueDate] = useState<string>(dayjs().add(30, 'day').format('YYYY-MM-DD'));
    const [notes, setNotes] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const submittingRef = useRef(false);
    const idempotencyKeyRef = useRef<string>(
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
            ? crypto.randomUUID()
            : `card-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
    );
    const resetIdempotencyKey = () => {
        idempotencyKeyRef.current =
            typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
                ? crypto.randomUUID()
                : `card-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    };

    const [newDebtorOpen, setNewDebtorOpen] = useState(false);
    const [newDebtorName, setNewDebtorName] = useState('');
    const [newDebtorPhone, setNewDebtorPhone] = useState('');
    const [savingDebtor, setSavingDebtor] = useState(false);

    useEffect(() => {
        if (flash?.success) {
            message.success(flash.success);
        }
        if (flash?.error) {
            message.error(flash.error);
        }
        if (flash?.created_debtor?.id) {
            setSelectedDebtor(Number(flash.created_debtor.id));
        }
    }, [flash]);

    const providers = useMemo(() => Array.from(new Set(cards.map((c) => c.provider))), [cards]);

    const visibleCards = useMemo(() => {
        const q = search.trim().toLowerCase();
        return cards.filter((c) => {
            if (selectedProvider !== 'all' && c.provider !== selectedProvider) return false;
            if (q && !c.name.toLowerCase().includes(q) && !c.provider.toLowerCase().includes(q)) return false;
            return true;
        });
    }, [cards, selectedProvider, search]);

    const totalRevenue = useMemo(() => cart.reduce((s, i) => s + i.sell_price * i.quantity, 0), [cart]);
    const totalCost = useMemo(() => cart.reduce((s, i) => s + i.cost_price * i.quantity, 0), [cart]);
    const totalProfit = totalRevenue - totalCost;

    useEffect(() => {
        if (paymentType === 'cash') {
            setAmountPaid(totalRevenue);
        } else if (paymentType === 'debt') {
            setAmountPaid(0);
        }
    }, [paymentType, totalRevenue]);

    const addToCart = (card: CardItem) => {
        if (card.stock <= 0) {
            message.warning(`${card.name}: ${t('dashboard.products.outOfStock')}`);
            return;
        }
        setCart((prev) => {
            const existing = prev.find((i) => i.card_id === card.id);
            if (existing) {
                if (existing.quantity >= card.stock) {
                    message.warning(t('cards.maxStockReached', 'Maximum available stock reached.'));
                    return prev;
                }
                return prev.map((i) => (i.card_id === card.id ? { ...i, quantity: i.quantity + 1 } : i));
            }
            return [
                ...prev,
                {
                    card_id: card.id,
                    provider: card.provider,
                    name: card.name,
                    cost_price: Number(card.cost_price ?? 0),
                    sell_price: card.sell_price,
                    stock: card.stock,
                    quantity: 1,
                    serial_or_pin: '',
                },
            ];
        });
    };

    const updateCartItem = (cardId: number, patch: Partial<CartEntry>) => {
        setCart((prev) => prev.map((i) => (i.card_id === cardId ? { ...i, ...patch } : i)));
    };

    const removeCartItem = (cardId: number) => {
        setCart((prev) => prev.filter((i) => i.card_id !== cardId));
    };

    const printCardOrTransferReceipt = (tx: string, receiptPayload: ReceiptData) => {
        const minLimit = storeInfo?.receiptMinAmount ?? 5000;
        const printMode = storeInfo?.receiptPrintMode || 'direct';
        const runCardPrint = () => {
            if (printMode === 'browser') {
                printThermalReceipt(receiptPayload);
                return;
            }
            sendDirectThermalPrint(receiptPayload).then((res) => {
                if (res.ok) {
                    message.success(t('receipt.printedDirectly', 'Receipt printed.'));
                } else {
                    const k = `card-print-fallback-${tx}`;
                    message.warning({
                        key: k,
                        duration: 9,
                        content: (
                            <span className="inline-flex items-center gap-2">
                                <span>{res.error || 'Printer unavailable.'}</span>
                                <Button
                                    size="small"
                                    type="link"
                                    style={{ padding: 0, height: 'auto' }}
                                    onClick={() => {
                                        message.destroy(k);
                                        printThermalReceipt({ ...receiptPayload, preferPopup: true });
                                    }}
                                >
                                    {t('receipt.printBrowser', 'Print in Browser')}
                                </Button>
                            </span>
                        ),
                    });
                }
            });
        };
        if (shouldAutoPrintReceipt(receiptPayload.total, minLimit)) {
            runCardPrint();
        } else {
            const key = `card-receipt-${tx}`;
            message.info({
                key,
                duration: 7,
                content: (
                    <span className="inline-flex items-center gap-2">
                        <span>
                            {t('receipt.skippedUnderLimit', {
                                limit: Number(minLimit).toLocaleString(),
                                defaultValue: 'Receipt not auto-printed (under {{limit}} IQD).',
                            })}
                        </span>
                        <Button
                            size="small"
                            type="link"
                            style={{ padding: 0, height: 'auto' }}
                            onClick={() => {
                                message.destroy(key);
                                runCardPrint();
                            }}
                        >
                            {t('receipt.printNow', 'Print Receipt')}
                        </Button>
                    </span>
                ),
            });
        }
    };

    const handleCompleteSale = () => {
        if (submittingRef.current || submitting) return;
        if (cart.length === 0) {
            message.warning(t('cashier.transaction.emptyCartError'));
            return;
        }
        if ((paymentType === 'debt' || paymentType === 'partial') && !selectedDebtor) {
            message.warning(t('cards.selectCustomerError', 'Select a customer for debt or partial sales.'));
            return;
        }
        if (paymentType === 'partial' && (amountPaid <= 0 || amountPaid >= totalRevenue)) {
            message.warning(t('cards.partialError', 'Enter a deposit between 0 and the total amount.'));
            return;
        }

        const snapshotItems = cart.map((i) => ({
            name: i.name,
            quantity: i.quantity,
            price: i.sell_price,
            subtotal: i.sell_price * i.quantity,
        }));
        const snapshotCustomer = debtors.find((d) => d.id === selectedDebtor)?.name;
        const snapshotTotal = totalRevenue;
        const snapshotPaid = paymentType === 'cash' ? totalRevenue : paymentType === 'partial' ? amountPaid : 0;
        const snapshotChange = paymentType === 'cash' ? Math.max(0, amountPaid - totalRevenue) : 0;
        const snapshotDebt = paymentType === 'cash' ? 0 : Math.max(0, totalRevenue - snapshotPaid);

        submittingRef.current = true;
        setSubmitting(true);
        router.post(
            route('cards.sell'),
            {
                items: cart.map((i) => ({
                    card_id: i.card_id,
                    quantity: i.quantity,
                    sell_price: canViewProfit ? i.sell_price : undefined,
                    serial_or_pin: i.serial_or_pin || null,
                })),
                payment_type: paymentType,
                amount_paid: paymentType === 'debt' ? 0 : amountPaid,
                debtor_id: paymentType === 'cash' ? null : selectedDebtor,
                due_date: dueDate,
                notes: notes || null,
                idempotency_key: idempotencyKeyRef.current,
            },
            {
                preserveScroll: true,
                onSuccess: (page) => {
                    const tx = (page.props as any)?.flash?.card_transaction_number;
                    if (tx) {
                        const receiptPayload = {
                            storeName: storeInfo?.name,
                            storePhone: storeInfo?.phone,
                            storeAddress: storeInfo?.address,
                            ledgerLabel: 'فرۆشگای کارت',
                            transactionNumber: tx,
                            cashierName: auth?.user?.name || undefined,
                            customerName: snapshotCustomer,
                            paymentStatus: paymentType === 'cash' ? 'paid' : paymentType,
                            items: snapshotItems,
                            total: snapshotTotal,
                            amountPaid: snapshotPaid,
                            change: snapshotChange,
                            remainingDebt: snapshotDebt,
                            paperWidth: (storeInfo?.receiptPaperWidth || '80mm') as '58mm' | '80mm',
                            isRtl: true,
                            autoPrint: true,
                        };
                        printCardOrTransferReceipt(tx, receiptPayload);
                    }
                    setCart([]);
                    setNotes('');
                    setPaymentType('cash');
                    setAmountPaid(0);
                    setSelectedDebtor(null);
                    resetIdempotencyKey();
                },
                onError: (errors) => {
                    const firstError = Object.values(errors).flat().join(' ') || 'Card sale could not be completed.';
                    message.error(firstError);
                    resetIdempotencyKey();
                },
                onFinish: () => {
                    submittingRef.current = false;
                    setSubmitting(false);
                },
            }
        );
    };

    const handleQuickAddCustomer = () => {
        if (!newDebtorName.trim()) return;
        setSavingDebtor(true);
        router.post(
            route('debtors.store'),
            {
                name: newDebtorName.trim(),
                phone: newDebtorPhone.trim() || null,
                stay_back: true,
            },
            {
                preserveScroll: true,
                preserveState: true,
                onSuccess: () => {
                    setNewDebtorOpen(false);
                    setNewDebtorName('');
                    setNewDebtorPhone('');
                },
                onFinish: () => setSavingDebtor(false),
            }
        );
    };

    const formatIqd = (v: number) => `${Number(v || 0).toLocaleString('en-US')} ${t('common.currency')}`;
    const remainingDebtPreview = paymentType === 'cash' ? 0 : Math.max(0, totalRevenue - amountPaid);

    return (
        <AppLayout
            breadcrumbs={
                canViewProfit
                    ? [
                          { title: t('dashboard.title'), href: route('dashboard') },
                          { title: t('cards.title', 'Card Store'), href: route('cards.index') },
                          { title: t('cards.nav.cashier', 'Card Cashier'), href: route('cards.cashier') },
                      ]
                    : [
                          { title: t('cashier.title'), href: route('cashier') },
                          { title: t('cards.nav.cashier', 'Card Cashier'), href: route('cards.cashier') },
                      ]
            }
        >
            <Head title={t('cards.nav.cashier', 'Card Cashier')} />

            <div className="flex flex-col gap-4 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                        <Title level={3} style={{ marginBottom: 2 }}>
                            {t('cards.nav.cashier', 'Card Store Cashier')}
                        </Title>
                        <Text type="secondary">
                            {t('cards.cashierSubtitle', 'Separate pocket-money sales & card credit ledger.')}
                        </Text>
                    </div>
                    {canViewProfit && (
                        <Space wrap>
                            <Link href={route('cards.index')}>
                                <Button icon={<CreditCard size={15} />}>{t('cards.nav.inventory', 'Cards Stock')}</Button>
                            </Link>
                            <Link href={route('cards.debts')}>
                                <Button>{t('cards.nav.debts', 'Card Debts')}</Button>
                            </Link>
                        </Space>
                    )}
                </div>

                <Row gutter={[12, 12]}>
                    <Col xs={12} md={canViewProfit ? 6 : 12}>
                        <Card size="small">
                            <Statistic
                                title={t('cards.todaySales', "Today's Card Sales")}
                                value={todayStats.revenue}
                                precision={0}
                                suffix={t('common.currency')}
                            />
                        </Card>
                    </Col>
                    {canViewProfit && (
                        <Col xs={12} md={6}>
                            <Card size="small">
                                <Statistic
                                    title={t('cards.todayProfit', "Today's Card Profit")}
                                    value={todayStats.profit ?? 0}
                                    precision={0}
                                    suffix={t('common.currency')}
                                    valueStyle={{ color: '#047857' }}
                                />
                            </Card>
                        </Col>
                    )}
                    <Col xs={12} md={canViewProfit ? 6 : 12}>
                        <Card size="small">
                            <Statistic
                                title={t('cards.todayCount', 'Card Transactions')}
                                value={todayStats.sales_count}
                            />
                        </Card>
                    </Col>
                    {canViewProfit && (
                        <Col xs={12} md={6}>
                            <Card size="small">
                                <Statistic
                                    title={t('cards.summary.outstandingDebt', 'Card Debts Owed')}
                                    value={todayStats.outstanding_debt ?? 0}
                                    precision={0}
                                    suffix={t('common.currency')}
                                    valueStyle={{ color: (todayStats.outstanding_debt ?? 0) > 0 ? '#b91c1c' : '#047857' }}
                                />
                            </Card>
                        </Col>
                    )}
                </Row>

                <div>
                    <Radio.Group
                        value={activeMode}
                        onChange={(e) => setActiveMode(e.target.value)}
                        buttonStyle="solid"
                        size="large"
                    >
                        <Radio.Button value="cards">{t('transfers.tabCards', 'Cards (Korek / Zain / FTTH)')}</Radio.Button>
                        <Radio.Button value="transfer">{t('transfers.tabMoney', 'Send Money (FIB / QiCard)')}</Radio.Button>
                    </Radio.Group>
                </div>

                {activeMode === 'transfer' ? (
                    <MoneyTransferPanel
                        services={transferServices}
                        debtors={debtors}
                        canViewProfit={canViewProfit}
                        storeInfo={storeInfo}
                        cashierName={auth?.user?.name || undefined}
                        createdDebtorId={flash?.created_debtor?.id ? Number(flash.created_debtor.id) : null}
                        onOpenNewDebtor={() => setNewDebtorOpen(true)}
                        onCompleted={printCardOrTransferReceipt}
                    />
                ) : (
                <Row gutter={[16, 16]}>
                    <Col xs={24} lg={14}>
                        <Card
                            title={t('cards.pickCards', 'Select Cards')}
                            extra={
                                <Input.Search
                                    allowClear
                                    placeholder={t('products.searchPlaceholder')}
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    style={{ width: 200 }}
                                />
                            }
                        >
                            <div className="mb-3 flex flex-wrap gap-2">
                                <Button
                                    size="small"
                                    type={selectedProvider === 'all' ? 'primary' : 'default'}
                                    onClick={() => setSelectedProvider('all')}
                                >
                                    {t('debts.tabs.all')}
                                </Button>
                                {providers.map((p) => (
                                    <Button
                                        key={p}
                                        size="small"
                                        type={selectedProvider === p ? 'primary' : 'default'}
                                        onClick={() => setSelectedProvider(p)}
                                    >
                                        {p}
                                    </Button>
                                ))}
                            </div>

                            {visibleCards.length === 0 ? (
                                <Empty description={t('cards.empty', 'No cards yet.')}>
                                    {canViewProfit && (
                                        <Link href={route('cards.index')}>
                                            <Button type="primary">{t('cards.addCard', 'Add Card')}</Button>
                                        </Link>
                                    )}
                                </Empty>
                            ) : (
                                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                                    {visibleCards.map((card) => {
                                        const outOfStock = card.stock <= 0;
                                        return (
                                            <button
                                                key={card.id}
                                                type="button"
                                                disabled={outOfStock}
                                                onClick={() => addToCart(card)}
                                                className={`rounded-lg border p-3 text-start transition ${
                                                    outOfStock
                                                        ? 'cursor-not-allowed bg-gray-50 opacity-60'
                                                        : 'hover:border-emerald-600 hover:bg-emerald-50/40 focus:outline-none focus:ring-2 focus:ring-emerald-600'
                                                }`}
                                            >
                                                <div className="mb-1 flex items-center justify-between gap-1">
                                                    <Tag color="green" style={{ margin: 0 }}>
                                                        {card.provider}
                                                    </Tag>
                                                    <Tag
                                                        color={outOfStock ? 'red' : card.stock <= card.reorder_level ? 'orange' : 'default'}
                                                        style={{ margin: 0 }}
                                                    >
                                                        {card.stock}
                                                    </Tag>
                                                </div>
                                                <div className="font-semibold">{card.name}</div>
                                                <div className="mt-1 text-sm font-medium tabular-nums">
                                                    {formatIqd(card.sell_price)}
                                                </div>
                                                {canViewProfit && card.unit_profit !== null && (
                                                    <div className="text-xs text-emerald-700 tabular-nums dark:text-emerald-400">
                                                        +{formatIqd(card.unit_profit)} {t('cards.profitShort', 'profit')}
                                                    </div>
                                                )}
                                            </button>
                                        );
                                    })}
                                </div>
                            )}
                        </Card>
                    </Col>

                    <Col xs={24} lg={10}>
                        <Card
                            title={t('cashier.currentTransaction')}
                            extra={
                                cart.length > 0 && (
                                    <Button size="small" danger onClick={() => setCart([])}>
                                        {t('cashier.cart.clear')}
                                    </Button>
                                )
                            }
                        >
                            {cart.length === 0 ? (
                                <Empty description={t('cashier.cart.empty')} />
                            ) : (
                                <div className="flex flex-col gap-3">
                                    {cart.map((item) => (
                                        <div key={item.card_id} className="rounded border p-2.5">
                                            <div className="flex items-center justify-between gap-2">
                                                <div>
                                                    <div className="font-medium">{item.name}</div>
                                                    {canViewProfit && (
                                                        <div className="text-xs text-emerald-700 tabular-nums dark:text-emerald-400">
                                                            {t('cards.profitShort', 'profit')}: {formatIqd((item.sell_price - item.cost_price) * item.quantity)}
                                                        </div>
                                                    )}
                                                </div>
                                                <Button
                                                    size="small"
                                                    danger
                                                    icon={<Trash2 size={13} />}
                                                    onClick={() => removeCartItem(item.card_id)}
                                                    aria-label={t('cashier.cart.remove')}
                                                />
                                            </div>
                                            <Row gutter={8} className="mt-2">
                                                <Col span={10}>
                                                    <div className="text-xs text-gray-500">{t('cashier.cart.quantity')}</div>
                                                    <InputNumber
                                                        size="small"
                                                        style={{ width: '100%' }}
                                                        min={1}
                                                        max={item.stock}
                                                        value={item.quantity}
                                                        onChange={(v) => updateCartItem(item.card_id, { quantity: Number(v || 1) })}
                                                    />
                                                </Col>
                                                <Col span={14}>
                                                    <div className="text-xs text-gray-500">{t('cards.fields.sellPrice', 'Sell Price')}</div>
                                                    {canViewProfit ? (
                                                        <InputNumber
                                                            size="small"
                                                            style={{ width: '100%' }}
                                                            min={0}
                                                            value={item.sell_price}
                                                            onChange={(v) => updateCartItem(item.card_id, { sell_price: Number(v || 0) })}
                                                            addonAfter={t('common.currency')}
                                                        />
                                                    ) : (
                                                        <div className="flex h-[24px] items-center rounded border border-gray-200 bg-gray-50 px-2 text-xs font-medium tabular-nums dark:border-slate-700 dark:bg-slate-800">
                                                            {formatIqd(item.sell_price)}
                                                        </div>
                                                    )}
                                                </Col>
                                            </Row>
                                            <Input
                                                size="small"
                                                className="mt-2"
                                                placeholder={t('cards.serialPlaceholder', 'Serial / PIN note (optional)')}
                                                value={item.serial_or_pin}
                                                onChange={(e) => updateCartItem(item.card_id, { serial_or_pin: e.target.value })}
                                            />
                                        </div>
                                    ))}

                                    <Divider style={{ margin: '4px 0' }} />

                                    <div className="space-y-1 text-sm">
                                        <div className="flex justify-between tabular-nums">
                                            <span>{t('cashier.summary.total')}</span>
                                            <strong className="text-base">{formatIqd(totalRevenue)}</strong>
                                        </div>
                                        {canViewProfit && (
                                            <>
                                                <div className="flex justify-between text-xs text-gray-500 tabular-nums">
                                                    <span>{t('cards.fields.costPrice', 'Actual Cost')}</span>
                                                    <span>{formatIqd(totalCost)}</span>
                                                </div>
                                                <div className="flex justify-between text-xs font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
                                                    <span>{t('cards.netProfit', 'Your Profit (100%)')}</span>
                                                    <span>{formatIqd(totalProfit)}</span>
                                                </div>
                                            </>
                                        )}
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
                                                        label: `${d.name}${d.phone ? ` (${d.phone})` : ''}${
                                                            d.card_balance > 0 ? ` — ${t('cards.nav.debts', 'Card Debt')}: ${d.card_balance.toLocaleString()}` : ''
                                                        }`,
                                                    }))}
                                                />
                                                <Button icon={<UserPlus size={15} />} onClick={() => setNewDebtorOpen(true)} />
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
                                            <div className="mb-1 text-xs text-gray-600">{t('cashier.checkout.amountPaid')}</div>
                                            <InputNumber
                                                style={{ width: '100%' }}
                                                min={0}
                                                value={amountPaid}
                                                onChange={(v) => setAmountPaid(Number(v || 0))}
                                                addonAfter={t('common.currency')}
                                            />
                                        </div>
                                    )}

                                    {remainingDebtPreview > 0 && (
                                        <div className="rounded border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                                            {t('cards.willRecordDebt', 'Recorded as Card Store debt')}:{' '}
                                            <strong className="tabular-nums">{formatIqd(remainingDebtPreview)}</strong>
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
                                        loading={submitting}
                                        onClick={handleCompleteSale}
                                        style={{ backgroundColor: '#047857' }}
                                    >
                                        {t('cashier.checkout.complete')}
                                    </Button>
                                </div>
                            )}
                        </Card>
                    </Col>
                </Row>
                )}

                {recentSales.length > 0 && (
                    <Card title={t('cards.recentSales', 'Recent Card Sales')} size="small">
                        <Table
                            size="small"
                            rowKey="id"
                            pagination={false}
                            scroll={{ x: 'max-content' }}
                            dataSource={recentSales}
                            columns={[
                                { title: t('dashboard.sales.transactionNumber'), dataIndex: 'transaction_number', key: 'tx' },
                                {
                                    title: t('cashier.cart.product'),
                                    key: 'items',
                                    render: (_: unknown, r: RecentSale) => r.items.map((i) => `${i.card_name} x${i.quantity}`).join(', '),
                                },
                                {
                                    title: t('dashboard.sales.amount'),
                                    dataIndex: 'total_amount',
                                    align: 'right' as const,
                                    render: (v: number) => <span className="tabular-nums">{formatIqd(v)}</span>,
                                },
                                ...(canViewProfit
                                    ? [
                                          {
                                              title: t('reports.summary.grossProfit'),
                                              dataIndex: 'total_profit',
                                              align: 'right' as const,
                                              render: (v: number | null) => (
                                                  <span className="tabular-nums text-emerald-700 dark:text-emerald-400">
                                                      {formatIqd(v ?? 0)}
                                                  </span>
                                              ),
                                          },
                                      ]
                                    : []),
                                {
                                    title: t('debts.columns.status'),
                                    dataIndex: 'payment_status',
                                    render: (s: string) => (
                                        <Tag color={s === 'paid' ? 'green' : s === 'partial' ? 'orange' : 'red'}>{s}</Tag>
                                    ),
                                },
                                {
                                    title: t('debts.debtor'),
                                    dataIndex: 'customer_name',
                                    render: (n: string | null) => n || '-',
                                },
                            ]}
                        />
                    </Card>
                )}
            </div>

            <Modal
                title={t('debtors.addNewDebtor')}
                open={newDebtorOpen}
                onCancel={() => setNewDebtorOpen(false)}
                onOk={handleQuickAddCustomer}
                confirmLoading={savingDebtor}
                okText={t('common.save', 'Save')}
                cancelText={t('common.cancel')}
            >
                <div className="space-y-3">
                    <div>
                        <div className="mb-1 text-sm font-medium">{t('debtors.name')}</div>
                        <Input value={newDebtorName} onChange={(e) => setNewDebtorName(e.target.value)} autoFocus />
                    </div>
                    <div>
                        <div className="mb-1 text-sm font-medium">{t('debtors.phone')}</div>
                        <Input value={newDebtorPhone} onChange={(e) => setNewDebtorPhone(e.target.value)} />
                    </div>
                </div>
            </Modal>
        </AppLayout>
    );
}
