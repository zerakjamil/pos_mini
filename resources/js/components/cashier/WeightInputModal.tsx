import React, { useEffect, useRef, useState } from 'react';
import { Button, Col, InputNumber, Modal, Row, Typography, type InputNumberRef } from 'antd';
import { Scale } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ProductType } from '@/types/cashier';
import { formatQty, roundMoney, roundWeight } from '@/utils/cashier-utils';

const { Text } = Typography;

interface WeightInputModalProps {
    visible: boolean;
    product: ProductType | null;
    alreadyInCartKg: number;
    onConfirm: (weightKg: number) => void;
    onCancel: () => void;
}

const PRESET_WEIGHTS = [0.25, 0.5, 0.75, 1, 1.5, 2, 3, 5];

const WeightInputModal: React.FC<WeightInputModalProps> = ({
    visible,
    product,
    alreadyInCartKg,
    onConfirm,
    onCancel,
}) => {
    const { t } = useTranslation();
    const currency = t('common.currency');
    const kgLabel = t('weight.kgUnit', 'kg');

    const [weight, setWeight] = useState<number>(1);
    const [amount, setAmount] = useState<number>(0);
    const weightInputRef = useRef<InputNumberRef>(null);

    const pricePerKg = Number(product?.price || 0);
    const totalStock = Number(product?.stock || 0);
    const maxKg = Math.max(0, roundWeight(totalStock - alreadyInCartKg));

    useEffect(() => {
        if (visible && product) {
            const initial = maxKg >= 1 ? 1 : maxKg;
            setWeight(initial);
            setAmount(roundMoney(initial * pricePerKg));
            setTimeout(() => {
                weightInputRef.current?.focus();
            }, 60);
        }
    }, [visible, product?.id, maxKg, pricePerKg]);

    const handleWeightChange = (val: number | null) => {
        const next = val === null ? 0 : Math.max(0, roundWeight(Number(val)));
        setWeight(next);
        setAmount(roundMoney(next * pricePerKg));
    };

    const handleAmountChange = (val: number | null) => {
        const nextAmt = val === null ? 0 : Math.max(0, Number(val));
        setAmount(nextAmt);
        if (pricePerKg > 0) {
            const computed = Math.min(maxKg, roundWeight(nextAmt / pricePerKg));
            setWeight(computed);
        }
    };

    const handlePreset = (kg: number) => {
        if (kg > maxKg + 0.0001) return;
        handleWeightChange(kg);
    };

    const calculatedSubtotal = roundMoney(weight * pricePerKg);
    const canSubmit = !!product && weight > 0 && weight <= maxKg + 0.0001;

    const handleOk = () => {
        if (!canSubmit) return;
        onConfirm(roundWeight(weight));
    };

    return (
        <Modal
            title={
                <span className="inline-flex items-center gap-2">
                    <Scale size={18} />
                    <span>{product?.name || t('weight.enterWeight', 'Enter Weight')}</span>
                </span>
            }
            open={visible}
            onCancel={onCancel}
            width={440}
            footer={[
                <Button key="cancel" onClick={onCancel}>
                    {t('common.cancel')}
                </Button>,
                <Button key="add" type="primary" disabled={!canSubmit} onClick={handleOk} className="tabular-nums">
                    {canSubmit
                        ? `${t('weight.addToCart', 'Add')} ${formatQty(weight, 'kg', kgLabel)} (${calculatedSubtotal.toLocaleString('en-US')} ${currency})`
                        : t('weight.addToCart', 'Add')}
                </Button>,
            ]}
        >
            {product && (
                <div className="space-y-4">
                    <div className="flex items-center justify-between rounded-md border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-900 tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-white">
                        <span>
                            {pricePerKg.toLocaleString('en-US')} {currency} / {kgLabel}
                        </span>
                        <span className="text-xs text-gray-600 dark:text-slate-300">
                            {t('weight.available', 'Available')}: <strong>{formatQty(maxKg, 'kg', kgLabel)}</strong>
                        </span>
                    </div>

                    <div>
                        <div className="mb-1.5 text-xs font-medium text-gray-600 dark:text-slate-300">
                            {t('weight.quickPick', 'Quick Weight')}
                        </div>
                        <Row gutter={[6, 6]}>
                            {PRESET_WEIGHTS.map((kg) => {
                                const disabled = kg > maxKg + 0.0001;
                                const active = Math.abs(weight - kg) < 0.0001;
                                return (
                                    <Col span={6} key={kg}>
                                        <Button
                                            block
                                            type={active ? 'primary' : 'default'}
                                            disabled={disabled}
                                            onClick={() => handlePreset(kg)}
                                            className="tabular-nums"
                                        >
                                            {formatQty(kg, 'kg', kgLabel)}
                                        </Button>
                                    </Col>
                                );
                            })}
                        </Row>
                    </div>

                    <Row gutter={12}>
                        <Col span={12}>
                            <label className="mb-1 block text-xs font-medium text-gray-700 dark:text-slate-200">
                                {t('weight.enterWeightKg', 'Weight (kg)')}
                            </label>
                            <InputNumber
                                ref={weightInputRef}
                                style={{ width: '100%' }}
                                size="large"
                                min={0.001}
                                max={maxKg > 0 ? maxKg : undefined}
                                step={0.1}
                                value={weight}
                                onChange={handleWeightChange}
                                onPressEnter={handleOk}
                                addonAfter={kgLabel}
                            />
                        </Col>
                        <Col span={12}>
                            <label className="mb-1 block text-xs font-medium text-gray-700 dark:text-slate-200">
                                {t('weight.orByAmount', 'Or by Amount')} ({currency})
                            </label>
                            <InputNumber
                                style={{ width: '100%' }}
                                size="large"
                                min={0}
                                step={250}
                                value={amount}
                                onChange={handleAmountChange}
                                onPressEnter={handleOk}
                                disabled={pricePerKg <= 0}
                                addonAfter={currency}
                            />
                        </Col>
                    </Row>

                    <div className="flex items-center justify-between rounded-md border border-emerald-300 bg-emerald-50 px-3 py-2 text-emerald-900 tabular-nums dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200">
                        <Text className="!text-inherit text-sm">
                            {formatQty(weight, 'kg', kgLabel)} × {pricePerKg.toLocaleString('en-US')}
                        </Text>
                        <span className="text-lg font-bold">
                            {calculatedSubtotal.toLocaleString('en-US')} {currency}
                        </span>
                    </div>

                    {weight > maxKg + 0.0001 && (
                        <div className="text-xs text-red-600 dark:text-red-400">
                            {t('weight.exceedsStock', 'Weight exceeds available stock.')}
                        </div>
                    )}
                </div>
            )}
        </Modal>
    );
};

export default WeightInputModal;
