import { Head, Link, router } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { Button, Card, Col, Input, Modal, Row, Space, Statistic, Table, Tag, Typography, message } from 'antd';
import { Eye, PlusCircle, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

const { Title, Text } = Typography;

interface Debtor {
    id: number;
    name: string;
    debts_count: number;
    amount: number;
    paid: number;
    main_balance: number;
    card_balance: number;
    balance: number;
    last_activity_at: string | null;
}

interface Props {
    debtors: Debtor[];
    totals: {
        main_balance: number;
        card_balance: number;
        total_taken: number;
        total_repaid: number;
    };
}

export default function Index({ debtors, totals }: Props) {
    const { t } = useTranslation();
    const currency = t('common.currency');
    const [search, setSearch] = useState('');
    const [quickOpen, setQuickOpen] = useState(false);
    const [newName, setNewName] = useState('');
    const [saving, setSaving] = useState(false);

    const filtered = useMemo(() => {
        const q = search.trim().toLowerCase();
        if (!q) return debtors;
        return debtors.filter((d) => d.name.toLowerCase().includes(q));
    }, [debtors, search]);

    const handleQuickCreate = () => {
        if (!newName.trim()) return;
        setSaving(true);
        router.post(
            route('debtors.store'),
            { name: newName.trim() },
            {
                onSuccess: () => {
                    setQuickOpen(false);
                    setNewName('');
                    message.success(t('debtors.created', 'Customer account created.'));
                },
                onFinish: () => setSaving(false),
            }
        );
    };

    const fmt = (v: number) => `${Number(v || 0).toLocaleString('en-US')} ${currency}`;

    const columns = [
        {
            title: t('debtors.columns.name'),
            dataIndex: 'name',
            key: 'name',
            render: (_: any, record: Debtor) => (
                <Link href={route('debtors.show', record.id)} className="font-semibold text-blue-700 hover:underline">
                    {record.name}
                </Link>
            ),
        },
        {
            title: t('debtors.totalTaken', 'Total Taken'),
            dataIndex: 'amount',
            key: 'amount',
            align: 'right' as const,
            render: (v: number) => <span className="tabular-nums">{fmt(v)}</span>,
        },
        {
            title: t('debtors.paid', 'Repaid'),
            dataIndex: 'paid',
            key: 'paid',
            align: 'right' as const,
            render: (v: number) => <span className="tabular-nums text-emerald-700">{fmt(v)}</span>,
        },
        {
            title: t('ledgers.mainDebt', 'Main Store Debt'),
            dataIndex: 'main_balance',
            key: 'main_balance',
            align: 'right' as const,
            render: (val: number) => (
                <Tag color={val > 0 ? 'blue' : 'default'} className="tabular-nums">
                    {fmt(val)}
                </Tag>
            ),
        },
        {
            title: t('ledgers.cardDebt', 'Card Store Debt'),
            dataIndex: 'card_balance',
            key: 'card_balance',
            align: 'right' as const,
            render: (val: number) => (
                <Tag color={val > 0 ? 'green' : 'default'} className="tabular-nums">
                    {fmt(val)}
                </Tag>
            ),
        },
        {
            title: t('debtors.remainingTotal', 'Total Owed'),
            dataIndex: 'balance',
            key: 'balance',
            align: 'right' as const,
            render: (val: number) => (
                <strong className={`tabular-nums ${val > 0 ? 'text-red-600' : 'text-emerald-700'}`}>
                    {fmt(val)}
                </strong>
            ),
            sorter: (a: Debtor, b: Debtor) => a.balance - b.balance,
        },
        {
            title: t('debtors.lastActivity', 'Last Update'),
            dataIndex: 'last_activity_at',
            key: 'last_activity_at',
            render: (d: string | null) => (d ? new Date(d).toLocaleString() : '-'),
        },
        {
            title: t('common.action'),
            key: 'actions',
            align: 'right' as const,
            render: (_: any, record: Debtor) => (
                <Link href={route('debtors.show', record.id)}>
                    <Button type="primary" size="small" icon={<Eye size={14} />}>
                        {t('debtors.openAccount', 'Open Account')}
                    </Button>
                </Link>
            ),
        },
    ];

    return (
        <AppLayout
            breadcrumbs={[
                { title: t('dashboard.title'), href: route('dashboard') },
                { title: t('debtors.title'), href: route('debtors.index') },
            ]}
        >
            <Head title={t('debtors.title')} />

            <div className="flex flex-col gap-4 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                        <Title level={3} style={{ marginBottom: 2 }}>{t('debtors.title')}</Title>
                        <Text type="secondary">
                            {t('debtors.nameOnlyHint', 'Simple customer credit book — name only, with full debt, repayment, and timestamp history.')}
                        </Text>
                    </div>
                    <Button type="primary" icon={<PlusCircle size={16} />} onClick={() => setQuickOpen(true)}>
                        {t('debtors.addDebtor')}
                    </Button>
                </div>

                <Row gutter={[16, 16]}>
                    <Col xs={12} md={6}>
                        <Card size="small">
                            <Statistic title={t('debtors.totalTaken', 'Total Credit Given')} value={totals?.total_taken || 0} precision={0} suffix={currency} />
                        </Card>
                    </Col>
                    <Col xs={12} md={6}>
                        <Card size="small">
                            <Statistic
                                title={t('debtors.paid', 'Total Repaid')}
                                value={totals?.total_repaid || 0}
                                precision={0}
                                suffix={currency}
                                valueStyle={{ color: '#047857' }}
                            />
                        </Card>
                    </Col>
                    <Col xs={12} md={6}>
                        <Card size="small">
                            <Statistic
                                title={t('ledgers.mainDebt', 'Main Store Debt')}
                                value={totals?.main_balance || 0}
                                precision={0}
                                suffix={currency}
                                valueStyle={{ color: '#1d4ed8' }}
                            />
                        </Card>
                    </Col>
                    <Col xs={12} md={6}>
                        <Card size="small">
                            <Statistic
                                title={t('ledgers.cardDebt', 'Card Store Debt')}
                                value={totals?.card_balance || 0}
                                precision={0}
                                suffix={currency}
                                valueStyle={{ color: '#047857' }}
                            />
                        </Card>
                    </Col>
                </Row>

                <Card>
                    <div className="mb-3 max-w-xs">
                        <Input
                            prefix={<Search size={15} className="text-gray-400" />}
                            placeholder={t('debtors.searchPlaceholder', 'Search customer name...')}
                            allowClear
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                    </div>
                    <Table
                        dataSource={filtered}
                        columns={columns}
                        rowKey="id"
                        scroll={{ x: 'max-content' }}
                        pagination={{ defaultPageSize: 15, showSizeChanger: true }}
                        locale={{ emptyText: t('debtors.noDebtorsFound') }}
                    />
                </Card>
            </div>

            <Modal
                title={t('debtors.addNewDebtor')}
                open={quickOpen}
                onCancel={() => setQuickOpen(false)}
                onOk={handleQuickCreate}
                confirmLoading={saving}
                okText={t('common.save', 'Save')}
                cancelText={t('common.cancel')}
            >
                <div className="space-y-2">
                    <div className="text-sm font-medium">{t('debtors.name')}</div>
                    <Input
                        size="large"
                        placeholder={t('debtors.enterDebtorName')}
                        value={newName}
                        onChange={(e) => setNewName(e.target.value)}
                        onPressEnter={handleQuickCreate}
                        autoFocus
                    />
                </div>
            </Modal>
        </AppLayout>
    );
}
