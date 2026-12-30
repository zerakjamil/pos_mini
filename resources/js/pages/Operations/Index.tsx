import AppLayout from '@/layouts/app-layout';
import { Head, router } from '@inertiajs/react';
import {
    Button,
    Card,
    Col,
    DatePicker,
    Form,
    Input,
    InputNumber,
    Modal,
    Popconfirm,
    Radio,
    Row,
    Statistic,
    Table,
    Tabs,
    Tag,
    Typography,
    message,
} from 'antd';
import dayjs from 'dayjs';
import { Plus, Trash2, Wallet } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

const { Title, Text } = Typography;

interface ExpenseRow {
    id: number;
    store_type: 'main' | 'cards';
    category: string;
    amount: number;
    description: string;
    expense_date: string;
    user?: { name: string } | null;
}

interface CloseRow {
    id: number;
    close_date: string;
    opening_float: number;
    main_cash_sales: number;
    card_cash_sales: number;
    debt_payments_collected: number;
    total_expenses: number;
    expected_cash: number;
    counted_cash: number;
    variance: number;
    notes: string | null;
    closer?: { name: string } | null;
}

interface AuditRow {
    id: number;
    action: string;
    subject_type: string | null;
    subject_id: number | null;
    details: string | null;
    created_at: string;
    user?: { name: string } | null;
}

interface Props {
    selectedDate: string;
    todaySummary: {
        main_cash_sales: number;
        card_cash_sales: number;
        debt_payments_collected: number;
        total_expenses: number;
        net_expected_without_float: number;
    };
    expenses: ExpenseRow[];
    closes: CloseRow[];
    auditLogs: AuditRow[];
}

