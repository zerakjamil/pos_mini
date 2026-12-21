import { Head, Link } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { Button, Card, Col, Row, Space, Statistic, Tabs, Tag, Typography } from 'antd';
import DebtTable from '@/components/Debt/DebtTable';
import { Edit, Eye, PlusCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';

const { Title } = Typography;

interface Debtor {
    id: number;
    name: string;
}

interface Debt {
    id: number;
    debtor_id: number;
    store_type: 'main' | 'cards';
    debtor?: Debtor;
    description: string;
    due_date: string;
    amount: number;
    balance: number;
    status: 'pending' | 'partial' | 'paid' | 'overdue';
}

interface Props {
    debts: Debt[];
    totals: {
        main_balance: number;
        cards_balance: number;
    };
}

export default function Index({ debts, totals }: Props) {
    const { t } = useTranslation();
    const currency = t('common.currency');

    const breadcrumbs = [
        { title: t('common.dashboard'), href: route('dashboard') },
        { title: t('debts.title'), href: route('debts.index') },
    ];

    const getStatusColor = (status: string) => {
        switch (status) {
            case 'paid': return 'success';
            case 'partial': return 'warning';
            case 'overdue': return 'error';
            default: return 'default';
        }
    };

    const columns = [
        {
            title: t('ledgers.label', 'Ledger'),
            dataIndex: 'store_type',
            key: 'store_type',
            render: (st: string) => (
                <Tag color={st === 'cards' ? 'green' : 'blue'}>
                    {st === 'cards' ? t('ledgers.cards', 'Card Store') : t('ledgers.main', 'Main Store')}
                </Tag>
            ),
        },
        {
            title: t('debts.columns.debtor'),
            key: 'debtor',
            render: (_: any, record: Debt) => (
                <Link href={route('debtors.show', record.debtor_id)} className="font-medium text-blue-700 hover:underline">
                    {record.debtor?.name}
                </Link>
            ),
        },
        { title: t('debts.columns.description'), dataIndex: 'description', key: 'description' },
        {
            title: t('debts.columns.dueDate'),
            dataIndex: 'due_date',
            key: 'due_date',
            render: (date: string) => new Date(date).toLocaleDateString(),
        },
        {
            title: t('debts.columns.amount'),
            dataIndex: 'amount',
            key: 'amount',
            align: 'right' as const,
            render: (amount: number) => `${Number(amount).toLocaleString()} ${currency}`,
        },
        {
            title: t('debts.columns.balance'),
            dataIndex: 'balance',
            key: 'balance',
            align: 'right' as const,
            render: (balance: number) => (
                <strong className="tabular-nums">{Number(balance).toLocaleString()} {currency}</strong>
            ),
        },
        {
            title: t('debts.columns.status'),
            dataIndex: 'status',
            key: 'status',
            render: (status: string) => <Tag color={getStatusColor(status)}>{t(`debts.status.${status}`)}</Tag>,
        },
        {
            title: t('common.action'),
            key: 'actions',
            align: 'right' as const,
            render: (_: any, record: Debt) => (
                <Space size="small">
                    <Link href={route('debts.show', record.id)}>
                        <Button type="default" icon={<Eye size={16} />} size="small" aria-label={t('common.view')} />
                    </Link>
                    <Link href={route('debts.edit', record.id)}>
                        <Button type="default" icon={<Edit size={16} />} size="small" aria-label={t('common.edit')} />
                    </Link>
                    {Number(record.balance) > 0 && (
                        <Link href={route('debts.payments.create', record.id)}>
                            <Button type="primary" icon={<PlusCircle size={15} />} size="small" aria-label={t('debts.addPayment')} />
                        </Link>
                    )}
                </Space>
            ),
        },
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={t('debts.title')} />

            <div className="flex flex-col gap-4 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <Title level={3} style={{ margin: 0 }}>{t('debts.title')}</Title>
                    <Space wrap>
                        <Link href={`${route('debts.create')}?store_type=main`}>
                            <Button type="primary" icon={<PlusCircle size={16} />}>
                                {t('ledgers.addMainDebt', 'Add Store Debt')}
                            </Button>
                        </Link>
                        <Link href={`${route('debts.create')}?store_type=cards`}>
                            <Button icon={<PlusCircle size={16} />} style={{ borderColor: '#047857', color: '#047857' }}>
                                {t('cardDebts.addCardDebt', 'Add Card Debt')}
                            </Button>
                        </Link>
                    </Space>
                </div>

                <Row gutter={[16, 16]}>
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
                                value={totals?.cards_balance || 0}
                                precision={0}
                                suffix={currency}
                                valueStyle={{ color: '#047857' }}
                            />
                        </Card>
                    </Col>
                </Row>

                <Card>
                    <Tabs
                        items={[
                            { key: 'all', label: t('debts.tabs.all'), children: <DebtTable debts={debts} columns={columns} /> },
                            { key: 'main', label: t('ledgers.main', 'Main Store'), children: <DebtTable debts={debts.filter((d) => (d.store_type || 'main') === 'main')} columns={columns} /> },
                            { key: 'cards', label: t('ledgers.cards', 'Card Store'), children: <DebtTable debts={debts.filter((d) => d.store_type === 'cards')} columns={columns} /> },
                            { key: 'pending', label: t('debts.tabs.pending'), children: <DebtTable debts={debts.filter((d) => d.status === 'pending')} columns={columns} /> },
                            { key: 'partial', label: t('debts.tabs.partial'), children: <DebtTable debts={debts.filter((d) => d.status === 'partial')} columns={columns} /> },
                            { key: 'overdue', label: t('debts.tabs.overdue'), children: <DebtTable debts={debts.filter((d) => d.status === 'overdue')} columns={columns} /> },
                            { key: 'paid', label: t('debts.tabs.paid'), children: <DebtTable debts={debts.filter((d) => d.status === 'paid')} columns={columns} /> },
                        ]}
                    />
                </Card>
            </div>
        </AppLayout>
    );
}
