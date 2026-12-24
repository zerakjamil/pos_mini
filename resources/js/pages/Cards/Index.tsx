import AppLayout from '@/layouts/app-layout';
import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    Button,
    Card,
    Col,
    Form,
    Input,
    InputNumber,
    Modal,
    Popconfirm,
    Row,
    Select,
    Space,
    Statistic,
    Table,
    Tag,
    Typography,
    message,
} from 'antd';
import { Edit, PackagePlus, Plus, Smartphone, Trash2 } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

const { Title, Text } = Typography;

interface CardItem {
    id: number;
    provider: string;
    name: string;
    denomination: number | null;
    cost_price: number;
    sell_price: number;
    unit_profit: number;
    stock: number;
    reorder_level: number;
    is_active: boolean;
    notes: string | null;
    total_sold_qty?: number | null;
    total_profit?: number | null;
}

interface StockLog {
    id: number;
    quantity_change: number;
    unit_cost: number | null;
    reason: string;
    notes: string | null;
    created_at: string;
    card?: { id: number; name: string; provider: string };
    user?: { id: number; name: string };
}

interface Props {
    cards: CardItem[];
    providers: string[];
    summary: {
        card_types: number;
        total_stock_units: number;
        stock_cost_value: number;
        low_stock_count: number;
        outstanding_card_debt: number;
    };
    stockLogs: StockLog[];
}

