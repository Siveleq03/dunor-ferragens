import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  ShoppingCart, ShieldCheck, Search, Trash2, Plus, Minus, 
  ArrowDownLeft, ArrowUpRight, DollarSign, RefreshCw, Printer, FileText, Download,
  Layers, Package, Check, AlertTriangle, Send, UserCheck
} from 'lucide-react';
import { Product, Customer, Sale, SaleItem, CashSession, Quotation } from '../types';

export const TARIFAS_MOVEIS: Record<string, Array<{min: number; max: number; taxa: number}>> = {
  'M-Pesa': [
    {min:0,    max:100,   taxa:4},
    {min:101,  max:1000,  taxa:10},
    {min:1001, max:2000,  taxa:20},
    {min:2001, max:5000,  taxa:40},
    {min:5001, max:10000, taxa:80},
    {min:10001,max:15000, taxa:100},
    {min:15001,max:20000, taxa:120},
    {min:20001,max:25000, taxa:150},
    {min:25001,max:50000, taxa:300},
    {min:50001,max:75000, taxa:450},
  ],
  'e-Mola': [
    {min:0,    max:100,   taxa:3},
    {min:101,  max:1000,  taxa:8},
    {min:1001, max:2000,  taxa:16},
    {min:2001, max:5000,  taxa:34},
    {min:5001, max:10000, taxa:68},
    {min:10001,max:15000, taxa:100},
    {min:15001,max:20000, taxa:120},
    {min:20001,max:25000, taxa:150},
    {min:25001,max:50000, taxa:300},
    {min:50001,max:75000, taxa:450},
  ],
  'mKesh': [
    {min:0,    max:100,   taxa:5},
    {min:101,  max:1000,  taxa:9},
    {min:1001, max:2000,  taxa:18},
    {min:2001, max:5000,  taxa:32},
    {min:5001, max:10000, taxa:64},
    {min:10001,max:15000, taxa:100},
    {min:15001,max:20000, taxa:120},
    {min:20001,max:25000, taxa:150},
    {min:25001,max:50000, taxa:300},
    {min:50001,max:75000, taxa:450},
  ]
};

export function getMobileFee(method: string, amount: number): number {
  const tiers = TARIFAS_MOVEIS[method];
  if (!tiers) return 0;
  const tier = tiers.find(t => amount >= t.min && amount <= t.max);
  return tier ? tier.taxa : 0;
}

interface ModuloCaixaProps {
  products: Product[];
  customers: Customer[];
  sales: Sale[];
  quotations: Quotation[];
  currentSession: CashSession | null;
  usuarioLogado: any;
  categories: string[];
  onAbrirCaixa: (openingBalance: number, openingDate?: string) => void;
  onFecharCaixa: (countedCash: number, variance: number) => void;
  onAddMovement: (type: 'Sangria' | 'Suprimento', amount: number, reason: string) => void;
  onFinalizeSale: (sale: Sale, linkedQuoteId?: string | null) => void;
  onSaveQuotation: (custName: string, items: Array<any>, obs?: string) => void;
  onUpdateQuotationStatus: (id: string, status: 'Pendente' | 'VENDA CONCLUÍDA') => void;
  onDeleteQuotation: (id: string) => void;
  generateReceiptPDF: (sale: Sale) => void;
  generateDailyClosingPDF: (session: CashSession, counted: number, variance: number) => void;
  exportQuotationPDF: (quotation: Quotation) => void;
}

