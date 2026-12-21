import { Head, Link, useForm } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { Button, Card, DatePicker, Form, Input, InputNumber, Radio, Select, Typography, message } from 'antd';
import dayjs from 'dayjs';
import { useTranslation } from 'react-i18next';

const { Title } = Typography;
const { TextArea } = Input;

interface Debtor {
    id: number;
    name: string;
}

interface Props {
    debtors: Debtor[];
    defaultStoreType?: 'main' | 'cards';
    defaultDebtorId?: number | null;
}

export default function Create({ debtors, defaultStoreType = 'main', defaultDebtorId = null }: Props) {
    const { t } = useTranslation();

    const breadcrumbs = [
        { title: t('common.dashboard'), href: route('dashboard') },
        { title: t('debts.title'), href: route('debts.index') },
        { title: t('common.create'), href: route('debts.create') },
    ];

    const { data, setData, post, processing, errors } = useForm({
        debtor_id: defaultDebtorId,
        store_type: defaultStoreType,
        amount: null as number | null,
        description: '',
        due_date: dayjs().add(30, 'day').format('YYYY-MM-DD'),
    });

    const handleSubmit = () => {
        post(route('debts.store'), {
            onSuccess: () => message.success(t('debts.createSuccess')),
        });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={t('debts.createTitle')} />

            <div className="p-4">
                <Card style={{ maxWidth: 680, margin: '0 auto' }}>
                    <Title level={3} style={{ marginTop: 0 }}>{t('debts.createNewDebt')}</Title>

                    <Form layout="vertical" onFinish={handleSubmit}>
                        <Form.Item label={t('ledgers.label', 'Store Ledger')} required>
                            <Radio.Group
                                value={data.store_type}
                                onChange={(e) => setData('store_type', e.target.value)}
                                buttonStyle="solid"
                            >
                                <Radio.Button value="main">{t('ledgers.main', 'Main Store (Partners)')}</Radio.Button>
                                <Radio.Button value="cards">{t('ledgers.cards', 'Card Store (Owner)')}</Radio.Button>
                            </Radio.Group>
                        </Form.Item>

                        <Form.Item
                            label={t('debts.debtor')}
                            required
                            validateStatus={errors.debtor_id ? 'error' : ''}
                            help={errors.debtor_id}
                        >
                            <Select
                                placeholder={t('debts.selectDebtor')}
                                value={data.debtor_id}
                                onChange={(value) => setData('debtor_id', value)}
                                showSearch
                                filterOption={(input, option) =>
                                    String(option?.label ?? '').toLowerCase().includes(input.toLowerCase())
                                }
                                options={debtors.map((d) => ({ value: d.id, label: d.name }))}
                            />
                        </Form.Item>

                        <Form.Item
                            label={t('debts.amount')}
                            required
                            validateStatus={errors.amount ? 'error' : ''}
                            help={errors.amount}
                        >
                            <InputNumber
                                style={{ width: '100%' }}
                                value={data.amount}
                                onChange={(value) => setData('amount', value === null ? null : Number(value))}
                                placeholder={t('debts.enterAmount')}
                                min={0}
                                addonAfter={t('common.currency')}
                            />
                        </Form.Item>

                        <Form.Item
                            label={t('debts.description')}
                            required
                            validateStatus={errors.description ? 'error' : ''}
                            help={errors.description}
                        >
                            <TextArea
                                rows={3}
                                value={data.description}
                                onChange={(e) => setData('description', e.target.value)}
                                placeholder={t('debts.enterDescription')}
                            />
                        </Form.Item>

                        <Form.Item
                            label={t('debts.dueDate')}
                            required
                            validateStatus={errors.due_date ? 'error' : ''}
                            help={errors.due_date}
                        >
                            <DatePicker
                                style={{ width: '100%' }}
                                value={data.due_date ? dayjs(data.due_date) : null}
                                onChange={(date) => setData('due_date', date ? date.format('YYYY-MM-DD') : '')}
                            />
                        </Form.Item>

                        <div className="flex justify-between">
                            <Link href={data.store_type === 'cards' ? route('cards.debts') : route('debts.index')}>
                                <Button>{t('common.cancel')}</Button>
                            </Link>
                            <Button type="primary" htmlType="submit" loading={processing}>
                                {t('debts.createDebt')}
                            </Button>
                        </div>
                    </Form>
                </Card>
            </div>
        </AppLayout>
    );
}
