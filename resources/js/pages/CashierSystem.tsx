import React, { useEffect, useRef, useState } from 'react';
import { Head, router, usePage } from '@inertiajs/react';
import { Page, PageProps } from '@inertiajs/core';
import { Button, Card, Col, message, Row } from 'antd';
import { useRtl } from '@/contexts/RtlContext';
import AppLayout from '@/layouts/app-layout';
import { useTranslation } from 'react-i18next';

import BarcodeScanner, { BarcodeScannerRef } from '../components/cashier/BarcodeScanner';
import CartTable from '../components/cashier/CartTable';
import CheckoutModal from '../components/cashier/CheckoutModal';
import ProductLookupModal from '../components/cashier/ProductLookupModal';
import TransactionSummary from '../components/cashier/TransactionSummary';
import { addProductToCart, calculateTotal, removeItemFromCart, updateItemQuantity } from '../utils/cashier-utils';
import { printReceiptByTransactionNumber } from '../utils/receipt-printer';
import { CartItem, ProductType } from '@/types/cashier';

interface DebtorType {
    id: string;
    name: string;
    phone?: string;
    debts_sum_balance?: number;
}

interface CashierPageProps extends PageProps {
    products: ProductType[];
    debtors: DebtorType[];
}

const CashierSystem: React.FC = () => {
    const { t } = useTranslation();
    const { isRtl } = useRtl();
    const pageProps = usePage<Page<CashierPageProps>>().props as any;
    const products = (pageProps.products || []) as ProductType[];
    const debtors = (pageProps.debtors || []) as DebtorType[];
    const flash = pageProps.flash;
    const storeInfo = pageProps.storeInfo;
    const isSupervisor = pageProps.auth?.user?.role === 'supervisor';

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

    const barcodeScannerRef = useRef<BarcodeScannerRef>(null);

    useEffect(() => {
        if (flash?.success) {
            message.success(flash.success);
            if (flash.transaction_number) {
                const txNum = flash.transaction_number;
                const receiptOpts = {
                    storeName: storeInfo?.name,
                    storePhone: storeInfo?.phone,
                    storeAddress: storeInfo?.address,
                    paperWidth: storeInfo?.receiptPaperWidth || '80mm',
                    receiptMinAmount: storeInfo?.receiptMinAmount ?? 5000,
                    isRtl,
                };
                printReceiptByTransactionNumber(txNum, {
                    ...receiptOpts,
                    onSkipped: () => {
                        const key = `receipt-skip-${txNum}`;
                        message.info({
                            key,
                            duration: 7,
                            content: (
                                <span className="inline-flex items-center gap-2">
                                    <span>
                                        {t('receipt.skippedUnderLimit', {
                                            limit: Number(storeInfo?.receiptMinAmount ?? 5000).toLocaleString(),
                                            defaultValue: 'Receipt not auto-printed (under {{limit}} IQD).',
                                        })}
                                    </span>
                                    <Button
                                        size="small"
                                        type="link"
                                        style={{ padding: 0, height: 'auto' }}
                                        onClick={() => {
                                            message.destroy(key);
                                            printReceiptByTransactionNumber(txNum, { ...receiptOpts, force: true });
                                        }}
                                    >
                                        {t('receipt.printNow', 'Print Receipt')}
                                    </Button>
                                </span>
                            ),
                        });
                    },
                });
            }
            setCartItems([]);
            setTotal(0);
            setAmountPaid(null);
            setChange(0);
            setSelectedDebtor(null);
            setPaymentType('cash');
        }
        if (flash?.error) {
            message.error(flash.error);
        }
        if (flash?.created_debtor?.id) {
            setSelectedDebtor(String(flash.created_debtor.id));
        }
    }, [flash]);

    useEffect(() => {
        setTotal(calculateTotal(cartItems));
    }, [cartItems]);

    useEffect(() => {
        barcodeScannerRef.current?.focusInput();
    }, []);

    const handleBarcodeScan = (barcode: string) => {
        const product = products.find((p) => p.barcode === barcode);
        if (product) {
            if (product.stock > 0) {
                setCartItems((prev) => addProductToCart(product, prev));
                message.success(t('cashier.product.added', { name: product.name }));
            } else {
                message.warning(`${product.name} (${t('dashboard.products.outOfStock')})`);
            }
        } else {
            message.error(t('cashier.product.notFound', { barcode }));
        }
    };

    const handleAddProductFromLookup = () => {
        if (selectedProduct) {
            const product = products.find((p) => p.id === selectedProduct);
            if (product) {
                if (product.stock > 0) {
                    setCartItems((prev) => addProductToCart(product, prev));
                    message.success(t('cashier.product.added', { name: product.name }));
                } else {
                    message.warning(`${product.name} (${t('dashboard.products.outOfStock')})`);
                }
            }
            setProductLookupVisible(false);
            setSelectedProduct(null);
        }
    };

    const handleUpdateQuantity = (itemId: string, quantity: number) => {
        const product = products.find((p) => p.id === itemId);
        if (product && quantity > product.stock) {
            message.warning(`${product.name}: max ${product.stock}`);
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
        setChange(paymentType === 'cash' && value && value >= total ? value - total : 0);
    };

    const submitTransaction = () => {
        if (processingTransaction) return;

        if ((paymentType === 'debt' || paymentType === 'partial') && !selectedDebtor) {
            message.warning(t('cards.selectCustomerError', 'Select a customer for debt or partial sales.'));
            return;
        }

        if (paymentType === 'partial' && (!amountPaid || amountPaid <= 0 || amountPaid >= total)) {
            message.warning(t('cards.partialError', 'Enter a deposit between 0 and the total amount.'));
            return;
        }

        setProcessingTransaction(true);

        const itemsData = cartItems.map((item) => ({
            id: String(item.id),
            name: item.name,
            quantity: item.quantity,
            price: item.price,
            subtotal: item.quantity * item.price,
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
            },
            {
                preserveScroll: true,
                onFinish: () => {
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
            <div className="flex h-full flex-1 flex-col gap-4 p-4">
                <Row gutter={[16, 16]}>
                    <Col xs={24} lg={16}>
                        <Card title={t('cashier.currentTransaction')} className="h-full">
                            <BarcodeScanner
                                ref={barcodeScannerRef}
                                onBarcodeScan={handleBarcodeScan}
                                onProductLookup={() => setProductLookupVisible(true)}
                            />
                            <CartTable
                                cartItems={cartItems}
                                onUpdateQuantity={handleUpdateQuantity}
                                onRemoveItem={handleRemoveItem}
                                total={total}
                            />
                        </Card>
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
