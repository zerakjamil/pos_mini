import { Head, Link } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { Button, Card, Col, Row, Space, Statistic, Table, Tag, Typography } from 'antd';
import { Edit, Eye, PlusCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';

const { Title } = Typography;

interface Debtor {
    id: number;
    name: string;
    phone: string | null;
    debts_count: number;
    amount: number;
    main_balance: number;
    card_balance: number;
    balance: number;
}

interface Props {
    debtors: Debtor[];
    totals: {
        main_balance: number;
        card_balance: number;
    };
}

export default function Index({ debtors, totals }: Props) {
    const { t } = useTranslation();
    const currency = t('common.currency');

    const breadcrumbs = [
        { title: t('dashboard.title'), href: route('dashboard') },
        { title: t('debtors.title'), href: route('debtors.index') },
    ];

    const columns = [
        {
            title: t('debtors.columns.name'),
            dataIndex: 'name',
            key: 'name',
            render: (_: any, record: Debtor) => (
                <Link href={route('debtors.show', record.id)} className="font-medium text-blue-700 hover:underline">
                    {record.name}
                </Link>
            ),
        },
        {
            title: t('debtors.columns.contact'),
            key: 'contact',
            render: (_: any, record: Debtor) => record.phone || t('contacts.noPhoneAvailable'),
        },
        {
            title: t('debtors.columns.debts'),
            dataIndex: 'debts_count',
            key: 'debts_count',
            align: 'right' as const,
        },
        {
            title: t('ledgers.mainDebt', 'Main Store Debt'),
            dataIndex: 'main_balance',
            key: 'main_balance',
            align: 'right' as const,
            render: (val: number) => (
                <Tag color={val > 0 ? 'blue' : 'default'}>
                    {Number(val || 0).toLocaleString()} {currency}
                </Tag>
            ),
        },
        {
            title: t('ledgers.cardDebt', 'Card Store Debt'),
            dataIndex: 'card_balance',
            key: 'card_balance',
            align: 'right' as const,
            render: (val: number) => (
                <Tag color={val > 0 ? 'green' : 'default'}>
                    {Number(val || 0).toLocaleString()} {currency}
                </Tag>
            ),
        },
        {
            title: t('common.action'),
            key: 'actions',
            align: 'right' as const,
            render: (_: any, record: Debtor) => (
                <Space size="small">
                    <Link href={route('debtors.show', record.id)}>
                        <Button type="default" icon={<Eye size={16} />} size="small" aria-label={t('common.view')} />
                    </Link>
                    <Link href={route('debtors.edit', record.id)}>
                        <Button type="default" icon={<Edit size={16} />} size="small" aria-label={t('common.edit')} />
                    </Link>
                </Space>
            ),
        },
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={t('debtors.title')} />

            <div className="flex flex-col gap-4 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <Title level={3} style={{ margin: 0 }}>{t('debtors.title')}</Title>
                    <Link href={route('debtors.create')}>
                        <Button type="primary" icon={<PlusCircle size={16} />}>
                            {t('debtors.addDebtor')}
                        </Button>
                    </Link>
                </div>

                <Row gutter={[16, 16]}>
                    <Col xs={12} md={6}>
                        <Card size="small">
                            <Statistic
                                title={t('ledgers.mainDebt', 'Main Store Debts (Partners)')}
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
                                title={t('ledgers.cardDebt', 'Card Store Debts (Owner)')}
                                value={totals?.card_balance || 0}
                                precision={0}
                                suffix={currency}
                                valueStyle={{ color: '#047857' }}
                            />
                        </Card>
                    </Col>
                </Row>

                <Card>
                    <Table
                        dataSource={debtors}
                        columns={columns}
                        rowKey="id"
                        scroll={{ x: 'max-content' }}
                        pagination={{ defaultPageSize: 15, showSizeChanger: true }}
                        locale={{ emptyText: t('debtors.noDebtorsFound') }}
                    />
                </Card>
            </div>
        </AppLayout>
    );
}
