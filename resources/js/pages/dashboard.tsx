import AppLayout from '@/layouts/app-layout';
import { Head, Link, usePage } from '@inertiajs/react';
import { Alert, Button, Card, Col, Row, Space, Statistic, Table, Tag, Typography } from 'antd';
import { CreditCard, Package, PieChart, ShoppingCart, Smartphone, Users } from 'lucide-react';
import React from 'react';
import { useTranslation } from 'react-i18next';

const { Title, Text } = Typography;

export default function Dashboard() {
    const { t } = useTranslation();
    const { auth, stats, lowStockProducts, expiringProducts, recentSales, recentCardSales } = usePage().props as any;
    const user = auth.user;
    const isSupervisor = user?.role === 'supervisor';
    const currency = t('common.currency');

    const breadcrumbs = [{ title: t('dashboard.title'), href: route('dashboard') }];

    const formatIqd = (amount: number | string) => {
        const n = Number(amount || 0);
        return `${isNaN(n) ? '0' : n.toLocaleString('en-US')} ${currency}`;
    };

    const salesColumns = [
        { title: t('dashboard.sales.transactionNumber'), dataIndex: 'transaction_number', key: 'transaction_number' },
        {
            title: t('dashboard.sales.amount'),
            dataIndex: 'total_amount',
            key: 'total_amount',
            align: 'right' as const,
            render: (amount: number | string) => <span className="tabular-nums">{formatIqd(amount)}</span>,
        },
        {
            title: t('debts.columns.status'),
            dataIndex: 'payment_status',
            key: 'payment_status',
            render: (status: string) => (
                <Tag color={status === 'paid' ? 'green' : status === 'partial' ? 'orange' : 'red'}>{status || 'paid'}</Tag>
            ),
        },
        {
            title: t('dashboard.sales.date'),
            dataIndex: 'created_at',
            key: 'created_at',
            render: (date: string) => new Date(date).toLocaleDateString(),
        },
        {
            title: t('common.action'),
            key: 'action',
            align: 'right' as const,
            render: (_: any, record: any) => (
                <Link href={route('sales.show', record.id)}>
                    <Button type="link" size="small">{t('common.view')}</Button>
                </Link>
            ),
        },
    ];

    const cardSalesColumns = [
        { title: t('dashboard.sales.transactionNumber'), dataIndex: 'transaction_number', key: 'tx' },
        {
            title: t('dashboard.sales.amount'),
            dataIndex: 'total_amount',
            key: 'amount',
            align: 'right' as const,
            render: (v: number) => <span className="tabular-nums">{formatIqd(v)}</span>,
        },
        {
            title: t('reports.summary.grossProfit'),
            dataIndex: 'total_profit',
            key: 'profit',
            align: 'right' as const,
            render: (v: number) => <span className="tabular-nums font-medium text-emerald-700">{formatIqd(v)}</span>,
        },
        {
            title: t('debts.columns.status'),
            dataIndex: 'payment_status',
            key: 'status',
            render: (status: string) => (
                <Tag color={status === 'paid' ? 'green' : status === 'partial' ? 'orange' : 'red'}>{status}</Tag>
            ),
        },
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={t('dashboard.title')} />
            <div className="flex h-full flex-1 flex-col gap-5 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                        <Title level={3} style={{ marginBottom: 2 }}>
                            {t('dashboard.welcome', { name: user.name })}
                        </Title>
                        <Text type="secondary">
                            {t('dashboard.loggedInAs', { role: t(`roles.${user.role}`) })}
                        </Text>
                    </div>
                    <Space wrap>
                        <Link href={route('cashier')}>
                            <Button type="primary" icon={<ShoppingCart size={16} />}>
                                {t('dashboard.quickActions.newSale')}
                            </Button>
                        </Link>
                        <Link href={route('cards.cashier')}>
                            <Button icon={<Smartphone size={16} />} style={{ borderColor: '#047857', color: '#047857' }}>
                                {t('cards.nav.cashier', 'Card Cashier')}
                            </Button>
                        </Link>
                        <Link href={route('debtors.index')}>
                            <Button icon={<Users size={16} />}>{t('sidebar.debtors')}</Button>
                        </Link>
                        {isSupervisor && (
                            <Link href={route('reports.index')}>
                                <Button icon={<PieChart size={16} />}>{t('sidebar.reports')}</Button>
                            </Link>
                        )}
                    </Space>
                </div>

                {/* Main Store Section (Partners Ledger) */}
                <div>
                    <div className="mb-2 flex items-center gap-2">
                        <Tag color="blue" style={{ margin: 0 }}>{t('ledgers.main', 'Main Store')}</Tag>
                        <Text type="secondary" className="text-xs">
                            {t('ledgers.mainDesc', 'Partnership store revenue, profit & debts')}
                        </Text>
                    </div>
                    <Row gutter={[16, 16]}>
                        <Col xs={12} md={6}>
                            <Card size="small">
                                <Statistic
                                    title={t('dashboard.stats.todaySales')}
                                    value={stats?.todaySales || 0}
                                    precision={0}
                                    suffix={currency}
                                />
                            </Card>
                        </Col>
                        {isSupervisor && (
                            <Col xs={12} md={6}>
                                <Card size="small">
                                    <Statistic
                                        title={t('dashboard.stats.todayMainProfit', "Today's Store Profit")}
                                        value={stats?.todayMainProfit || 0}
                                        precision={0}
                                        suffix={currency}
                                        valueStyle={{ color: '#1d4ed8' }}
                                    />
                                </Card>
                            </Col>
                        )}
                        <Col xs={12} md={6}>
                            <Card size="small">
                                <Statistic
                                    title={t('dashboard.stats.mainDebtBalance', 'Main Store Debts')}
                                    value={stats?.mainDebtBalance || 0}
                                    precision={0}
                                    suffix={currency}
                                    valueStyle={{ color: (stats?.mainDebtBalance || 0) > 0 ? '#b91c1c' : undefined }}
                                />
                            </Card>
                        </Col>
                        <Col xs={12} md={6}>
                            <Card size="small">
                                <Statistic
                                    title={t('dashboard.stats.products')}
                                    value={stats?.productsCount || 0}
                                    prefix={<Package size={16} />}
                                />
                            </Card>
                        </Col>
                    </Row>
                </div>

                {/* Card Store Section (100% Owner Pocket Money) */}
                <div>
                    <div className="mb-2 flex items-center gap-2">
                        <Tag color="green" style={{ margin: 0 }}>{t('ledgers.cards', 'Card Store')}</Tag>
                        <Text type="secondary" className="text-xs">
                            {t('ledgers.cardsDesc', 'Personal cards business (Korek, Zain, Asiacell, SSL, FTTH) — separate profit & debts')}
                        </Text>
                    </div>
                    <Row gutter={[16, 16]}>
                        <Col xs={12} md={6}>
                            <Card size="small">
                                <Statistic
                                    title={t('cards.todaySales', "Today's Card Sales")}
                                    value={stats?.todayCardSales || 0}
                                    precision={0}
                                    suffix={currency}
                                />
                            </Card>
                        </Col>
                        <Col xs={12} md={6}>
                            <Card size="small">
                                <Statistic
                                    title={t('cards.todayProfit', "Today's Card Profit")}
                                    value={stats?.todayCardProfit || 0}
                                    precision={0}
                                    suffix={currency}
                                    valueStyle={{ color: '#047857' }}
                                />
                            </Card>
                        </Col>
                        <Col xs={12} md={6}>
                            <Card size="small">
                                <Statistic
                                    title={t('cards.summary.outstandingDebt', 'Card Debts Owed')}
                                    value={stats?.cardDebtBalance || 0}
                                    precision={0}
                                    suffix={currency}
                                    valueStyle={{ color: (stats?.cardDebtBalance || 0) > 0 ? '#b91c1c' : '#047857' }}
                                />
                            </Card>
                        </Col>
                        <Col xs={12} md={6}>
                            <Card size="small">
                                <Statistic
                                    title={t('cards.summary.types', 'Card Types')}
                                    value={stats?.cardTypesCount || 0}
                                    prefix={<CreditCard size={16} />}
                                />
                            </Card>
                        </Col>
                    </Row>
                </div>

                {/* Alerts */}
                {(lowStockProducts?.length > 0 || expiringProducts?.length > 0 || (stats?.lowStockCardsCount || 0) > 0) && (
                    <div className="space-y-2">
                        {lowStockProducts?.length > 0 && (
                            <Alert
                                type="warning"
                                showIcon
                                message={t('dashboard.alerts.lowStockMessage', { count: lowStockProducts.length })}
                                action={
                                    <Link href={route('product.index')}>
                                        <Button size="small">{t('dashboard.alerts.viewAll')}</Button>
                                    </Link>
                                }
                            />
                        )}
                        {(stats?.lowStockCardsCount || 0) > 0 && (
                            <Alert
                                type="warning"
                                showIcon
                                message={t('cards.lowStockAlert', {
                                    count: stats.lowStockCardsCount,
                                    defaultValue: `${stats.lowStockCardsCount} card types are low on stock`,
                                })}
                                action={
                                    <Link href={route('cards.index')}>
                                        <Button size="small">{t('dashboard.alerts.viewAll')}</Button>
                                    </Link>
                                }
                            />
                        )}
                        {expiringProducts?.length > 0 && (
                            <Alert
                                type="error"
                                showIcon
                                message={t('dashboard.alerts.expiringMessage', { count: expiringProducts.length })}
                                action={
                                    <Link href={route('product.index')}>
                                        <Button size="small">{t('dashboard.alerts.viewAll')}</Button>
                                    </Link>
                                }
                            />
                        )}
                    </div>
                )}

                <Row gutter={[16, 16]}>
                    <Col xs={24} lg={12}>
                        <Card
                            size="small"
                            title={t('dashboard.recentSales.title')}
                            extra={
                                <Link href={route('sales.index')}>
                                    <Button type="link" size="small">{t('dashboard.recentSales.viewAll')}</Button>
                                </Link>
                            }
                        >
                            <Table
                                columns={salesColumns}
                                dataSource={recentSales || []}
                                rowKey="id"
                                pagination={false}
                                size="small"
                                scroll={{ x: 'max-content' }}
                            />
                        </Card>
                    </Col>
                    <Col xs={24} lg={12}>
                        <Card
                            size="small"
                            title={t('cards.recentSales', 'Recent Card Sales')}
                            extra={
                                <Link href={route('cards.sales')}>
                                    <Button type="link" size="small">{t('dashboard.recentSales.viewAll')}</Button>
                                </Link>
                            }
                        >
                            <Table
                                columns={cardSalesColumns}
                                dataSource={recentCardSales || []}
                                rowKey="id"
                                pagination={false}
                                size="small"
                                scroll={{ x: 'max-content' }}
                            />
                        </Card>
                    </Col>
                </Row>
            </div>
        </AppLayout>
    );
}
