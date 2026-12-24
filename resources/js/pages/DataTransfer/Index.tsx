import AppLayout from '@/layouts/app-layout';
import { Head, router, usePage } from '@inertiajs/react';
import { Alert, Button, Card, Col, Descriptions, Radio, Row, Space, Statistic, Typography, Upload, message } from 'antd';
import { Download, FileSpreadsheet, Upload as UploadIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

const { Title, Text } = Typography;

interface Counts {
    categories: number;
    products: number;
    cards: number;
    debtors: number;
    debts: number;
    payments: number;
    sales: number;
    card_sales: number;
}

interface PreviewData {
    scope: 'catalog' | 'full';
    exported_at: string | null;
    counts: Record<string, number>;
}

export default function DataTransferIndex({ counts }: { counts: Counts }) {
    const { t } = useTranslation();
    const { flash } = usePage().props as any;

    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [preview, setPreview] = useState<PreviewData | null>(null);
    const [previewing, setPreviewing] = useState(false);
    const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
    const [importing, setImporting] = useState(false);

    useEffect(() => {
        if (flash?.success) message.success(flash.success);
        if (flash?.error) message.error(flash.error);
    }, [flash]);

    const handleFilePicked = async (file: File) => {
        setSelectedFile(file);
        setPreview(null);
        setPreviewing(true);
        try {
            const fd = new FormData();
            fd.append('file', file);
            const csrf = (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content || '';
            const res = await fetch(route('data-transfer.preview'), {
                method: 'POST',
                headers: { 'X-CSRF-TOKEN': csrf, Accept: 'application/json' },
                body: fd,
            });
            const json = await res.json();
            if (!res.ok) {
                message.error(json.error || 'Invalid export file.');
                setSelectedFile(null);
                return;
            }
            setPreview(json);
        } catch {
            message.error('Could not read export file.');
            setSelectedFile(null);
        } finally {
            setPreviewing(false);
        }
    };

    const runImport = () => {
        if (!selectedFile || !preview) return;
        setImporting(true);
        router.post(
            route('data-transfer.import'),
            { file: selectedFile, mode: importMode },
            {
                forceFormData: true,
                onSuccess: () => {
                    setSelectedFile(null);
                    setPreview(null);
                },
                onError: (errs) => {
                    message.error(errs.file || 'Import failed.');
                },
                onFinish: () => setImporting(false),
            }
        );
    };

    return (
        <AppLayout
            breadcrumbs={[
                { title: t('dashboard.title'), href: route('dashboard') },
                { title: t('dataTransfer.title', 'Import & Export Data'), href: route('data-transfer.index') },
            ]}
        >
            <Head title={t('dataTransfer.title', 'Import & Export Data')} />

            <div className="flex flex-col gap-4 p-4">
                <div>
                    <Title level={3} style={{ marginBottom: 2 }}>
                        {t('dataTransfer.title', 'Import & Export Store Data')}
                    </Title>
                    <Text type="secondary">
                        {t(
                            'dataTransfer.subtitle',
                            'Move your products, cards, categories, and settings to a second market PC — or back up your entire store.'
                        )}
                    </Text>
                </div>

                {/* Current Store Snapshot */}
                <Card size="small" title={t('dataTransfer.currentStore', 'Current Store Data')}>
                    <Row gutter={[12, 12]}>
                        <Col xs={12} sm={6} md={3}><Statistic title={t('sidebar.categories')} value={counts.categories} /></Col>
                        <Col xs={12} sm={6} md={3}><Statistic title={t('sidebar.products')} value={counts.products} /></Col>
                        <Col xs={12} sm={6} md={3}><Statistic title={t('cards.summary.types', 'Cards')} value={counts.cards} /></Col>
                        <Col xs={12} sm={6} md={3}><Statistic title={t('sidebar.debtors')} value={counts.debtors} /></Col>
                        <Col xs={12} sm={6} md={3}><Statistic title={t('sidebar.debts')} value={counts.debts} /></Col>
                        <Col xs={12} sm={6} md={3}><Statistic title={t('payments.title', 'Payments')} value={counts.payments} /></Col>
                        <Col xs={12} sm={6} md={3}><Statistic title={t('sidebar.salesHistory')} value={counts.sales} /></Col>
                        <Col xs={12} sm={6} md={3}><Statistic title={t('cards.nav.sales', 'Card Sales')} value={counts.card_sales} /></Col>
                    </Row>
                </Card>

                <Row gutter={[16, 16]}>
                    {/* EXPORT */}
                    <Col xs={24} lg={12}>
                        <Card title={t('dataTransfer.exportTitle', 'Export Data (From Market #1)')} className="h-full">
                            <div className="space-y-4">
                                <div className="rounded-lg border p-4">
                                    <div className="font-semibold">{t('dataTransfer.catalogExport', 'Catalog Only (Best for a 2nd Market)')}</div>
                                    <Text type="secondary" className="block text-xs mb-3">
                                        {t(
                                            'dataTransfer.catalogExportDesc',
                                            'Exports categories, products (with box cost & sell prices), Card Store catalog, and store settings — WITHOUT old debts or sales.'
                                        )}
                                    </Text>
                                    <a href={route('data-transfer.export.json', { scope: 'catalog' })}>
                                        <Button type="primary" icon={<Download size={15} />}>
                                            {t('dataTransfer.downloadCatalog', 'Export Catalog (.json)')}
                                        </Button>
                                    </a>
                                </div>

                                <div className="rounded-lg border p-4">
                                    <div className="font-semibold">{t('dataTransfer.fullExport', 'Full Store Backup')}</div>
                                    <Text type="secondary" className="block text-xs mb-3">
                                        {t(
                                            'dataTransfer.fullExportDesc',
                                            'Exports everything including debtors, debts, repayment history with timestamps, and sales records.'
                                        )}
                                    </Text>
                                    <a href={route('data-transfer.export.json', { scope: 'full' })}>
                                        <Button icon={<Download size={15} />}>
                                            {t('dataTransfer.downloadFull', 'Export Full Store (.json)')}
                                        </Button>
                                    </a>
                                </div>

                                <div className="rounded-lg border p-4">
                                    <div className="font-semibold mb-2">{t('dataTransfer.csvExport', 'Excel / CSV Spreadsheets')}</div>
                                    <Space wrap>
                                        <a href={route('data-transfer.export.csv', { type: 'products' })}>
                                            <Button size="small" icon={<FileSpreadsheet size={14} />}>Products .csv</Button>
                                        </a>
                                        <a href={route('data-transfer.export.csv', { type: 'cards' })}>
                                            <Button size="small" icon={<FileSpreadsheet size={14} />}>Cards .csv</Button>
                                        </a>
                                        <a href={route('data-transfer.export.csv', { type: 'debtors' })}>
                                            <Button size="small" icon={<FileSpreadsheet size={14} />}>Debtors .csv</Button>
                                        </a>
                                    </Space>
                                </div>
                            </div>
                        </Card>
                    </Col>

                    {/* IMPORT */}
                    <Col xs={24} lg={12}>
                        <Card title={t('dataTransfer.importTitle', 'Import Data (Into Market #2)')} className="h-full">
                            <Upload.Dragger
                                accept=".json,application/json"
                                maxCount={1}
                                showUploadList={false}
                                beforeUpload={(file) => {
                                    handleFilePicked(file);
                                    return false;
                                }}
                            >
                                <div className="py-4">
                                    <UploadIcon className="mx-auto mb-2 h-8 w-8 text-blue-600" />
                                    <div className="font-medium">
                                        {selectedFile
                                            ? selectedFile.name
                                            : t('dataTransfer.dropHint', 'Click or drop a POS Mini .json export file here')}
                                    </div>
                                    <Text type="secondary" className="text-xs">
                                        {previewing ? 'Reading file...' : t('dataTransfer.safeNote', 'Preview is shown before anything changes in your database.')}
                                    </Text>
                                </div>
                            </Upload.Dragger>

                            {preview && (
                                <div className="mt-4 space-y-3">
                                    <Alert
                                        type="info"
                                        showIcon
                                        message={`${t('dataTransfer.fileReady', 'File verified')}: ${preview.scope === 'full' ? 'Full Store Backup' : 'Catalog Only'}`}
                                    />
                                    <Descriptions size="small" bordered column={2}>
                                        <Descriptions.Item label={t('sidebar.categories')}>{preview.counts.categories}</Descriptions.Item>
                                        <Descriptions.Item label={t('sidebar.products')}>{preview.counts.products}</Descriptions.Item>
                                        <Descriptions.Item label={t('cards.summary.types', 'Cards')}>{preview.counts.cards}</Descriptions.Item>
                                        <Descriptions.Item label={t('sidebar.debtors')}>{preview.counts.debtors}</Descriptions.Item>
                                        <Descriptions.Item label={t('sidebar.debts')}>{preview.counts.debts}</Descriptions.Item>
                                        <Descriptions.Item label={t('payments.title', 'Payments')}>{preview.counts.debt_payments}</Descriptions.Item>
                                    </Descriptions>

                                    <div>
                                        <div className="mb-1 text-sm font-medium">{t('dataTransfer.importMode', 'Import Mode')}</div>
                                        <Radio.Group value={importMode} onChange={(e) => setImportMode(e.target.value)}>
                                            <Radio.Button value="merge">
                                                {t('dataTransfer.mergeMode', 'Merge (Safe — keep existing)')}
                                            </Radio.Button>
                                            <Radio.Button value="replace">
                                                {t('dataTransfer.replaceMode', 'Replace existing')}
                                            </Radio.Button>
                                        </Radio.Group>
                                    </div>

                                    {importMode === 'replace' && (
                                        <Alert
                                            type="warning"
                                            showIcon
                                            message={t('dataTransfer.replaceWarning', 'Replace will clear existing items in this scope before importing. Export a backup first!')}
                                        />
                                    )}

                                    <Button
                                        type="primary"
                                        block
                                        size="large"
                                        loading={importing}
                                        onClick={runImport}
                                    >
                                        {t('dataTransfer.confirmImport', 'Import Now')}
                                    </Button>
                                </div>
                            )}
                        </Card>
                    </Col>
                </Row>
            </div>
        </AppLayout>
    );
}
