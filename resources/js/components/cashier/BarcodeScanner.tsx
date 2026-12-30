import React, { useRef, useEffect, useState, forwardRef, useImperativeHandle, useCallback } from 'react';
import { Input, Button, Space, type InputRef } from 'antd';
import { BarcodeOutlined, SearchOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';

interface BarcodeScannerProps {
  onBarcodeScan: (barcode: string) => void;
  onProductLookup: () => void;
}

export interface BarcodeScannerRef {
  focusInput: () => void;
}

const BarcodeScanner = forwardRef<BarcodeScannerRef, BarcodeScannerProps>(
  ({ onBarcodeScan, onProductLookup }, ref) => {
    const { t } = useTranslation();
    const [barcode, setBarcode] = useState<string>('');
    const inputRef = useRef<InputRef>(null);
    const bufferRef = useRef<string>('');
    const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const lastScanRef = useRef<{ code: string; time: number }>({ code: '', time: 0 });
    const onBarcodeScanRef = useRef(onBarcodeScan);

    useEffect(() => {
      onBarcodeScanRef.current = onBarcodeScan;
    }, [onBarcodeScan]);

    const focusInput = useCallback(() => {
      inputRef.current?.focus();
    }, []);

    useImperativeHandle(ref, () => ({ focusInput }), [focusInput]);

    useEffect(() => {
      focusInput();
    }, [focusInput]);

    const processBarcode = useCallback((raw: string) => {
      const code = raw.trim();
      if (!code) return;

      const now = Date.now();
      if (code === lastScanRef.current.code && now - lastScanRef.current.time < 120) {
        return;
      }

      lastScanRef.current = { code, time: now };
      onBarcodeScanRef.current(code);
    }, []);

    // Global capture for fast USB HID scanners when the barcode input is NOT focused
    useEffect(() => {
      const resetBuffer = () => {
        bufferRef.current = '';
        if (timerRef.current) {
          clearTimeout(timerRef.current);
          timerRef.current = null;
        }
      };

      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.ctrlKey || e.metaKey || e.altKey) return;

        const target = document.activeElement as HTMLElement | null;
        const isBarcodeInput = target === inputRef.current?.input;
        if (isBarcodeInput) return;

        if (
          target instanceof HTMLInputElement ||
          target instanceof HTMLTextAreaElement ||
          target instanceof HTMLSelectElement ||
          target?.isContentEditable
        ) {
          return;
        }

        if (e.key === 'Enter' || e.key === 'Tab') {
          if (bufferRef.current.length >= 2) {
            e.preventDefault();
            processBarcode(bufferRef.current);
          }
          resetBuffer();
          return;
        }

        if (e.key.length === 1 && /^[a-zA-Z0-9\-_./]$/.test(e.key)) {
          if (timerRef.current) clearTimeout(timerRef.current);
          bufferRef.current += e.key;
          timerRef.current = setTimeout(resetBuffer, 150);
        }
      };

      window.addEventListener('keydown', handleKeyDown);
      return () => {
        window.removeEventListener('keydown', handleKeyDown);
        resetBuffer();
      };
    }, [processBarcode]);

    const handleSubmit = () => {
      const code = barcode.trim();
      if (!code) return;
      processBarcode(code);
      setBarcode('');
      focusInput();
    };

    return (
      <div style={{ marginBottom: 16 }}>
        <Space style={{ width: '100%' }}>
          <Input
            ref={inputRef}
            placeholder={t('cashier.barcode.placeholder')}
            value={barcode}
            onChange={(e) => setBarcode(e.target.value)}
            onPressEnter={(e) => {
              e.preventDefault();
              handleSubmit();
            }}
            prefix={<BarcodeOutlined />}
            style={{ width: 300 }}
            autoFocus
          />
          <Button
            onClick={onProductLookup}
            icon={<SearchOutlined />}
            aria-label={t('cashier.barcode.productLookup')}
          >
            {t('cashier.barcode.productLookup')}
          </Button>
        </Space>
      </div>
    );
  }
);

export default BarcodeScanner;
