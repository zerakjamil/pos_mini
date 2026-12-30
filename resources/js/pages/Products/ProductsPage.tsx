import React, { useState } from 'react';
import { Badge, Button, Card, Input, Select, Space, Table, Tag, Typography } from 'antd';
import { EditOutlined, PlusOutlined, SearchOutlined, WarningOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import { Link, usePage } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import DeleteProduct from '@/pages/Products/DeleteProduct';
import { useTranslation } from 'react-i18next';

const { Text, Title } = Typography;

interface ProductType {
    key: string;
    id: string;
    name: string;
    unit_type?: 'piece' | 'kg';
    price: number;
    batch_price: number | null;
    units_per_batch: number | null;
    unit_cost: number | null;
    unit_profit: number | null;
    box_profit: number | null;
    barcode: string;
    category: string;
    stock: number;
    expiring_soon?: boolean;
    expired?: boolean;
    days_until_expiration?: number;
    low_stock?: boolean;
}

interface CategoryType {
    id: number;
    name: string;
}

const ProductsPage: React.FC = () => {
    const { t } = useTranslation();
    const { auth, products = [], categories = [] } = usePage().props as unknown as {
        auth: { user: { role: string } };
        products: ProductType[];
        categories: CategoryType[];
    };
    const isSupervisor = auth?.user?.role === 'supervisor';
    const currency = t('common.currency');

    const [searchText, setSearchText] = useState('');
    const [searchCategory, setSearchCategory] = useState<string | null>(null);
    const [showLowStock, setShowLowStock] = useState<boolean | null>(null);

    const fmt = (val: number | null | undefined) =>
        `${Number(val || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })} ${currency}`;

    const filteredProducts = products.filter((product) => {
        const q = searchText.trim().toLowerCase();
        const matchesText = !q || product.name.toLowerCase().includes(q) || (product.barcode || '').includes(q);
        const matchesCategory = !searchCategory || product.category === searchCategory;
        const matchesLowStock = showLowStock === null || (showLowStock ? product.low_stock : !product.low_stock);
        return matchesText && matchesCategory && matchesLowStock;
    });

    const columns: ColumnsType<ProductType> = [
        {
            title: t('products.name'),
            dataIndex: 'name',
            key: 'name',
            render: (text, record) => (
                <Space size={6}>
                    {isSupervisor ? (
                        <Link href={route('product.edit', record.id)} className="font-medium text-blue-700 hover:underline dark:text-blue-400">
                            {text}
                        </Link>
                    ) : (
                        <span className="font-medium">{text}</span>
                    )}
                    {record.unit_type === 'kg' && <Tag color="cyan" style={{ margin: 0 }}>{t('weight.kgUnit', 'kg')}</Tag>}
                </Space>
            ),
        },
        {
            title: t('products.category'),
            dataIndex: 'category',
            key: 'category',
            render: (category) => <Tag>{category}</Tag>,
        },
        {
            title: t('products.barcode'),
            dataIndex: 'barcode',
            key: 'barcode',
            render: (b) => b || '-',
        },
    ];

    if (isSupervisor) {
        columns.push(
            {
                title: t('productCalc.boxCost', 'Box Cost'),
                key: 'box',
                align: 'right',
                render: (_, r) =>
                    r.batch_price ? (
                        <div className="tabular-nums text-xs">
                            <div>{fmt(r.batch_price)}</div>
                            <Text type="secondary">
                                ÷ {Number(r.units_per_batch || 1).toFixed(3).replace(/\.?0+$/, '')}
                                {r.unit_type === 'kg' ? ` ${t('weight.kgUnit', 'kg')}` : ''}
                            </Text>
                        </div>
                    ) : (
                        '-'
                    ),
            },
            {
                title: t('productCalc.unitCost', 'Cost / Pc'),
                dataIndex: 'unit_cost',
                key: 'unit_cost',
                align: 'right',
                render: (v) => <span className="tabular-nums">{fmt(v)}</span>,
            }
        );
    }

    columns.push({
        title: t('productCalc.sellPrice', 'Sell / Pc'),
        dataIndex: 'price',
        key: 'price',
        align: 'right',
        render: (price, record) => (
            <span className="tabular-nums font-medium">
                {fmt(price)}
                {record.unit_type === 'kg' ? `/${t('weight.kgUnit', 'kg')}` : ''}
            </span>
        ),
        sorter: (a, b) => a.price - b.price,
    });

    if (isSupervisor) {
        columns.push(
            {
                title: t('productCalc.profitPerUnit', 'Profit / Pc'),
                dataIndex: 'unit_profit',
                key: 'unit_profit',
                align: 'right',
                render: (v: number | null) => {
                    const n = Number(v || 0);
                    return (
                        <span className={`tabular-nums font-semibold ${n < 0 ? 'text-red-600' : 'text-emerald-700'}`}>
                            {n > 0 ? '+' : ''}
                            {fmt(n)}
                        </span>
                    );
                },
            },
            {
                title: t('productCalc.profitPerBox', 'Profit / Box'),
                dataIndex: 'box_profit',
                key: 'box_profit',
                align: 'right',
                render: (v: number | null) => {
                    const n = Number(v || 0);
                    return (
                        <span className={`tabular-nums font-semibold ${n < 0 ? 'text-red-600' : 'text-emerald-700'}`}>
                            {n > 0 ? '+' : ''}
                            {fmt(n)}
                        </span>
                    );
                },
            }
        );
    }

    columns.push(
        {
            title: t('products.stock'),
            dataIndex: 'stock',
            key: 'stock',
            align: 'right',
            render: (stock, record) => {
                const formatted =
                    record.unit_type === 'kg'
                        ? `${Number(stock || 0).toFixed(3).replace(/\.?0+$/, '')} ${t('weight.kgUnit', 'kg')}`
                        : `${stock}`;
                return record.low_stock ? (
                    <Badge status="warning" text={formatted} />
                ) : (
                    <span className="tabular-nums">{formatted}</span>
                );
            },
            sorter: (a, b) => a.stock - b.stock,
        },
        {
            title: t('products.expiration'),
            key: 'expiration',
            render: (_, record) => {
                if (record.expired) return <Badge status="error" text={t('dashboard.products.expired')} />;
                if (record.days_until_expiration !== undefined && record.days_until_expiration !== null) {
                    if (record.days_until_expiration <= 14) {
                        return (
                            <Text type="danger" strong>
                                <WarningOutlined className="me-1" />
                                {record.days_until_expiration} {t('common.days', 'd')}
                            </Text>
                        );
                    }
                    return <Text>{record.days_until_expiration} {t('common.days', 'd')}</Text>;
                }
                return <Text type="secondary">-</Text>;
            },
        }
    );

    if (isSupervisor) {
        columns.push({
            title: t('common.action'),
            key: 'action',
            align: 'right',
            render: (_, record) => (
                <Space size="small">
                    <Link href={route('product.edit', record.id)}>
                        <Button size="small" icon={<EditOutlined />} />
                    </Link>
                    <DeleteProduct product={record} />
                </Space>
            ),
        });
    }

    return (
        <AppLayout
            breadcrumbs={[
                { title: t('dashboard.title'), href: route('dashboard') },
                { title: t('products.title'), href: route('product.index') },
            ]}
        >
            <div className="flex min-w-0 flex-col gap-4 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <Title level={3} style={{ margin: 0 }}>{t('products.management')}</Title>
                    {isSupervisor && (
                        <Link href={route('product.create')}>
                            <Button type="primary" icon={<PlusOutlined />}>
                                {t('products.addProduct')}
                            </Button>
                        </Link>
                    )}
                </div>

                <Card size="small">
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
                        <Input
                            placeholder={t('products.searchPlaceholder')}
                            prefix={<SearchOutlined />}
                            allowClear
                            value={searchText}
                            onChange={(e) => setSearchText(e.target.value)}
                        />
                        <Select
                            placeholder={t('products.filterByCategory')}
                            allowClear
                            value={searchCategory}
                            onChange={setSearchCategory}
                            options={categories.map((c) => ({ value: c.name, label: c.name }))}
                        />
                        <Select
                            placeholder={t('products.stockStatus')}
                            allowClear
                            value={showLowStock}
                            onChange={setShowLowStock}
                            options={[
                                { value: true, label: t('products.lowStock') },
                                { value: false, label: t('products.normalStock') },
                            ]}
                        />
                        <Button
                            onClick={() => {
                                setSearchText('');
                                setSearchCategory(null);
                                setShowLowStock(null);
                            }}
                        >
                            {t('products.resetFilters')}
                        </Button>
                    </div>
                </Card>

                <Card styles={{ body: { padding: 12 } }}>
                    <Table
                        size="small"
                        columns={columns}
                        dataSource={filteredProducts}
                        rowKey="key"
                        scroll={{ x: 'max-content' }}
                        pagination={{ pageSize: 15, showSizeChanger: true }}
                    />
                </Card>
            </div>
        </AppLayout>
    );
};

export default ProductsPage;
