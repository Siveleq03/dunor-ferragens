export interface Product {
  id: string;
  code: string; // SKU code eg. '000001'
  name: string;
  category: string;
  unit: string; // e.g. 'Peça', 'Kg', 'Rolo', 'Metro'
  stock: number;
  minStock: number;
  purchasePrice: number;
  sellingPrice: number;
  supplierName?: string;
}

export interface CustomerInstallment {
  id: string;
  productName: string;
  productId?: string;
  totalQty: number; // total quantity of products the customer is acquiring in installments (e.g., 15 chapas)
  paidQty: number; // quantity already paid or completed (e.g., 14 chapas)
  amountRemainingForNext: number; // remaining value to complete the payment for the next item (e.g., 50 MT)
  totalCost: number; // total cost of the acquisition
  paymentsHistory?: Array<{
    date: string;
    amountPaid: number;
    description: string;
    operator: string;
  }>;
  deliveredQty?: number; // quantity physically delivered/withdrawn so far (e.g., 10 chapas)
  deliveryHistory?: Array<{
    date: string;
    qty: number;
    operator: string;
  }>;
}

export interface Customer {
  id: string;
  name: string;
  phone?: string;
  email?: string;
  address?: string;
  creditLimit: number;
  balanceHistory: Array<{
    date: string;
    type: 'CREDITO' | 'PAGAMENTO';
    amount: number;
    description: string;
  }>;
  installments?: CustomerInstallment[];
}

export interface SaleItem {
  id: string; // Product.id
  productName: string;
  quantity: number;
  price: number;
  total: number;
}

export interface Sale {
  id: string;
  saleNumber: string; // standard number format
  date: string;
  items: SaleItem[];
  total: number;
  paymentMethod: string; // 'Dinheiro' | 'Cartão' | 'M-Pesa' | 'e-Mola' | 'mKesh' | 'Fiado'
  customerName?: string;
  customerId?: string;
  operator: string;
  mobileFee?: number;
  observation?: string;
  receivedAmount?: number;
  change?: number;
}

export interface Movement {
  timestamp: string;
  type: 'Sangria' | 'Suprimento';
  amount: number;
  reason: string;
}

export interface CashSession {
  id: string;
  sessionNumber: number;
  openedAt: string;
  closedAt: string | null;
  openingBalance: number;
  expectedBalance: number;
  totalSales: number;
  totalSangrias: number;
  totalSuprimentos: number;
  movements: Movement[];
  status: 'Aberto' | 'Fechado';
  salesByMethod: {
    [key: string]: number;
  };
}

export interface QuotationItem {
  id: string;
  productName: string;
  quantity: number;
  price: number;
  total: number;
}

export interface Quotation {
  id: string;
  date: string;
  customerName: string;
  items: QuotationItem[];
  total: number;
  observation?: string;
  status?: 'Pendente' | 'VENDA CONCLUÍDA';
}

export interface PurchaseBudget {
  id: string;
  date: string;
  supplierName: string;
  items: Array<{
    id: string;
    productName: string;
    quantity: number;
    estimatedPrice: number;
    total: number;
  }>;
  total: number;
  availableCash: number;
  travelPersonal?: number;
  travelLoaders?: number;
  travelTransport?: number;
}

export interface Supplier {
  id: string;
  nome: string;
  nuit: string;
  contacto: string;
  local: string;
  produtos: string;
  horario: string;
  email?: string;
  funcionarios?: Array<{ nome: string; contacto: string; cargo: string }>;
}

export interface Loan {
  id: string;
  lender: string; // who lent the money or material
  lenderRole?: 'Administrador' | 'Operador' | 'Cliente' | 'Fornecedor' | 'Outro';
  borrower?: string; // who received the loan
  borrowerRole?: 'Administrador' | 'Operador' | 'Cliente' | 'Fornecedor' | 'Outro';
  type: 'Material' | 'Valor';
  amount: number; // in meticais or unit amount
  description: string;
  status: 'Ativo' | 'Pago';
  date: string;
}

export interface DailySummary {
  date: string;
  sessionNumber?: number;
  openingBalance?: number;
  expectedBalance?: number;
  totalSales: number;
  totalSangrias?: number;
  totalSuprimentos?: number;
  countedBalance?: number;
  variance?: number;
  totalCash: number;
  totalOther: number;
  totalMPesa: number;
  totalEMola: number;
  totalMKesh: number;
}

export interface User {
  id: string;
  username: string;
  name: string;
  cargo: 'admin' | 'operador';
  password?: string;
}

export interface ActivityLog {
  id: string;
  timestamp: string;
  type: string; // 'VENDA' | 'AJUSTE' | 'CAIXA' | 'PRODUTO' etc.
  description: string;
}

export interface Expense {
  id: string;
  date: string;
  amount: number;
  description: string;
  category: string; // 'Administrativo' | 'Impostos' | 'Serviços' | 'Misto'
}

export interface InternalUse {
  id: string;
  date: string;
  amount?: number; // optional alias
  quantity?: number;
  productName?: string;
  operator?: string;
  type: string; // e.g. MANUTENCAO, ALUGUEL, Material, Dinheiro
  description?: string;
  category?: string;
  value: number; // required real value
}