export default function OperationsIndex({ selectedDate, todaySummary, expenses, closes, auditLogs }: Props) {
    const { t } = useTranslation();
    const currency = t('common.currency');
    const fmt = (v: number) => `${Number(v || 0).toLocaleString('en-US')} ${currency}`;

    const [expenseOpen, setExpenseOpen] = useState(false);
    const [storeType, setStoreType] = useState<'main' | 'cards'>('main');
    const [category, setCategory] = useState('general');
    const [amount, setAmount] = useState<number>(0);
    const [description, setDescription] = useState('');
    const [expenseDate, setExpenseDate] = useState(selectedDate);
    const [savingExpense, setSavingExpense] = useState(false);

    const [openingFloat, setOpeningFloat] = useState<number>(0);
    const [countedCash, setCountedCash] = useState<number>(Math.max(0, todaySummary.net_expected_without_float));
    const [closeNotes, setCloseNotes] = useState('');
    const [closing, setClosing] = useState(false);

    const expectedWithFloat = openingFloat + todaySummary.net_expected_without_float;
    const liveVariance = countedCash - expectedWithFloat;

    const submitExpense = () => {
        if (!description.trim() || amount <= 0) {
            message.warning('Enter a description and positive amount.');
            return;
        }
        setSavingExpense(true);
        router.post(
            route('operations.expenses.store'),
            { store_type: storeType, category, amount, description: description.trim(), expense_date: expenseDate },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setExpenseOpen(false);
                    setDescription('');
                    setAmount(0);
                    message.success('Expense recorded.');
                },
                onFinish: () => setSavingExpense(false),
            }
        );
    };

    const submitClose = () => {
        setClosing(true);
        router.post(
            route('operations.close-day'),
            {
                close_date: selectedDate,
                opening_float: openingFloat,
                counted_cash: countedCash,
                notes: closeNotes.trim() || null,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setCloseNotes('');
                    message.success('Daily Z-Report saved.');
                },
                onFinish: () => setClosing(false),
            }
        );
    };

    return (
        <AppLayout
            breadcrumbs={[
                { title: t('dashboard.title'), href: route('dashboard') },
                { title: 'Cash Close & Expenses', href: route('operations.index') },
            ]}
        >
            <Head title="Cash Close & Expenses" />

            <div className="flex flex-col gap-4 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                        <Title level={3} style={{ marginBottom: 2 }}>
                            Cash Close (Z-Report) &amp; Expenses
                        </Title>
                        <Text type="secondary">
                            Track daily shop expenses (deducted from partner net profit), reconcile cash in drawer, and audit changes.
                        </Text>
                    </div>
                    <div className="flex items-center gap-2">
                        <DatePicker
                            allowClear={false}
                            value={dayjs(selectedDate)}
                            onChange={(d) => d && router.get(route('operations.index'), { date: d.format('YYYY-MM-DD') }, { preserveScroll: true })}
                        />
                        <Button type="primary" icon={<Plus size={15} />} onClick={() => setExpenseOpen(true)}>
                            Add Expense
                        </Button>
                    </div>
                </div>

                <Row gutter={[12, 12]}>
                    <Col xs={12} md={6}>
                        <Card size="small">
                            <Statistic title="Main Cash Sales" value={todaySummary.main_cash_sales} precision={0} suffix={currency} />
                        </Card>
                    </Col>
                    <Col xs={12} md={6}>
                        <Card size="small">
                            <Statistic title="Card Cash Sales" value={todaySummary.card_cash_sales} precision={0} suffix={currency} />
                        </Card>
                    </Col>
                    <Col xs={12} md={6}>
                        <Card size="small">
                            <Statistic title="Debt Repayments Collected" value={todaySummary.debt_payments_collected} precision={0} suffix={currency} valueStyle={{ color: '#047857' }} />
                        </Card>
                    </Col>
                    <Col xs={12} md={6}>
                        <Card size="small">
                            <Statistic title="Expenses" value={todaySummary.total_expenses} precision={0} suffix={currency} valueStyle={{ color: '#b91c1c' }} />
                        </Card>
                    </Col>
                </Row>

                <Tabs
                    items={[
                        {
                            key: 'close',
                            label: 'End-of-Day Z-Report',
                            children: (
                                <Row gutter={[16, 16]}>
                                    <Col xs={24} lg={9}>
                                        <Card title={`Close Drawer — ${selectedDate}`} size="small">
                                            <Form layout="vertical" onFinish={submitClose}>
                                                <Form.Item label="Opening Float (start of day cash)">
                                                    <InputNumber
                                                        style={{ width: '100%' }}
                                                        min={0}
                                                        step={1000}
                                                        value={openingFloat}
                                                        onChange={(v) => setOpeningFloat(Number(v || 0))}
                                                        addonAfter={currency}
                                                    />
                                                </Form.Item>
                                                <div className="mb-3 rounded border p-3 text-sm tabular-nums dark:border-slate-700">
                                                    <div className="flex justify-between">
                                                        <span>Expected Cash in Drawer</span>
                                                        <strong>{fmt(expectedWithFloat)}</strong>
                                                    </div>
                                                </div>
                                                <Form.Item label="Counted Cash (actual in drawer)">
                                                    <InputNumber
                                                        style={{ width: '100%' }}
                                                        min={0}
                                                        step={1000}
                                                        value={countedCash}
                                                        onChange={(v) => setCountedCash(Number(v || 0))}
                                                        addonAfter={currency}
                                                    />
                                                </Form.Item>
                                                <div className="mb-3 rounded border p-2.5 text-sm font-semibold tabular-nums dark:border-slate-700">
                                                    Variance:{' '}
                                                    <span className={liveVariance === 0 ? 'text-emerald-600' : liveVariance > 0 ? 'text-blue-600' : 'text-red-600'}>
                                                        {liveVariance > 0 ? '+' : ''}{fmt(liveVariance)}
                                                    </span>
                                                </div>
                                                <Form.Item label="Notes (optional)">
                                                    <Input value={closeNotes} onChange={(e) => setCloseNotes(e.target.value)} />
                                                </Form.Item>
                                                <Button type="primary" htmlType="submit" block icon={<Wallet size={15} />} loading={closing}>
                                                    Save Z-Report Close
                                                </Button>
                                            </Form>
                                        </Card>
                                    </Col>
                                    <Col xs={24} lg={15}>
                                        <Card title="Previous Daily Closes" size="small">
                                            <Table
                                                size="small"
                                                rowKey="id"
                                                scroll={{ x: 'max-content' }}
                                                dataSource={closes}
                                                columns={[
                                                    { title: 'Date', dataIndex: 'close_date' },
                                                    { title: 'Expected', dataIndex: 'expected_cash', align: 'right' as const, render: (v: number) => <span className="tabular-nums">{fmt(v)}</span> },
                                                    { title: 'Counted', dataIndex: 'counted_cash', align: 'right' as const, render: (v: number) => <span className="tabular-nums">{fmt(v)}</span> },
                                                    {
                                                        title: 'Variance',
                                                        dataIndex: 'variance',
                                                        align: 'right' as const,
                                                        render: (v: number) => <Tag color={v === 0 ? 'green' : v > 0 ? 'blue' : 'red'}>{v > 0 ? '+' : ''}{fmt(v)}</Tag>,
                                                    },
                                                    { title: 'By', key: 'closer', render: (_: unknown, r: CloseRow) => r.closer?.name || '-' },
                                                ]}
                                            />
                                        </Card>
                                    </Col>
                                </Row>
                            ),
                        },
                        {
                            key: 'expenses',
                            label: 'Expenses',
                            children: (
                                <Card size="small">
                                    <Table
                                        size="small"
                                        rowKey="id"
                                        scroll={{ x: 'max-content' }}
                                        dataSource={expenses}
                                        columns={[
                                            { title: 'Date', dataIndex: 'expense_date' },
                                            {
                                                title: 'Ledger',
                                                dataIndex: 'store_type',
                                                render: (s: string) => <Tag color={s === 'cards' ? 'green' : 'blue'}>{s === 'cards' ? 'Card Store' : 'Main Store'}</Tag>,
                                            },
                                            { title: 'Category', dataIndex: 'category' },
                                            { title: 'Description', dataIndex: 'description' },
                                            { title: 'Amount', dataIndex: 'amount', align: 'right' as const, render: (v: number) => <span className="tabular-nums font-medium">{fmt(v)}</span> },
                                            {
                                                title: '',
                                                key: 'actions',
                                                render: (_: unknown, r: ExpenseRow) => (
                                                    <Popconfirm title="Delete this expense?" onConfirm={() => router.delete(route('operations.expenses.destroy', r.id), { preserveScroll: true })}>
                                                        <Button size="small" danger icon={<Trash2 size={13} />} />
                                                    </Popconfirm>
                                                ),
                                            },
                                        ]}
                                    />
                                </Card>
                            ),
                        },
                        {
                            key: 'audit',
                            label: 'Audit Log',
                            children: (
                                <Card size="small">
                                    <Table
                                        size="small"
                                        rowKey="id"
                                        scroll={{ x: 'max-content' }}
                                        dataSource={auditLogs}
                                        columns={[
                                            { title: 'Time', dataIndex: 'created_at', render: (v: string) => new Date(v).toLocaleString() },
                                            { title: 'User', key: 'user', render: (_: unknown, r: AuditRow) => r.user?.name || '-' },
                                            { title: 'Action', dataIndex: 'action', render: (a: string) => <Tag>{a}</Tag> },
                                            { title: 'Details', dataIndex: 'details', render: (d: string | null) => <span className="text-xs">{d || '-'}</span> },
                                        ]}
                                    />
                                </Card>
                            ),
                        },
                    ]}
                />
            </div>

            <Modal
                title="Add Expense"
                open={expenseOpen}
                onCancel={() => setExpenseOpen(false)}
                onOk={submitExpense}
                confirmLoading={savingExpense}
            >
                <div className="space-y-3">
                    <div>
                        <div className="mb-1 text-sm font-medium">Ledger</div>
                        <Radio.Group value={storeType} onChange={(e) => setStoreType(e.target.value)} buttonStyle="solid">
                            <Radio.Button value="main">Main Store (Partners)</Radio.Button>
                            <Radio.Button value="cards">Card Store (Owner)</Radio.Button>
                        </Radio.Group>
                    </div>
                    <div>
                        <div className="mb-1 text-sm font-medium">Date</div>
                        <DatePicker
                            allowClear={false}
                            style={{ width: '100%' }}
                            value={dayjs(expenseDate)}
                            onChange={(d) => d && setExpenseDate(d.format('YYYY-MM-DD'))}
                        />
                    </div>
                    <div>
                        <div className="mb-1 text-sm font-medium">Category</div>
                        <Input value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Fuel, Rent, Wages, Bags, Electricity..." />
                    </div>
                    <div>
                        <div className="mb-1 text-sm font-medium">Description</div>
                        <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="e.g. Generator fuel" />
                    </div>
                    <div>
                        <div className="mb-1 text-sm font-medium">Amount ({currency})</div>
                        <InputNumber style={{ width: '100%' }} min={1} step={500} value={amount} onChange={(v) => setAmount(Number(v || 0))} />
                    </div>
                </div>
            </Modal>
        </AppLayout>
    );
}
