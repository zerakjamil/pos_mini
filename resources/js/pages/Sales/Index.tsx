import AppLayout from '@/layouts/app-layout';
import { formatCurrency, formatDate } from '@/utils/format';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { Button, Card, DatePicker, Input, Select, Space, Table, Tag } from 'antd';
import dayjs from 'dayjs';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';

interface Sale {
    id: string;
    transaction_number: string;
    total_amount: number;
    amount_paid: number;
    change_amount: number;
    payment_method: string;
    payment_status: string;
    status?: string;
    void_reason?: string | null;
    cashier_name: string;
    customer_name?: string;
    created_at: string;
    items_count: number;
    user?: {
        id: string;
        name: string;
    };
    debtor?: {
        id: string;
        name: string;
    };
}

interface SalesIndexProps {
    sales: Sale[];
    userRole: string;
    filters?: {
        search?: string;
        payment_status?: string;
        date?: string;
    };
}

const SalesIndex: React.FC<SalesIndexProps> = () => {
    const { t } = useTranslation();
    const { sales, userRole, filters } = usePage<SalesIndexProps>().props;
    const [search, setSearch] = useState(filters?.search || '');
    const [paymentStatus, setPaymentStatus] = useState(filters?.payment_status || '');
    const [dateFilter, setDateFilter] = useState(filters?.date || '');

    const applyFilters = (next: { search?: string; payment_status?: string; date?: string }) => {
        const params: Record<string, string> = {};
        if (next.search?.trim()) params.search = next.search.trim();
        if (next.payment_status) params.payment_status = next.payment_status;
        if (next.date) params.date = next.date;
        router.get(route('sales.index'), params, { preserveState: true, replace: true });
    };

    const columns: any[] = [
        {
            title: t('sales.transactionNumber'),
            dataIndex: 'transaction_number',
            key: 'transaction_number',
            render: (text: string, record: Sale) => (
                <Space size={6}>
                    <Link href={route('sales.show', record.id)}>{text}</Link>
                    {record.status === 'voided' && <Tag color="red">Voided</Tag>}
                </Space>
            ),
        },
        {
            title: t('sales.date'),
            dataIndex: 'created_at',
            key: 'created_at',
            render: (date: string) => formatDate(date),
        },
        {
            title: t('sales.totalAmount'),
            dataIndex: 'total_amount',
            key: 'total_amount',
            render: (amount: number, record: Sale) => (
                <span className={record.status === 'voided' ? 'line-through opacity-60 tabular-nums' : 'tabular-nums'}>
                    {formatCurrency(amount)}
                </span>
            ),
        },
        {
            title: t('sales.itemsCount'),
            dataIndex: 'items_count',
            key: 'items_count',
        },
        {
            title: t('paymentMethod'),
            dataIndex: 'payment_status',
            key: 'payment_status',
            render: (_: string, record: Sale) => {
                const status = record.payment_status || record.payment_method;
                if (status === 'partial') {
                    return <Tag color="orange">{t('cards.paymentPartial', 'Partial')}</Tag>;
                }
                if (status === 'debt') {
                    return <Tag color="volcano">{t('sales.paymentMethods.debt')}</Tag>;
                }
                return <Tag color="green">{t('sales.paymentMethods.cash')}</Tag>;
            },
        },
        {
            title: t('common.actions'),
            key: 'action',
            render: (_: unknown, record: Sale) => (
                <Space size="middle">
                    <Link href={route('sales.show', record.id)}>
                        <Button type="primary" size="small">
                            {t('common.view')}
                        </Button>
                    </Link>
                </Space>
            ),
        },
    ];

    if (userRole === 'supervisor' || userRole === 'admin') {
        columns.splice(4, 0, {
            title: t('sales.cashier'),
            dataIndex: 'cashier_name',
            key: 'cashier_name',
        });
    }

    return (
        <AppLayout>
            <Head title={t('sales.history')} />
            <div className="p-6">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <h1 className="text-2xl font-semibold">{t('sales.history')}</h1>
                    <Link href={route('cashier')}>
                        <Button type="primary">{t('sales.newSale')}</Button>
                    </Link>
                </div>

                <Card size="small" className="mb-4">
                    <Space wrap>
                        <Input.Search
                            allowClear
                            placeholder={t('sales.transactionNumber', 'Search receipt, customer, cashier')}
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            onSearch={(v) => applyFilters({ search: v, payment_status: paymentStatus, date: dateFilter })}
                            style={{ width: 260 }}
                        />
                        <Select
                            allowClear
                            placeholder={t('paymentMethod')}
                            value={paymentStatus || undefined}
                            onChange={(v) => {
                                const next = v || '';
                                setPaymentStatus(next);
                                applyFilters({ search, payment_status: next, date: dateFilter });
                            }}
                            style={{ width: 185 }}
                            options={[
                                { value: 'paid', label: t('sales.paymentMethods.cash') },
                                { value: 'partial', label: t('cards.paymentPartial', 'Partial') },
                                { value: 'debt', label: t('sales.paymentMethods.debt') },
                            ]}
                        />
                        <DatePicker
                            allowClear
                            value={dateFilter ? dayjs(dateFilter) : null}
                            onChange={(d) => {
                                const next = d ? d.format('YYYY-MM-DD') : '';
                                setDateFilter(next);
                                applyFilters({ search, payment_status: paymentStatus, date: next });
                            }}
                        />
                        {(search || paymentStatus || dateFilter) && (
                            <Button
                                onClick={() => {
                                    setSearch('');
                                    setPaymentStatus('');
                                    setDateFilter('');
                                    applyFilters({});
                                }}
                            >
                                Reset
                            </Button>
                        )}
                    </Space>
                </Card>

                <Table
                    columns={columns}
                    dataSource={sales}
                    rowKey="id"
                    pagination={{ pageSize: 15 }}
                    scroll={{ x: 'max-content' }}
                />
            </div>
        </AppLayout>
    );
};

export default SalesIndex;