export function ModuloCaixa({
  products,
  customers,
  sales,
  quotations,
  currentSession,
  usuarioLogado,
  categories,
  onAbrirCaixa,
  onFecharCaixa,
  onAddMovement,
  onFinalizeSale,
  onSaveQuotation,
  onUpdateQuotationStatus,
  onDeleteQuotation,
  generateReceiptPDF,
  generateDailyClosingPDF,
  exportQuotationPDF
}: ModuloCaixaProps) {
  const [caixaSubTab, setCaixaSubTab] = useState<'pdv' | 'turno' | 'cotacoes' | 'historico_vendas'>('pdv');
  
  // Flying particles state for shop cart addition animation
  const [flyingParticles, setFlyingParticles] = useState<Array<{ id: string; startX: number; startY: number; targetX: number; targetY: number; name: string }>>([]);
  const [triggerCartBounce, setTriggerCartBounce] = useState(false);

  const handleParticleAnimationComplete = (id: string) => {
    setFlyingParticles(prev => prev.filter(p => p.id !== id));
  };

  const handleProductSelect = (product: Product, e: React.MouseEvent<HTMLDivElement>) => {
    if (product.stock <= 0) {
      alert(`Produto "${product.name}" sem estoque disponível no Silo!`);
      return;
    }

    const existingIndex = cart.findIndex(item => item.id === product.id);
    if (existingIndex >= 0) {
      const currentQty = cart[existingIndex].quantity;
      if (currentQty + 1 > product.stock) {
        alert(`Estoque máximo atingido (${product.stock} un disponíveis).`);
        return;
      }
    }

    // Capture exact position of client click
    const rect = e.currentTarget.getBoundingClientRect();
    const startX = e.clientX || (rect.left + rect.width / 2);
    const startY = e.clientY || (rect.top + rect.height / 2);

    let targetX = window.innerWidth - 150;
    let targetY = 120;

    const targetElem = document.getElementById('cart-target');
    if (targetElem) {
      const targetRect = targetElem.getBoundingClientRect();
      targetX = targetRect.left + (targetRect.width / 2);
      targetY = targetRect.top + (targetRect.height / 2);
    }

    const newId = 'particle_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6);
    setFlyingParticles(prev => [...prev, { id: newId, startX, startY, targetX, targetY, name: product.name }]);

    // Trigger state changes
    addToCart(product);

    // Dynamic cart header bounce when flying icon arrives
    setTimeout(() => {
      setTriggerCartBounce(true);
      setTimeout(() => setTriggerCartBounce(false), 550);
    }, 550);
  };

  // POS Search / Filters
  const [searchTermProd, setSearchTermProd] = useState('');
  const [selectedCatProd, setSelectedCatProd] = useState('');

  // POS Shopping Cart states
  const [cart, setCart] = useState<SaleItem[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [posCustomerSearchQuery, setPosCustomerSearchQuery] = useState('');
  const [showPosCustSuggestions, setShowPosCustSuggestions] = useState(false);
  const [showQuoteCustSuggestions, setShowQuoteCustSuggestions] = useState(false);

  useEffect(() => {
    if (selectedCustomer) {
      setPosCustomerSearchQuery(selectedCustomer.name);
    } else {
      setPosCustomerSearchQuery('');
    }
  }, [selectedCustomer]);

  const [paymentMethod, setPaymentMethod] = useState<string>('Dinheiro');
  const [receivedAmount, setReceivedAmount] = useState<string>('');
  const [discountInput, setDiscountInput] = useState<number>(0);
  const [discountType, setDiscountType] = useState<'VALUE' | 'PERCENT'>('VALUE');
  const [linkedQuotationId, setLinkedQuotationId] = useState<string | null>(null);
  const [showImportQuoteModal, setShowImportQuoteModal] = useState(false);
  const [saleObservation, setSaleObservation] = useState('');
  const [successSale, setSuccessSale] = useState<Sale | null>(null);

  const TARIFAS_MOVEIS = {
    'M-Pesa': [
      {min:0,    max:100,   taxa:4},
      {min:101,  max:1000,  taxa:10},
      {min:1001, max:2000,  taxa:20},
      {min:2001, max:5000,  taxa:40},
      {min:5001, max:10000, taxa:80},
      {min:10001,max:15000, taxa:100},
      {min:15001,max:20000, taxa:120},
      {min:20001,max:25000, taxa:150},
      {min:25001,max:50000, taxa:300},
      {min:50001,max:75000, taxa:450},
    ],
    'e-Mola': [
      {min:0,    max:100,   taxa:3},
      {min:101,  max:1000,  taxa:8},
      {min:1001, max:2000,  taxa:16},
      {min:2001, max:5000,  taxa:34},
      {min:5001, max:10000, taxa:68},
      {min:10001,max:15000, taxa:100},
      {min:15001,max:20000, taxa:120},
      {min:20001,max:25000, taxa:150},
      {min:25001,max:50000, taxa:300},
      {min:50001,max:75000, taxa:450},
    ],
    'mKesh': [
      {min:0,    max:100,   taxa:5},
      {min:101,  max:1000,  taxa:9},
      {min:1001, max:2000,  taxa:18},
      {min:2001, max:5000,  taxa:32},
      {min:5001, max:10000, taxa:64},
      {min:10001,max:15000, taxa:100},
      {min:15001,max:20000, taxa:120},
      {min:20001,max:25000, taxa:150},
      {min:25001,max:50000, taxa:300},
      {min:50001,max:75000, taxa:450},
    ]
  };

  const getMobileFee = (method: string, subtotal: number): number => {
    const currentTarifas = TARIFAS_MOVEIS[method as keyof typeof TARIFAS_MOVEIS];
    if (!currentTarifas) return 0;
    const bracket = currentTarifas.find(b => subtotal >= b.min && subtotal <= b.max);
    return bracket ? bracket.taxa : 0;
  };
  const [showSaveQuoteModal, setShowSaveQuoteModal] = useState(false);
  const [saveQuoteCustName, setSaveQuoteCustName] = useState('');
  const [deletingQuotationId, setDeletingQuotationId] = useState<string | null>(null);
  const [showEsgotadosAdmin, setShowEsgotadosAdmin] = useState(false);

  // Cashier Session Movements Form Dialog States
  const [showSessionMovementModal, setShowSessionMovementModal] = useState(false);
  const [movementType, setMovementType] = useState<'Sangria' | 'Suprimento'>('Sangria');
  const [movementAmount, setMovementAmount] = useState<number>(0);
  const [movementReason, setMovementReason] = useState<string>('');

  // Cash counts physical on closedSession
  const [countedCash, setCountedCash] = useState<number>(0);
  const [showCloseSessionModal, setShowCloseSessionModal] = useState(false);

  // Quotation tab draft creator states
  const [quoteCustomerName, setQuoteCustomerName] = useState('');
  const [quoteObservations, setQuoteObservations] = useState('');
  const [quoteDraftItems, setQuoteDraftItems] = useState<Array<{ id: string, name: string, qty: number, price: number }>>([]);
  const [selectedQuoteProdId, setSelectedQuoteProdId] = useState('');
  const [quoteProdQty, setQuoteProdQty] = useState(1);
  const [quoteProdPrice, setQuoteProdPrice] = useState(0);

  // Cart operations
  const addToCart = (product: Product) => {
    if (product.stock <= 0) {
      alert(`Produto "${product.name}" sem estoque disponível no Silo!`);
      return;
    }
    const existingIndex = cart.findIndex(item => item.id === product.id);
    if (existingIndex >= 0) {
      const currentQty = cart[existingIndex].quantity;
      if (currentQty + 1 > product.stock) {
        alert(`Estoque máximo atingido (${product.stock} un disponíveis).`);
        return;
      }
      const updated = [...cart];
      updated[existingIndex].quantity += 1;
      updated[existingIndex].total = updated[existingIndex].quantity * updated[existingIndex].price;
      setCart(updated);
    } else {
      setCart([...cart, {
        id: product.id,
        productName: product.name,
        quantity: 1,
        price: product.sellingPrice,
        total: product.sellingPrice
      }]);
    }
  };

  const updateCartQty = (productId: string, newQty: number) => {
    if (newQty <= 0) {
      setCart(cart.filter(i => i.id !== productId));
      return;
    }
    const prod = products.find(p => p.id === productId);
    if (prod && newQty > prod.stock) {
      alert(`Quantidade desejada excede estoque disponível (${prod.stock} un).`);
      return;
    }
    setCart(cart.map(i => {
      if (i.id === productId) {
        return { ...i, quantity: newQty, total: newQty * i.price };
      }
      return i;
    }));
  };

  const overrideCartPrice = (productId: string, overridePrice: number) => {
    setCart(cart.map(i => {
      if (i.id === productId) {
        return { ...i, price: overridePrice, total: i.quantity * overridePrice };
      }
      return i;
    }));
  };

  const handleClearCart = () => {
    setCart([]);
    setSelectedCustomer(null);
    setReceivedAmount('');
    setDiscountInput(0);
    setDiscountType('VALUE');
    setLinkedQuotationId(null);
    setSaleObservation('');
  };

  // Checkout values
  const cartSubtotal = cart.reduce((acc, curr) => acc + curr.total, 0);
  const discountAmount = discountType === 'PERCENT'
    ? Math.round((cartSubtotal * discountInput) / 100)
    : discountInput;
  const cartTotal = Math.max(0, cartSubtotal - discountAmount);
  const mobileFeeValue = getMobileFee(paymentMethod, cartTotal);
  const cartTotalWithFee = cartTotal + mobileFeeValue;
  const valReceivedNum = Number(receivedAmount) || 0;
  const changeValue = valReceivedNum > cartTotalWithFee ? valReceivedNum - cartTotalWithFee : 0;

  const isFiadoBlocked = paymentMethod === 'Fiado' && (!selectedCustomer || selectedCustomer.name === 'Consumidor Final');

  const handleFinalizeSaleSubmit = () => {
    if (cart.length === 0) return;
    if (!currentSession) {
      return;
    }

    if (isFiadoBlocked) {
      alert("Erro: Para compras fiado, vincule um cliente cadastrado.");
      return;
    }

    // Debt safety checks
    if (paymentMethod === 'Fiado' && selectedCustomer) {
      const activeDebt = (selectedCustomer.balanceHistory || []).reduce((acc, curr) => acc + (curr.type === 'CREDITO' ? curr.amount : -curr.amount), 0);
      const remainingLimit = selectedCustomer.creditLimit - activeDebt;
      if (cartTotal > remainingLimit) {
        alert(`Fiado Recusado! O valor da venda (${cartTotal.toLocaleString()} MT) ultrapassa o limite restante de crédito do cliente (${remainingLimit.toLocaleString()} MT).`);
        return;
      }
    }

    const saleUniqueNumber = 'S' + Date.now().toString().substring(7);
    const calculatedFee = getMobileFee(paymentMethod, cartTotal);
    const newSale: Sale = {
      id: 'sale_' + Math.random().toString(36).substr(2, 9),
      saleNumber: saleUniqueNumber,
      date: new Date().toISOString(),
      items: cart,
      total: cartTotal + calculatedFee,
      paymentMethod,
      customerName: selectedCustomer ? selectedCustomer.name : 'Consumidor Final',
      customerId: selectedCustomer?.id,
      operator: usuarioLogado?.name || 'Administrador',
      mobileFee: calculatedFee > 0 ? calculatedFee : undefined,
      observation: saleObservation.trim() || undefined,
      receivedAmount: paymentMethod !== 'Fiado' ? valReceivedNum : undefined,
      change: paymentMethod !== 'Fiado' ? changeValue : undefined
    };

    onFinalizeSale(newSale, linkedQuotationId);
    
    // If quotation was imported, we confirm it
    if (linkedQuotationId) {
       onUpdateQuotationStatus(linkedQuotationId, 'VENDA CONCLUÍDA');
    }

    handleClearCart();
    setSuccessSale(newSale);
  };

  // Turno Open / Close Handlers
  const handleOpenTurnoFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget as HTMLFormElement);
    const openingBal = Number(fd.get('openingBalance')) || 0;
    const openingDate = fd.get('openingDate') as string;
    onAbrirCaixa(openingBal, openingDate);
    const formattedDate = openingDate ? new Date(openingDate).toLocaleString('pt-MZ') : new Date().toLocaleString('pt-MZ');
    alert(`Turno de caixa aberto com sucesso em ${formattedDate}! Fundo inicial: ${openingBal.toLocaleString()} MT.`);
  };

  const handleAddMovementSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (movementAmount <= 0 || !movementReason.trim()) {
      alert("Informe quantidade e justificativa oficial!");
      return;
    }
    if (movementType === 'Sangria' && currentSession && movementAmount > currentSession.expectedBalance) {
      alert("Saldo insuficiente para sangria!");
      return;
    }

    onAddMovement(movementType, movementAmount, movementReason);
    setShowSessionMovementModal(false);
    setMovementAmount(0);
    setMovementReason('');
    alert(`Retirada/Suprimento registrada de forma segura!`);
  };

  const handleCloseSessionSubmit = () => {
    if (!currentSession) return;
    const variance = countedCash - currentSession.expectedBalance;
    onFecharCaixa(countedCash, variance);
    generateDailyClosingPDF(currentSession, countedCash, variance);
    setShowCloseSessionModal(false);
    alert(`Caixa fechado! Relatório gerado.`);
  };

  // Quotation construction
  const addProductToQuoteDraft = () => {
    if (!selectedQuoteProdId) return;
    const prod = products.find(p => p.id === selectedQuoteProdId);
    if (!prod) return;

    // Check if ya exists
    const existsIdx = quoteDraftItems.findIndex(it => it.id === prod.id);
    if (existsIdx >= 0) {
      const updated = [...quoteDraftItems];
      updated[existsIdx].qty += quoteProdQty;
      updated[existsIdx].price = quoteProdPrice || prod.sellingPrice;
      setQuoteDraftItems(updated);
    } else {
      setQuoteDraftItems([...quoteDraftItems, {
        id: prod.id,
        name: prod.name,
        qty: quoteProdQty,
        price: quoteProdPrice || prod.sellingPrice
      }]);
    }

    setSelectedQuoteProdId('');
    setQuoteProdQty(1);
    setQuoteProdPrice(0);
  };

  const removeProductFromQuoteDraft = (id: string) => {
    setQuoteDraftItems(quoteDraftItems.filter(it => it.id !== id));
  };

  const handleCreateQuotation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quoteCustomerName.trim()) {
      alert("Informe o nome do solicitante!");
      return;
    }
    if (quoteDraftItems.length === 0) {
      alert("Adicione pelo menos um item à cotação!");
      return;
    }

    onSaveQuotation(quoteCustomerName, quoteDraftItems, quoteObservations);

    // Reset cotação draft
    setQuoteCustomerName('');
    setQuoteObservations('');
    setQuoteDraftItems([]);
    alert("Cotação guardada com sucesso!");
  };

  // Filter Catalog
  const filteredProdList = products.filter(prod => {
    const matchesSearch = prod.name.toLowerCase().includes(searchTermProd.toLowerCase()) || 
                          prod.code.toLowerCase().includes(searchTermProd.toLowerCase());
    const matchesCategory = selectedCatProd === '' || prod.category === selectedCatProd;
    return matchesSearch && matchesCategory;
  });

  return (
    <div id="modulo-caixa-root" className="flex-grow flex flex-col gap-6 animate-in fade-in duration-200">
      
      {/* Caixa Sub-Tabs Navigation */}
      <div className="bg-slate-100 p-1.5 rounded-2xl flex flex-wrap gap-1 border border-slate-205/60 shrink-0 select-none w-fit">
        <button
          onClick={() => setCaixaSubTab('pdv')}
          className={`py-2 px-4.5 rounded-xl text-[11px] font-black tracking-wider uppercase transition-all duration-150 flex items-center gap-1.5 ${
            caixaSubTab === 'pdv'
              ? 'bg-slate-900 text-white shadow-sm font-extrabold'
              : 'text-slate-600 hover:text-slate-950 hover:bg-slate-50'
          }`}
        >
          <span>🛒</span> Balcão POS (Venda Rápida)
        </button>
        <button
          onClick={() => setCaixaSubTab('turno')}
          className={`py-2 px-4.5 rounded-xl text-[11px] font-black tracking-wider uppercase transition-all duration-150 flex items-center gap-1.5 ${
            caixaSubTab === 'turno'
              ? 'bg-slate-900 text-white shadow-sm font-extrabold'
              : 'text-slate-600 hover:text-slate-950 hover:bg-slate-50'
          }`}
        >
          <span>🏦</span> Sessão do Caixa & Turno
        </button>
        <button
          onClick={() => setCaixaSubTab('cotacoes')}
          className={`py-2 px-4.5 rounded-xl text-[11px] font-black tracking-wider uppercase transition-all duration-150 flex items-center gap-1.5 ${
            caixaSubTab === 'cotacoes'
              ? 'bg-slate-900 text-white shadow-sm font-extrabold'
              : 'text-slate-600 hover:text-slate-950 hover:bg-slate-50'
          }`}
        >
          <span>📝</span> Cotações & Provas de Compra
        </button>
        <button
          onClick={() => setCaixaSubTab('historico_vendas')}
          className={`py-2 px-4.5 rounded-xl text-[11px] font-black tracking-wider uppercase transition-all duration-150 flex items-center gap-1.5 ${
            caixaSubTab === 'historico_vendas'
              ? 'bg-slate-900 text-white shadow-sm'
              : 'text-slate-600 hover:text-slate-950 hover:bg-slate-50'
          }`}
        >
          <span>⏳</span> Histórico de Vendas Diário
        </button>
      </div>

      {/* RENDER CHOSEN SUB-TAB */}
      {caixaSubTab === 'pdv' && (
        <div className="flex-grow flex flex-col lg:flex-row gap-8 animate-in fade-in duration-205 relative">
          
          {/* Overlay blocking the interface if no session is open */}
          {!currentSession && (
            <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-[2px] rounded-3xl z-40 flex items-center justify-center p-4">
              <div className="bg-white rounded-3xl border border-slate-200 p-8 max-w-sm w-full shadow-2xl animate-in zoom-in-95 duration-200 text-center">
                <div className="w-16 h-16 bg-dunor-blue/10 rounded-2xl flex items-center justify-center mx-auto mb-6">
                  <ShieldCheck className="w-8 h-8 text-dunor-blue" />
                </div>
                <h3 className="font-extrabold text-slate-800 text-base md:text-lg animate-pulse">Balcão PDV Bloqueado</h3>
                <p className="text-xs text-slate-500 mt-2 mb-6 leading-relaxed">
                  Não há sessão de caixa ativa. É obrigatório abrir o caixa informando o fundo de maneio inicial e a data de abertura para operar.
                </p>
                
                <form onSubmit={handleOpenTurnoFormSubmit} className="flex flex-col gap-4.5 text-left">
                  <div>
                    <label className="text-[10px] font-black text-slate-450 uppercase tracking-widest block mb-1">Data e Hora de Abertura</label>
                    <input 
                      type="datetime-local"
                      name="openingDate"
                      defaultValue={new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16)}
                      className="w-full px-4 py-3 border border-slate-200 rounded-xl font-semibold bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-dunor-blue/40 text-xs"
                      required
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-black text-slate-450 uppercase tracking-widest block mb-1">Fundo de Maneio Inicial (MT)</label>
                    <input 
                      type="number"
                      name="openingBalance"
                      placeholder="Ex: 500.00"
                      className="w-full px-4 py-3 border border-slate-200 rounded-xl font-bold bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-dunor-blue/40 text-xs"
                      required
                    />
                  </div>
                  <button
                    type="submit"
                    className="bg-dunor-blue hover:bg-dunor-blue-dark text-white font-extrabold py-3.5 rounded-xl tracking-wider text-xs uppercase shadow-lg shadow-dunor-blue/15 transition-all w-full duration-100 mt-2"
                  >
                    Abrir Caixa e Liberar Balcão
                  </button>
                </form>
              </div>
            </div>
          )}
          
          {/* Left column Product Picker */}
          <div className="flex-grow flex flex-col gap-6">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-grow">
                <Search className="absolute left-3.5 top-3 text-slate-400 w-4 h-4" />
                <input 
                  type="text" 
                  placeholder="Pesquisar por Código SKU ou Nome Comercial..."
                  value={searchTermProd}
                  onChange={(e) => setSearchTermProd(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 text-xs rounded-xl border border-slate-205 focus:outline-none focus:ring-2 focus:ring-dunor-blue/40 bg-slate-50/50 font-medium text-slate-800"
                />
              </div>
              <select
                value={selectedCatProd}
                onChange={(e) => setSelectedCatProd(e.target.value)}
                className="py-2.5 px-3.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-dunor-blue/40 bg-white font-semibold text-slate-700 cursor-pointer shadow-sm"
              >
                <option value="">Todas Categorias</option>
                {categories.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 overflow-y-auto max-h-[520px] pr-1.5 bg-transparent">
              {filteredProdList.map(prod => (
                <motion.div 
                  key={prod.id}
                  onClick={(e) => handleProductSelect(prod, e)}
                  whileHover={{ scale: 1.025, y: -2 }}
                  whileTap={{ scale: 0.95 }}
                  transition={{ type: 'spring', stiffness: 400, damping: 15 }}
                  className="p-4 bg-white border border-slate-200 hover:border-dunor-blue hover:bg-white hover:shadow-lg rounded-2xl cursor-pointer transition-all flex flex-col justify-between group h-36"
                >
                  <div>
                    <span className="text-[9px] font-black text-dunor-blue bg-dunor-blue/10 px-2.5 py-1 rounded-md tracking-wider">
                      CÓD: {prod.code}
                    </span>
                    <h3 className="text-xs font-bold text-slate-705 line-clamp-2 mt-2.5 group-hover:text-dunor-blue transition-colors leading-relaxed">
                      {prod.name}
                    </h3>
                  </div>
                  
                  <div className="mt-3 pt-2 border-t border-slate-150 flex items-end justify-between">
                    <span className="text-[10px] text-slate-500 font-semibold bg-slate-100 px-2 py-0.5 rounded-md">
                      Restam {prod.stock} {prod.unit}s
                    </span>
                    <span className="text-xs font-black text-dunor-blue tracking-tight bg-dunor-blue/5 border border-dunor-blue/10 px-2 rounded">
                      {prod.sellingPrice.toLocaleString()} MT
                    </span>
                  </div>
                </motion.div>
              ))}
              {filteredProdList.length === 0 && (
                <div className="text-center py-16 text-slate-400 col-span-3">
                  <Package className="w-10 h-10 mx-auto mb-2 text-slate-300 stroke-1" />
                  <p className="text-xs font-bold">Nenhum produto correspondente no silo.</p>
                </div>
              )}
            </div>
          </div>

          {/* Right Checkout shopping basket */}
          <div className="lg:w-96 bg-[#FAFBFD] p-5 rounded-2xl border border-slate-200 flex flex-col justify-between shadow-sm shrink-0">
            <div>
              <h3 className="font-extrabold text-xs text-dunor-blue border-b border-slate-205 pb-3 mb-4 flex items-center justify-between gap-1.5 uppercase tracking-wider">
                <motion.span 
                  id="cart-target" 
                  animate={triggerCartBounce ? { 
                    scale: [1, 1.25, 0.92, 1.05, 1],
                    rotate: [0, -6, 6, -3, 0]
                  } : {}}
                  transition={{ duration: 0.5, ease: "easeInOut" }}
                  className="flex items-center gap-2 text-dunor-blue font-black"
                >
                  <ShoppingCart 
                    id="carrinho-icone" 
                    className={`w-4 h-4 text-dunor-blue shrink-0 ${triggerCartBounce ? 'animate-carrinho-bounce' : ''}`} 
                  />
                  <span>Carrinho do Balcão</span>
                  {cart.length > 0 && (
                    <motion.span 
                      key={cart.length}
                      initial={{ scale: 0.6, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      className="ml-1 bg-dunor-red text-white text-[9px] font-black px-1.5 py-0.5 rounded-full"
                    >
                      {cart.reduce((sum, item) => sum + item.quantity, 0)} items
                    </motion.span>
                  )}
                </motion.span>
                <div className="flex items-center gap-2">
                  {currentSession && (
                    <button 
                      type="button"
                      onClick={() => {
                        setCountedCash(currentSession.expectedBalance);
                        setShowCloseSessionModal(true);
                      }}
                      className="text-[9px] font-black text-white bg-dunor-red hover:bg-dunor-red-hover px-2 py-0.5 rounded uppercase transition-all shadow-sm"
                    >
                      Fechar Caixa
                    </button>
                  )}
                  {cart.length > 0 && (
                    <button 
                      onClick={handleClearCart}
                      className="text-[10px] font-bold text-slate-505 hover:text-dunor-red hover:underline flex items-center gap-1 uppercase"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Limpar
                    </button>
                  )}
                </div>
              </h3>

              {/* Import Quotation Button */}
              <div className="mb-4">
                <button
                  type="button"
                  onClick={() => setShowImportQuoteModal(true)}
                  className="w-full flex items-center justify-center gap-2 px-3.5 py-3 text-xs font-black text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition shadow-sm uppercase tracking-wider scale-100 hover:scale-[1.01]"
                >
                  📋 IMPORTAR COTAÇÃO
                </button>
              </div>

              {/* Associate customer Search Autocomplete */}
              <div className="mb-4 bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs relative">
                <label className="text-[9px] font-black text-slate-400 uppercase tracking-wider block mb-1.5">
                  Buscar / Associar Cliente (Opcional)
                </label>
                <div className="relative">
                  <input
                    type="text"
                    placeholder="Iniciais ou nome do cliente registrado..."
                    value={posCustomerSearchQuery}
                    onFocus={() => setShowPosCustSuggestions(true)}
                    onBlur={() => {
                      setTimeout(() => setShowPosCustSuggestions(false), 200);
                    }}
                    onChange={(e) => {
                      const val = e.target.value;
                      setPosCustomerSearchQuery(val);
                      setShowPosCustSuggestions(true);
                      
                      const exactMatch = customers.find(c => c.name.toLowerCase() === val.trim().toLowerCase());
                      if (exactMatch) {
                        setSelectedCustomer(exactMatch);
                      } else if (!val.trim()) {
                        setSelectedCustomer(null);
                      }
                    }}
                    className="w-full pl-3 pr-8 py-2 text-xs font-bold text-slate-800 border border-slate-200 rounded-lg bg-slate-50 focus:bg-white transition-all"
                  />
                  {posCustomerSearchQuery && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCustomer(null);
                        setPosCustomerSearchQuery('');
                        setShowPosCustSuggestions(false);
                      }}
                      className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 font-extrabold text-xs"
                      title="Limpar cliente"
                    >
                      ✕
                    </button>
                  )}
                </div>

                {/* Suggestions List */}
                {showPosCustSuggestions && (
                  <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-slate-200 rounded-xl shadow-lg z-50 max-h-48 overflow-y-auto divide-y divide-slate-100">
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        setSelectedCustomer(null);
                        setPosCustomerSearchQuery('');
                        setShowPosCustSuggestions(false);
                      }}
                      className="w-full text-left px-3 py-2 text-xs font-extrabold text-cyan-600 hover:bg-slate-50/80 transition-colors"
                    >
                      👤 CONSUMIDOR FINAL (PADRÃO)
                    </button>

                    {customers
                      .filter(c => c.name.toLowerCase().includes(posCustomerSearchQuery.toLowerCase()))
                      .map(c => (
                        <button
                          key={c.id}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            setSelectedCustomer(c);
                            setPosCustomerSearchQuery(c.name);
                            setShowPosCustSuggestions(false);
                          }}
                          className={`w-full text-left px-3 py-2 text-xs font-extrabold transition-colors flex items-center justify-between text-slate-700 hover:bg-slate-50/80 ${selectedCustomer?.id === c.id ? 'bg-[#1e3a8a]/5 text-[#1e3a8a]' : ''}`}
                        >
                          <span className="flex items-center gap-1.5">
                            <span>👤</span> {c.name.toUpperCase()} {c.phone ? `(${c.phone})` : ''}
                          </span>
                          <span className="text-[8px] font-black bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded uppercase">
                            REGISTRADO
                          </span>
                        </button>
                      ))}
                    
                    {customers.filter(c => c.name.toLowerCase().includes(posCustomerSearchQuery.toLowerCase())).length === 0 && posCustomerSearchQuery.trim() !== '' && (
                      <div className="px-3 py-2 text-xs text-slate-400 font-semibold italic">
                        Nenhum cliente com este padrão
                      </div>
                    )}
                  </div>
                )}
                
                {/* Visual state indicator */}
                {selectedCustomer && (
                  <div className="mt-2 p-2 bg-emerald-50 border border-emerald-100 rounded-lg flex items-center justify-between">
                    <div>
                      <span className="text-[9px] font-extrabold text-emerald-800 block">✓ CLIENTE VINCULADO</span>
                      <span className="text-[10px] font-black text-slate-755">{selectedCustomer.name.toUpperCase()}</span>
                    </div>
                    {selectedCustomer.creditLimit > 0 && (
                      <div className="text-right">
                        <span className="text-[8px] font-bold text-slate-500 block">LIMITE DE FIADO</span>
                        <span className="text-[10px] font-black text-emerald-700">{selectedCustomer.creditLimit.toLocaleString()} MT</span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Import pending quotation */}
              {quotations.filter(q => q.status !== 'VENDA CONCLUÍDA').length > 0 && (
                <div className="mb-4 bg-white p-3 rounded-xl border border-dashed border-dunor-blue/40 shadow-xs flex flex-col gap-1.5">
                  <label className="text-[9px] font-black text-dunor-blue uppercase tracking-wider block">
                    Importar Cotação Ativa
                  </label>
                  <select
                    value={linkedQuotationId || ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (!val) {
                        setLinkedQuotationId(null);
                        return;
                      }
                      const matchedQuote = quotations.find(q => q.id === val);
                      if (matchedQuote) {
                        const newCartItems: SaleItem[] = matchedQuote.items.map(it => ({
                          id: it.id,
                          productName: it.productName,
                          quantity: it.quantity,
                          price: it.price,
                          total: it.total
                        }));
                        setCart(newCartItems);
                        setLinkedQuotationId(matchedQuote.id);
                        
                        const matchedCust = customers.find(c => c.name.toLowerCase() === matchedQuote.customerName.toLowerCase());
                        if (matchedCust) setSelectedCustomer(matchedCust);
                        alert(`Cotação de ${matchedQuote.customerName} importada para o PDV!`);
                      }
                    }}
                    className="w-full px-2 py-1.5 text-xs font-semibold text-slate-700 border border-slate-200 rounded-lg bg-slate-50 cursor-pointer"
                  >
                    <option value="">-- Selecionar Cotação --</option>
                    {quotations.filter(q => q.status !== 'VENDA CONCLUÍDA').map(q => (
                      <option key={q.id} value={q.id}>
                        {q.customerName} - ({q.total.toLocaleString()} MT)
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Cart items list */}
              <div className="flex flex-col gap-2 overflow-y-auto max-h-[180px] mb-4 pr-1">
                {cart.map(item => (
                  <div key={item.id} className="p-3 bg-white border border-slate-200 rounded-xl flex flex-col gap-2 shadow-xs transition-colors">
                    <div className="flex justify-between items-start gap-1">
                      <div className="flex flex-col">
                        <span className="text-xs font-black text-slate-800 uppercase leading-snug">
                          {item.productName.toUpperCase()}
                        </span>
                        <span className="text-[10px] text-slate-500 font-bold mt-0.5">
                          ×{item.quantity} | {item.price.toLocaleString()} MT = {item.total.toLocaleString()} MT
                        </span>
                      </div>
                      <button onClick={() => updateCartQty(item.id, 0)} className="text-slate-400 hover:text-dunor-red p-0.5 animate-pulse">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    
                    <div className="flex items-center justify-between gap-1 border-t pt-1.5">
                      <div className="flex items-center gap-1 bg-slate-50 border rounded-lg p-0.5">
                        <button onClick={() => updateCartQty(item.id, item.quantity - 1)} className="p-1 text-slate-500 hover:bg-slate-100 rounded">
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="text-xs px-2.5 font-black text-slate-800">{item.quantity}</span>
                        <button onClick={() => updateCartQty(item.id, item.quantity + 1)} className="p-1 text-slate-500 hover:bg-slate-100 rounded">
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                      
                      <div className="flex items-center gap-1">
                        <input 
                          type="number" 
                          value={item.price}
                          onChange={(e) => overrideCartPrice(item.id, Number(e.target.value) || 0)}
                          className="w-16 p-1 text-right text-xs border rounded font-black text-slate-700 focus:outline-none focus:border-dunor-blue bg-white"
                        />
                        <span className="text-[9px] font-black text-slate-400 uppercase">MT</span>
                      </div>
                    </div>
                  </div>
                ))}
                {cart.length === 0 && (
                  <div className="text-center py-12">
                    <ShoppingCart className="w-8 h-8 text-slate-350 mx-auto mb-2" />
                    <p className="text-xs font-bold text-slate-400">Nenhum item adicionado.</p>
                  </div>
                )}
              </div>
            </div>

            {/* Calculations checkout */}
            <div className="border-t border-slate-205 pt-4 mt-auto">
              
              {/* Desconto Customizado e Avançado */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 mb-3 text-left">
                <div className="flex justify-between items-center mb-1.5">
                  <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider">Ajustar Desconto Prático</span>
                  <div className="flex bg-slate-200 p-0.5 rounded-lg">
                    <button
                      type="button"
                      onClick={() => {
                        setDiscountType('VALUE');
                        setDiscountInput(0);
                      }}
                      className={`px-2 py-0.5 text-[9px] font-black rounded-md uppercase transition-all ${
                        discountType === 'VALUE' 
                          ? 'bg-white text-slate-800 shadow-xs' 
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      MT
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDiscountType('PERCENT');
                        setDiscountInput(0);
                      }}
                      className={`px-2 py-0.5 text-[9px] font-black rounded-md uppercase transition-all ${
                        discountType === 'PERCENT' 
                          ? 'bg-white text-slate-800 shadow-xs' 
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      %
                    </button>
                  </div>
                </div>

                <div className="flex gap-2 items-center">
                  <div className="relative flex-1">
                    <input 
                      type="number" 
                      min={0}
                      max={discountType === 'PERCENT' ? 100 : cartSubtotal}
                      value={discountInput || ''} 
                      placeholder="0"
                      onChange={(e) => {
                        let val = Number(e.target.value) || 0;
                        if (discountType === 'PERCENT' && val > 100) val = 100;
                        setDiscountInput(val);
                      }}
                      className="w-full pl-3 pr-8 py-1.5 border rounded-lg text-slate-800 text-xs text-left font-extrabold focus:outline-none focus:border-dunor-blue bg-white"
                    />
                    <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-black text-slate-400">
                      {discountType === 'PERCENT' ? '%' : 'MT'}
                    </span>
                  </div>

                  {discountInput > 0 && (
                    <button
                      type="button"
                      onClick={() => setDiscountInput(0)}
                      className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg transition-colors border border-red-100 bg-white"
                      title="Remover desconto"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Preset Fast Pills */}
                <div className="flex flex-wrap gap-1 mt-2">
                  {discountType === 'PERCENT' ? (
                    [2, 5, 10, 15, 20].map(pt => (
                      <button
                        key={pt}
                        type="button"
                        onClick={() => setDiscountInput(pt)}
                        className={`px-1.5 py-0.5 text-[9px] font-bold border rounded-md transition-all ${
                          discountInput === pt 
                            ? 'bg-dunor-blue text-white border-dunor-blue shadow-xs animate-none' 
                            : 'bg-white hover:bg-slate-100 text-slate-600 border-slate-200'
                        }`}
                      >
                        {pt}%
                      </button>
                    ))
                  ) : (
                    [10, 50, 100, 200, 500].map(amt => {
                      if (amt > cartSubtotal) return null;
                      return (
                        <button
                          key={amt}
                          type="button"
                          onClick={() => setDiscountInput(amt)}
                          className={`px-1.5 py-0.5 text-[9px] font-bold border rounded-md transition-all ${
                            discountInput === amt 
                              ? 'bg-dunor-blue text-white border-dunor-blue shadow-xs' 
                              : 'bg-white hover:bg-slate-100 text-slate-600 border-slate-200'
                          }`}
                        >
                          {amt} MT
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Subtotal */}
              <div className="flex justify-between text-xs font-bold text-slate-550 mb-1">
                <span>Subtotal Carrinho:</span>
                <span>{cartSubtotal.toLocaleString()} MT</span>
              </div>

              {discountAmount > 0 && (
                <div className="flex justify-between text-xs font-bold text-red-500 mb-1">
                  <span>Desconto:</span>
                  <span>-{discountAmount.toLocaleString()} MT</span>
                </div>
              )}

              {mobileFeeValue > 0 && (
                <div className="flex justify-between text-xs font-bold text-slate-550 mb-1">
                  <span>Taxa {paymentMethod}:</span>
                  <span>{mobileFeeValue.toLocaleString()} MT</span>
                </div>
              )}

              {/* Total Final */}
              <div className="flex justify-between text-sm font-black text-slate-800 bg-white p-2.5 rounded-xl border mb-3.5 shadow-xs">
                <span>{mobileFeeValue > 0 ? "TOTAL COM TAXA:" : "Total Final Gerado:"}</span>
                <span className="text-dunor-blue">{cartTotalWithFee.toLocaleString()} MT</span>
              </div>

              {/* Sale observations */}
              <div className="mb-3.5">
                <label className="text-[9px] font-black text-slate-400 uppercase tracking-wider block mb-1.5">
                  Observações da Venda (Opcional)
                </label>
                <input 
                  type="text" 
                  value={saleObservation} 
                  maxLength={100}
                  placeholder="Ex: Entrega pendente, faturado p/ Empresa..."
                  onChange={(e) => setSaleObservation(e.target.value)}
                  className="w-full p-2 border border-slate-205 focus:border-dunor-blue rounded-xl text-xs bg-white text-slate-800 font-semibold focus:outline-none placeholder:text-slate-350"
                />
              </div>

              {/* Method choice */}
              <div className="mb-4">
                <label className="text-[9px] font-black text-slate-400 uppercase tracking-wider block mb-1.5">
                  Método de Faturação / Pagamento
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {['Dinheiro', 'Cartão', 'M-Pesa', 'e-Mola', 'mKesh', 'Fiado'].map(method => (
                    <button
                      key={method}
                      type="button"
                      onClick={() => setPaymentMethod(method)}
                      className={`py-1.5 text-[10px] font-black rounded-lg uppercase tracking-wide border transition-all ${
                        paymentMethod === method 
                          ? 'bg-dunor-blue text-white border-dunor-blue font-bold shadow' 
                          : 'bg-white hover:bg-slate-50 text-slate-600 border-slate-200'
                      }`}
                    >
                      {method}
                    </button>
                  ))}
                </div>
              </div>

              {/* Received Cash calculator */}
              {paymentMethod !== 'Fiado' && (
                <div className="grid grid-cols-2 gap-3 mb-4 p-2 bg-slate-100/50 rounded-xl border">
                  <div>
                    <label className="text-[8.5px] font-black text-slate-400 uppercase tracking-wider block mb-1">Valor Entregue (MT)</label>
                    <input 
                      type="number" 
                      placeholder="0.00"
                      value={receivedAmount}
                      onChange={(e) => setReceivedAmount(e.target.value)}
                      className="w-full p-2 border rounded-lg text-xs font-black text-slate-800 bg-white text-right focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[8.5px] font-black text-slate-400 uppercase tracking-wider block mb-1">Troco Estimado</label>
                    <div className="p-2 text-right text-xs font-black text-emerald-800 bg-emerald-50 border border-emerald-100 rounded-lg">
                      {changeValue.toLocaleString()} MT
                    </div>
                  </div>
                </div>
              )}

              {/* Client Fiado Blocked Warning */}
              {isFiadoBlocked && (
                <div className="mb-3.5 p-3 bg-red-50 border border-red-200 rounded-xl text-red-650 font-semibold text-[11px] flex gap-1.5 animate-pulse">
                  <span>⚠️ Vendas a Fiado exigem cliente registado. Seleccione o cliente na lista acima.</span>
                </div>
              )}

              {/* Submit Final Checkout action */}
              <button
                type="button"
                disabled={cart.length === 0 || isFiadoBlocked}
                onClick={handleFinalizeSaleSubmit}
                className={`w-full py-4.5 rounded-2xl font-black text-xs uppercase tracking-wider transition-all text-center flex items-center justify-center gap-2 mb-2.5 ${
                  (cart.length === 0 || isFiadoBlocked)
                    ? 'bg-slate-150 text-slate-400 border border-slate-200 cursor-not-allowed' 
                    : 'bg-dunor-red hover:bg-dunor-red-hover text-white shadow-xl shadow-dunor-red/25 hover:scale-[1.01] active:scale-[0.98]'
                }`}
              >
                Concluir Venda & Comprovante Receipt
              </button>

              {cart.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const defaultName = selectedCustomer ? selectedCustomer.name : '';
                    setSaveQuoteCustName(defaultName);
                    setShowSaveQuoteModal(true);
                  }}
                  className="w-full py-3.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold text-xs uppercase tracking-wider rounded-2xl transition-all border border-slate-200 flex items-center justify-center gap-2 cursor-pointer"
                >
                  💾 GUARDAR COMO COTAÇÃO
                </button>
              )}
            </div>
          </div>

        </div>
      )}

      {/* Caixa session Tab - Turno manager */}
      {caixaSubTab === 'turno' && (
        <div className="flex flex-col gap-6 animate-in fade-in duration-155">
          {!currentSession ? (
            <div className="max-w-md mx-auto w-full bg-white border border-slate-200 rounded-3xl p-8 shadow-xl mt-8 text-center animate-in zoom-in-95 duration-250">
              <div className="w-16 h-16 bg-dunor-blue/10 rounded-2xl flex items-center justify-center mx-auto mb-6">
                <ShieldCheck className="w-8 h-8 text-dunor-blue" />
              </div>
              <h3 className="font-extrabold text-slate-800 text-base md:text-lg">Abrir Novo Turno de Caixa</h3>
              <p className="text-xs text-slate-500 mt-2 mb-6 leading-relaxed">Insira a data e o saldo de abertura comercial que está fisicamente na gaveta para iniciar a contagem e as vendas no POS.</p>
              
              <form onSubmit={handleOpenTurnoFormSubmit} className="flex flex-col gap-5 text-left">
                <div>
                  <label className="text-[10px] font-black text-slate-450 uppercase tracking-widest block mb-2">Data e Hora de Abertura</label>
                  <input 
                    type="datetime-local"
                    name="openingDate"
                    defaultValue={new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16)}
                    className="w-full px-4 py-3 border border-slate-200 rounded-xl font-semibold bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-dunor-blue/40 text-xs"
                    required
                  />
                </div>
                <div>
                  <label className="text-[10px] font-black text-slate-450 uppercase tracking-widest block mb-2">Fundo de Maneio Inicial (MT)</label>
                  <input 
                    type="number"
                    name="openingBalance"
                    placeholder="Ex: 500.00"
                    className="w-full px-4 py-3 border border-slate-200 rounded-xl font-bold bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-dunor-blue/40 text-xs"
                    required
                  />
                </div>
                <button
                  type="submit"
                  className="bg-dunor-blue hover:bg-dunor-blue-dark text-white font-extrabold py-3.5 rounded-2xl tracking-wider text-xs uppercase shadow-lg shadow-dunor-blue/15 transition-all w-full hover:scale-[1.01] duration-100"
                >
                  Iniciar Atividades do Dia
                </button>
              </form>
            </div>
          ) : (
            <div className="flex flex-col gap-6 animate-in slide-in-from-top-4">
              
              <div className="bg-[#FAFBFD] border border-slate-200 p-5 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-4 shadow-xs">
                <div>
                  <span className="text-[9px] font-black text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full uppercase tracking-wider">TURNO EM CURSO</span>
                  <h4 className="font-extrabold text-slate-800 text-sm md:text-base mt-2.5">Gaveta nº #{currentSession.sessionNumber} sob controle de {usuarioLogado?.name}</h4>
                  <p className="text-[10px] text-slate-400 font-bold uppercase mt-1">Sessão Iniciada às {new Date(currentSession.openedAt).toLocaleTimeString('pt-MZ')}</p>
                </div>
                
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => {
                      setMovementType('Sangria');
                      setMovementAmount(0);
                      setMovementReason('');
                      setShowSessionMovementModal(true);
                    }}
                    className="bg-dunor-blue text-white font-extrabold text-xs px-4 py-2.5 rounded-xl hover:bg-dunor-blue-dark transition-all shadow-sm"
                  >
                    Lançar Sangria / Suprimento
                  </button>
                  <button
                    onClick={() => {
                      setCountedCash(currentSession.expectedBalance);
                      setShowCloseSessionModal(true);
                    }}
                    className="bg-dunor-red text-white font-extrabold text-xs px-5 py-2.5 rounded-xl hover:bg-dunor-red-hover transition-all shadow-lg shadow-dunor-red/20 scale-100 hover:scale-[1.02] active:scale-95 duration-100"
                  >
                    Fechar Caixa do Turno
                  </button>
                </div>
              </div>

              {/* Stats dashboard container */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="p-4.5 bg-white border border-slate-205 rounded-2xl shadow-xs">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Fundo de Maneio de Abertura</p>
                  <p className="text-base font-black text-slate-700 mt-1">{currentSession.openingBalance.toLocaleString()} MT</p>
                </div>
                
                <div className="p-4.5 bg-white border border-slate-205 rounded-2xl shadow-xs">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Faturamento POS (+)</p>
                  <p className="text-base font-black text-dunor-blue mt-1">{currentSession.totalSales.toLocaleString()} MT</p>
                </div>

                <div className="p-4.5 bg-white border border-slate-205 rounded-2xl shadow-xs">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1">Sangrias & Suprimentos</p>
                  <p className="text-[10.5px] font-bold text-slate-500">Sangrias: -{currentSession.totalSangrias.toLocaleString()} MT</p>
                  <p className="text-[10.5px] font-bold text-slate-500">Suprimentos: +{currentSession.totalSuprimentos.toLocaleString()} MT</p>
                </div>

                <div className="p-4.5 bg-[#FAFBFD] border-2 border-dashed border-dunor-blue/30 rounded-2xl">
                  <p className="text-[10px] font-black text-dunor-blue uppercase tracking-wider">Saldo em Caixa (Estimado)</p>
                  <p className="text-base font-black text-dunor-blue mt-1">{currentSession.expectedBalance.toLocaleString()} MT</p>
                </div>
              </div>

              {/* Lançar movement form modal */}
              {showSessionMovementModal && (
                <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4">
                  <div className="bg-white rounded-3xl p-6 border shadow-2xl max-w-md w-full animate-in zoom-in-95 duration-150">
                    <h5 className="text-xs font-black text-slate-400 uppercase tracking-widest border-b pb-2 mb-4">Lançar Sangria ou Suprimento</h5>
                    <form onSubmit={handleAddMovementSubmit} className="flex flex-col gap-4">
                      <div>
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider block mb-1.5">Tipo de Movimento</label>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => setMovementType('Sangria')}
                            className={`flex-1 py-2 rounded-xl border text-xs font-black transition-all ${movementType === 'Sangria' ? 'bg-dunor-red text-white border-dunor-red' : 'bg-white text-slate-600'}`}
                          >
                            Sangria (Retirada de Dinheiro)
                          </button>
                          <button
                            type="button"
                            onClick={() => setMovementType('Suprimento')}
                            className={`flex-1 py-2 rounded-xl border text-xs font-black transition-all ${movementType === 'Suprimento' ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white text-slate-600'}`}
                          >
                            Suprimento (Adicionar Dinheiro)
                          </button>
                        </div>
                      </div>

                      <div>
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider block mb-1">Valor (MT)</label>
                        <input 
                          type="number" 
                          required
                          value={movementAmount === 0 ? '' : movementAmount}
                          onChange={(e) => setMovementAmount(Number(e.target.value) || 0)}
                          placeholder="Ex: 1500"
                          className="w-full p-2.5 border bg-slate-50 text-xs font-bold rounded-lg"
                        />
                      </div>

                      <div>
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider block mb-1">Motivo / Justificativa Obrigatória</label>
                        <input 
                          type="text" 
                          required
                          value={movementReason}
                          onChange={(e) => setMovementReason(e.target.value)}
                          placeholder="Ex: Pagamento de energia EDM ou Cargas"
                          className="w-full p-2.5 border bg-slate-50 text-xs font-bold rounded-lg"
                        />
                      </div>

                      <div className="flex justify-end gap-2 border-t pt-3 mt-2">
                        <button 
                          type="button" 
                          onClick={() => setShowSessionMovementModal(false)}
                          className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-lg text-xs font-bold"
                        >
                          Cancelar
                        </button>
                        <button 
                          type="submit" 
                          className="px-5 py-2 bg-dunor-blue hover:bg-dunor-blue-dark text-white rounded-lg text-xs font-bold uppercase"
                        >
                          Lançar no Gaveta
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}

              {/* Close session modal check */}
              {showCloseSessionModal && (
                <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4">
                  <div className="bg-white rounded-3xl p-6 border shadow-2xl max-w-md w-full animate-in zoom-in-95 duration-150">
                    <h5 className="text-xs font-black text-slate-400 uppercase tracking-widest border-b pb-2 mb-4">Confirmar Fechamento de Turno</h5>
                    <div className="flex flex-col gap-4">
                      <p className="text-[11.5px] font-semibold text-slate-500 leading-relaxed">
                        Insira a quantidade de dinheiro físico / digital contada ao finalizar atividades deste turno. O sistema cruza e sinaliza quebra ou quebra desproporcional.
                      </p>
                      <div>
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider block mb-1">Total Físico Contado na Gaveta (MT)</label>
                        <input 
                          type="number"
                          value={countedCash}
                          onChange={(e) => setCountedCash(Number(e.target.value) || 0)}
                          className="w-full p-2.5 border rounded-lg text-xs font-black text-slate-800"
                        />
                      </div>

                      <div className="p-3 bg-dunor-blue/5 border rounded-xl text-center">
                        <p className="text-[10px] text-slate-500 font-bold uppercase leading-none">Saldo Esperado em Caixa</p>
                        <p className="text-base font-black text-dunor-blue mt-1">{currentSession.expectedBalance.toLocaleString()} MT</p>
                      </div>

                      <div className="flex justify-end gap-2 border-t pt-3">
                        <button
                          type="button"
                          onClick={() => setShowCloseSessionModal(false)}
                          className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-lg text-xs font-bold"
                        >
                          Voltar
                        </button>
                        <button
                          type="button"
                          onClick={handleCloseSessionSubmit}
                          className="px-5 py-2 bg-dunor-red hover:bg-dunor-red-hover text-white rounded-lg text-xs font-black uppercase tracking-wider"
                        >
                          Concluir e Baixar PDF
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {showImportQuoteModal && (
                <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4">
                  <div className="bg-white rounded-3xl p-6 border shadow-2xl max-w-lg w-full animate-in zoom-in-95 duration-150">
                    <div className="flex justify-between items-center border-b pb-3 mb-4">
                      <h4 className="text-xs font-black text-slate-700 uppercase tracking-widest">Importar Cotação</h4>
                      <button 
                        onClick={() => setShowImportQuoteModal(false)}
                        className="text-slate-400 hover:text-slate-600 transition text-sm font-black"
                      >
                        ✕
                      </button>
                    </div>
                    <div className="flex flex-col gap-3 max-h-[300px] overflow-y-auto">
                      {quotations.filter(q => q.status === 'Pendente' || (q.status !== 'VENDA CONCLUÍDA' && q.status !== 'Concluído')).length === 0 ? (
                        <p className="text-center py-6 text-xs text-slate-400 font-bold">Nenhuma cotação pendente disponível.</p>
                      ) : (
                        quotations.filter(q => q.status === 'Pendente' || (q.status !== 'VENDA CONCLUÍDA' && q.status !== 'Concluído')).map(q => (
                          <div key={q.id} className="p-3.5 bg-slate-50 border border-slate-150 hover:bg-slate-100/50 rounded-2xl flex items-center justify-between gap-4 transition">
                            <div>
                              <p className="text-xs font-black text-slate-800 uppercase">{q.customerName}</p>
                              <p className="text-[10px] text-slate-400 font-bold mt-0.5">
                                {new Date(q.date).toLocaleDateString('pt-MZ')} • {q.items.length} itens • Total: {q.total.toLocaleString()} MT
                              </p>
                              <div className="mt-1 flex flex-wrap gap-1">
                                {q.items.slice(0, 3).map((it, i) => (
                                  <span key={i} className="text-[8px] bg-slate-200 text-slate-600 px-1.5 py-0.5 rounded font-black uppercase">
                                    {it.productName} ({it.quantity})
                                  </span>
                                ))}
                                {q.items.length > 3 && <span className="text-[8px] text-slate-400 font-bold mt-0.5">+{q.items.length - 3}...</span>}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                const newItems = q.items.map(it => ({
                                  id: it.id,
                                  productName: it.productName,
                                  quantity: it.quantity,
                                  price: it.price,
                                  total: it.total
                                }));
                                setCart(newItems);
                                setLinkedQuotationId(q.id);
                                const matchCust = customers.find(c => c.name.toLowerCase() === q.customerName.toLowerCase());
                                if (matchCust) {
                                  setSelectedCustomer(matchCust);
                                }
                                setShowImportQuoteModal(false);
                                alert(`Cotação de "${q.customerName}" importada para o caixa com sucesso!`);
                              }}
                              className="px-3.5 py-1.5 bg-dunor-blue hover:bg-indigo-700 text-white font-black text-[10px] uppercase rounded-lg transition"
                            >
                              Carregar
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                    <div className="flex justify-end gap-2 border-t pt-3 mt-4">
                      <button
                        type="button"
                        onClick={() => setShowImportQuoteModal(false)}
                        className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-lg text-xs font-black"
                      >
                        Fechar
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {showSaveQuoteModal && (
                <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4">
                  <div className="bg-white rounded-3xl p-6 border shadow-2xl max-w-md w-full animate-in zoom-in-95 duration-150">
                    <div className="flex justify-between items-center border-b pb-3 mb-4">
                      <h4 className="text-xs font-black text-slate-700 uppercase tracking-widest">Salvar como Cotação</h4>
                      <button 
                        onClick={() => setShowSaveQuoteModal(false)}
                        className="text-slate-400 hover:text-slate-600 transition"
                      >
                        ✕
                      </button>
                    </div>
                    <div className="flex flex-col gap-4">
                      <div>
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider block mb-1.5">Nome do Cliente</label>
                        <input 
                          type="text"
                          required
                          value={saveQuoteCustName}
                          onChange={(e) => setSaveQuoteCustName(e.target.value)}
                          placeholder="Digite o nome completo do cliente"
                          className="w-full p-2.5 border bg-slate-50 text-xs font-bold rounded-xl text-slate-800"
                        />
                      </div>
                      <div className="flex justify-end gap-2 border-t pt-3 mt-2">
                        <button
                          type="button"
                          onClick={() => setShowSaveQuoteModal(false)}
                          className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-lg text-xs font-black"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (!saveQuoteCustName.trim()) {
                              alert("O nome do cliente é obrigatório!");
                              return;
                            }
                            const draftItems = cart.map(it => ({
                              id: it.id,
                              name: it.productName,
                              qty: it.quantity,
                              price: it.price
                            }));
                            onSaveQuotation(saveQuoteCustName, draftItems, "Gerado via Balcão PDV");
                            alert("Cotação guardada com sucesso!");
                            handleClearCart();
                            setShowSaveQuoteModal(false);
                          }}
                          className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-black uppercase"
                        >
                          Confirmar e Exportar Orçamento
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Fita Auditoria Movements */}
              <div className="border border-slate-200 rounded-2xl overflow-hidden bg-white shadow-xs">
                <div className="bg-slate-50/80 p-4 border-b border-slate-200">
                  <h4 className="text-xs font-black text-slate-705 uppercase tracking-wider">Fita de Sessão do Caixa</h4>
                </div>
                
                <div className="max-h-[220px] overflow-y-auto divide-y divide-slate-100">
                  {currentSession.movements.map((move, idx) => (
                    <div key={idx} className="p-3.5 flex items-center justify-between hover:bg-slate-50/50 transition-colors">
                      <div className="flex items-center gap-3">
                        <span className={`p-1.5 rounded-lg ${move.type === 'Sangria' ? 'bg-dunor-red/10 text-dunor-red' : 'bg-emerald-50 text-emerald-600'}`}>
                          {move.type === 'Sangria' ? <ArrowDownLeft className="w-4 h-4" /> : <ArrowUpRight className="w-4 h-4" />}
                        </span>
                        <div>
                          <p className="text-xs font-bold text-slate-800">{move.reason}</p>
                          <p className="text-[10px] text-slate-400 tracking-wide mt-0.5">{new Date(move.timestamp).toLocaleTimeString()}</p>
                        </div>
                      </div>
                      
                      <p className={`text-xs font-black tracking-tight ${move.type === 'Sangria' ? 'text-dunor-red' : 'text-emerald-700'}`}>
                        {move.type === 'Sangria' ? '-' : '+'}{move.amount.toLocaleString()} MT
                      </p>
                    </div>
                  ))}
                  {currentSession.movements.length === 0 && (
                    <div className="text-center py-10 text-slate-400 font-semibold text-xs">
                      Não há registros de retiradas (sangrias) ou suprimentos neste turno.
                    </div>
                  )}
                </div>
              </div>

            </div>
          )}
        </div>
      )}

      {/* Cotações Sub-tab */}
      {caixaSubTab === 'cotacoes' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-in fade-in duration-200">
          
          {/* COLUMN LEFT: Create Quotation / Invoice Draft */}
          <div className="lg:col-span-5 flex flex-col gap-4">
            <h4 className="font-extrabold text-[#1e3a8a] text-xs uppercase tracking-wider pb-1 border-b">Preparar Orçamento Comercial / Cotação</h4>
            <form onSubmit={handleCreateQuotation} className="bg-white border rounded-2xl p-5 shadow-xs flex flex-col gap-3.5">
              <div className="relative">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider block mb-1">Nome do Solicitante / Cliente</label>
                <div className="relative">
                  <input 
                    type="text" 
                    required
                    placeholder="Ex: Teófilo Augusto Ribáuè"
                    value={quoteCustomerName}
                    onFocus={() => setShowQuoteCustSuggestions(true)}
                    onBlur={() => {
                      setTimeout(() => setShowQuoteCustSuggestions(false), 200);
                    }}
                    onChange={(e) => {
                      setQuoteCustomerName(e.target.value);
                      setShowQuoteCustSuggestions(true);
                    }}
                    className="w-full text-xs font-bold p-2.5 bg-slate-50 border rounded-lg text-slate-800"
                  />
                  {showQuoteCustSuggestions && (
                    <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-slate-200 rounded-xl shadow-lg z-50 max-h-48 overflow-y-auto divide-y divide-slate-100">
                      {customers
                        .filter(c => c.name.toLowerCase().includes(quoteCustomerName.toLowerCase()))
                        .map(c => (
                          <button
                            key={c.id}
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              setQuoteCustomerName(c.name);
                              setShowQuoteCustSuggestions(false);
                            }}
                            className="w-full text-left px-3 py-2 text-xs font-extrabold text-slate-700 hover:bg-slate-50/80 transition-colors flex items-center justify-between"
                          >
                            <span className="flex items-center gap-2">
                              <span>👤</span> {c.name.toUpperCase()}
                            </span>
                            <span className="text-[8px] font-black bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded uppercase">
                              REGISTRADO
                            </span>
                          </button>
                        ))}
                      
                      {customers.filter(c => c.name.toLowerCase().includes(quoteCustomerName.toLowerCase())).length === 0 && quoteCustomerName.trim() !== '' && (
                        <div className="px-3 py-2 text-xs text-slate-400 font-semibold italic">
                          Novo cliente avulso
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Add item rows to draft */}
              <div className="p-3 bg-slate-50 rounded-xl border flex flex-col gap-3">
                <p className="text-[9px] font-black tracking-wider text-slate-400 uppercase leading-none">Vincular Produtos ao Draft</p>
                <div>
                  <label className="text-[9px] font-black text-slate-550 uppercase block mb-1">Selecione o Produto</label>
                  <select
                    value={selectedQuoteProdId}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSelectedQuoteProdId(val);
                      const prod = products.find(p => p.id === val);
                      if (prod) setQuoteProdPrice(prod.sellingPrice);
                    }}
                    className="w-full text-xs font-semibold p-2 bg-white border rounded-lg text-slate-700"
                  >
                    <option value="">-- Escolha um Item --</option>
                    {products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3.5">
                  <div>
                    <label className="text-[9px] font-black text-slate-505 uppercase block mb-1">Quantidade</label>
                    <input 
                      type="number"
                      value={quoteProdQty}
                      onChange={(e) => setQuoteProdQty(Number(e.target.value) || 1)}
                      className="w-full text-xs font-bold p-1.5 border rounded bg-white text-center text-slate-800"
                    />
                  </div>
                  <div>
                    <label className="text-[9px] font-black text-slate-505 uppercase block mb-1">Preço Cotado (Unit)</label>
                    <input 
                      type="number"
                      value={quoteProdPrice}
                      onChange={(e) => setQuoteProdPrice(Number(e.target.value) || 0)}
                      className="w-full text-xs font-bold p-1.5 border rounded bg-white text-center text-slate-800"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={addProductToQuoteDraft}
                  className="w-full bg-dunor-blue hover:bg-dunor-blue-dark text-white font-extrabold text-[10px] uppercase tracking-wider py-2 rounded-lg transition-colors"
                >
                  Confirmar e Inserir Item
                </button>
              </div>

              <div>
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider block mb-1">Observações Internas</label>
                <textarea 
                  value={quoteObservations}
                  onChange={(e) => setQuoteObservations(e.target.value)}
                  placeholder="Ex: Preço cotado especial com desconto de volume"
                  className="w-full text-xs font-semibold p-2.5 bg-slate-50 border rounded-lg h-16"
                />
              </div>

              {/* Total draft */}
              {quoteDraftItems.length > 0 && (
                <div className="p-3 bg-slate-100 border rounded-xl flex justify-between items-center text-xs font-black">
                  <span>Subtotal Cotação:</span>
                  <span className="text-dunor-blue">
                    {quoteDraftItems.reduce((acc, it) => acc + (it.qty * it.price), 0).toLocaleString()} MT
                  </span>
                </div>
              )}

              <button
                type="submit"
                disabled={quoteDraftItems.length === 0}
                className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black uppercase rounded-xl shadow tracking-wide"
              >
                Salvar Cotação Oficial
              </button>
            </form>
          </div>

          {/* COLUMN RIGHT: Quotation Drawer / Active and PDF list */}
          <div className="lg:col-span-7 flex flex-col gap-4">
            <h4 className="font-extrabold text-[#111827] text-xs uppercase tracking-wider pb-1 border-b">Lista de Provas de Compra / Cotações</h4>
            
            {/* Draft visualizer list check */}
            {quoteDraftItems.length > 0 && (
              <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl flex flex-col gap-2.5">
                <p className="text-[10.5px] font-black text-amber-800 uppercase tracking-wider">Itens vinculados no Rascunho Ativo:</p>
                <div className="divide-y divide-amber-200 bg-white p-3 rounded-xl border border-amber-100 flex flex-col gap-1.5 max-h-[140px] overflow-y-auto">
                  {quoteDraftItems.map((it, index) => (
                    <div key={index} className="flex justify-between items-center text-[11px] font-semibold py-1">
                      <span>{it.name} ({it.qty} un)</span>
                      <div className="flex items-center gap-3">
                        <span className="font-black text-slate-800">{(it.qty * it.price).toLocaleString()} MT</span>
                        <button type="button" onClick={() => removeProductFromQuoteDraft(it.id)} className="text-red-650 hover:underline">remover</button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="divide-y divide-slate-150 border rounded-2xl bg-white overflow-hidden max-h-[450px] overflow-y-auto">
              {quotations.map(q => (
                <div key={q.id} className="p-4 flex items-center justify-between hover:bg-slate-50 transition-colors">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-black text-[#1e3a8a] uppercase tracking-tight">#{q.id.substring(0, 6).toUpperCase()}</span>
                      <span className={`text-[8.5px] font-black px-2 py-0.5 rounded uppercase border ${
                        q.status === 'VENDA CONCLUÍDA' ? 'bg-emerald-50 text-emerald-800 border-emerald-100' : 'bg-red-50 text-red-700 border-red-100'
                      }`}>
                        {q.status || 'Pendente'}
                      </span>
                    </div>
                    <h5 className="text-xs font-black text-slate-805 mt-2">{q.customerName}</h5>
                    <p className="text-[10px] text-slate-450 font-bold mt-0.5">{new Date(q.date).toLocaleString('pt-MZ')}</p>
                    {q.observation && (
                      <p className="text-[9.5px] text-slate-400 italic font-semibold mt-1">Obs: {q.observation}</p>
                    )}
                  </div>

                  <div className="text-right shrink-0 flex flex-col items-end gap-2.5">
                    <div>
                      <span className="text-[9px] font-black text-slate-400 block">TOTAL VALOR</span>
                      <span className="text-xs font-black text-slate-800">{q.total.toLocaleString()} MT</span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => exportQuotationPDF(q)}
                        className="bg-slate-50 hover:bg-slate-100 text-slate-600 font-bold text-[10px] px-2.5 py-1.5 rounded-lg border flex items-center gap-1 shadow-sm uppercase tracking-wider cursor-pointer"
                        title="Exportar documento PDF oficial"
                      >
                        <Download className="w-3 h-3 text-slate-500" /> PDF
                      </button>

                      <button
                        onClick={() => setDeletingQuotationId(q.id)}
                        className="bg-rose-50 hover:bg-rose-100 text-rose-700 font-black text-[10px] px-2.5 py-1.5 rounded-lg border border-rose-200 flex items-center gap-1 shadow-sm uppercase tracking-wider cursor-pointer"
                        title="Excluir esta cotação do sistema"
                      >
                        <Trash2 className="w-3 h-3 text-rose-600" /> Excluir
                      </button>
                    </div>
                  </div>
                </div>
              ))}
              {quotations.length === 0 && (
                <div className="text-center py-20 text-slate-450 font-semibold text-xs">
                  Sem cotações comerciais registradas no momento.
                </div>
              )}
            </div>
          </div>

        </div>
      )}

      {/* Daily Sales history */}
      {caixaSubTab === 'historico_vendas' && (
        <div className="flex flex-col gap-4 animate-in fade-in duration-200">
          <div className="flex justify-between items-center border-b pb-3 mb-2 flex-wrap gap-4">
            <div>
              <h4 className="font-extrabold text-slate-805 text-xs uppercase tracking-wider">Histórico de Transações do Dia</h4>
              <p className="text-[10px] text-slate-400 font-semibold mt-1">Clique para reemitir vias fiscais de comprovativos e recibos do POS.</p>
            </div>
          </div>

          <div className="border border-slate-200 rounded-3xl overflow-hidden bg-white shadow-xs">
            <div className="max-h-[400px] overflow-y-auto divide-y divide-slate-100">
              {sales.slice().reverse().map(sale => (
                <div key={sale.id} className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between hover:bg-slate-50 transition-colors gap-3.5">
                  <div className="min-w-0 pr-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-black text-dunor-blue">{sale.saleNumber}</span>
                      <span className="text-[9px] font-black bg-dunor-blue/15 text-dunor-blue border border-dunor-blue/20 px-2 py-0.5 rounded-md uppercase tracking-wider">{sale.paymentMethod}</span>
                    </div>

                    <h5 className="text-xs font-extrabold text-slate-800 truncate mt-2">{sale.customerName || 'Cliente Ocasional / Caixa Geral'}</h5>
                    
                    {/* Items subtitle rendering */}
                    <p className="text-[10.5px] text-slate-500 mt-1 font-semibold leading-relaxed">
                      {sale.items.map(it => `${it.quantity}x ${it.productName}`).join(', ')}
                    </p>
                    
                    <p className="text-[10px] text-slate-400 font-bold mt-1.5 uppercase">{new Date(sale.date).toLocaleString('pt-MZ')}</p>
                  </div>

                  <div className="text-right shrink-0 flex sm:flex-col items-start sm:items-end justify-between sm:justify-center gap-2 border-t sm:border-0 pt-2 sm:pt-0">
                    <div>
                      <span className="text-[8.5px] font-black text-slate-400 block uppercase">VALOR TOTAL</span>
                      <span className="text-sm font-black text-slate-800">{sale.total.toLocaleString()} MT</span>
                    </div>

                    <button
                      onClick={() => generateReceiptPDF(sale)}
                      className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-black text-[9.5px] uppercase tracking-wider px-3.5 py-1.5 rounded-xl border border-slate-200 flex items-center gap-1 transition-all"
                    >
                      <Printer className="w-3.5 h-3.5" /> Reemitir Comprovativo
                    </button>
                  </div>
                </div>
              ))}
              {sales.length === 0 && (
                <div className="text-center py-24 text-slate-400 font-bold">
                  <FileText className="w-10 h-10 mx-auto mb-2 text-slate-300 stroke-1" />
                  Nenhuma venda faturada no POS hoje.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Absolute overlay for flying cart particles */}
      <div className="fixed inset-0 pointer-events-none z-[9999]">
        {flyingParticles.map(p => (
          <div key={p.id} className="absolute inset-0 pointer-events-none">
            <motion.div
              initial={{ 
                x: p.startX - 18, 
                y: p.startY - 18, 
                scale: 0.8, 
                opacity: 1,
                rotate: 0 
              }}
              animate={{ 
                x: p.targetX - 18, 
                y: p.targetY - 18, 
                scale: [0.8, 1.4, 0.4], 
                opacity: [1, 1, 0.3],
                rotate: 540 
              }}
              transition={{ 
                duration: 0.65, 
                ease: [0.16, 1, 0.3, 1]
              }}
              onAnimationComplete={() => handleParticleAnimationComplete(p.id)}
              className="absolute w-9 h-9 pointer-events-none flex items-center justify-center bg-dunor-blue text-white rounded-full shadow-lg shadow-dunor-blue/40 border border-white"
            >
              <ShoppingCart className="w-4 h-4 text-white" />
              
              {/* Dynamic "+1" blooming text particle next to it */}
              <motion.div
                initial={{ opacity: 1, scale: 0.8, y: 0 }}
                animate={{ opacity: 0, scale: 1.2, y: -25 }}
                transition={{ duration: 0.5, ease: "easeOut" }}
                className="absolute -top-7 left-1 bg-white border border-slate-200 text-emerald-600 text-[10px] font-black px-2 py-0.5 rounded-full shadow-md shrink-0 select-none whitespace-nowrap"
              >
                +1 🛒
              </motion.div>
            </motion.div>
          </div>
        ))}
      </div>

      {showImportQuoteModal && (
        <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 border shadow-2xl max-w-lg w-full animate-in zoom-in-95 duration-150 relative">
            <h5 className="text-xs font-black text-slate-400 uppercase tracking-widest border-b pb-2 mb-4">📋 Importar Cotação Ativa</h5>
            
            <div className="flex flex-col gap-3.5 max-h-[350px] overflow-y-auto mb-4 pr-1">
              {quotations.filter(q => q.status === 'Pendente').map(q => (
                <div 
                  key={q.id} 
                  className="p-3 bg-white border border-slate-200 rounded-xl flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 hover:border-dunor-blue hover:bg-slate-50 transition-all shadow-xs"
                >
                  <div className="flex-grow">
                    <span className="text-[10px] font-black text-dunor-blue bg-dunor-blue/10 px-2 py-0.5 rounded uppercase">
                      ID: {q.id}
                    </span>
                    <h4 className="font-extrabold text-slate-800 text-xs mt-1.5">{q.customerName}</h4>
                    <p className="text-[10px] text-slate-400 font-bold mt-1">Data: {new Date(q.date).toLocaleDateString('pt-MZ')} - Total: {q.total.toLocaleString()} MT</p>
                    <div className="mt-2 text-[10px] text-slate-500 font-medium">
                      {q.items.map(it => `${it.productName} (×${it.quantity})`).join(', ')}
                    </div>
                  </div>
                  
                  <button
                    type="button"
                    onClick={() => {
                      const newCartItems: SaleItem[] = q.items.map(it => ({
                        id: it.id,
                        productName: it.productName,
                        quantity: it.quantity,
                        price: it.price,
                        total: it.total
                      }));
                      setCart(newCartItems);
                      setLinkedQuotationId(q.id);
                      
                      const matchedCust = customers.find(c => c.name.toLowerCase() === q.customerName.toLowerCase());
                      if (matchedCust) setSelectedCustomer(matchedCust);
                      setShowImportQuoteModal(false);
                      alert(`Cotação de ${q.customerName} importada para o PDV com sucesso!`);
                    }}
                    className="shrink-0 bg-slate-900 hover:bg-slate-850 text-white font-extrabold text-[10px] px-3.5 py-2.5 rounded-xl uppercase tracking-wider transition-all"
                  >
                    Carregar no Carrinho
                  </button>
                </div>
              ))}
              {quotations.filter(q => q.status === 'Pendente').length === 0 && (
                <div className="text-center py-10 text-slate-400">
                  <p className="text-xs font-bold">Nenhuma cotação com status "Pendente" foi encontrada.</p>
                </div>
              )}
            </div>

            <div className="flex justify-end border-t pt-3 mt-2">
              <button 
                type="button" 
                onClick={() => setShowImportQuoteModal(false)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-lg text-xs font-bold"
              >
                Voltar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* EXCLUDE QUOTATION CONFIRM CUSTOM MODAL */}
      <AnimatePresence>
        {deletingQuotationId && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-[9999] animate-in fade-in duration-200">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              transition={{ type: "spring", stiffness: 350, damping: 25 }}
              className="bg-white rounded-3xl border border-slate-100 shadow-2xl max-w-sm w-full p-6 flex flex-col gap-4 text-center items-center"
            >
              <div className="w-14 h-14 bg-red-100 rounded-full flex items-center justify-center text-red-600 shrink-0 animate-pulse">
                <Trash2 className="w-6 h-6 stroke-[2]" />
              </div>
              <div>
                <span className="text-[9px] font-black text-rose-600 bg-rose-50 border border-rose-200 px-3 py-1 rounded-full tracking-wider uppercase inline-block mb-3 select-none">
                  Excluir Cotação
                </span>
                <p className="text-slate-800 text-xs font-black uppercase tracking-normal leading-relaxed">
                  Tem certeza que deseja excluir esta cotação para "{quotations.find(item => item.id === deletingQuotationId)?.customerName || 'Cliente'}"?
                </p>
                <p className="text-slate-450 text-[10px] font-bold mt-2 leading-relaxed">
                  Esta ação é permanente e removerá o rascunho de cotação comercial do seu arquivo de forma irreversível.
                </p>
              </div>
              <div className="flex gap-2 w-full mt-2">
                <button
                  type="button"
                  onClick={() => setDeletingQuotationId(null)}
                  className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl text-xs font-black uppercase transition-colors cursor-pointer text-sans"
                >
                  Voltar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDeleteQuotation(deletingQuotationId);
                    setDeletingQuotationId(null);
                  }}
                  className="flex-1 py-2.5 bg-red-650 hover:bg-red-750 text-white rounded-xl text-xs font-black uppercase transition-colors shadow-lg shadow-red-600/15 cursor-pointer text-sans"
                >
                  Sim, Excluir
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* SUCCESS SALE CUSTOM INTERACTIVE MODAL */}
      <AnimatePresence>
        {successSale && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-[9999] animate-in fade-in duration-200">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              transition={{ type: "spring", stiffness: 350, damping: 25 }}
              className="bg-white rounded-3xl border border-slate-100 shadow-2xl max-w-sm w-full p-6 flex flex-col gap-4 text-center items-center"
            >
              {/* Green checkmark active animation */}
              <div className="relative flex items-center justify-center my-3">
                <motion.div 
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: [1, 1.35, 1], opacity: [0.1, 0.25, 0.1] }}
                  transition={{ repeat: Infinity, duration: 2, ease: "easeInOut" }}
                  className="absolute w-24 h-24 bg-emerald-500 rounded-full"
                />
                <motion.div 
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: [1, 1.18, 1], opacity: [0.2, 0.35, 0.2] }}
                  transition={{ repeat: Infinity, duration: 1.5, ease: "easeInOut" }}
                  className="absolute w-20 h-20 bg-emerald-500 rounded-full"
                />
                <motion.div 
                  initial={{ scale: 0, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: "spring", stiffness: 300, damping: 15 }}
                  className="relative w-14 h-14 bg-emerald-500 rounded-full flex items-center justify-center border-4 border-emerald-400 shadow-xl shadow-emerald-500/30"
                >
                  <motion.svg 
                    xmlns="http://www.w3.org/2000/svg" 
                    fill="none" 
                    viewBox="0 0 24 24" 
                    stroke="currentColor" 
                    className="w-8 h-8 text-white stroke-[3.5]"
                    initial={{ pathLength: 0, scale: 0.5 }}
                    animate={{ pathLength: 1, scale: 1 }}
                    transition={{ duration: 0.5, delay: 0.2, type: "spring", stiffness: 200, damping: 12 }}
                  >
                    <motion.path 
                      strokeLinecap="round" 
                      strokeLinejoin="round" 
                      d="M5 13l4 4L19 7" 
                    />
                  </motion.svg>
                </motion.div>
              </div>

              <div>
                <span className="text-[9px] font-black text-emerald-600 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full tracking-wider uppercase">
                  REGISTO DE VENDA CONCLUÍDO
                </span>
                <h3 className="text-base font-black text-slate-850 mt-3 uppercase tracking-tight leading-none">
                  VENDA EXECUTADA!
                </h3>
                <p className="text-slate-400 text-[10.5px] font-semibold mt-1">
                  O registro foi gravado com êxito na Dunor Engenharia.
                </p>
              </div>

              {/* Monospace invoice-like brief sheet */}
              <div className="w-full bg-slate-50 border border-slate-200 rounded-2xl p-4 text-left flex flex-col gap-2 font-mono">
                <div className="flex justify-between items-center text-[10.5px] border-b border-slate-200 pb-2">
                  <span className="text-slate-400 font-bold">Nº DE CONTROLE:</span>
                  <span className="text-slate-800 font-black">{successSale.saleNumber}</span>
                </div>

                <div className="flex justify-between items-start text-[10.5px]">
                  <span className="text-slate-400 font-bold shrink-0">CLIENTE COMPRADOR:</span>
                  <span className="text-slate-700 font-black text-right truncate max-w-[60%]">{successSale.customerName}</span>
                </div>

                <div className="flex justify-between items-center text-[10.5px]">
                  <span className="text-slate-400 font-bold">PAGAMENTO:</span>
                  <span className="text-slate-750 font-black tracking-wider uppercase text-[9.5px] bg-slate-200 px-2 py-0.5 rounded">
                    {successSale.paymentMethod}
                  </span>
                </div>

                {successSale.receivedAmount !== undefined && successSale.receivedAmount > 0 && (
                  <div className="flex justify-between items-center text-[10.5px]">
                    <span className="text-slate-400 font-bold">VALOR ENTREGUE:</span>
                    <span className="text-slate-700 font-black">{successSale.receivedAmount.toLocaleString()} MT</span>
                  </div>
                )}

                {successSale.change !== undefined && successSale.change > 0 && (
                  <div className="flex justify-between items-center text-[10.5px] text-emerald-850 font-extrabold bg-emerald-50 border border-emerald-100 p-1 rounded-lg">
                    <span>TROCO AO CLIENTE:</span>
                    <span className="font-black text-xs">{successSale.change.toLocaleString()} MT</span>
                  </div>
                )}

                <div className="flex justify-between items-center text-xs font-black text-slate-800 border-t border-slate-200 pt-2">
                  <span>TOTAL COBRADO:</span>
                  <span className="text-slate-900 font-black text-sm">{successSale.total.toLocaleString()} MT</span>
                </div>
              </div>

              {/* Interactive buttons */}
              <div className="w-full flex flex-col gap-2 mt-2">
                <button
                  type="button"
                  onClick={() => generateReceiptPDF(successSale)}
                  className="w-full bg-slate-900 hover:bg-slate-850 text-white font-black text-[10px] uppercase py-3 px-4 rounded-xl shadow-md shadow-slate-900/10 transition-all flex items-center justify-center gap-2 cursor-pointer h-10.5"
                >
                  <Printer className="w-4 h-4" />
                  Imprimir Comprovativo (PDF)
                </button>

                <button
                  type="button"
                  onClick={() => setSuccessSale(null)}
                  className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-black text-[10px] uppercase py-3 px-4 rounded-xl shadow-md shadow-emerald-500/15 transition-all flex items-center justify-center gap-1.5 cursor-pointer h-10.5"
                >
                  <Check className="w-4 h-4" />
                  Iniciar Nova Venda
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
