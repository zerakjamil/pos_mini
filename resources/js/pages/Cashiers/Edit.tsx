import AppLayout from '@/layouts/app-layout';
import { Head, Link, useForm } from '@inertiajs/react';
import { Button, Card, Form, Input, Select, Space, Typography, message } from 'antd';
import { ArrowLeft, Save } from 'lucide-react';
import { useTranslation } from 'react-i18next';

const { Title } = Typography;

interface Cashier {
    id: number;
    name: string;
    email: string;
    phone: string | null;
    status: 'active' | 'inactive';
}

export default function Edit({ cashier }: { cashier: Cashier }) {
    const { t } = useTranslation('management/edit');
    const { t: tRoot } = useTranslation();

    const breadcrumbs = [
        { title: t('dashboard.title'), href: route('dashboard') },
        { title: t('cashiers.title'), href: route('cashiers-management.index') },
        { title: cashier.name, href: route('cashiers-management.show', cashier.id) },
        { title: t('cashiers.edit.title'), href: route('cashiers-management.edit', cashier.id) },
    ];

    const { data, setData, put, processing, errors, reset } = useForm({
        name: cashier.name,
        email: cashier.email,
        phone: cashier.phone || '',
        status: cashier.status,
        password: '',
        password_confirmation: '',
    });

    const handleSubmit = () => {
        put(route('cashiers-management.update', cashier.id), {
            onSuccess: () => {
                reset('password', 'password_confirmation');
                message.success(tRoot('cashiersAdmin.updated', 'Cashier account updated.'));
            },
        });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`${t('cashiers.edit.title')} - ${cashier.name}`} />

            <div className="p-4">
                <div className="mx-auto max-w-xl">
                    <div className="mb-4 flex items-center justify-between gap-2">
                        <Title level={3} style={{ margin: 0 }}>{t('cashiers.edit.title')}</Title>
                        <Link href={route('cashiers-management.index')}>
                            <Button icon={<ArrowLeft size={15} />}>{t('common.back')}</Button>
                        </Link>
                    </div>

                    <Card>
                        <Form layout="vertical" onFinish={handleSubmit}>
                            <Form.Item label={t('cashiers.form.name')} required validateStatus={errors.name ? 'error' : ''} help={errors.name}>
                                <Input value={data.name} onChange={(e) => setData('name', e.target.value)} />
                            </Form.Item>

                            <Form.Item label={t('cashiers.form.email')} required validateStatus={errors.email ? 'error' : ''} help={errors.email}>
                                <Input type="email" value={data.email} onChange={(e) => setData('email', e.target.value)} />
                            </Form.Item>

                            <Form.Item label={t('cashiers.form.phone')} validateStatus={errors.phone ? 'error' : ''} help={errors.phone}>
                                <Input value={data.phone} onChange={(e) => setData('phone', e.target.value)} />
                            </Form.Item>

                            <Form.Item label={t('cashiers.form.status')} required validateStatus={errors.status ? 'error' : ''} help={errors.status}>
                                <Select
                                    value={data.status}
                                    onChange={(val) => setData('status', val)}
                                    options={[
                                        { value: 'active', label: t('cashiers.form.active') },
                                        { value: 'inactive', label: t('cashiers.form.inactive') },
                                    ]}
                                />
                            </Form.Item>

                            <Form.Item
                                label={t('cashiers.form.password')}
                                validateStatus={errors.password ? 'error' : ''}
                                help={errors.password || t('cashiers.form.passwordHelp')}
                            >
                                <Input.Password value={data.password} onChange={(e) => setData('password', e.target.value)} />
                            </Form.Item>

                            <Form.Item
                                label={t('cashiers.form.confirmPassword')}
                                validateStatus={errors.password_confirmation ? 'error' : ''}
                                help={errors.password_confirmation}
                            >
                                <Input.Password
                                    value={data.password_confirmation}
                                    onChange={(e) => setData('password_confirmation', e.target.value)}
                                />
                            </Form.Item>

                            <Space>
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
