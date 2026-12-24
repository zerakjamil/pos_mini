import { Head, Link, useForm } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { Button, Card, Form, Input, Space, Typography } from 'antd';
import { useTranslation } from 'react-i18next';

const { Title, Text } = Typography;

export default function Create() {
    const { t } = useTranslation();

    const breadcrumbs = [
        { title: t('common.dashboard'), href: route('dashboard') },
        { title: t('debtors.title'), href: route('debtors.index') },
        { title: t('debtors.addDebtor'), href: route('debtors.create') },
    ];

    const { data, setData, post, processing, errors } = useForm({
        name: '',
    });

    const handleSubmit = () => {
        post(route('debtors.store'));
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={t('debtors.addNewDebtor')} />

            <div className="p-4">
                <Card style={{ maxWidth: 480, margin: '24px auto' }}>
                    <Title level={3} style={{ marginTop: 0, marginBottom: 4 }}>
                        {t('debtors.addNewDebtor')}
                    </Title>
                    <Text type="secondary">
                        {t('debtors.nameOnlyHint', 'Just enter the customer name. Their debt, repayments, and timestamps are tracked automatically.')}
                    </Text>

                    <Form layout="vertical" onFinish={handleSubmit} className="mt-5">
                        <Form.Item
                            label={t('debtors.name')}
                            required
                            validateStatus={errors.name ? 'error' : ''}
                            help={errors.name}
                        >
                            <Input
                                size="large"
                                value={data.name}
                                onChange={(e) => setData('name', e.target.value)}
                                placeholder={t('debtors.enterDebtorName')}
                                autoFocus
                            />
                        </Form.Item>

                        <Space className="w-full justify-between">
                            <Link href={route('debtors.index')}>
                                <Button>{t('common.cancel')}</Button>
                            </Link>
                            <Button type="primary" size="large" htmlType="submit" loading={processing}>
                                {t('debtors.saveDebtor')}
                            </Button>
                        </Space>
                    </Form>
                </Card>
            </div>
        </AppLayout>
    );
}
