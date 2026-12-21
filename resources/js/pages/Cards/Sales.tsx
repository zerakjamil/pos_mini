import { useRtl } from '@/contexts/RtlContext';
import AppLayout from '@/layouts/app-layout';
import { printThermalReceipt } from '@/utils/receipt-printer';
import { Head, Link, usePage } from '@inertiajs/react';
import { Button, Card, Col, Row, Statistic, Table, Tag, Typography } from 'antd';
import { Printer } from 'lucide-react';
import React from 'react';
import { useTranslation } from 'react-i18next';

const { Title, Text } = Typography;

interface CardSaleItemRow {
    id: number;
    provider: string;
    card_name: string;
    quantity: number;
    cost_price: number;
    sell_price: number;
    subtotal: number;
    profit: number;
    serial_or_pin: string | null;
}

interface CardSaleRow {
    id: number;
    transaction_number: string;
    total_amount: number;
    total_cost: number;
    total_profit: number;
    amount_paid: number;
    change_amount: number;
    payment_status: string;
    customer_name: string | null;
    notes: string | null;
    created_at: string;
    items: CardSaleItemRow[];
    debt?: { id: number; balance: number; status: string } | null;
}

interface Props {
    sales: CardSaleRow[];
    summary: {
        count: number;
        revenue: number;
        cost: number;
        profit: number;
        outstanding_debt: number;
    };
}

export default function CardsSales({ sales, summary }: Props) {
    const { t } = useTranslation();
    const { isRtl } = useRtl();
    const { storeInfo } = usePage().props as any;
    const formatIqd = (v: number) => `${Number(v || 0).toLocaleString('en-US')} ${t('common.currency')}`;

    const handlePrint = (sale: CardSaleRow) => {
        printThermalReceipt({
            storeName: storeInfo?.name,
            storePhone: storeInfo?.phone,
            storeAddress: storeInfo?.address,
            ledgerLabel: isRtl ? 'فرۆشگای کارت' : 'Card Store',
            transactionNumber: sale.transaction_number,
            date: new Date(sale.created_at).toLocaleString(),
            customerName: sale.customer_name || undefined,
            items: sale.items.map((i) => ({
                name: i.card_name,
                quantity: i.quantity,
                price: i.sell_price,
                subtotal: i.subtotal,
            })),
            total: sale.total_amount,
            amountPaid: sale.amount_paid,
            change: sale.change_amount,
            remainingDebt: sale.debt ? Number(sale.debt.balance) : 0,
            isRtl,
        });
    };

    return (
        <AppLayout
            breadcrumbs={[
                { title: t('dashboard.title'), href: route('dashboard') },
                { title: t('cards.title', 'Card Store'), href: route('cards.index') },
                { title: t('cards.nav.sales', 'Card Sales'), href: route('cards.sales') },
            ]}
        >
            <Head title={t('cards.nav.sales', 'Card Sales')} />

            <div className="flex flex-col gap-4 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                        <Title level={3} style={{ marginBottom: 2 }}>
                            {t('cards.nav.sales', 'Card Sales History')}
                        </Title>
                        <Text type="secondary">
                            {t('cards.separateNotice', 'Separate personal ledger — 100% owner profit.')}
                        </Text>
                    </div>
                    <Link href={route('cards.cashier')}>
                        <Button type="primary">{t('cards.nav.cashier', 'Card Cashier')}</Button>
                    </Link>
                </div>

                <Row gutter={[16, 16]}>
                    <Col xs={12} md={6}>
                        <Card size="small">
                            <Statistic title={t('reports.summary.totalRevenue')} value={summary.revenue} precision={0} suffix={t('common.currency')} />
                        </Card>
                    </Col>
                    <Col xs={12} md={6}>
                        <Card size="small">
                            <Statistic title={t('cards.fields.costPrice', 'Actual Cost')} value={summary.cost} precision={0} suffix={t('common.currency')} />
                        </Card>
                    </Col>
                    <Col xs={12} md={6}>
                        <Card size="small">
                            <Statistic
                                title={t('cards.netProfit', 'Card Profit (100%)')}
                                value={summary.profit}
                                precision={0}
                                suffix={t('common.currency')}
                                valueStyle={{ color: '#047857' }}
                            />
                        </Card>
                    </Col>
                    <Col xs={12} md={6}>
                        <Card size="small">
                            <Statistic
                                title={t('cards.summary.outstandingDebt', 'Card Debts Owed')}
                                value={summary.outstanding_debt}
                                precision={0}
                                suffix={t('common.currency')}
                                valueStyle={{ color: summary.outstanding_debt > 0 ? '#b91c1c' : '#047857' }}
                            />
                        </Card>
                    </Col>
                </Row>

                <Card>
                    <Table
                        rowKey="id"
                        dataSource={sales}
                        scroll={{ x: 'max-content' }}
                        pagination={{ pageSize: 20 }}
                        locale={{ emptyText: t('cards.noSales', 'No card sales recorded yet.') }}
                        columns={[
                            { title: t('dashboard.sales.transactionNumber'), dataIndex: 'transaction_number' },
                            {
                                title: t('dashboard.sales.date'),
                                dataIndex: 'created_at',
                                render: (d: string) => new Date(d).toLocaleString(),
                            },
                            {
                                title: t('cashier.cart.product'),
                                render: (_: unknown, r: CardSaleRow) => (
                                    <div>
                                        {r.items.map((i) => (
                                            <div key={i.id} className="text-xs">
                                                <strong>{i.card_name}</strong> x{i.quantity}
                                                {i.serial_or_pin ? ` (${i.serial_or_pin})` : ''}
                                            </div>
                                        ))}
                                    </div>
                                ),
                            },
                            {
                                title: t('dashboard.sales.amount'),
                                dataIndex: 'total_amount',
                                align: 'right' as const,
                                render: (v: number) => <span className="tabular-nums">{formatIqd(v)}</span>,
                            },
                            {
                                title: t('cards.fields.costPrice', 'Cost'),
                                dataIndex: 'total_cost',
                                align: 'right' as const,
                                render: (v: number) => <span className="tabular-nums">{formatIqd(v)}</span>,
                            },
                            {
                                title: t('reports.summary.grossProfit'),
                                dataIndex: 'total_profit',
                                align: 'right' as const,
                                render: (v: number) => <span className="tabular-nums font-semibold text-emerald-700">{formatIqd(v)}</span>,
                            },
                            {
                                title: t('debts.columns.status'),
                                dataIndex: 'payment_status',
                                render: (s: string) => <Tag color={s === 'paid' ? 'green' : s === 'partial' ? 'orange' : 'red'}>{s}</Tag>,
                            },
                            {
                                title: t('debts.debtor'),
                                dataIndex: 'customer_name',
                                render: (n: string | null) => n || '-',
                            },
                            {
                                title: t('common.actions'),
                                align: 'right' as const,
                                render: (_: unknown, r: CardSaleRow) => (
                                    <Button size="small" icon={<Printer size={14} />} onClick={() => handlePrint(r)}>
                                        {t('reports.printReport', 'Print')}
                                    </Button>
                                ),
                            },
                        ]}
                    />
                </Card>
            </div>
        </AppLayout>
    );
}
