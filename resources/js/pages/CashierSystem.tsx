import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Head, router, usePage } from '@inertiajs/react';
import { Page, PageProps } from '@inertiajs/core';
import { Alert, Button, Card, Col, Input, message, Row, Space, Tag } from 'antd';
import { PauseCircle, Scale, Search, X } from 'lucide-react';
import { useRtl } from '@/contexts/RtlContext';
import AppLayout from '@/layouts/app-layout';
import { useTranslation } from 'react-i18next';

import BarcodeScanner, { BarcodeScannerRef } from '../components/cashier/BarcodeScanner';
import CartTable from '../components/cashier/CartTable';
import CheckoutModal from '../components/cashier/CheckoutModal';
import ProductLookupModal from '../components/cashier/ProductLookupModal';
import TransactionSummary from '../components/cashier/TransactionSummary';
import WeightInputModal from '../components/cashier/WeightInputModal';
import {
    addProductToCart,
    addWeightedProductToCart,
    calculateTotal,
    formatQty,
    removeItemFromCart,
    roundMoney,
    roundWeight,
    updateItemQuantity,
} from '../utils/cashier-utils';
import {
    printReceiptByTransactionNumber,
    printThermalReceipt,
    salePayloadToReceiptData,
    sendDirectThermalPrint,
    shouldAutoPrintReceipt,
    type ReceiptData,
} from '../utils/receipt-printer';
import { CartItem, ProductType } from '@/types/cashier';

interface DebtorType {
    id: string;
    name: string;
    phone?: string;
    debts_sum_balance?: number;
}

interface ParkedCart {
    id: string;
    label: string;
    items: CartItem[];
    savedAt: string;
}

const PARKED_CARTS_STORAGE_KEY = 'pos_mini_parked_carts';
const MAX_PARKED_CARTS = 3;

