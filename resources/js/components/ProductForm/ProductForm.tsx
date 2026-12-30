import React, { useEffect, useMemo, useState } from 'react';
import { router, usePage } from '@inertiajs/react';
import {
    Alert,
    Button,
    Card,
    Col,
    DatePicker,
    Divider,
    Form,
    Input,
    InputNumber,
    Radio,
    Row,
    Select,
    Space,
    Tag,
    Typography,
    Upload,
    message,
} from 'antd';
import { BarcodeOutlined, CalculatorOutlined, PlusOutlined, SaveOutlined, UploadOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import { RcFile } from 'antd/lib/upload';
import dayjs from 'dayjs';

const { Text } = Typography;

interface Category {
    id: number;
    name: string;
}

interface ProductData {
    id?: number;
    name: string;
    unit_type?: 'piece' | 'kg';
    barcode?: string;
    brand?: string;
    category_id: number | undefined;
    batch_price: number;
    units_per_batch: number;
    price: number;
    stock: number;
    reorder_level: number;
    expiration_date?: any;
    image_path?: string | null;
}

interface ProductFormProps {
    categories?: Category[];
    editMode?: boolean;
    initialData?: ProductData | null;
    method?: 'post' | 'put';
}

const ProductForm: React.FC<ProductFormProps> = ({
    categories = [],
    editMode = false,
    initialData = null,
}) => {
    const { t } = useTranslation();
    const { errors = {} } = usePage().props as { errors?: Record<string, string> };
    const currency = t('common.currency');

    const [name, setName] = useState(initialData?.name || '');
    const [unitType, setUnitType] = useState<'piece' | 'kg'>(initialData?.unit_type === 'kg' ? 'kg' : 'piece');
    const [barcode, setBarcode] = useState(initialData?.barcode || '');
    const [brand, setBrand] = useState(initialData?.brand || '');
    const [categoryId, setCategoryId] = useState<number | undefined>(initialData?.category_id);
    const [categoryOptions, setCategoryOptions] = useState<Category[]>(categories);
    const [categoryDropdownOpen, setCategoryDropdownOpen] = useState(false);
    const [categorySearch, setCategorySearch] = useState('');
    const [newCategoryName, setNewCategoryName] = useState('');
    const [creatingCategory, setCreatingCategory] = useState(false);
    const [batchPrice, setBatchPrice] = useState<number>(Number(initialData?.batch_price || 0));
    const [unitsPerBatch, setUnitsPerBatch] = useState<number>(Math.max(1, Number(initialData?.units_per_batch || 1)));
    const [unitSellPrice, setUnitSellPrice] = useState<number>(Number(initialData?.price || 0));
    const [stock, setStock] = useState<number>(Number(initialData?.stock || 0));
    const [boxCount, setBoxCount] = useState<number>(1);
    const [reorderLevel, setReorderLevel] = useState<number>(Number(initialData?.reorder_level ?? 5));
    const [expirationDate, setExpirationDate] = useState<dayjs.Dayjs | null>(
        initialData?.expiration_date ? dayjs(initialData.expiration_date) : null
    );
    const [fileList, setFileList] = useState<RcFile[]>([]);
    const [imagePreview, setImagePreview] = useState<string | null>(initialData?.image_path || null);
    const [submitting, setSubmitting] = useState(false);

    const isWeighted = unitType === 'kg';
    const round3 = (v: number) => Math.round(v * 1000) / 1000;

    const calc = useMemo(() => {
        const units = Math.max(isWeighted ? 0.001 : 1, Number(unitsPerBatch || 1));
        const boxCost = Math.max(0, Number(batchPrice || 0));
        const sell = Math.max(0, Number(unitSellPrice || 0));
        const unitCost = boxCost / units;
        const unitProfit = sell - unitCost;
        const boxRevenue = sell * units;
        const boxProfit = boxRevenue - boxCost;
        const marginPct = sell > 0 ? (unitProfit / sell) * 100 : 0;
        const stockProfit = unitProfit * Math.max(0, Number(stock || 0));
        return { units, boxCost, sell, unitCost, unitProfit, boxRevenue, boxProfit, marginPct, stockProfit };
    }, [batchPrice, unitsPerBatch, unitSellPrice, stock, isWeighted]);

    const fmt = (val: number) =>
        `${Number(val).toLocaleString('en-US', { maximumFractionDigits: 2 })} ${currency}`;

    const generateRandomBarcode = () => {
        setBarcode(Math.floor(100000000 + Math.random() * 900000000).toString());
    };

    useEffect(() => {
        setCategoryOptions((prev) => {
            const byId = new Map(categories.map((c) => [c.id, c]));
            prev.forEach((c) => {
                if (!byId.has(c.id)) byId.set(c.id, c);
            });
            return Array.from(byId.values());
        });
    }, [categories]);

    const handleQuickCreateCategory = async (overrideName?: string) => {
        const trimmed = (overrideName ?? (newCategoryName || categorySearch)).trim();
        if (!trimmed || creatingCategory) return;

        const existing = categoryOptions.find((c) => c.name.toLowerCase() === trimmed.toLowerCase());
        if (existing) {
            setCategoryId(existing.id);
            setNewCategoryName('');
            setCategorySearch('');
            setCategoryDropdownOpen(false);
            return;
        }

        setCreatingCategory(true);
        try {
            const csrf = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '';
            const res = await fetch(route('categories.store'), {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': csrf,
                },
                body: JSON.stringify({ name: trimmed, active: true }),
            });

            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                const errMsg = data?.errors?.name?.[0] || data?.message || t('categories.createError', 'Could not create category.');
                message.error(errMsg);
                return;
            }

            const created: Category = { id: Number(data.id), name: String(data.name) };
            setCategoryOptions((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
            setCategoryId(created.id);
            setNewCategoryName('');
            setCategorySearch('');
            setCategoryDropdownOpen(false);
            message.success(t('categories.quickCreated', { name: created.name, defaultValue: 'Category "{{name}}" added.' }));
        } catch {
            message.error(t('categories.createError', 'Could not create category.'));
        } finally {
            setCreatingCategory(false);
        }
    };

    const applyBoxesToStock = () => {
        const batchMult = isWeighted ? Math.max(0.001, Number(boxCount || 1)) : Math.max(1, Math.floor(boxCount));
        const added = isWeighted ? round3(batchMult * calc.units) : batchMult * calc.units;
        setStock(added);
        message.info(`${batchMult} × ${calc.units} = ${added}`);
    };

    const addBoxesToStock = () => {
        const batchMult = isWeighted ? Math.max(0.001, Number(boxCount || 1)) : Math.max(1, Math.floor(boxCount));
        const added = isWeighted ? round3(batchMult * calc.units) : batchMult * calc.units;
        setStock((prev) => (isWeighted ? round3(prev + added) : prev + added));
        message.info(`+${added}`);
    };

    const handleSubmit = (saveAndAddAnother = false) => {
        const payload: Record<string, any> = {
            name: name.trim(),
            unit_type: unitType,
            barcode: barcode.trim() || '',
            brand: brand.trim() || '',
            category_id: categoryId,
            batch_price: batchPrice,
            units_per_batch: isWeighted
                ? Math.max(0.001, round3(Number(unitsPerBatch || 1)))
                : Math.max(1, Math.floor(unitsPerBatch || 1)),
            price: unitSellPrice,
            stock: isWeighted
                ? Math.max(0, round3(Number(stock || 0)))
                : Math.max(0, Math.floor(stock || 0)),
            reorder_level: isWeighted
                ? Math.max(0, round3(Number(reorderLevel || 0)))
                : Math.max(0, Math.floor(reorderLevel || 0)),
            expiration_date: expirationDate ? expirationDate.format('YYYY-MM-DD') : '',
        };

        if (fileList.length > 0) {
            payload.image = fileList[0];
        }

        setSubmitting(true);

        const options = {
            forceFormData: true,
            onSuccess: () => {
                message.success(editMode ? t('products.updateProduct') : t('products.addProduct'));
                if (saveAndAddAnother) {
                    router.visit(route('product.create'));
                }
            },
            onFinish: () => setSubmitting(false),
        };

        if (editMode && initialData?.id) {
            router.post(route('product.update', initialData.id), { ...payload, _method: 'PUT' }, options);
        } else {
            router.post(route('product.store'), payload, options);
        }
    };

    const hasPricingInput = calc.boxCost > 0 && calc.units > 0;
    const isLoss = calc.unitProfit < 0;

    return (
        <Card
            title={editMode ? t('products.editProduct') : t('products.addProduct')}
            extra={
                !editMode && (
                    <Button icon={<PlusOutlined />} onClick={() => handleSubmit(true)} loading={submitting}>
                        {t('products.saveAndAddAnother')}
                    </Button>
                )
            }
        >
            <Form layout="vertical" onFinish={() => handleSubmit(false)}>
                <Row gutter={[20, 12]}>
                    {/* Left column: Basic product info */}
                    <Col xs={24} lg={11}>
                        <Form.Item label={t('weight.soldBy', 'Sold By')}>
                            <Radio.Group
                                value={unitType}
                                onChange={(e) => setUnitType(e.target.value)}
                                buttonStyle="solid"
                                style={{ width: '100%' }}
                            >
                                <Radio.Button value="piece" style={{ width: '50%', textAlign: 'center' }}>
                                    {t('weight.byPiece', 'Piece / Barcode')}
                                </Radio.Button>
                                <Radio.Button value="kg" style={{ width: '50%', textAlign: 'center' }}>
                                    {t('weight.byKg', 'By Weight (kg)')}
                                </Radio.Button>
                            </Radio.Group>
                        </Form.Item>

                        <Form.Item label={t('products.name')} required validateStatus={errors.name ? 'error' : ''} help={errors.name}>
                            <Input
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                placeholder={t('products.namePlaceholder')}
                                autoFocus
                            />
                        </Form.Item>

                        <Form.Item
                            label={
                                isWeighted
                                    ? t('weight.pluLabel', 'Barcode / Quick PLU Code (optional, e.g. 101)')
                                    : t('products.barcode')
                            }
                            validateStatus={errors.barcode ? 'error' : ''}
                            help={errors.barcode}
                        >
                            <Input
                                value={barcode}
                                onChange={(e) => setBarcode(e.target.value)}
                                placeholder={
                                    isWeighted
                                        ? t('weight.pluPlaceholder', 'Leave empty or enter short code like 101')
                                        : t('products.barcodePlaceholder')
                                }
                                addonAfter={
                                    <Button
                                        type="text"
                                        size="small"
                                        icon={<BarcodeOutlined />}
                                        onClick={generateRandomBarcode}
                                    >
                                        Auto
                                    </Button>
                                }
                            />
                        </Form.Item>

                        <Row gutter={12}>
                            <Col span={12}>
                                <Form.Item
                                    label={t('products.category')}
                                    required
                                    validateStatus={errors.category_id ? 'error' : ''}
                                    help={errors.category_id}
                                >
                                    <Select
                                        placeholder={t('products.categoryPlaceholder')}
                                        value={categoryId}
                                        open={categoryDropdownOpen}
                                        onDropdownVisibleChange={setCategoryDropdownOpen}
                                        onChange={(val) => {
                                            setCategoryId(val);
                                            setCategorySearch('');
                                        }}
                                        onSearch={setCategorySearch}
                                        showSearch
                                        optionFilterProp="label"
                                        options={categoryOptions.map((c) => ({ value: c.id, label: c.name }))}
                                        dropdownRender={(menu) => (
                                            <>
                                                {menu}
                                                <Divider style={{ margin: '8px 0' }} />
                                                <div
                                                    className="flex gap-2 px-2 pb-2"
                                                    onMouseDown={(e) => e.stopPropagation()}
                                                >
                                                    <Input
                                                        size="small"
                                                        placeholder={t('categories.quickAddPlaceholder', 'New category name')}
                                                        value={newCategoryName}
                                                        onChange={(e) => setNewCategoryName(e.target.value)}
                                                        onKeyDown={(e) => {
                                                            e.stopPropagation();
                                                            if (e.key === 'Enter') {
                                                                e.preventDefault();
                                                                handleQuickCreateCategory();
                                                            }
                                                        }}
                                                    />
                                                    <Button
                                                        type="primary"
                                                        size="small"
                                                        icon={<PlusOutlined />}
                                                        loading={creatingCategory}
                                                        disabled={!(newCategoryName.trim() || categorySearch.trim())}
                                                        onClick={() => handleQuickCreateCategory()}
                                                    >
                                                        {t('common.add', 'Add')}
                                                    </Button>
                                                </div>
                                            </>
                                        )}
                                    />
                                </Form.Item>
                            </Col>
                            <Col span={12}>
                                <Form.Item label={t('products.brand')} validateStatus={errors.brand ? 'error' : ''} help={errors.brand}>
                                    <Input
                                        value={brand}
                                        onChange={(e) => setBrand(e.target.value)}
                                        placeholder={t('products.brandPlaceholder')}
                                    />
                                </Form.Item>
                            </Col>
                        </Row>

                        <Row gutter={12}>
                            <Col span={12}>
                                <Form.Item label={t('products.inventoryStep.expirationDate')}>
                                    <DatePicker
                                        style={{ width: '100%' }}
                                        value={expirationDate}
                                        onChange={setExpirationDate}
                                        format={['DD/MM/YYYY', 'DD-MM-YYYY', 'MM/YYYY', 'MM/YY', 'YYYY-MM-DD']}
                                        placeholder="DD/MM/YYYY or MM/YY"
                                        showNow={false}
                                        allowClear
                                        placement="bottomLeft"
                                        presets={[
                                            { label: '+3M', value: dayjs().add(3, 'month') },
                                            { label: '+6M', value: dayjs().add(6, 'month') },
                                            { label: '+1Y', value: dayjs().add(1, 'year') },
                                            { label: '+2Y', value: dayjs().add(2, 'year') },
                                            { label: '+3Y', value: dayjs().add(3, 'year') },
                                        ]}
                                    />
                                </Form.Item>
                            </Col>
                            <Col span={12}>
                                <Form.Item label={t('products.inventoryStep.reorderLevel')}>
                                    <InputNumber
                                        style={{ width: '100%' }}
                                        min={0}
                                        value={reorderLevel}
                                        onChange={(v) => setReorderLevel(Number(v || 0))}
                                    />
                                </Form.Item>
                            </Col>
                        </Row>

                        <Form.Item label={t('products.imageStep.title')}>
                            <div className="flex items-center gap-3">
                                <Upload
                                    maxCount={1}
                                    listType="picture-card"
                                    fileList={fileList}
                                    beforeUpload={(file) => {
                                        setFileList([file]);
                                        setImagePreview(URL.createObjectURL(file));
                                        return false;
                                    }}
                                    onRemove={() => {
                                        setFileList([]);
                                        setImagePreview(null);
                                    }}
                                >
                                    <div>
                                        <UploadOutlined />
                                        <div style={{ marginTop: 6 }}>{t('products.imageStep.selectImage')}</div>
                                    </div>
                                </Upload>
                                {imagePreview && fileList.length === 0 && (
                                    <img src={imagePreview} alt="Product" className="h-20 w-20 rounded border object-cover" />
                                )}
                            </div>
                        </Form.Item>
                    </Col>

                    {/* Right column: Box / Piece Cost & Live Profit Calculator */}
                    <Col xs={24} lg={13}>
                        <div className="rounded-lg border border-blue-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-900/60">
                            <div className="mb-3 flex items-center gap-2 font-semibold text-blue-900 dark:text-blue-200">
                                <CalculatorOutlined />
                                <span>
                                    {isWeighted
                                        ? t('weight.calcTitle', 'Crate Cost & Profit per kg Calculator')
                                        : t('productCalc.title', 'Box Cost & Profit Calculator')}
                                </span>
                            </div>

                            <Row gutter={12}>
                                <Col xs={24} sm={8}>
                                    <Form.Item
                                        label={
                                            isWeighted
                                                ? t('weight.crateCost', 'Crate / Batch Cost')
                                                : t('productCalc.boxCost', 'Box / Batch Cost')
                                        }
                                        required
                                        validateStatus={errors.batch_price ? 'error' : ''}
                                        help={errors.batch_price}
                                    >
                                        <InputNumber
                                            style={{ width: '100%' }}
                                            min={0}
                                            step={250}
                                            value={batchPrice}
                                            onChange={(v) => setBatchPrice(Number(v || 0))}
                                            addonAfter={currency}
                                        />
                                    </Form.Item>
                                </Col>
                                <Col xs={24} sm={8}>
                                    <Form.Item
                                        label={
                                            isWeighted
                                                ? t('weight.kgPerCrate', 'Weight per Crate (kg)')
                                                : t('productCalc.unitsPerBox', 'Pieces per Box')
                                        }
                                        required
                                        validateStatus={errors.units_per_batch ? 'error' : ''}
                                        help={errors.units_per_batch}
                                    >
                                        <InputNumber
                                            style={{ width: '100%' }}
                                            min={isWeighted ? 0.001 : 1}
                                            step={isWeighted ? 0.5 : 1}
                                            value={unitsPerBatch}
                                            onChange={(v) =>
                                                setUnitsPerBatch(Math.max(isWeighted ? 0.001 : 1, Number(v || 1)))
                                            }
                                            addonAfter={isWeighted ? t('weight.kgUnit', 'kg') : undefined}
                                        />
                                    </Form.Item>
                                </Col>
                                <Col xs={24} sm={8}>
                                    <Form.Item
                                        label={
                                            isWeighted
                                                ? t('weight.sellPerKg', 'Sell Price / kg')
                                                : t('productCalc.sellPrice', 'Sell Price / Piece')
                                        }
                                        required
                                        validateStatus={errors.price ? 'error' : ''}
                                        help={errors.price}
                                    >
                                        <InputNumber
                                            style={{ width: '100%' }}
                                            min={0}
                                            step={250}
                                            value={unitSellPrice}
                                            onChange={(v) => setUnitSellPrice(Number(v || 0))}
                                            addonAfter={currency}
                                        />
                                    </Form.Item>
                                </Col>
                            </Row>

                            {/* Live Breakdown Panel */}
                            {hasPricingInput && (
                                <div
                                    className={`mb-4 rounded-md border p-3 ${
                                        isLoss
                                            ? 'border-red-300 bg-red-50 dark:border-red-800 dark:bg-red-950/50'
                                            : 'border-emerald-300 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/50'
                                    }`}
                                >
                                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                                        <div>
                                            <div className="text-xs text-gray-600 dark:text-slate-300">
                                                {isWeighted
                                                    ? t('weight.costPerKg', 'Cost / kg')
                                                    : t('productCalc.unitCost', 'Cost / Piece')}
                                            </div>
                                            <div className="text-base font-semibold tabular-nums text-gray-900 dark:text-white">{fmt(calc.unitCost)}</div>
                                        </div>
                                        <div>
                                            <div className="text-xs text-gray-600 dark:text-slate-300">
                                                {isLoss
                                                    ? isWeighted
                                                        ? t('weight.lossPerKg', 'Loss / kg')
                                                        : t('productCalc.lossPerUnit', 'Loss / Piece')
                                                    : isWeighted
                                                      ? t('weight.profitPerKg', 'Profit / kg')
                                                      : t('productCalc.profitPerUnit', 'Profit / Piece')}
                                            </div>
                                            <div className={`text-base font-bold tabular-nums ${isLoss ? 'text-red-700 dark:text-red-300' : 'text-emerald-700 dark:text-emerald-300'}`}>
                                                {calc.unitProfit >= 0 ? '+' : ''}
                                                {fmt(calc.unitProfit)}
                                            </div>
                                        </div>
                                        <div>
                                            <div className="text-xs text-gray-600 dark:text-slate-300">
                                                {isWeighted
                                                    ? t('weight.crateRevenue', 'Revenue / Crate')
                                                    : t('productCalc.boxRevenue', 'Revenue / Box')}
                                            </div>
                                            <div className="text-base font-semibold tabular-nums text-gray-900 dark:text-white">{fmt(calc.boxRevenue)}</div>
                                        </div>
                                        <div>
                                            <div className="text-xs text-gray-600 dark:text-slate-300">
                                                {isLoss
                                                    ? isWeighted
                                                        ? t('weight.lossPerCrate', 'Loss / Crate')
                                                        : t('productCalc.lossPerBox', 'Loss / Box')
                                                    : isWeighted
                                                      ? t('weight.profitPerCrate', 'Profit / Crate')
                                                      : t('productCalc.profitPerBox', 'Profit / Box')}
                                            </div>
                                            <div className={`text-base font-bold tabular-nums ${isLoss ? 'text-red-700 dark:text-red-300' : 'text-emerald-700 dark:text-emerald-300'}`}>
                                                {calc.boxProfit >= 0 ? '+' : ''}
                                                {fmt(calc.boxProfit)}
                                            </div>
                                        </div>
                                    </div>

                                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-black/10 pt-2 text-xs text-gray-700 dark:border-white/15 dark:text-slate-300">
                                        <span className="tabular-nums">
                                            {t('productCalc.formulaHint', 'Formula')}: ({fmt(calc.boxCost)} ÷ {calc.units}{isWeighted ? ` ${t('weight.kgUnit', 'kg')}` : ''}) = {fmt(calc.unitCost)}/{isWeighted ? t('weight.kgUnit', 'kg') : 'pc'}
                                        </span>
                                        <Tag color={isLoss ? 'red' : 'green'} style={{ margin: 0 }}>
                                            {t('reports.summary.profitMargin')}: {calc.marginPct.toFixed(1)}%
                                        </Tag>
                                    </div>

                                    {isLoss && (
                                        <Alert
                                            type="error"
                                            showIcon
                                            className="mt-2"
                                            message={t(
                                                'productCalc.lossWarning',
                                                'Warning: Selling price is lower than your cost per piece! You will lose money on every box.'
                                            )}
                                        />
                                    )}
                                </div>
                            )}

                            <Divider style={{ margin: '12px 0' }} />

                            <div className="mb-2 text-sm font-medium">
                                {isWeighted
                                    ? t('weight.stockEntryKg', 'Stock Quantity (kg)')
                                    : t('productCalc.stockEntry', 'Stock Quantity (Pieces)')}
                            </div>
                            <Row gutter={12} align="middle">
                                <Col xs={24} sm={10}>
                                    <Form.Item
                                        style={{ marginBottom: 8 }}
                                        validateStatus={errors.stock ? 'error' : ''}
                                        help={errors.stock}
                                    >
                                        <InputNumber
                                            style={{ width: '100%' }}
                                            min={0}
                                            step={isWeighted ? 0.5 : 1}
                                            value={stock}
                                            onChange={(v) => setStock(Math.max(0, Number(v || 0)))}
                                            addonAfter={isWeighted ? t('weight.kgUnit', 'kg') : t('productCalc.pcs', 'pcs')}
                                        />
                                    </Form.Item>
                                </Col>
                                <Col xs={24} sm={14}>
                                    <Space wrap className="mb-2">
                                        <InputNumber
                                            min={isWeighted ? 0.5 : 1}
                                            step={isWeighted ? 0.5 : 1}
                                            value={boxCount}
                                            onChange={(v) => setBoxCount(Math.max(isWeighted ? 0.5 : 1, Number(v || 1)))}
                                            addonAfter={isWeighted ? t('weight.crates', 'crates') : t('productCalc.boxes', 'boxes')}
                                            style={{ width: 135 }}
                                        />
                                        <Button size="small" onClick={applyBoxesToStock}>
                                            = {round3(Math.max(isWeighted ? 0.5 : 1, Number(boxCount || 1)) * calc.units)} {isWeighted ? t('weight.kgUnit', 'kg') : t('productCalc.pcs', 'pcs')}
                                        </Button>
                                        <Button size="small" onClick={addBoxesToStock}>
                                            +{round3(Math.max(isWeighted ? 0.5 : 1, Number(boxCount || 1)) * calc.units)}
                                        </Button>
                                    </Space>
                                </Col>
                            </Row>

                            {hasPricingInput && stock > 0 && (
                                <Text type="secondary" className="text-xs">
                                    {t('productCalc.expectedStockProfit', 'Expected profit on current stock')}:{' '}
                                    <strong className={`tabular-nums ${calc.stockProfit >= 0 ? 'text-emerald-700' : 'text-red-600'}`}>
                                        {calc.stockProfit >= 0 ? '+' : ''}
                                        {fmt(calc.stockProfit)}
                                    </strong>
                                </Text>
                            )}
                        </div>
                    </Col>
                </Row>

                <div className="mt-5 flex justify-end gap-2">
                    <Button onClick={() => router.visit(route('product.index'))}>{t('common.cancel')}</Button>
                    <Button type="primary" htmlType="submit" icon={<SaveOutlined />} loading={submitting}>
                        {editMode ? t('products.updateProduct') : t('products.addProduct')}
                    </Button>
                </div>
            </Form>
        </Card>
    );
};

export default ProductForm;
