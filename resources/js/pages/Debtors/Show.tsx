import AppLayout from '@/layouts/app-layout';
import { useRtl } from '@/contexts/RtlContext';
import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    Button,
    Card,
    Col,
    Form,
    Input,
    InputNumber,
    Modal,
    Radio,
    Row,
    Space,
    Statistic,
    Table,
    Tag,
    Typography,
    message,
} from 'antd';
import { Banknote, Edit, Plus, Printer } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

const { Title, Text } = Typography;

interface DebtRow {
    id: number;
    store_type: 'main' | 'cards';
    amount: number;
    balance: number;
    status: string;
}

interface TimelineEntry {
    key: string;
    type: 'debt' | 'payment';
    store_type: 'main' | 'cards';
    amount: number;
    running_balance: number;
    description: string;
    reference: string | null;
    timestamp: string;
    items: string[];
    debt_id: number;
}

interface Debtor {
    id: number;
    name: string;
    debts: DebtRow[];
}

interface Props {
    debtor: Debtor;
    timeline: TimelineEntry[];
}

export default function Show({ debtor, timeline }: Props) {
    const { t } = useTranslation();
    const { isRtl } = useRtl();
    const { storeInfo } = usePage().props as any;
    const currency = t('common.currency');

    const [payModalOpen, setPayModalOpen] = useState(false);
    const [payStoreType, setPayStoreType] = useState<'main' | 'cards'>('main');
    const [payAmount, setPayAmount] = useState<number>(0);
    const [payNote, setPayNote] = useState('');
    const [paying, setPaying] = useState(false);

    const [debtModalOpen, setDebtModalOpen] = useState(false);
    const [debtStoreType, setDebtStoreType] = useState<'main' | 'cards'>('main');
    const [debtAmount, setDebtAmount] = useState<number>(0);
    const [debtNote, setDebtNote] = useState('');
    const [addingDebt, setAddingDebt] = useState(false);

    const mainDebts = debtor.debts.filter((d) => (d.store_type || 'main') === 'main');
    const cardDebts = debtor.debts.filter((d) => d.store_type === 'cards');
    const mainBalance = mainDebts.reduce((s, d) => s + Number(d.balance), 0);
    const cardBalance = cardDebts.reduce((s, d) => s + Number(d.balance), 0);
    const totalTaken = debtor.debts.reduce((s, d) => s + Number(d.amount), 0);
    const totalRemaining = mainBalance + cardBalance;
    const totalRepaid = Math.max(0, totalTaken - totalRemaining);

    const fmt = (v: number) => `${Number(v || 0).toLocaleString('en-US')} ${currency}`;

    const openPayModal = (ledger: 'main' | 'cards') => {
        const bal = ledger === 'cards' ? cardBalance : mainBalance;
        setPayStoreType(ledger);
        setPayAmount(bal);
        setPayNote('');
        setPayModalOpen(true);
    };

    const submitPayment = () => {
        if (payAmount <= 0) return;
        setPaying(true);
        router.post(
            route('debtors.pay', debtor.id),
            { store_type: payStoreType, amount: payAmount, notes: payNote || null },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setPayModalOpen(false);
                    message.success(t('payments.successMessage'));
                },
                onError: (errs) => {
                    message.error(errs.amount || 'Could not record payment.');
                },
                onFinish: () => setPaying(false),
            }
        );
    };

    const submitDebt = () => {
        if (debtAmount <= 0) return;
        setAddingDebt(true);
        router.post(
            route('debtors.add-debt', debtor.id),
            { store_type: debtStoreType, amount: debtAmount, description: debtNote || null },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setDebtModalOpen(false);
                    setDebtAmount(0);
                    setDebtNote('');
                    message.success(t('debts.createSuccess'));
                },
                onFinish: () => setAddingDebt(false),
            }
        );
    };

    const printStatement = () => {
        const win = window.open('', '_blank', 'width=720,height=800');
        if (!win) return;
        const rows = timeline
            .map(
                (r) => `
            <tr>
              <td>${new Date(r.timestamp).toLocaleString()}</td>
              <td>${r.store_type === 'cards' ? (isRtl ? 'کارت' : 'Card Store') : (isRtl ? 'سەرەکی' : 'Main Store')}</td>
              <td>${r.type === 'debt' ? (isRtl ? 'قەرز (+)' : 'Taken (+)') : (isRtl ? 'پارەدان (−)' : 'Paid (−)')}</td>
              <td>${r.description}${r.items?.length ? ' — ' + r.items.join(', ') : ''}</td>
              <td style="text-align:right; color:${r.type === 'debt' ? '#b91c1c' : '#047857'};">${r.type === 'debt' ? '+' : '−'}${Number(r.amount).toLocaleString()}</td>
              <td style="text-align:right; font-weight:bold;">${Number(r.running_balance).toLocaleString()}</td>
            </tr>`
            )
            .join('');

        win.document.write(`<!doctype html><html dir="${isRtl ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"><title>${debtor.name}</title>
          <style>
            body{font-family:Arial,Tahoma,sans-serif;padding:24px;color:#111;font-size:12px}
            table{width:100%;border-collapse:collapse;margin-top:14px}
            th,td{border:1px solid #ddd;padding:6px 8px;text-align:${isRtl ? 'right' : 'left'}}
            th{background:#f3f4f6}
            .grid{display:flex;gap:16px;margin:12px 0}
            .box{border:1px solid #ccc;padding:8px 12px;border-radius:6px;flex:1}
            @media print{.noprint{display:none}}
          </style></head><body>
          <h2>${storeInfo?.name || 'POS Mini'} — ${debtor.name}</h2>
          <div class="grid">
            <div class="box"><div>${t('debtors.totalTaken', 'Total Taken')}</div><strong>${fmt(totalTaken)}</strong></div>
            <div class="box"><div>${t('debtors.paid', 'Total Repaid')}</div><strong style="color:#047857">${fmt(totalRepaid)}</strong></div>
            <div class="box"><div>${t('debtors.remainingTotal', 'Remaining Balance')}</div><strong style="color:#b91c1c">${fmt(totalRemaining)}</strong></div>
          </div>
          <table><thead><tr>
            <th>${isRtl ? 'کات و بەروار' : 'Date & Time'}</th>
            <th>${t('ledgers.label', 'Ledger')}</th>
            <th>${isRtl ? 'جۆر' : 'Type'}</th>
            <th>${t('debts.columns.description')}</th>
            <th style="text-align:right">${t('debts.columns.amount')}</th>
            <th style="text-align:right">${t('debts.columns.balance')}</th>
          </tr></thead><tbody>${rows}</tbody></table>
          <div class="noprint" style="margin-top:16px;text-align:center">
            <button onclick="window.print()">${isRtl ? 'چاپکردن' : 'Print'}</button>
          </div></body></html>`);
        win.document.close();
        win.focus();
    };

    const maxPayable = payStoreType === 'cards' ? cardBalance : mainBalance;

    const timelineColumns = [
        {
            title: t('debtors.dateTime', 'Date & Time'),
            dataIndex: 'timestamp',
            key: 'timestamp',
            render: (ts: string) => <span className="tabular-nums text-xs">{new Date(ts).toLocaleString()}</span>,
        },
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
            title: t('debtors.entryType', 'Type'),
            dataIndex: 'type',
            key: 'type',
            render: (type: string) => (
                <Tag color={type === 'debt' ? 'red' : 'success'}>
                    {type === 'debt' ? t('debtors.tookDebt', 'Taken (+)') : t('debtors.repaid', 'Repaid (−)')}
                </Tag>
            ),
        },
        {
            title: t('debts.columns.description'),
            key: 'description',
            render: (_: unknown, row: TimelineEntry) => (
                <div>
                    <div>{row.description}</div>
                    {row.items.length > 0 && (
                        <Text type="secondary" className="text-xs">{row.items.join(', ')}</Text>
                    )}
                </div>
            ),
        },
        {
            title: t('debts.columns.amount'),
            key: 'amount',
            align: 'right' as const,
            render: (_: unknown, row: TimelineEntry) => (
                <span className={`tabular-nums font-semibold ${row.type === 'debt' ? 'text-red-600' : 'text-emerald-700'}`}>
                    {row.type === 'debt' ? '+' : '−'}
                    {fmt(row.amount)}
                </span>
            ),
        },
        {
            title: t('debtors.runningBalance', 'Balance After'),
            dataIndex: 'running_balance',
            key: 'running_balance',
            align: 'right' as const,
            render: (v: number) => <strong className="tabular-nums">{fmt(v)}</strong>,
        },
    ];

    return (
        <AppLayout
            breadcrumbs={[
                { title: t('common.dashboard'), href: route('dashboard') },
                { title: t('debtors.title'), href: route('debtors.index') },
                { title: debtor.name, href: route('debtors.show', debtor.id) },
            ]}
        >
            <Head title={debtor.name} />

            <div className="flex flex-col gap-4 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                        <Title level={2} style={{ margin: 0 }}>{debtor.name}</Title>
                        <Text type="secondary">{t('debtors.accountStatement', 'Complete credit & repayment account book with timestamps')}</Text>
                    </div>
                    <Space wrap>
                        <Button icon={<Printer size={15} />} onClick={printStatement}>
                            {t('reports.printReport', 'Print')}
                        </Button>
                        <Link href={route('debtors.edit', debtor.id)}>
                            <Button icon={<Edit size={15} />}>{t('common.edit')}</Button>
                        </Link>
                        <Button icon={<Plus size={15} />} onClick={() => setDebtModalOpen(true)}>
                            {t('debts.addDebt')}
                        </Button>
                        {totalRemaining > 0 && (
                            <Button
                                type="primary"
                                icon={<Banknote size={15} />}
                                style={{ backgroundColor: '#047857' }}
                                onClick={() => openPayModal(mainBalance > 0 ? 'main' : 'cards')}
                            >
                                {t('payments.recordPayment')}
                            </Button>
                        )}
                    </Space>
                </div>

                {/* Overall fair & square summary */}
                <Row gutter={[16, 16]}>
                    <Col xs={12} md={6}>
                        <Card size="small">
                            <Statistic title={t('debtors.totalTaken', 'Total Taken')} value={totalTaken} precision={0} suffix={currency} />
                        </Card>
                    </Col>
                    <Col xs={12} md={6}>
                        <Card size="small">
                            <Statistic
                                title={t('debtors.paid', 'Total Repaid')}
                                value={totalRepaid}
                                precision={0}
                                suffix={currency}
                                valueStyle={{ color: '#047857' }}
                            />
                        </Card>
                    </Col>
                    <Col xs={12} md={6}>
                        <Card size="small">
                            <Statistic
                                title={t('ledgers.mainDebt', 'Main Store Balance')}
                                value={mainBalance}
                                precision={0}
                                suffix={currency}
                                valueStyle={{ color: mainBalance > 0 ? '#1d4ed8' : '#047857' }}
                            />
                            {mainBalance > 0 && (
                                <Button size="small" type="link" className="px-0" onClick={() => openPayModal('main')}>
                                    {t('debtors.payMain', 'Pay Main Store')}
                                </Button>
                            )}
                        </Card>
                    </Col>
                    <Col xs={12} md={6}>
                        <Card size="small">
                            <Statistic
                                title={t('ledgers.cardDebt', 'Card Store Balance')}
                                value={cardBalance}
                                precision={0}
                                suffix={currency}
                                valueStyle={{ color: cardBalance > 0 ? '#b91c1c' : '#047857' }}
                            />
                            {cardBalance > 0 && (
                                <Button size="small" type="link" className="px-0" onClick={() => openPayModal('cards')}>
                                    {t('debtors.payCards', 'Pay Card Store')}
                                </Button>
                            )}
                        </Card>
                    </Col>
                </Row>

                <Card title={t('debtors.statementTitle', 'Account Timeline (Debts & Repayments)')}>
                    <Table
                        size="small"
                        columns={timelineColumns}
                        dataSource={timeline}
                        rowKey="key"
                        pagination={{ pageSize: 25 }}
                        scroll={{ x: 'max-content' }}
                        locale={{ emptyText: t('debts.noDebtsRecorded') }}
                    />
                </Card>
            </div>

            {/* Record Payment Modal */}
            <Modal
                title={`${t('payments.recordPayment')} — ${debtor.name}`}
                open={payModalOpen}
                onCancel={() => setPayModalOpen(false)}
                onOk={submitPayment}
                confirmLoading={paying}
                okText={t('common.save')}
                cancelText={t('common.cancel')}
            >
                <Form layout="vertical" onFinish={submitPayment}>
                    <Form.Item label={t('ledgers.label', 'Which Ledger?')}>
                        <Radio.Group
                            value={payStoreType}
                            onChange={(e) => {
                                const next = e.target.value as 'main' | 'cards';
                                setPayStoreType(next);
                                setPayAmount(next === 'cards' ? cardBalance : mainBalance);
                            }}
                            buttonStyle="solid"
                        >
                            <Radio.Button value="main" disabled={mainBalance <= 0}>
                                {t('ledgers.main', 'Main Store')} ({fmt(mainBalance)})
                            </Radio.Button>
                            <Radio.Button value="cards" disabled={cardBalance <= 0}>
                                {t('ledgers.cards', 'Card Store')} ({fmt(cardBalance)})
                            </Radio.Button>
                        </Radio.Group>
                    </Form.Item>
                    <Form.Item label={t('payments.amount')} required>
                        <InputNumber
                            style={{ width: '100%' }}
                            size="large"
                            min={1}
                            max={maxPayable || undefined}
                            value={payAmount}
                            onChange={(v) => setPayAmount(Number(v || 0))}
                            addonAfter={currency}
                        />
                    </Form.Item>
                    <Form.Item label={t('debtors.notes')}>
                        <Input value={payNote} onChange={(e) => setPayNote(e.target.value)} placeholder="e.g. Monthly salary payment" />
                    </Form.Item>
                </Form>
            </Modal>

            {/* Quick Add Debt Modal */}
            <Modal
                title={`${t('debts.addDebt')} — ${debtor.name}`}
                open={debtModalOpen}
                onCancel={() => setDebtModalOpen(false)}
                onOk={submitDebt}
                confirmLoading={addingDebt}
                okText={t('common.save')}
                cancelText={t('common.cancel')}
            >
                <Form layout="vertical" onFinish={submitDebt}>
                    <Form.Item label={t('ledgers.label', 'Which Ledger?')}>
                        <Radio.Group value={debtStoreType} onChange={(e) => setDebtStoreType(e.target.value)} buttonStyle="solid">
                            <Radio.Button value="main">{t('ledgers.main', 'Main Store')}</Radio.Button>
                            <Radio.Button value="cards">{t('ledgers.cards', 'Card Store')}</Radio.Button>
                        </Radio.Group>
                    </Form.Item>
                    <Form.Item label={t('debts.amount')} required>
                        <InputNumber
                            style={{ width: '100%' }}
                            size="large"
                            min={1}
                            value={debtAmount}
                            onChange={(v) => setDebtAmount(Number(v || 0))}
                            addonAfter={currency}
                        />
                    </Form.Item>
                    <Form.Item label={t('debts.description')}>
                        <Input value={debtNote} onChange={(e) => setDebtNote(e.target.value)} placeholder="e.g. Items taken at counter" />
                    </Form.Item>
                </Form>
            </Modal>
        </AppLayout>
    );
}
