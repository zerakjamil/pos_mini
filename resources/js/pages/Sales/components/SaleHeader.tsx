import React from 'react';
import { Button, Space, Tag, Typography } from 'antd';
import { ArrowLeft, Ban, Printer } from 'lucide-react';
import { Link } from '@inertiajs/react';
import { useTranslation } from 'react-i18next';

const { Title } = Typography;

interface SaleHeaderProps {
  transactionNumber: string;
  onPrint: () => void;
  isVoided?: boolean;
  onVoid?: () => void;
}

const SaleHeader: React.FC<SaleHeaderProps> = ({ transactionNumber, onPrint, isVoided, onVoid }) => {
  const { t } = useTranslation('sale/show');

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 py-4">
      <Space wrap>
        <Link href={route('sales.index')}>
          <Button icon={<ArrowLeft className="h-4 w-4" />}>
            {t('sales.actions.backToSales')}
          </Button>
        </Link>
        <Title level={4} style={{ margin: 0 }}>
          {t('sales.sale')} #{transactionNumber}
        </Title>
        {isVoided && <Tag color="red">Voided</Tag>}
      </Space>
      <Space wrap>
        {onVoid && (
          <Button danger icon={<Ban className="h-4 w-4" />} onClick={onVoid}>
            Void Sale
          </Button>
        )}
        <Button
          type="primary"
          icon={<Printer className="h-4 w-4" />}
          onClick={onPrint}
        >
          {t('sales.actions.printReceipt')}
        </Button>
      </Space>
    </div>
  );
};

export default SaleHeader;
