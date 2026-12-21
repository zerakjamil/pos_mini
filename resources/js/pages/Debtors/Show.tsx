import AppLayout from '@/layouts/app-layout';
import { Head, Link } from '@inertiajs/react';
import { Button, Card, Col, Descriptions, Row, Space, Statistic, Table, Tag, Typography } from 'antd';
import { EditOutlined, EyeOutlined, PlusOutlined } from '@ant-design/icons';
import { PageProps } from '@inertiajs/core';
import { useTranslation } from 'react-i18next';

const { Title } = Typography;

interface Debt {
    id: number;
    store_type: 'main' | 'cards';
    description: string;
    due_date: string;
    amount: number | string;
    balance: number | string;
    status: 'paid' | 'partial' | 'pending' | 'overdue';
}

interface Debtor {
    id: number;
    name: string;
    email?: string;
    phone?: string;
    address?: string;
    notes?: string;
    debts: Debt[];
}

interface DebtorShowProps extends PageProps {
    debtor: Debtor;
}

export default function Show({ debtor }: DebtorShowProps) {
    const { t } = useTranslation();
    const currency = t('common.currency');

    const breadcrumbs = [
        { title: t('common.dashboard'), href: route('dashboard') },
        { title: t('debtors.title'), href: route('debtors.index') },
        { title: debtor.name, href: route('debtors.show', debtor.id) },
    ];

    const mainDebts = debtor.debts.filter((d) => (d.store_type || 'main') === 'main');
    const cardDebts = debtor.debts.filter((d) => d.store_type === 'cards');
    const mainBalance = mainDebts.reduce((s, d) => s + Number(d.balance), 0);
    const cardBalance = cardDebts.reduce((s, d) => s + Number(d.balance), 0);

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
            render: (amount: number | string) => `${Number(amount).toLocaleString()} ${currency}`,
        },
        {
            title: t('debts.columns.balance'),
            dataIndex: 'balance',
            key: 'balance',
            align: 'right' as const,
            render: (balance: number | string) => (
                <strong className="tabular-nums">{Number(balance).toLocaleString()} {currency}</strong>
            ),
        },
        {
            title: t('debts.columns.status'),
            dataIndex: 'status',
            key: 'status',
            render: (status: string) => (
                <Tag color={status === 'paid' ? 'success' : status === 'partial' ? 'warning' : 'error'}>
                    {t(`debts.status.${status}`)}
                </Tag>
            ),
        },
        {
            title: t('common.action'),
            key: 'actions',
            align: 'right' as const,
            render: (_: unknown, record: Debt) => (
                <Space>
                    <Link href={route('debts.show', record.id)}>
                        <Button icon={<EyeOutlined />} size="small" aria-label={t('common.view')} />
                    </Link>
                    {Number(record.balance) > 0 && (
                        <Link href={route('debts.payments.create', record.id)}>
                            <Button type="primary" icon={<PlusOutlined />} size="small">
                                {t('payments.recordPayment')}
                            </Button>
                        </Link>
                    )}
                </Space>
            ),
        },
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={debtor.name} />
            <div className="flex flex-col gap-4 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <Title level={3} style={{ margin: 0 }}>{debtor.name}</Title>
                    <Space wrap>
                        <Link href={route('debtors.edit', debtor.id)}>
                            <Button icon={<EditOutlined />}>{t('common.edit')}</Button>
                        </Link>
                        <Link href={`${route('debts.create')}?debtor_id=${debtor.id}&store_type=main`}>
                            <Button type="primary" icon={<PlusOutlined />}>
                                {t('ledgers.addMainDebt', 'Add Store Debt')}
                            </Button>
                        </Link>
                        <Link href={`${route('debts.create')}?debtor_id=${debtor.id}&store_type=cards`}>
                            <Button icon={<PlusOutlined />} style={{ borderColor: '#047857', color: '#047857' }}>
                                {t('cardDebts.addCardDebt', 'Add Card Debt')}
                            </Button>
                        </Link>
                    </Space>
                </div>

                <Row gutter={[16, 16]}>
                    <Col xs={24} md={8}>
                        <Card size="small" title={t('debtors.information')}>
                            <Descriptions column={1} size="small">
                                <Descriptions.Item label={t('debtors.phone')}>{debtor.phone || t('contacts.noPhoneAvailable')}</Descriptions.Item>
                                {debtor.address && <Descriptions.Item label={t('debtors.address')}>{debtor.address}</Descriptions.Item>}
                                {debtor.notes && <Descriptions.Item label={t('debtors.notes')}>{debtor.notes}</Descriptions.Item>}
                            </Descriptions>
                        </Card>
                    </Col>
                    <Col xs={12} md={8}>
                        <Card size="small">
                            <Tag color="blue" className="mb-2">{t('ledgers.main', 'Main Store')}</Tag>
                            <Statistic
                                title={t('debtors.outstanding')}
                                value={mainBalance}
                                precision={0}
                                suffix={currency}
                                valueStyle={{ color: mainBalance > 0 ? '#1d4ed8' : '#047857' }}
                            />
                        </Card>
                    </Col>
                    <Col xs={12} md={8}>
                        <Card size="small">
                            <Tag color="green" className="mb-2">{t('ledgers.cards', 'Card Store')}</Tag>
                            <Statistic
                                title={t('debtors.outstanding')}
                                value={cardBalance}
                                precision={0}
                                suffix={currency}
                                valueStyle={{ color: cardBalance > 0 ? '#b91c1c' : '#047857' }}
                            />
                        </Card>
                    </Col>
                </Row>

                <Card title={t('debts.title')}>
                    <Table
                        columns={columns}
                        dataSource={debtor.debts}
                        rowKey="id"
                        pagination={false}
                        scroll={{ x: 'max-content' }}
                        locale={{ emptyText: t('debts.noDebtsRecorded') }}
                    />
                </Card>
            </div>
        </AppLayout>
    );
}
