import React, { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { Alert, Button, Card, Col, DatePicker, Row, Space, Statistic, Table, Tabs, Tag, Typography } from 'antd';
import { PrinterOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import AppLayout from '@/layouts/app-layout';
import { BreadcrumbItem, ProfitData } from './types/types';
import { useTranslation } from 'react-i18next';
import ReportTable from './components/ReportTable';
import { formatCurrency, formatPercentage } from './utils/formatters';
import { usePrintReport } from './hooks/usePrintReport';

const { Title, Text } = Typography;
const { RangePicker } = DatePicker;

interface LedgerSummary {
    sales_count: number;
    total_revenue: number;
    cost_of_goods: number;
    gross_profit: number;
    profit_margin: number;
    outstanding_debt: number;
    cash_collected: number;
}

interface PartnerShare {
    name: string;
    percent: number;
    share_amount: number;
}

interface ProviderRow {
    provider: string;
    quantity_sold: number;
    total_revenue: number;
    total_cost: number;
    total_profit: number;
}

interface ReportProps {
    filters: { start_date: string; end_date: string };
    mainStore: {
        summary: LedgerSummary;
        daily: ProfitData[];
        weekly: ProfitData[];
        monthly: ProfitData[];
        partners: PartnerShare[];
    };
    cardStore: {
        summary: LedgerSummary;
        daily: ProfitData[];
        weekly: ProfitData[];
        monthly: ProfitData[];
        byProvider: ProviderRow[];
    };
}

const ReportsPage: React.FC<ReportProps> = ({ filters, mainStore, cardStore }) => {
    const { t } = useTranslation();
    const { printReport } = usePrintReport();
    const [activeLedger, setActiveLedger] = useState<'main' | 'cards'>('main');
    const [activePeriod, setActivePeriod] = useState<'daily' | 'weekly' | 'monthly'>('daily');

    const breadcrumbs: BreadcrumbItem[] = [
        { title: t('dashboard.title'), href: route('dashboard') },
        { title: t('reports.title'), href: route('reports.index') },
    ];

    const handleDateChange = (dates: any) => {
        if (!dates || !dates[0] || !dates[1]) return;
        router.get(
            route('reports.index'),
            {
                start_date: dates[0].format('YYYY-MM-DD'),
                end_date: dates[1].format('YYYY-MM-DD'),
            },
            { preserveState: true, preserveScroll: true }
        );
    };

    const currentLedger = activeLedger === 'main' ? mainStore : cardStore;
    const currentRows = currentLedger[activePeriod] || [];

    const handlePrint = () => {
        printReport(activePeriod, currentRows);
    };

    const buildTableSummary = (rows: ProfitData[]) => {
        const totalRevenue = rows.reduce((s, r) => s + Number(r.total_revenue || 0), 0);
        const totalCost = rows.reduce((s, r) => s + Number(r.cost_of_goods || 0), 0);
        const totalProfit = rows.reduce((s, r) => s + Number(r.gross_profit || 0), 0);
        return {
            totalRevenue,
            totalCost,
            totalProfit,
            avgMargin: totalRevenue > 0 ? totalProfit / totalRevenue : 0,
        };
    };

    const renderSummaryRow = (summary: LedgerSummary, color: string) => (
        <Row gutter={[16, 16]} className="mb-4">
            <Col xs={12} md={6}>
                <Card size="small">
                    <Statistic title={t('reports.summary.totalRevenue')} value={summary.total_revenue} precision={0} formatter={(v) => formatCurrency(v as number)} />
                </Card>
            </Col>
            <Col xs={12} md={6}>
                <Card size="small">
                    <Statistic title={t('reports.summary.costOfGoods')} value={summary.cost_of_goods} precision={0} formatter={(v) => formatCurrency(v as number)} />
                </Card>
            </Col>
            <Col xs={12} md={6}>
                <Card size="small">
                    <Statistic
                        title={t('reports.summary.grossProfit')}
                        value={summary.gross_profit}
                        precision={0}
                        valueStyle={{ color }}
                        formatter={(v) => formatCurrency(v as number)}
                    />
                </Card>
            </Col>
            <Col xs={12} md={6}>
                <Card size="small">
                    <Statistic
                        title={t('reports.summary.profitMargin')}
                        value={summary.profit_margin}
                        formatter={(v) => formatPercentage(v as number)}
                    />
                </Card>
            </Col>
            <Col xs={12} md={8}>
                <Card size="small">
                    <Statistic title={t('reports.cashCollected', 'Cash Collected')} value={summary.cash_collected} precision={0} formatter={(v) => formatCurrency(v as number)} />
                </Card>
            </Col>
            <Col xs={12} md={8}>
                <Card size="small">
                    <Statistic
                        title={t('reports.outstandingDebt', 'Outstanding Debt')}
                        value={summary.outstanding_debt}
                        precision={0}
                        valueStyle={{ color: summary.outstanding_debt > 0 ? '#b91c1c' : '#047857' }}
                        formatter={(v) => formatCurrency(v as number)}
                    />
                </Card>
            </Col>
            <Col xs={12} md={8}>
                <Card size="small">
                    <Statistic title={t('reports.table.salesCount')} value={summary.sales_count} />
                </Card>
            </Col>
        </Row>
    );

    const renderPeriodTabs = (data: { daily: ProfitData[]; weekly: ProfitData[]; monthly: ProfitData[] }) => (
        <Tabs
            activeKey={activePeriod}
            onChange={(key) => setActivePeriod(key as 'daily' | 'weekly' | 'monthly')}
            items={[
                {
                    key: 'daily',
                    label: t('reports.tabs.daily'),
                    children: <ReportTable data={data.daily} summary={buildTableSummary(data.daily)} />,
                },
                {
                    key: 'weekly',
                    label: t('reports.tabs.weekly'),
                    children: <ReportTable data={data.weekly} summary={buildTableSummary(data.weekly)} />,
                },
                {
                    key: 'monthly',
                    label: t('reports.tabs.monthly'),
                    children: <ReportTable data={data.monthly} summary={buildTableSummary(data.monthly)} />,
                },
            ]}
        />
    );

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={t('reports.salesReports')} />
            <div className="flex h-full flex-1 flex-col gap-4 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <Title level={3} style={{ marginBottom: 2 }}>
                            {t('reports.salesReports')}
                        </Title>
                        <Text type="secondary">
                            {t(
                                'reports.separateLedgerNote',
                                'Main Store (partners) and Card Store (100% owner) are calculated strictly separately.'
                            )}
                        </Text>
                    </div>
                    <Space wrap>
                        <RangePicker
                            value={[dayjs(filters.start_date), dayjs(filters.end_date)]}
                            onChange={handleDateChange}
                            allowClear={false}
                        />
                        <Button type="primary" icon={<PrinterOutlined />} onClick={handlePrint}>
                            {t('reports.printReport')}
                        </Button>
                    </Space>
                </div>

                <Tabs
                    activeKey={activeLedger}
                    onChange={(k) => setActiveLedger(k as 'main' | 'cards')}
                    type="card"
                    items={[
                        {
                            key: 'main',
                            label: (
                                <Space>
                                    <Tag color="blue" style={{ margin: 0 }}>{t('ledgers.main', 'Main Store')}</Tag>
                                    <span>{t('reports.mainStoreTab', 'Partners Profit')}</span>
                                </Space>
                            ),
                            children: (
                                <div className="space-y-4">
                                    {renderSummaryRow(mainStore.summary, '#1d4ed8')}

                                    <Card
                                        size="small"
                                        title={t('storeSettings.partnersTitle', 'Main Store Profit Split (Partners)')}
                                        extra={
                                            <Link href={route('settings.store')}>
                                                <Button size="small">{t('common.edit')}</Button>
                                            </Link>
                                        }
                                    >
                                        <Table
                                            size="small"
                                            rowKey="name"
                                            pagination={false}
                                            dataSource={mainStore.partners}
                                            columns={[
                                                { title: t('storeSettings.partnerName', 'Partner'), dataIndex: 'name' },
                                                {
                                                    title: t('reports.sharePercent', 'Share'),
                                                    dataIndex: 'percent',
                                                    align: 'right' as const,
                                                    render: (v: number) => `${v}%`,
                                                },
                                                {
                                                    title: t('reports.shareAmount', 'Profit Share'),
                                                    dataIndex: 'share_amount',
                                                    align: 'right' as const,
                                                    render: (v: number) => (
                                                        <strong className="tabular-nums text-blue-700">{formatCurrency(v)}</strong>
                                                    ),
                                                },
                                            ]}
                                        />
                                    </Card>

                                    <Card size="small">{renderPeriodTabs(mainStore)}</Card>
                                </div>
                            ),
                        },
                        {
                            key: 'cards',
                            label: (
                                <Space>
                                    <Tag color="green" style={{ margin: 0 }}>{t('ledgers.cards', 'Card Store')}</Tag>
                                    <span>{t('reports.cardStoreTab', '100% Owner Profit')}</span>
                                </Space>
                            ),
                            children: (
                                <div className="space-y-4">
                                    <Alert
                                        type="success"
                                        showIcon
                                        message={t(
                                            'cards.ownerOnlyNotice',
                                            'Card Store profit is 100% yours (separate pocket money) and is excluded from Main Store partner calculations.'
                                        )}
                                    />

                                    {renderSummaryRow(cardStore.summary, '#047857')}

                                    <Card size="small" title={t('cards.byProviderTitle', 'Profit by Provider')}>
                                        <Table
                                            size="small"
                                            rowKey="provider"
                                            pagination={false}
                                            dataSource={cardStore.byProvider}
                                            locale={{ emptyText: t('cards.noSales', 'No card sales in this date range.') }}
                                            columns={[
                                                {
                                                    title: t('cards.fields.provider', 'Provider'),
                                                    dataIndex: 'provider',
                                                    render: (p: string) => <Tag color="green">{p}</Tag>,
                                                },
                                                { title: t('cashier.cart.quantity'), dataIndex: 'quantity_sold', align: 'right' as const },
                                                {
                                                    title: t('reports.summary.totalRevenue'),
                                                    dataIndex: 'total_revenue',
                                                    align: 'right' as const,
                                                    render: (v: number) => formatCurrency(v),
                                                },
                                                {
                                                    title: t('cards.fields.costPrice', 'Cost'),
                                                    dataIndex: 'total_cost',
                                                    align: 'right' as const,
                                                    render: (v: number) => formatCurrency(v),
                                                },
                                                {
                                                    title: t('reports.summary.grossProfit'),
                                                    dataIndex: 'total_profit',
                                                    align: 'right' as const,
                                                    render: (v: number) => (
                                                        <strong className="tabular-nums text-emerald-700">{formatCurrency(v)}</strong>
                                                    ),
                                                },
                                            ]}
                                        />
                                    </Card>

                                    <Card size="small">{renderPeriodTabs(cardStore)}</Card>
                                </div>
                            ),
                        },
                    ]}
                />
            </div>
        </AppLayout>
    );
};

export default ReportsPage;