const makeIdempotencyKey = (): string => {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID();
    }
    return `pos-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
};

const loadParkedCarts = (): ParkedCart[] => {
    try {
        const raw = localStorage.getItem(PARKED_CARTS_STORAGE_KEY);
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed.slice(0, MAX_PARKED_CARTS) : [];
    } catch {
        return [];
    }
};

interface CashierPageProps extends PageProps {
    products: ProductType[];
    debtors: DebtorType[];
}

const CashierSystem: React.FC = () => {
    const { t } = useTranslation();
    const { isRtl } = useRtl();
    const pageProps = usePage<Page<CashierPageProps>>().props as any;
    const products = (pageProps.products || []) as ProductType[];
    const flash = pageProps.flash;
    const storeInfo = pageProps.storeInfo;
    const isSupervisor = pageProps.auth?.user?.role === 'supervisor';
    const currency = t('common.currency');
    const kgLabel = t('weight.kgUnit', 'kg');

    const [cartItems, setCartItems] = useState<CartItem[]>([]);
    const [total, setTotal] = useState<number>(0);
    const [selectedDebtor, setSelectedDebtor] = useState<string | null>(null);
    const [checkoutModalVisible, setCheckoutModalVisible] = useState<boolean>(false);
    const [amountPaid, setAmountPaid] = useState<number | null>(null);
    const [change, setChange] = useState<number>(0);
    const [processingTransaction, setProcessingTransaction] = useState<boolean>(false);
    const [productLookupVisible, setProductLookupVisible] = useState<boolean>(false);
    const [selectedProduct, setSelectedProduct] = useState<string | null>(null);
    const [paymentType, setPaymentType] = useState<'cash' | 'partial' | 'debt'>('cash');
    const [weightModalProduct, setWeightModalProduct] = useState<ProductType | null>(null);
    const [weightSearch, setWeightSearch] = useState<string>('');
    const [checkoutError, setCheckoutError] = useState<string | null>(null);
    const [parkedCarts, setParkedCarts] = useState<ParkedCart[]>(loadParkedCarts);

    const barcodeScannerRef = useRef<BarcodeScannerRef>(null);
    const submittingRef = useRef(false);
    const idempotencyKeyRef = useRef<string>(makeIdempotencyKey());

    const weightedProducts = useMemo(
        () => products.filter((p) => p.unit_type === 'kg'),
        [products]
    );

    const visibleWeightedProducts = useMemo(() => {
        const q = weightSearch.trim().toLowerCase();
        if (!q) return weightedProducts;
        return weightedProducts.filter(
            (p) => p.name.toLowerCase().includes(q) || (p.barcode || '').toLowerCase().includes(q)
        );
    }, [weightedProducts, weightSearch]);

    const alreadyInCartKg = useMemo(() => {
        if (!weightModalProduct) return 0;
        const found = cartItems.find((i) => i.id === weightModalProduct.id);
        return found ? Number(found.quantity || 0) : 0;
    }, [cartItems, weightModalProduct]);

    useEffect(() => {
        if (flash?.success) {
            message.success(flash.success);
            const minAmount = storeInfo?.receiptMinAmount ?? 5000;
            const receiptOpts = {
                storeName: storeInfo?.name,
                storePhone: storeInfo?.phone,
                storeAddress: storeInfo?.address,
                paperWidth: storeInfo?.receiptPaperWidth || '80mm',
                isRtl: isRtl ? true : undefined,
            };
            const showSkippedToast = (txNum: string, onPrintNow: () => void) => {
                const key = `receipt-skip-${txNum}`;
                message.info({
                    key,
                    duration: 7,
                    content: (
                        <span className="inline-flex items-center gap-2">
                            <span>
                                {t('receipt.skippedUnderLimit', {
                                    limit: Number(minAmount).toLocaleString(),
                                    defaultValue: 'Receipt not auto-printed (under {{limit}} IQD).',
                                })}
                            </span>
                            <Button
                                size="small"
                                type="link"
                                style={{ padding: 0, height: 'auto' }}
                                onClick={() => {
                                    message.destroy(key);
                                    onPrintNow();
                                }}
                            >
                                {t('receipt.printNow', 'Print Receipt')}
                            </Button>
                        </span>
                    ),
                });
            };

            const printMode = storeInfo?.receiptPrintMode || 'direct';
            const dispatchPrint = (data: ReceiptData, txNum: string) => {
                if (printMode === 'browser') {
                    printThermalReceipt(data);
                    return;
                }
                sendDirectThermalPrint(data).then((res) => {
                    const key = `receipt-direct-${txNum}`;
                    if (res.ok) {
                        message.success({
                            key,
                            duration: 5,
                            content: (
                                <span className="inline-flex items-center gap-2">
                                    <span>{t('receipt.printedDirectly', 'Receipt printed.')}</span>
                                    <Button
                                        size="small"
                                        type="link"
                                        style={{ padding: 0, height: 'auto' }}
                                        onClick={() => {
                                            message.destroy(key);
                                            sendDirectThermalPrint(data);
                                        }}
                                    >
                                        {t('receipt.reprint', 'Reprint')}
                                    </Button>
                                </span>
                            ),
                        });
                    } else {
                        message.warning({
                            key,
                            duration: 9,
                            content: (
                                <span className="inline-flex items-center gap-2">
                                    <span>
                                        {t('receipt.directFailed', {
                                            defaultValue: 'Direct printer unavailable ({{err}}).',
                                            err: res.error || 'offline',
                                        })}
                                    </span>
                                    <Button
                                        size="small"
                                        type="link"
                                        style={{ padding: 0, height: 'auto' }}
                                        onClick={() => {
                                            message.destroy(key);
                                            printThermalReceipt({ ...data, preferPopup: true });
                                        }}
                                    >
                                        {t('receipt.printBrowser', 'Print in Browser')}
                                    </Button>
                                </span>
                            ),
                        });
                    }
                });
            };

            if (flash.receipt) {
                const receiptData = salePayloadToReceiptData(flash.receipt, receiptOpts);
                const txNum = flash.receipt.transaction_number || flash.transaction_number;
                if (shouldAutoPrintReceipt(Number(flash.receipt.total_amount || 0), minAmount)) {
                    dispatchPrint(receiptData, txNum);
                } else {
                    showSkippedToast(txNum, () => dispatchPrint(receiptData, txNum));
                }
            } else if (flash.transaction_number) {
                const txNum = flash.transaction_number;
                const fetchOpts = { ...receiptOpts, receiptMinAmount: minAmount };
                if (printMode === 'browser') {
                    printReceiptByTransactionNumber(txNum, {
                        ...fetchOpts,
                        onSkipped: () =>
                            showSkippedToast(txNum, () => {
                                printReceiptByTransactionNumber(txNum, { ...fetchOpts, force: true });
                            }),
                    });
                } else {
                    fetch(`/sales/receipt/${encodeURIComponent(txNum)}`, {
                        credentials: 'same-origin',
                        headers: { Accept: 'application/json' },
                    })
                        .then((r) => (r.ok ? r.json() : null))
                        .then((sale) => {
                            if (!sale) return;
                            const rd = salePayloadToReceiptData(sale, receiptOpts);
                            if (shouldAutoPrintReceipt(Number(sale.total_amount || 0), minAmount)) {
                                dispatchPrint(rd, txNum);
                            } else {
                                showSkippedToast(txNum, () => dispatchPrint(rd, txNum));
                            }
                        })
                        .catch(() => undefined);
                }
            }
            setCartItems([]);
            setTotal(0);
            setAmountPaid(null);
            setChange(0);
            setSelectedDebtor(null);
            setPaymentType('cash');
            setCheckoutError(null);
            idempotencyKeyRef.current = makeIdempotencyKey();
        }
        if (flash?.error) {
            setCheckoutError(flash.error);
            message.error({ content: flash.error, duration: 7 });
        }
        if (flash?.created_debtor?.id) {
            setSelectedDebtor(String(flash.created_debtor.id));
        }
    }, [flash]);

    useEffect(() => {
        setTotal(roundMoney(calculateTotal(cartItems)));
    }, [cartItems]);

    useEffect(() => {
        barcodeScannerRef.current?.focusInput();
    }, []);

    const openWeightPicker = (product: ProductType) => {
        if (Number(product.stock) <= 0) {
            message.warning(`${product.name} (${t('dashboard.products.outOfStock')})`);
            return;
        }
        setWeightModalProduct(product);
    };

    const handleConfirmWeight = (weightKg: number) => {
        if (!weightModalProduct) return;
        const nextTotal = roundWeight(alreadyInCartKg + weightKg);
        if (nextTotal > Number(weightModalProduct.stock) + 0.0001) {
            message.warning(`${weightModalProduct.name}: max ${formatQty(weightModalProduct.stock, 'kg', kgLabel)}`);
            return;
        }
        setCartItems((prev) => addWeightedProductToCart(weightModalProduct, weightKg, prev));
        message.success(`${weightModalProduct.name} · ${formatQty(weightKg, 'kg', kgLabel)}`);
        setWeightModalProduct(null);
        setTimeout(() => barcodeScannerRef.current?.focusInput(), 50);
    };

    const handleEditCartWeight = (item: CartItem) => {
        const product = products.find((p) => p.id === item.id);
        if (!product) return;
        setCartItems((prev) => removeItemFromCart(item.id, prev));
        setWeightModalProduct(product);
    };

    const handleBarcodeScan = (barcode: string) => {
        const product = products.find((p) => p.barcode === barcode);
        if (product) {
            if (product.unit_type === 'kg') {
                openWeightPicker(product);
                return;
            }
            const existing = cartItems.find((i) => i.id === product.id);
            const nextQty = (existing ? Number(existing.quantity || 0) : 0) + 1;
            if (Number(product.stock) <= 0) {
                message.warning(`${product.name} (${t('dashboard.products.outOfStock')})`);
                return;
            }
            if (nextQty > Number(product.stock)) {
                const msg = `${product.name}: only ${product.stock} remaining in stock.`;
                setCheckoutError(msg);
                message.warning(msg);
                return;
            }
            setCheckoutError(null);
            setCartItems((prev) => addProductToCart(product, prev));
            message.success(t('cashier.product.added', { name: product.name }));
        } else {
            message.error(t('cashier.product.notFound', { barcode }));
        }
    };

    const handleAddProductFromLookup = () => {
        if (selectedProduct) {
            const product = products.find((p) => p.id === selectedProduct);
            setProductLookupVisible(false);
            setSelectedProduct(null);
            if (product) {
                if (product.unit_type === 'kg') {
                    openWeightPicker(product);
                    return;
                }
                const existing = cartItems.find((i) => i.id === product.id);
                const nextQty = (existing ? Number(existing.quantity || 0) : 0) + 1;
                if (Number(product.stock) <= 0) {
                    message.warning(`${product.name} (${t('dashboard.products.outOfStock')})`);
                    return;
                }
                if (nextQty > Number(product.stock)) {
                    const msg = `${product.name}: only ${product.stock} remaining in stock.`;
                    setCheckoutError(msg);
                    message.warning(msg);
                    return;
                }
                setCheckoutError(null);
                setCartItems((prev) => addProductToCart(product, prev));
                message.success(t('cashier.product.added', { name: product.name }));
            }
        }
    };

    const handleUpdateQuantity = (itemId: string, quantity: number) => {
        const product = products.find((p) => p.id === itemId);
        if (product && quantity > Number(product.stock) + 0.0001) {
            message.warning(`${product.name}: max ${formatQty(product.stock, product.unit_type, kgLabel)}`);
            return;
        }
        setCartItems(updateItemQuantity(itemId, quantity, cartItems));
    };

    const handleRemoveItem = (itemId: string) => {
        setCartItems(removeItemFromCart(itemId, cartItems));
    };

    const handleClearCart = () => {
        setCartItems([]);
        setTotal(0);
        idempotencyKeyRef.current = makeIdempotencyKey();
    };

    const persistParkedCarts = (next: ParkedCart[]) => {
        setParkedCarts(next);
        try {
            localStorage.setItem(PARKED_CARTS_STORAGE_KEY, JSON.stringify(next));
        } catch {
            // ignore storage quota errors
        }
    };

    const handleHoldCart = () => {
        if (cartItems.length === 0) return;
        if (parkedCarts.length >= MAX_PARKED_CARTS) {
            message.warning(`Maximum ${MAX_PARKED_CARTS} parked carts reached. Resume or clear one first.`);
            return;
        }
        const entry: ParkedCart = {
            id: makeIdempotencyKey(),
            label: `#${parkedCarts.length + 1} (${roundMoney(total).toLocaleString()})`,
            items: cartItems,
            savedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        };
        persistParkedCarts([...parkedCarts, entry]);
        handleClearCart();
        message.info('Cart held. Tap it above to resume.');
        barcodeScannerRef.current?.focusInput();
    };

    const handleResumeParkedCart = (parked: ParkedCart) => {
        let nextParked = parkedCarts.filter((c) => c.id !== parked.id);
        if (cartItems.length > 0 && nextParked.length < MAX_PARKED_CARTS) {
            nextParked = [
                ...nextParked,
                {
                    id: makeIdempotencyKey(),
                    label: `#${nextParked.length + 1} (${roundMoney(total).toLocaleString()})`,
                    items: cartItems,
                    savedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                },
            ];
        }
        persistParkedCarts(nextParked);
        setCartItems(parked.items);
        idempotencyKeyRef.current = makeIdempotencyKey();
        barcodeScannerRef.current?.focusInput();
    };

    const handleDeleteParkedCart = (parkedId: string) => {
        persistParkedCarts(parkedCarts.filter((c) => c.id !== parkedId));
    };

    const handleCheckout = () => {
        if (cartItems.length === 0) {
            message.warning(t('cashier.transaction.emptyCartError'));
            return;
        }
        setPaymentType('cash');
        setAmountPaid(total);
        setChange(0);
        setCheckoutModalVisible(true);
    };

    const handleAmountPaidChange = (value: number | null) => {
        setAmountPaid(value);
        setChange(paymentType === 'cash' && value && value >= total ? roundMoney(value - total) : 0);
    };

    const submitTransaction = () => {
        if (submittingRef.current || processingTransaction) return;

        // Pre-flight stock validation so cashier gets an instant clear message before posting
        for (const item of cartItems) {
            const product = products.find((p) => p.id === item.id);
            if (product && Number(item.quantity) > Number(product.stock) + 0.0001) {
                const msg = `Insufficient stock for ${item.name} (${formatQty(product.stock, product.unit_type, kgLabel)} remaining, ${formatQty(item.quantity, item.unit_type, kgLabel)} in cart).`;
                setCheckoutError(msg);
                message.error({ content: msg, duration: 7 });
                setCheckoutModalVisible(false);
                return;
            }
        }

        if ((paymentType === 'debt' || paymentType === 'partial') && !selectedDebtor) {
            message.warning(t('cards.selectCustomerError', 'Select a customer for debt or partial sales.'));
            return;
        }

        if (paymentType === 'partial' && (!amountPaid || amountPaid <= 0 || amountPaid >= total)) {
            message.warning(t('cards.partialError', 'Enter a deposit between 0 and the total amount.'));
            return;
        }

        setCheckoutError(null);
        submittingRef.current = true;
        setProcessingTransaction(true);

        const itemsData = cartItems.map((item) => ({
            id: String(item.id),
            name: item.name,
            quantity: item.unit_type === 'kg' ? roundWeight(item.quantity) : Math.round(item.quantity),
            price: item.price,
            subtotal: roundMoney(item.quantity * item.price),
        }));

        router.post(
            route('sales.store'),
            {
                payment_method: paymentType === 'cash' ? 'cash' : 'debt',
                payment_type: paymentType,
                items: itemsData,
                total_amount: total,
                amount_paid: paymentType === 'debt' ? 0 : amountPaid || 0,
                change: paymentType === 'cash' ? change : 0,
                debtor_id: paymentType === 'cash' ? undefined : selectedDebtor || undefined,
                idempotency_key: idempotencyKeyRef.current,
            },
            {
                preserveScroll: true,
                onError: (errors) => {
                    const firstError = Object.values(errors).flat().join(' ') || 'Transaction could not be completed.';
                    setCheckoutError(firstError);
                    message.error({ content: firstError, duration: 7 });
                    idempotencyKeyRef.current = makeIdempotencyKey();
                },
                onFinish: () => {
                    submittingRef.current = false;
                    setProcessingTransaction(false);
                    setCheckoutModalVisible(false);
                },
            }
        );
    };

    const breadcrumbs = isSupervisor
        ? [
              { title: t('dashboard.title'), href: route('dashboard') },
              { title: t('cashier.title'), href: route('cashier') },
          ]
        : [{ title: t('cashier.title'), href: route('cashier') }];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={t('cashier.title')} />
            <div className="flex h-full min-w-0 flex-1 flex-col gap-4 p-4">
                {checkoutError && (
                    <Alert
                        type="error"
                        showIcon
                        closable
                        message={checkoutError}
                        onClose={() => setCheckoutError(null)}
                    />
                )}
                <Row gutter={[16, 16]}>
                    <Col xs={24} lg={16}>
                        <div className="flex flex-col gap-4">
                            <Card
                                title={t('cashier.currentTransaction')}
                                extra={
                                    <Space size={6} wrap>
                                        {parkedCarts.map((parked) => (
                                            <span key={parked.id} className="inline-flex items-center">
                                                <Button size="small" onClick={() => handleResumeParkedCart(parked)}>
                                                    {parked.label} · {parked.savedAt}
                                                </Button>
                                                <Button
                                                    size="small"
                                                    type="text"
                                                    icon={<X size={12} />}
                                                    aria-label="Discard parked cart"
                                                    onClick={() => handleDeleteParkedCart(parked.id)}
                                                />
                                            </span>
                                        ))}
                                        {cartItems.length > 0 && (
                                            <Button
                                                size="small"
                                                icon={<PauseCircle size={13} />}
                                                onClick={handleHoldCart}
                                                disabled={parkedCarts.length >= MAX_PARKED_CARTS}
                                            >
                                                Hold
                                            </Button>
                                        )}
                                    </Space>
                                }
                            >
                                <BarcodeScanner
                                    ref={barcodeScannerRef}
                                    onBarcodeScan={handleBarcodeScan}
                                    onProductLookup={() => setProductLookupVisible(true)}
                                />
                                <CartTable
                                    cartItems={cartItems}
                                    onUpdateQuantity={handleUpdateQuantity}
                                    onRemoveItem={handleRemoveItem}
                                    onEditWeight={handleEditCartWeight}
                                    total={total}
                                />
                            </Card>

                            {weightedProducts.length > 0 && (
                                <Card
                                    size="small"
                                    title={
                                        <span className="inline-flex items-center gap-2">
                                            <Scale size={16} />
                                            <span>{t('weight.quickScaleTitle', 'By Weight (kg)')}</span>
                                        </span>
                                    }
                                    extra={
                                        weightedProducts.length > 6 && (
                                            <Input
                                                size="small"
                                                allowClear
                                                prefix={<Search size={13} />}
                                                placeholder={t('weight.searchPlaceholder', 'Search produce / PLU')}
                                                value={weightSearch}
                                                onChange={(e) => setWeightSearch(e.target.value)}
                                                style={{ width: 190 }}
                                            />
                                        )
                                    }
                                >
                                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
                                        {visibleWeightedProducts.map((item) => {
                                            const outOfStock = Number(item.stock) <= 0;
                                            return (
                                                <button
                                                    key={item.id}
                                                    type="button"
                                                    disabled={outOfStock}
                                                    onClick={() => openWeightPicker(item)}
                                                    className={`rounded-lg border px-3 py-2.5 text-start transition ${
                                                        outOfStock
                                                            ? 'cursor-not-allowed border-gray-200 opacity-50 dark:border-slate-700'
                                                            : 'border-gray-200 bg-white hover:border-cyan-500 hover:bg-cyan-50/40 focus:outline-none focus:ring-2 focus:ring-cyan-500 dark:border-slate-700 dark:bg-slate-800/70 dark:hover:border-cyan-500 dark:hover:bg-cyan-950/30'
                                                    }`}
                                                >
                                                    <div className="flex items-start justify-between gap-1">
                                                        <span className="truncate text-sm font-semibold">{item.name}</span>
                                                        {item.barcode && (
                                                            <Tag color="cyan" style={{ margin: 0, fontSize: 10, lineHeight: '16px' }}>
                                                                #{item.barcode}
                                                            </Tag>
                                                        )}
                                                    </div>
                                                    <div className="mt-1 text-xs font-medium text-emerald-700 tabular-nums dark:text-emerald-400">
                                                        {Number(item.price).toLocaleString('en-US')} {currency}/{kgLabel}
                                                    </div>
                                                    <div className="text-[11px] text-gray-500 tabular-nums dark:text-slate-400">
                                                        {formatQty(item.stock, 'kg', kgLabel)}
                                                    </div>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </Card>
                            )}
                        </div>
                    </Col>

                    <Col xs={24} lg={8}>
                        <Card title={t('cashier.transactionSummary')} className="h-full">
                            <TransactionSummary
                                cartItems={cartItems}
                                total={total}
                                onCheckout={handleCheckout}
                                onClearCart={handleClearCart}
                            />
                        </Card>
                    </Col>
                </Row>
            </div>

            <WeightInputModal
                visible={!!weightModalProduct}
                product={weightModalProduct}
                alreadyInCartKg={alreadyInCartKg}
                onConfirm={handleConfirmWeight}
                onCancel={() => {
                    setWeightModalProduct(null);
                    setTimeout(() => barcodeScannerRef.current?.focusInput(), 50);
                }}
            />

            <CheckoutModal
                visible={checkoutModalVisible}
                total={total}
                amountPaid={amountPaid}
                change={change}
                paymentType={paymentType}
                selectedDebtor={selectedDebtor}
                onAmountPaidChange={handleAmountPaidChange}
                onPaymentTypeChange={(nextType) => {
                    setPaymentType(nextType);
                    if (nextType === 'cash') {
                        setAmountPaid(total);
                        setChange(0);
                    } else if (nextType === 'debt') {
                        setAmountPaid(0);
                        setChange(0);
                    } else {
                        setAmountPaid(null);
                        setChange(0);
                    }
                }}
                onDebtorChange={setSelectedDebtor}
                onComplete={submitTransaction}
                onCancel={() => setCheckoutModalVisible(false)}
                loading={processingTransaction}
            />

            <ProductLookupModal
                visible={productLookupVisible}
                products={products}
                selectedProduct={selectedProduct}
                onProductSelect={setSelectedProduct}
                onOk={handleAddProductFromLookup}
                onCancel={() => {
                    setProductLookupVisible(false);
                    setSelectedProduct(null);
                }}
            />
        </AppLayout>
    );
};

export default CashierSystem;
