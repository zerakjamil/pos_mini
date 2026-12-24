import AppLayout from '@/layouts/app-layout';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { Alert, Button, Card, Popconfirm, Space, Table, Tag, Typography, message } from 'antd';
import { Edit, Eye, PlusCircle, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';

const { Title, Text } = Typography;

interface CashierRow {
    id: number;
    name: string;
    email: string;
    phone: string | null;
    status: 'active' | 'inactive';
    sales_count?: number;
    sales_total?: number;
}

export default function CashiersIndex() {
    const { t } = useTranslation('management/cashier');
    const { t: tRoot } = useTranslation();
    const { cashiers = [] } = usePage().props as unknown as { cashiers: CashierRow[] };
    const currency = tRoot('common.currency');

    const breadcrumbs = [
        { title: t('breadcrumb.home'), href: route('dashboard') },
        { title: t('breadcrumb.cashiers'), href: route('cashiers-management.index') },
    ];

    const handleDelete = (id: number) => {
        router.delete(route('cashiers-management.destroy', id), {
            preserveScroll: true,
            onSuccess: () => message.success(t('delete.success')),
            onError: () => message.error(t('delete.error')),
        });
    };

    const columns = [
        {
            title: t('table.name'),
            dataIndex: 'name',
            key: 'name',
            render: (text: string, record: CashierRow) => (
                <Link href={route('cashiers-management.show', record.id)} className="font-medium text-blue-700 hover:underline">
                    {text}
                </Link>
            ),
        },
        {
            title: t('table.email'),
            dataIndex: 'email',
            key: 'email',
        },
        {
            title: t('table.phone'),
            dataIndex: 'phone',
            key: 'phone',
            render: (phone: string | null) => phone || '-',
        },
        {
            title: tRoot('dashboard.stats.transactions', 'Sales'),
            dataIndex: 'sales_count',
            key: 'sales_count',
            align: 'right' as const,
            render: (v: number) => <span className="tabular-nums">{v ?? 0}</span>,
        },
        {
            title: tRoot('reports.summary.totalRevenue', 'Total Sold'),
            dataIndex: 'sales_total',
            key: 'sales_total',
            align: 'right' as const,
            render: (v: number) => (
                <span className="tabular-nums">{Number(v || 0).toLocaleString()} {currency}</span>
            ),
        },
        {
            title: t('table.status'),
            dataIndex: 'status',
            key: 'status',
            render: (status: string) => (
                <Tag color={status === 'active' ? 'success' : 'error'}>
                    {status === 'active' ? t('status.active') : t('status.inactive')}
                </Tag>
            ),
        },
        {
            title: t('table.actions'),
            key: 'actions',
            align: 'right' as const,
            render: (_: unknown, record: CashierRow) => (
                <Space size="small">
                    <Link href={route('cashiers-management.show', record.id)}>
                        <Button size="small" icon={<Eye size={14} />} aria-label={t('actions.view')} />
                    </Link>
                    <Link href={route('cashiers-management.edit', record.id)}>
                        <Button size="small" icon={<Edit size={14} />} aria-label={t('actions.edit')} />
                    </Link>
                    <Popconfirm
                        title={t('delete.confirm')}
                        okText={t('delete.yes')}
                        cancelText={t('delete.no')}
                        okButtonProps={{ danger: true }}
                        onConfirm={() => handleDelete(record.id)}
                    >
                        <Button size="small" danger icon={<Trash2 size={14} />} aria-label={t('actions.delete')} />
                    </Popconfirm>
                </Space>
            ),
        },
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={t('page.title')} />

            <div className="flex flex-col gap-4 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                        <Title level={3} style={{ marginBottom: 2 }}>{t('page.title')}</Title>
                        <Text type="secondary">
                            {tRoot(
                                'cashiersAdmin.subtitle',
                                'Create staff accounts with cashier-only access (Main & Card registers, own sales, customer debt checkout). Profit reports, cost prices, and settings are hidden from cashiers.'
                            )}
                        </Text>
                    </div>
                    <Link href={route('cashiers-management.create')}>
                        <Button type="primary" icon={<PlusCircle size={16} />}>
                            {t('actions.create')}
                        </Button>
                    </Link>
                </div>

                <Alert
                    type="info"
                    showIcon
                    message={tRoot(
                        'cashiersAdmin.permissionSummary',
                        'Cashier accounts can: use Main Store & Card Cashier, search products, record cash/partial/debt sales, and view their own receipts. They CANNOT see profit reports, card cost prices, edit inventory, manage partners, or export store data.'
                    )}
                />

                <Card>
                    <Table
                        columns={columns}
                        dataSource={cashiers}
                        rowKey="id"
                        scroll={{ x: 'max-content' }}
                        pagination={{ pageSize: 15 }}
                        locale={{ emptyText: tRoot('cashiersAdmin.empty', 'No cashier accounts yet. Click "Add Cashier" to create one for your staff.') }}
                    />
                </Card>
            </div>
        </AppLayout>
    );
}
