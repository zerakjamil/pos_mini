import AppLayout from '@/layouts/app-layout';
import { Head, Link } from '@inertiajs/react';
import { Button, Card, Col, Row, Space, Statistic, Table, Tabs, Tag, Typography } from 'antd';
import { Eye, PlusCircle } from 'lucide-react';
import React from 'react';
import { useTranslation } from 'react-i18next';

const { Title, Text } = Typography;

interface DebtRow {
    id: number;
    debtor_id: number;
    debtor?: { id: number; name: string; phone?: string };
    description: string;
    due_date: string;
    amount: number;
    balance: number;
    status: 'pending' | 'partial' | 'paid' | 'overdue';
}

interface Props {
    debts: DebtRow[];
    summary: {
        total_amount: number;
        total_balance: number;
        total_paid: number;
        open_count: number;
    };
}

export default function CardsDebts({ debts, summary }: Props) {
    const { t } = useTranslation();
    const formatIqd = (v: number) => `${Number(v || 0).toLocaleString('en-US')} ${t('common.currency')}`;

    const statusColor = (status: string) => {
        if (status === 'paid') return 'success';
        if (status === 'partial') return 'warning';
        if (status === 'overdue') return 'error';
        return 'default';
    };

    const columns = [
        {
            title: t('debts.columns.debtor'),
            key: 'debtor',
            render: (_: unknown, r: DebtRow) => (
                <Link href={route('debtors.show', r.debtor_id)} className="font-medium text-blue-700 hover:underline">
                    {r.debtor?.name || '-'}
                </Link>
            ),
        },
        {
            title: t('debts.columns.description'),
            dataIndex: 'description',
            key: 'description',
        },
        {
            title: t('debts.columns.dueDate'),
            dataIndex: 'due_date',
            key: 'due_date',
            render: (d: string) => new Date(d).toLocaleDateString(),
        },
        {
            title: t('debts.columns.amount'),
            dataIndex: 'amount',
            key: 'amount',
            align: 'right' as const,
            render: (v: number) => <span className="tabular-nums">{formatIqd(v)}</span>,
        },
        {
            title: t('debts.columns.balance'),
            dataIndex: 'balance',
            key: 'balance',
            align: 'right' as const,
            render: (v: number) => (
                <span className={`tabular-nums font-semibold ${v > 0 ? 'text-red-600' : 'text-emerald-700'}`}>
                    {formatIqd(v)}
                </span>
            ),
        },
        {
            title: t('debts.columns.status'),
            dataIndex: 'status',
            key: 'status',
            render: (s: string) => <Tag color={statusColor(s)}>{t(`debts.status.${s}`)}</Tag>,
        },
        {
            title: t('common.actions'),
            key: 'actions',
            align: 'right' as const,
            render: (_: unknown, r: DebtRow) => (
                <Space size="small">
                    <Link href={route('debts.show', r.id)}>
                        <Button size="small" icon={<Eye size={14} />} aria-label={t('common.view')} />
                    </Link>
                    {r.balance > 0 && (
                        <Link href={route('debts.payments.create', r.id)}>
                            <Button size="small" type="primary" icon={<PlusCircle size={14} />}>
                                {t('payments.recordPayment')}
                            </Button>
                        </Link>
                    )}
                </Space>
            ),
        },
    ];

    const renderTable = (rows: DebtRow[]) => (
        <Table
            rowKey="id"
            dataSource={rows}
            columns={columns}
            scroll={{ x: 'max-content' }}
            pagination={{ pageSize: 15 }}
            locale={{ emptyText: t('cardDebts.noCategoryDebtsFound', 'No card debts recorded.') }}
        />
    );

    return (
        <AppLayout
            breadcrumbs={[
                { title: t('dashboard.title'), href: route('dashboard') },
                { title: t('cards.title', 'Card Store'), href: route('cards.index') },
                { title: t('cards.nav.debts', 'Card Debts'), href: route('cards.debts') },
            ]}
        >
            <Head title={t('cards.nav.debts', 'Card Debts')} />

            <div className="flex flex-col gap-4 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                        <Title level={3} style={{ marginBottom: 2 }}>
                            {t('cards.nav.debts', 'Card Store Debts')}
                        </Title>
                        <Text type="secondary">
                            {t('cards.debtsNotice', 'Credit owed specifically for cards (Korek, Zain, Asiacell, SSL, FTTH). Separate from Main Store debts.')}
                        </Text>
                    </div>
                    <Space>
                        <Link href={route('cards.cashier')}>
                            <Button>{t('cards.nav.cashier', 'Card Cashier')}</Button>
                        </Link>
                        <Link href={`${route('debts.create')}?store_type=cards`}>
                            <Button type="primary" icon={<PlusCircle size={15} />}>
                                {t('cardDebts.addCardDebt', 'Add Card Debt')}
                            </Button>
                        </Link>
                    </Space>
                </div>

                <Row gutter={[16, 16]}>
                    <Col xs={12} md={6}>
                        <Card size="small">
                            <Statistic title={t('debtors.totalAmount')} value={summary.total_amount} precision={0} suffix={t('common.currency')} />
                        </Card>
                    </Col>
                    <Col xs={12} md={6}>
                        <Card size="small">
                            <Statistic
                                title={t('debtors.outstanding')}
                                value={summary.total_balance}
                                precision={0}
                                suffix={t('common.currency')}
                                valueStyle={{ color: summary.total_balance > 0 ? '#b91c1c' : '#047857' }}
                            />
                        </Card>
                    </Col>
                    <Col xs={12} md={6}>
                        <Card size="small">
                            <Statistic
                                title={t('debtors.paid')}
                                value={summary.total_paid}
                                precision={0}
                                suffix={t('common.currency')}
                                valueStyle={{ color: '#047857' }}
                            />
                        </Card>
                    </Col>
                    <Col xs={12} md={6}>
                        <Card size="small">
                            <Statistic title={t('cards.openDebts', 'Open Accounts')} value={summary.open_count} />
                        </Card>
                    </Col>
                </Row>

                <Card>
                    <Tabs
                        items={[
                            { key: 'all', label: t('debts.tabs.all'), children: renderTable(debts) },
                            { key: 'pending', label: t('debts.tabs.pending'), children: renderTable(debts.filter((d) => d.status === 'pending')) },
                            { key: 'partial', label: t('debts.tabs.partial'), children: renderTable(debts.filter((d) => d.status === 'partial')) },
                            { key: 'overdue', label: t('debts.tabs.overdue'), children: renderTable(debts.filter((d) => d.status === 'overdue')) },
                            { key: 'paid', label: t('debts.tabs.paid'), children: renderTable(debts.filter((d) => d.status === 'paid')) },
                        ]}
                    />
                </Card>
            </div>
        </AppLayout>
    );
}
