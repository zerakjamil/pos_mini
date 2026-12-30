import React from 'react';
import { Table, Button, InputNumber, Space, Tag, Typography } from 'antd';
import { DeleteOutlined } from '@ant-design/icons';
import { Scale } from 'lucide-react';
import { CartItem } from '../../types/cashier';
import { useTranslation } from 'react-i18next';

const { Text } = Typography;

interface CartTableProps {
  cartItems: CartItem[];
  onUpdateQuantity: (itemId: string, quantity: number) => void;
  onRemoveItem: (itemId: string) => void;
  onEditWeight?: (item: CartItem) => void;
  total: number;
}

const CartTable: React.FC<CartTableProps> = ({
  cartItems,
  onUpdateQuantity,
  onRemoveItem,
  onEditWeight,
  total,
}) => {
  const { t } = useTranslation();
  const currency = t('common.currency');
  const kgLabel = t('weight.kgUnit', 'kg');

  const columns = [
    {
      title: t('cashier.cart.product'),
      dataIndex: 'name',
      key: 'name',
      render: (name: string, record: CartItem) => (
        <Space size={6}>
          <span className="font-medium">{name}</span>
          {record.unit_type === 'kg' && (
            <Tag color="cyan" style={{ margin: 0 }}>
              {kgLabel}
            </Tag>
          )}
        </Space>
      ),
    },
    {
      title: t('cashier.cart.price'),
      dataIndex: 'price',
      key: 'price',
      render: (price: number, record: CartItem) => (
        <span className="tabular-nums">
          {Number(price).toLocaleString('en-US')} {currency}
          {record.unit_type === 'kg' ? `/${kgLabel}` : ''}
        </span>
      ),
    },
    {
      title: t('cashier.cart.quantity'),
      dataIndex: 'quantity',
      key: 'quantity',
      render: (_: any, record: CartItem) => {
        const isWeighted = record.unit_type === 'kg';
        return (
          <Space size={4}>
            <InputNumber
              min={isWeighted ? 0.05 : 1}
              max={record.stock > 0 ? record.stock : undefined}
              step={isWeighted ? 0.25 : 1}
              value={record.quantity}
              onChange={(value) => onUpdateQuantity(record.id, value ? Number(value) : isWeighted ? 0.25 : 1)}
              addonAfter={isWeighted ? kgLabel : undefined}
              style={{ width: isWeighted ? 105 : 68 }}
              className="tabular-nums"
            />
            {isWeighted && onEditWeight && (
              <Button
                size="small"
                type="text"
                icon={<Scale size={14} />}
                onClick={() => onEditWeight(record)}
                aria-label={t('weight.enterWeight', 'Enter Weight')}
              />
            )}
          </Space>
        );
      },
    },
    {
      title: t('cashier.cart.subtotal'),
      dataIndex: 'subtotal',
      key: 'subtotal',
      render: (subtotal: number) => (
        <span className="font-medium tabular-nums">
          {Number(subtotal).toLocaleString('en-US')} {currency}
        </span>
      ),
    },
    {
      title: t('cashier.cart.action'),
      key: 'action',
      render: (_: any, record: CartItem) => (
        <Button
          type="text"
          danger
          icon={<DeleteOutlined />}
          onClick={() => onRemoveItem(record.id)}
          aria-label={t('cashier.cart.remove')}
        />
      ),
    },
  ];

  return (
    <Table
      columns={columns}
      dataSource={cartItems}
      pagination={false}
      rowKey="id"
      scroll={{ x: 'max-content' }}
      summary={() => (
        <Table.Summary fixed>
          <Table.Summary.Row>
            <Table.Summary.Cell index={0} colSpan={3}>
              <Text strong>{t('cashier.cart.total')}</Text>
            </Table.Summary.Cell>
            <Table.Summary.Cell index={1}>
              <Text strong className="tabular-nums">
                {Number(total).toLocaleString('en-US')} {currency}
              </Text>
            </Table.Summary.Cell>
            <Table.Summary.Cell index={2} />
          </Table.Summary.Row>
        </Table.Summary>
      )}
      locale={{
        emptyText: t('cashier.cart.empty'),
      }}
    />
  );
};

export default CartTable;
