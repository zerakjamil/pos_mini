export interface ProductType {
  id: string;
  key: string;
  name: string;
  unit_type?: 'piece' | 'kg';
  price: number;
  category: string;
  stock: number;
  barcode: string;
}

export interface CartItem {
  id: string;
  name: string;
  unit_type?: 'piece' | 'kg';
  price: number;
  quantity: number;
  stock?: number;
  subtotal: number;
}

export interface BarcodeScannerRef {
  focusInput: () => void;
}

export interface Transaction {
  id: number;
  transaction_number: string;
  total_amount: number;
  amount_paid: number;
  change_amount: number;
  payment_method: string;
  cashier_name: string;
  created_at: string;
  updated_at: string;
  items: TransactionItem[];
}

export interface TransactionItem {
  id: number;
  transaction_id: number;
  product_id: string;
  product_name: string;
  unit_type?: 'piece' | 'kg';
  quantity: number;
  unit_price: number;
  subtotal: number;
}

export interface BreadCrumb {
    title: string;
    href: string;
}
