import AppLayout from '@/layouts/app-layout';
import SettingsLayout from '@/layouts/settings/layout';
import { Head, useForm } from '@inertiajs/react';
import { Alert, Button, Card, Col, Divider, Form, Input, InputNumber, Radio, Row, Space, Typography, message } from 'antd';
import { Plus, Printer, Trash2 } from 'lucide-react';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';

const { Text } = Typography;

interface Partner {
    name: string;
    percent: number;
}

interface Props {
    storeName: string;
    storePhone: string;
    storeAddress: string;
    receiptMinAmount: number;
    receiptPaperWidth: '58mm' | '80mm';
    receiptPrintMode: 'direct' | 'browser';
    receiptDitherMode: 'adaptive' | 'solid';
    receiptPrinterName: string;
    partners: Partner[];
}

export default function StoreSettings({
    storeName,
    storePhone,
    storeAddress,
    receiptMinAmount,
    receiptPaperWidth,
    receiptPrintMode,
    receiptDitherMode,
    receiptPrinterName,
    partners,
}: Props) {
    const { t } = useTranslation();
    const [testingPrint, setTestingPrint] = useState(false);

    const form = useForm<{
        store_name: string;
        store_phone: string;
        store_address: string;
        receipt_min_amount: number;
        receipt_paper_width: '58mm' | '80mm';
        receipt_print_mode: 'direct' | 'browser';
        receipt_dither_mode: 'adaptive' | 'solid';
        receipt_printer_name: string;
        partners: Partner[];
    }>({
        store_name: storeName || 'POS Mini',
        store_phone: storePhone || '',
        store_address: storeAddress || '',
        receipt_min_amount: Number.isFinite(Number(receiptMinAmount)) ? Number(receiptMinAmount) : 5000,
        receipt_paper_width: receiptPaperWidth === '58mm' ? '58mm' : '80mm',
        receipt_print_mode: receiptPrintMode === 'browser' ? 'browser' : 'direct',
        receipt_dither_mode: receiptDitherMode === 'solid' ? 'solid' : 'adaptive',
        receipt_printer_name: receiptPrinterName || '',
        partners: partners.length > 0 ? partners : [{ name: 'Owner', percent: 100 }],
    });

    const handleTestPrint = async () => {
        setTestingPrint(true);
        try {
            const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);
            const headers: Record<string, string> = { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' };
            if (match?.[1]) headers['X-XSRF-TOKEN'] = decodeURIComponent(match[1]);
            const res = await fetch(route('settings.printer.test'), { method: 'POST', credentials: 'same-origin', headers });
            const json = await res.json();
            if (json.ok) {
                message.success(`Test receipt printed${json.printer ? ` (${json.printer})` : ''}!`);
            } else {
                message.error(json.error || 'Could not print test receipt.');
            }
        } catch {
            message.error('Network error while contacting printer.');
        } finally {
            setTestingPrint(false);
        }
    };

    const totalPercent = form.data.partners.reduce((sum, p) => sum + Number(p.percent || 0), 0);

    const addPartner = () => {
        form.setData('partners', [...form.data.partners, { name: '', percent: 0 }]);
    };

    const removePartner = (index: number) => {
        if (form.data.partners.length <= 1) return;
        form.setData(
            'partners',
            form.data.partners.filter((_, i) => i !== index)
        );
    };

    const updatePartner = (index: number, patch: Partial<Partner>) => {
        form.setData(
            'partners',
            form.data.partners.map((p, i) => (i === index ? { ...p, ...patch } : p))
        );
    };

    const handleSubmit = () => {
        form.put(route('settings.store.update'), {
            preserveScroll: true,
            onSuccess: () => message.success(t('storeSettings.saved', 'Store settings saved.')),
        });
    };

    return (
        <AppLayout
            breadcrumbs={[
                { title: t('dashboard.title'), href: route('dashboard') },
                { title: t('storeSettings.navTitle', 'Store & Partners'), href: route('settings.store') },
            ]}
        >
            <Head title={t('storeSettings.navTitle', 'Store & Partners')} />
            <SettingsLayout>
                <Card title={t('storeSettings.navTitle', 'Store Info & Main Store Partners')}>
                    <Form layout="vertical" onFinish={handleSubmit}>
                        <Form.Item label={t('storeSettings.storeName', 'Store Name (on receipts)')} required validateStatus={form.errors.store_name ? 'error' : ''} help={form.errors.store_name}>
                            <Input value={form.data.store_name} onChange={(e) => form.setData('store_name', e.target.value)} />
                        </Form.Item>
                        <Row gutter={12}>
                            <Col span={12}>
                                <Form.Item label={t('debtors.phone')}>
                                    <Input value={form.data.store_phone} onChange={(e) => form.setData('store_phone', e.target.value)} />
                                </Form.Item>
                            </Col>
                            <Col span={12}>
                                <Form.Item label={t('debtors.address')}>
                                    <Input value={form.data.store_address} onChange={(e) => form.setData('store_address', e.target.value)} />
                                </Form.Item>
                            </Col>
                        </Row>

                        <Divider />

                        <div className="mb-3">
                            <div className="font-semibold">{t('storeSettings.receiptTitle', 'Thermal Receipt Settings')}</div>
                            <Text type="secondary" className="text-xs">
                                {t(
                                    'storeSettings.receiptNote',
                                    'Narrow long market receipts print automatically when a sale is above this amount. Set 0 to print every sale.'
                                )}
                            </Text>
                        </div>
                        <Row gutter={12}>
                            <Col xs={24} sm={12}>
                                <Form.Item
                                    label={t('storeSettings.receiptMinAmount', 'Auto-print above (IQD)')}
                                    validateStatus={form.errors.receipt_min_amount ? 'error' : ''}
                                    help={form.errors.receipt_min_amount}
                                >
                                    <InputNumber
                                        min={0}
                                        step={500}
                                        style={{ width: '100%' }}
                                        value={form.data.receipt_min_amount}
                                        onChange={(v) => form.setData('receipt_min_amount', Number(v ?? 0))}
                                        addonAfter={t('common.currency')}
                                    />
                                </Form.Item>
                            </Col>
                            <Col xs={24} sm={12}>
                                <Form.Item label={t('storeSettings.receiptPaperWidth', 'Paper Width')}>
                                    <Radio.Group
                                        value={form.data.receipt_paper_width}
                                        onChange={(e) => form.setData('receipt_paper_width', e.target.value)}
                                        buttonStyle="solid"
                                    >
                                        <Radio.Button value="58mm">58mm</Radio.Button>
                                        <Radio.Button value="80mm">80mm</Radio.Button>
                                    </Radio.Group>
                                </Form.Item>
                            </Col>
                            <Col xs={24} sm={12}>
                                <Form.Item label={t('storeSettings.receiptPrintMode', 'Printing Mode')}>
                                    <Radio.Group
                                        value={form.data.receipt_print_mode}
                                        onChange={(e) => form.setData('receipt_print_mode', e.target.value)}
                                        buttonStyle="solid"
                                    >
                                        <Radio.Button value="direct">{t('storeSettings.modeDirect', 'Direct USB (Silent)')}</Radio.Button>
                                        <Radio.Button value="browser">{t('storeSettings.modeBrowser', 'Browser Dialog')}</Radio.Button>
                                    </Radio.Group>
                                </Form.Item>
                            </Col>
                            <Col xs={24} sm={12}>
                                <Form.Item label={t('storeSettings.receiptDitherMode', 'Print Density')}>
                                    <Radio.Group
                                        value={form.data.receipt_dither_mode}
                                        onChange={(e) => form.setData('receipt_dither_mode', e.target.value)}
                                        buttonStyle="solid"
                                    >
                                        <Radio.Button value="adaptive">{t('storeSettings.ditherAdaptive', 'Adaptive (Safe)')}</Radio.Button>
                                        <Radio.Button value="solid">{t('storeSettings.ditherSolid', 'Solid Dark')}</Radio.Button>
                                    </Radio.Group>
                                </Form.Item>
                            </Col>
                            <Col xs={24} sm={16}>
                                <Form.Item
                                    label={t('storeSettings.printerName', 'Windows Printer Name (optional)')}
                                    extra={t('storeSettings.printerNameHint', 'Leave blank to auto-detect your USB thermal printer on Mac & Windows.')}
                                >
                                    <Input
                                        placeholder="e.g. POS-80"
                                        value={form.data.receipt_printer_name}
                                        onChange={(e) => form.setData('receipt_printer_name', e.target.value)}
                                    />
                                </Form.Item>
                            </Col>
                            <Col xs={24} sm={8} className="flex items-center">
                                <Button icon={<Printer size={15} />} loading={testingPrint} onClick={handleTestPrint} className="mt-1">
                                    {t('storeSettings.testPrint', 'Test Print')}
                                </Button>
                            </Col>
                        </Row>

                        <Divider />

                        <div className="mb-2 flex items-center justify-between">
                            <div>
                                <div className="font-semibold">{t('storeSettings.partnersTitle', 'Main Store Profit Split (Partners)')}</div>
                                <Text type="secondary" className="text-xs">
                                    {t(
                                        'storeSettings.partnersNote',
                                        'Applies ONLY to Main Store profit. Card Store profit is always 100% owner.'
                                    )}
                                </Text>
                            </div>
                            <Button size="small" icon={<Plus size={14} />} onClick={addPartner}>
                                {t('storeSettings.addPartner', 'Add Partner')}
                            </Button>
                        </div>

                        {form.errors.partners && <Alert type="error" message={form.errors.partners} className="mb-3" />}

                        <div className="space-y-2">
                            {form.data.partners.map((partner, idx) => (
                                <Space key={idx} style={{ display: 'flex' }} align="baseline">
                                    <Input
                                        placeholder={t('storeSettings.partnerName', 'Partner name')}
                                        value={partner.name}
                                        onChange={(e) => updatePartner(idx, { name: e.target.value })}
                                        style={{ width: 240 }}
                                    />
                                    <InputNumber
                                        min={0}
                                        max={100}
                                        value={partner.percent}
                                        onChange={(v) => updatePartner(idx, { percent: Number(v || 0) })}
                                        addonAfter="%"
                                        style={{ width: 120 }}
                                    />
                                    <Button
                                        danger
                                        size="small"
                                        disabled={form.data.partners.length <= 1}
                                        icon={<Trash2 size={14} />}
                                        onClick={() => removePartner(idx)}
                                    />
                                </Space>
                            ))}
                        </div>

                        <div className="mt-3 text-sm">
                            {t('common.total')}:{' '}
                            <strong className={Math.abs(totalPercent - 100) < 0.01 ? 'text-emerald-700' : 'text-red-600'}>
                                {totalPercent}%
                            </strong>
                        </div>

                        <Button
                            type="primary"
                            htmlType="submit"
                            loading={form.processing}
                            className="mt-4"
                        >
                            {t('common.save', 'Save')}
                        </Button>
                    </Form>
                </Card>
            </SettingsLayout>
        </AppLayout>
    );
}