export default function CardsIndex({ cards, providers, summary, stockLogs }: Props) {
    const { t } = useTranslation();
    const [selectedProvider, setSelectedProvider] = useState<string>('all');
    const [modalOpen, setModalOpen] = useState(false);
    const [editingCard, setEditingCard] = useState<CardItem | null>(null);
    const [restockCard, setRestockCard] = useState<CardItem | null>(null);

    const cardForm = useForm<{
        provider: string;
        name: string;
        denomination: number | null;
        cost_price: number;
        sell_price: number;
        stock: number;
        reorder_level: number;
        is_active: boolean;
        notes: string;
    }>({
        provider: providers[0] || 'Korek Telecom',
        name: '',
        denomination: null,
        cost_price: 0,
        sell_price: 0,
        stock: 0,
        reorder_level: 5,
        is_active: true,
        notes: '',
    });

    const restockForm = useForm({
        quantity: 10,
        unit_cost: null as number | null,
        notes: '',
    });

    const filteredCards = useMemo(() => {
        if (selectedProvider === 'all') return cards;
        return cards.filter((c) => c.provider === selectedProvider);
    }, [cards, selectedProvider]);

    const openCreateModal = () => {
        setEditingCard(null);
        cardForm.setData({
            provider: providers[0] || 'Korek Telecom',
            name: '',
            denomination: null,
            cost_price: 0,
            sell_price: 0,
            stock: 0,
            reorder_level: 5,
            is_active: true,
            notes: '',
        });
        cardForm.clearErrors();
        setModalOpen(true);
    };

    const openEditModal = (card: CardItem) => {
        setEditingCard(card);
        cardForm.setData({
            provider: card.provider,
            name: card.name,
            denomination: card.denomination,
            cost_price: card.cost_price,
            sell_price: card.sell_price,
            stock: card.stock,
            reorder_level: card.reorder_level,
            is_active: card.is_active,
            notes: card.notes || '',
        });
        cardForm.clearErrors();
        setModalOpen(true);
    };

    const openRestockModal = (card: CardItem) => {
        setRestockCard(card);
        restockForm.setData({
            quantity: 10,
            unit_cost: card.cost_price,
            notes: '',
        });
        restockForm.clearErrors();
    };

    const submitCard = () => {
        if (editingCard) {
            cardForm.put(route('cards.update', editingCard.id), {
                preserveScroll: true,
                onSuccess: () => {
                    message.success(t('cards.messages.updated', 'Card updated.'));
                    setModalOpen(false);
                },
            });
        } else {
            cardForm.post(route('cards.store'), {
                preserveScroll: true,
                onSuccess: () => {
                    message.success(t('cards.messages.created', 'Card added.'));
                    setModalOpen(false);
                },
            });
        }
    };

    const submitRestock = () => {
        if (!restockCard) return;
        restockForm.post(route('cards.restock', restockCard.id), {
            preserveScroll: true,
            onSuccess: () => {
                message.success(t('cards.messages.restocked', 'Stock added.'));
                setRestockCard(null);
            },
        });
    };

    const deleteCard = (card: CardItem) => {
        router.delete(route('cards.destroy', card.id), {
            preserveScroll: true,
            onSuccess: () => message.success(t('cards.messages.deleted', 'Card deleted.')),
        });
    };

    const formatIqd = (val: number | null | undefined) =>
        `${Number(val || 0).toLocaleString('en-US')} ${t('common.currency')}`;

    const liveUnitProfit = Number(cardForm.data.sell_price || 0) - Number(cardForm.data.cost_price || 0);

    const columns = [
        {
            title: t('cards.fields.provider', 'Provider'),
            dataIndex: 'provider',
            key: 'provider',
            render: (provider: string) => <Tag color="green">{provider}</Tag>,
        },
        {
            title: t('cards.fields.name', 'Card Name'),
            dataIndex: 'name',
            key: 'name',
            render: (name: string, record: CardItem) => (
                <div>
                    <div className="font-medium">{name}</div>
                    {record.notes && <Text type="secondary" className="text-xs">{record.notes}</Text>}
                </div>
            ),
        },
        {
            title: t('cards.fields.costPrice', 'Cost Price'),
            dataIndex: 'cost_price',
            key: 'cost_price',
            align: 'right' as const,
            render: (val: number) => <span className="tabular-nums">{formatIqd(val)}</span>,
        },
        {
            title: t('cards.fields.sellPrice', 'Sell Price'),
            dataIndex: 'sell_price',
            key: 'sell_price',
            align: 'right' as const,
            render: (val: number) => <span className="tabular-nums font-medium">{formatIqd(val)}</span>,
        },
        {
            title: t('cards.fields.unitProfit', 'Profit / Card'),
            dataIndex: 'unit_profit',
            key: 'unit_profit',
            align: 'right' as const,
            render: (val: number) => (
                <span className={`tabular-nums font-semibold ${val >= 0 ? 'text-emerald-700' : 'text-red-600'}`}>
                    {formatIqd(val)}
                </span>
            ),
        },
        {
            title: t('cards.fields.stock', 'Stock'),
            dataIndex: 'stock',
            key: 'stock',
            align: 'right' as const,
            render: (stock: number, record: CardItem) => (
                <Tag color={stock === 0 ? 'red' : stock <= record.reorder_level ? 'orange' : 'default'}>
                    {stock}
                </Tag>
            ),
        },
        {
            title: t('cards.fields.totalProfit', 'Earned Profit'),
            dataIndex: 'total_profit',
            key: 'total_profit',
            align: 'right' as const,
            render: (val: number | null) => (
                <span className="tabular-nums text-emerald-700">{formatIqd(val)}</span>
            ),
        },
        {
            title: t('common.actions'),
            key: 'actions',
            align: 'right' as const,
            render: (_: unknown, record: CardItem) => (
                <Space size="small">
                    <Button
                        size="small"
                        icon={<PackagePlus size={14} />}
                        onClick={() => openRestockModal(record)}
                        title={t('cards.restock', 'Restock')}
                    >
                        {t('cards.restock', 'Restock')}
                    </Button>
                    <Button
                        size="small"
                        icon={<Edit size={14} />}
                        onClick={() => openEditModal(record)}
                        aria-label={t('common.edit')}
                    />
                    <Popconfirm
                        title={t('cards.deleteConfirm', 'Delete this card?')}
                        onConfirm={() => deleteCard(record)}
                        okText={t('common.yes')}
                        cancelText={t('common.no')}
                    >
                        <Button size="small" danger icon={<Trash2 size={14} />} aria-label={t('common.delete')} />
                    </Popconfirm>
                </Space>
            ),
        },
    ];

    const logColumns = [
        {
            title: t('cards.fields.name', 'Card'),
            key: 'card',
            render: (_: unknown, row: StockLog) =>
                row.card ? `${row.card.provider} - ${row.card.name}` : '-',
        },
        {
            title: t('cards.logs.reason', 'Type'),
            dataIndex: 'reason',
            key: 'reason',
            render: (reason: string) => (
                <Tag color={reason === 'restock' ? 'green' : reason === 'sale' ? 'blue' : 'orange'}>
                    {reason}
                </Tag>
            ),
        },
        {
            title: t('cards.logs.change', 'Qty Change'),
            dataIndex: 'quantity_change',
            key: 'quantity_change',
            align: 'right' as const,
            render: (q: number) => (
                <span className={`tabular-nums font-medium ${q > 0 ? 'text-emerald-700' : 'text-red-600'}`}>
                    {q > 0 ? `+${q}` : q}
                </span>
            ),
        },
        {
            title: t('cards.logs.note', 'Note'),
            dataIndex: 'notes',
            key: 'notes',
            render: (n: string | null) => n || '-',
        },
        {
            title: t('dashboard.sales.date'),
            dataIndex: 'created_at',
            key: 'created_at',
            render: (d: string) => new Date(d).toLocaleString(),
        },
    ];

    return (
        <AppLayout
            breadcrumbs={[
                { title: t('dashboard.title'), href: route('dashboard') },
                { title: t('cards.title', 'Card Store'), href: route('cards.index') },
            ]}
        >
            <Head title={t('cards.title', 'Card Store')} />

            <div className="flex flex-col gap-4 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <Title level={3} style={{ marginBottom: 2 }}>
                            {t('cards.title', 'Card Store Inventory')}
                        </Title>
                        <Text type="secondary">
                            {t(
                                'cards.separateNotice',
                                'Separate personal ledger (Korek, Zain, Asiacell, SSL, FTTH). Profit and debt are never mixed with the Main Store.'
                            )}
                        </Text>
                    </div>
                    <Space wrap>
                        <Link href={route('cards.cashier')}>
                            <Button icon={<Smartphone size={16} />}>
                                {t('cards.nav.cashier', 'Card Cashier')}
                            </Button>
                        </Link>
                        <Button type="primary" icon={<Plus size={16} />} onClick={openCreateModal}>
                            {t('cards.addCard', 'Add Card')}
                        </Button>
                    </Space>
                </div>

                <Row gutter={[16, 16]}>
                    <Col xs={12} md={6}>
                        <Card size="small">
                            <Statistic
                                title={t('cards.summary.types', 'Card Types')}
                                value={summary.card_types}
                            />
                        </Card>
                    </Col>
                    <Col xs={12} md={6}>
                        <Card size="small">
                            <Statistic
                                title={t('cards.summary.stockUnits', 'Cards in Stock')}
                                value={summary.total_stock_units}
                                valueStyle={{ color: summary.low_stock_count > 0 ? '#b45309' : undefined }}
                            />
                        </Card>
                    </Col>
                    <Col xs={12} md={6}>
                        <Card size="small">
                            <Statistic
                                title={t('cards.summary.stockValue', 'Stock Cost Value')}
                                value={summary.stock_cost_value}
                                precision={0}
                                suffix={t('common.currency')}
                            />
                        </Card>
                    </Col>
                    <Col xs={12} md={6}>
                        <Card size="small">
                            <Statistic
                                title={t('cards.summary.outstandingDebt', 'Card Debts Owed')}
                                value={summary.outstanding_card_debt}
                                precision={0}
                                suffix={t('common.currency')}
                                valueStyle={{ color: summary.outstanding_card_debt > 0 ? '#b91c1c' : '#047857' }}
                            />
                        </Card>
                    </Col>
                </Row>

                <Card>
                    <div className="mb-4 flex flex-wrap gap-2">
                        <Button
                            type={selectedProvider === 'all' ? 'primary' : 'default'}
                            size="small"
                            onClick={() => setSelectedProvider('all')}
                        >
                            {t('debts.tabs.all')} ({cards.length})
                        </Button>
                        {providers.map((provider) => {
                            const count = cards.filter((c) => c.provider === provider).length;
                            if (count === 0) return null;
                            return (
                                <Button
                                    key={provider}
                                    type={selectedProvider === provider ? 'primary' : 'default'}
                                    size="small"
                                    onClick={() => setSelectedProvider(provider)}
                                >
                                    {provider} ({count})
                                </Button>
                            );
                        })}
                    </div>

                    <Table
                        columns={columns}
                        dataSource={filteredCards}
                        rowKey="id"
                        pagination={{ pageSize: 15 }}
                        scroll={{ x: 'max-content' }}
                        locale={{
                            emptyText: t('cards.empty', 'No cards yet. Click "Add Card" to enter your Korek, Zain, Asiacell, SSL, or FTTH cards.'),
                        }}
                    />
                </Card>

                {stockLogs.length > 0 && (
                    <Card title={t('cards.logs.title', 'Recent Card Stock Movements')} size="small">
                        <Table
                            columns={logColumns}
                            dataSource={stockLogs}
                            rowKey="id"
                            pagination={false}
                            size="small"
                            scroll={{ x: 'max-content' }}
                        />
                    </Card>
                )}
            </div>

            <Modal
                title={editingCard ? t('cards.editCard', 'Edit Card') : t('cards.addCard', 'Add Card')}
                open={modalOpen}
                onCancel={() => setModalOpen(false)}
                onOk={submitCard}
                confirmLoading={cardForm.processing}
                okText={t('common.save', 'Save')}
                cancelText={t('common.cancel')}
            >
                <Form layout="vertical" onFinish={submitCard}>
                    <Form.Item
                        label={t('cards.fields.provider', 'Provider')}
                        required
                        validateStatus={cardForm.errors.provider ? 'error' : ''}
                        help={cardForm.errors.provider}
                    >
                        <Select
                            showSearch
                            value={cardForm.data.provider}
                            onChange={(val) => cardForm.setData('provider', val)}
                            options={providers.map((p) => ({ value: p, label: p }))}
                            dropdownRender={(menu) => (
                                <>
                                    {menu}
                                    <div className="border-t p-2">
                                        <Input
                                            size="small"
                                            placeholder={t('cards.customProvider', 'Or type custom provider & press Enter')}
                                            onPressEnter={(e) => {
                                                const v = (e.target as HTMLInputElement).value.trim();
                                                if (v) {
                                                    cardForm.setData('provider', v);
                                                    (e.target as HTMLInputElement).value = '';
                                                }
                                            }}
                                        />
                                    </div>
                                </>
                            )}
                        />
                    </Form.Item>

                    <Form.Item
                        label={t('cards.fields.name', 'Card Name')}
                        required
                        validateStatus={cardForm.errors.name ? 'error' : ''}
                        help={cardForm.errors.name}
                    >
                        <Input
                            value={cardForm.data.name}
                            onChange={(e) => cardForm.setData('name', e.target.value)}
                            placeholder="e.g. Korek 5,000 IQD"
                        />
                    </Form.Item>

                    <Row gutter={12}>
                        <Col span={12}>
                            <Form.Item
                                label={t('cards.fields.costPrice', 'Actual Cost Price')}
                                required
                                validateStatus={cardForm.errors.cost_price ? 'error' : ''}
                                help={cardForm.errors.cost_price}
                            >
                                <InputNumber
                                    style={{ width: '100%' }}
                                    min={0}
                                    value={cardForm.data.cost_price}
                                    onChange={(v) => cardForm.setData('cost_price', Number(v || 0))}
                                    addonAfter={t('common.currency')}
                                />
                            </Form.Item>
                        </Col>
                        <Col span={12}>
                            <Form.Item
                                label={t('cards.fields.sellPrice', 'Selling Price')}
                                required
                                validateStatus={cardForm.errors.sell_price ? 'error' : ''}
                                help={cardForm.errors.sell_price}
                            >
                                <InputNumber
                                    style={{ width: '100%' }}
                                    min={0}
                                    value={cardForm.data.sell_price}
                                    onChange={(v) => cardForm.setData('sell_price', Number(v || 0))}
                                    addonAfter={t('common.currency')}
                                />
                            </Form.Item>
                        </Col>
                    </Row>

                    <div className="mb-3 rounded border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-gray-900 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-slate-100">
                        {t('cards.fields.unitProfit', 'Profit / Card')}:{' '}
                        <strong className={liveUnitProfit >= 0 ? 'text-emerald-700 dark:text-emerald-300' : 'text-red-600 dark:text-red-300'}>
                            {formatIqd(liveUnitProfit)}
                        </strong>
                    </div>

                    <Row gutter={12}>
                        <Col span={12}>
                            <Form.Item
                                label={t('cards.fields.stock', 'Quantity in Stock')}
                                required
                                validateStatus={cardForm.errors.stock ? 'error' : ''}
                                help={cardForm.errors.stock}
                            >
                                <InputNumber
                                    style={{ width: '100%' }}
                                    min={0}
                                    value={cardForm.data.stock}
                                    onChange={(v) => cardForm.setData('stock', Number(v || 0))}
                                />
                            </Form.Item>
                        </Col>
                        <Col span={12}>
                            <Form.Item label={t('cards.fields.reorderLevel', 'Low Stock Alert')}>
                                <InputNumber
                                    style={{ width: '100%' }}
                                    min={0}
                                    value={cardForm.data.reorder_level}
                                    onChange={(v) => cardForm.setData('reorder_level', Number(v || 0))}
                                />
                            </Form.Item>
                        </Col>
                    </Row>

                    <Form.Item label={t('cards.fields.notes', 'Notes (optional)')}>
                        <Input.TextArea
                            rows={2}
                            value={cardForm.data.notes}
                            onChange={(e) => cardForm.setData('notes', e.target.value)}
                        />
                    </Form.Item>
                </Form>
            </Modal>

            <Modal
                title={`${t('cards.restock', 'Restock')}: ${restockCard?.name || ''}`}
                open={!!restockCard}
                onCancel={() => setRestockCard(null)}
                onOk={submitRestock}
                confirmLoading={restockForm.processing}
                okText={t('common.save', 'Save')}
                cancelText={t('common.cancel')}
            >
                <Form layout="vertical" onFinish={submitRestock}>
                    <Form.Item label={t('cards.fields.quantityToAdd', 'Quantity to Add')} required>
                        <InputNumber
                            style={{ width: '100%' }}
                            min={1}
                            value={restockForm.data.quantity}
                            onChange={(v) => restockForm.setData('quantity', Number(v || 1))}
                        />
                    </Form.Item>
                    <Form.Item label={t('cards.fields.costPrice', 'Actual Cost Price')}>
                        <InputNumber
                            style={{ width: '100%' }}
                            min={0}
                            value={restockForm.data.unit_cost}
                            onChange={(v) => restockForm.setData('unit_cost', v === null ? null : Number(v))}
                            addonAfter={t('common.currency')}
                        />
                    </Form.Item>
                    <Form.Item label={t('cards.fields.notes', 'Notes (optional)')}>
                        <Input
                            value={restockForm.data.notes}
                            onChange={(e) => restockForm.setData('notes', e.target.value)}
                        />
                    </Form.Item>
                </Form>
            </Modal>
        </AppLayout>
    );
}
