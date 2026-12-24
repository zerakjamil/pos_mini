import AppLayout from '@/layouts/app-layout';
import { Head, Link, useForm } from '@inertiajs/react';
import { Alert, Button, Card, Form, Input, Space, Typography, message } from 'antd';
import { ArrowLeft, Save } from 'lucide-react';
import { useTranslation } from 'react-i18next';

const { Title, Text } = Typography;

export default function Create() {
    const { t } = useTranslation('management/create');
    const { t: tRoot } = useTranslation();

    const breadcrumbs = [
        { title: t('dashboard.title'), href: route('dashboard') },
        { title: t('cashiers.title'), href: route('cashiers-management.index') },
        { title: t('cashiers.create.title'), href: route('cashiers-management.create') },
    ];

    const { data, setData, post, processing, errors } = useForm({
        name: '',
        email: '',
        phone: '',
        password: '',
        password_confirmation: '',
    });

    const handleSubmit = () => {
        post(route('cashiers-management.store'), {
            onSuccess: () => message.success(tRoot('cashiersAdmin.created', 'Cashier account created.')),
        });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={t('cashiers.create.title')} />

            <div className="p-4">
                <div className="mx-auto max-w-xl">
                    <div className="mb-4 flex items-center justify-between gap-2">
                        <div>
                            <Title level={3} style={{ marginBottom: 2 }}>{t('cashiers.create.title')}</Title>
                            <Text type="secondary">
                                {tRoot('cashiersAdmin.createSubtitle', 'Role is automatically restricted to Cashier only.')}
                            </Text>
                        </div>
                        <Link href={route('cashiers-management.index')}>
                            <Button icon={<ArrowLeft size={15} />}>{t('common.back')}</Button>
                        </Link>
                    </div>

                    <Card>
                        <Alert
                            type="info"
                            showIcon
                            className="mb-4"
                            message={tRoot(
                                'cashiersAdmin.loginNote',
                                'This staff member will log in on the same login screen and go straight to the Cashier register.'
                            )}
                        />

                        <Form layout="vertical" onFinish={handleSubmit}>
                            <Form.Item
                                label={t('form.name')}
                                required
                                validateStatus={errors.name ? 'error' : ''}
                                help={errors.name}
                            >
                                <Input
                                    value={data.name}
                                    onChange={(e) => setData('name', e.target.value)}
                                    placeholder={t('form.namePlaceholder')}
                                    autoFocus
                                />
                            </Form.Item>

                            <Form.Item
                                label={t('form.email')}
                                required
                                validateStatus={errors.email ? 'error' : ''}
                                help={errors.email}
                            >
                                <Input
                                    type="email"
                                    value={data.email}
                                    onChange={(e) => setData('email', e.target.value)}
                                    placeholder="cashier@pos.local"
                                />
                            </Form.Item>

                            <Form.Item
                                label={`${t('form.phone')} (${tRoot('common.optional', 'optional')})`}
                                validateStatus={errors.phone ? 'error' : ''}
                                help={errors.phone}
                            >
                                <Input
                                    value={data.phone}
                                    onChange={(e) => setData('phone', e.target.value)}
                                    placeholder={t('form.phonePlaceholder')}
                                />
                            </Form.Item>

                            <Form.Item
                                label={t('form.password')}
                                required
                                validateStatus={errors.password ? 'error' : ''}
                                help={errors.password}
                            >
                                <Input.Password
                                    value={data.password}
                                    onChange={(e) => setData('password', e.target.value)}
                                    placeholder={t('form.passwordPlaceholder')}
                                />
                            </Form.Item>

                            <Form.Item
                                label={t('form.confirmPassword')}
                                required
                                validateStatus={errors.password_confirmation ? 'error' : ''}
                                help={errors.password_confirmation}
                            >
                                <Input.Password
                                    value={data.password_confirmation}
                                    onChange={(e) => setData('password_confirmation', e.target.value)}
                                    placeholder={t('form.confirmPasswordPlaceholder')}
                                />
                            </Form.Item>

                            <Space className="mt-2">
                                <Button type="primary" htmlType="submit" icon={<Save size={15} />} loading={processing}>
                                    {t('common.save')}
                                </Button>
                                <Link href={route('cashiers-management.index')}>
                                    <Button>{t('common.cancel')}</Button>
                                </Link>
                            </Space>
                        </Form>
                    </Card>
                </div>
            </div>
        </AppLayout>
    );
}
