import React, { useState, useEffect } from 'react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { 
  Building, Wallet, AlertTriangle, ArrowRightLeft, Trash2, Edit2, X,
  Plus, Check, Award, Calculator, TrendingUp, TrendingDown, HelpCircle, FileText, Download,
  Table, Search
} from 'lucide-react';
import { Product, CashSession, InternalUse, PurchaseBudget, Sale, Supplier } from '../types';
import { dbService } from '../services/dbService';

interface ModuloGestaoProps {
  products: Product[];
  currentSession: CashSession | null;
  poupancaBalance: number;
  onUpdatePoupanca: (val: number) => void;
  internalUses: InternalUse[];
  onAddInternalUse: (item: InternalUse) => void;
  onDeleteInternalUse: (id: string) => void;
  onDeductStock: (productId: string, qty: number) => void;
  sales?: Sale[];
  onRefreshProducts?: () => void;
}

export function ModuloGestao({
  products,
  currentSession,
  poupancaBalance,
  onUpdatePoupanca,
  internalUses,
  onAddInternalUse,
  onDeleteInternalUse,
  onDeductStock,
  sales = [],
  onRefreshProducts
}: ModuloGestaoProps) {
  // Local state for active purchase budgets
  const [budgets, setBudgets] = useState<PurchaseBudget[]>([]);
  const [gestaoSubTab, setGestaoSubTab] = useState<'orcamentos' | 'fornecedores'>('orcamentos');
  const [fornecedoresFilter, setFornecedoresFilter] = useState<'todos' | 'namicopo' | 'serralharia' | 'domestico'>('todos');

  // Supplier Management States
  const [fornecedores, setFornecedores] = useState<Supplier[]>(() => dbService.getFornecedores());
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
  const [showAddSupplierModal, setShowAddSupplierModal] = useState(false);

  // Form Fields for Add/Edit Supplier
  const [supNome, setSupNome] = useState('');
  const [supNuit, setSupNuit] = useState('');
  const [supContacto, setSupContacto] = useState('');
  const [supLocal, setSupLocal] = useState('');
  const [supProdutos, setSupProdutos] = useState('');
  const [supHorario, setSupHorario] = useState('08:00 - 17:00');
  const [supEmail, setSupEmail] = useState('');
  const [supFuncionarios, setSupFuncionarios] = useState('');

  const startEditingSupplier = (sup: Supplier) => {
    setEditingSupplier(sup);
    setSupNome(sup.nome);
    setSupNuit(sup.nuit);
    setSupContacto(sup.contacto);
    setSupLocal(sup.local);
    setSupProdutos(sup.produtos);
    setSupHorario(sup.horario);
    setSupEmail(sup.email || '');
    setSupFuncionarios(sup.funcionarios ? sup.funcionarios.map(f => f.nome).join(', ') : '');
    setShowAddSupplierModal(true);
  };

  const clearSupplierForm = () => {
    setEditingSupplier(null);
    setSupNome('');
    setSupNuit('');
    setSupContacto('');
    setSupLocal('');
    setSupProdutos('');
    setSupHorario('08:00 - 17:00');
    setSupEmail('');
    setSupFuncionarios('');
    setShowAddSupplierModal(false);
  };

  const handleSaveSupplier = (e: React.FormEvent) => {
    e.preventDefault();
    if (!supNome.trim()) {
      alert("Por favor insira o nome do fornecedor.");
      return;
    }

    const supplierData: Supplier = {
      id: editingSupplier ? editingSupplier.id : 'forn_' + Math.random().toString(36).substr(2, 9),
      nome: supNome.trim(),
      nuit: supNuit.trim(),
      contacto: supContacto.trim(),
      local: supLocal.trim(),
      produtos: supProdutos.trim(),
      horario: supHorario.trim(),
      email: supEmail.trim() || undefined,
      funcionarios: supFuncionarios ? supFuncionarios.split(',').map(name => ({
        nome: name.trim(),
        contacto: 'N/A',
        cargo: 'Equipe/Colaborador'
      })).filter(col => col.nome) : []
    };

    dbService.saveFornecedor(supplierData);
    const updated = dbService.getFornecedores();
    setFornecedores(updated);
    clearSupplierForm();

    dbService.logActivity('FINANCEIRO', `Fornecedor ${supplierData.nome} ${editingSupplier ? 'atualizado' : 'cadastrado'} com sucesso.`);
    alert(`Fornecedor "${supplierData.nome}" salvo.`);
  };

  const handleDeleteSupplier = (id: string, nome: string) => {
    const confirmAction = () => {
      dbService.deleteFornecedor(id);
      const updated = dbService.getFornecedores();
      setFornecedores(updated);
      dbService.logActivity('FINANCEIRO', `Fornecedor ${nome} removido do sistema.`);
      if ((window as any).safeAlert) {
        (window as any).safeAlert(`Fornecedor "${nome}" foi removido do sistema.`, "Sucesso");
      } else {
        alert(`Fornecedor "${nome}" foi removido do sistema.`);
      }
    };

    if ((window as any).safeConfirm) {
      (window as any).safeConfirm(
        `Deseja realmente remover permanentemente o fornecedor "${nome}" do cadastro?`,
        confirmAction,
        "Remover Fornecedor"
      );
    } else if (confirm(`Deseja realmente remover permanentemente o fornecedor "${nome}" do cadastro?`)) {
      confirmAction();
    }
  };

  const filteredFornecedores = fornecedores.filter(f => {
    if (fornecedoresFilter === 'todos') return true;
    if (fornecedoresFilter === 'namicopo') {
      return f.nome === 'SIYAD COMERCIAL' || f.nome === 'ABDRIRIZAK MOHAMED ALI' || f.nome === 'CONSTRUÇÃO & DESIGN, LDA (Loja INGCO)';
    }
    if (fornecedoresFilter === 'serralharia') {
      return f.nome === 'GANT TRADING, SOCIEDADE UNIPESSOAL, LDA' || f.nome === 'JIMALE COMERCIAL' || f.nome === 'IBRAHM MOHAMED AHMED, EI' || f.nome === 'MUSA UNIDADE, EI';
    }
    if (fornecedoresFilter === 'domestico') {
      return f.nome === 'SHIV COMERCIAL' || f.nome === 'DOYOW COMERCIAL';
    }
    return true;
  });

  // Budget Creation States
  const [showAddBudgetModal, setShowAddBudgetModal] = useState(false);
  const [newBudgetSupplier, setNewBudgetSupplier] = useState(() => fornecedores[0]?.nome || 'Pendente');
  const [newBudgetCash, setNewBudgetCash] = useState<number>(10000);
  const [newBudgetItems, setNewBudgetItems] = useState<Array<{ id: string, productName: string, quantity: number, estimatedPrice: number, total: number }>>([]);
  const [selectedBudgetProdId, setSelectedBudgetProdId] = useState('');
  const [newBudgetProdQty, setNewBudgetProdQty] = useState(1);
  const [newBudgetProdPrice, setNewBudgetProdPrice] = useState(0);
  const [newBudgetProductSearch, setNewBudgetProductSearch] = useState('');
  const [newBudgetDate, setNewBudgetDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [newBudgetTravelPersonal, setNewBudgetTravelPersonal] = useState<number>(0);
  const [newBudgetTravelLoaders, setNewBudgetTravelLoaders] = useState<number>(0);
  const [newBudgetTravelTransport, setNewBudgetTravelTransport] = useState<number>(0);
  
  // Modals and form states
  const [showPoupancaModal, setShowPoupancaModal] = useState(false);
  const [poupancaAction, setPoupancaAction] = useState<'depositar' | 'retirar'>('depositar');
  const [poupancaAmount, setPoupancaAmount] = useState<number>(0);

  const [useCategory, setUseCategory] = useState<'MANUTENCAO' | 'ALUGUEL' | 'PERDA_DANOS' | 'OUTROS'>('MANUTENCAO');
  const [useProductId, setUseProductId] = useState('');
  const [useProductQty, setUseProductQty] = useState(1);
  const [useValue, setUseValue] = useState<number>(0);
  const [useReason, setUseReason] = useState('');

interface FinalizeProductItem {
  id: string;
  productName: string;
  quantity: number;
  estimatedPrice: number;
  actualPrice: number;
  stockBefore: number;
  unit: string;
}

  // Individual purchase finalizer modal states
  const [selectedBudgetToFinalize, setSelectedBudgetToFinalize] = useState<PurchaseBudget | null>(null);
  const [travelExpensePersonal, setTravelExpensePersonal] = useState<number>(0);
  const [travelExpenseLoaders, setTravelExpenseLoaders] = useState<number>(0);
  const [travelExpenseTransport, setTravelExpenseTransport] = useState<number>(0);
  const [travelExpenseLosses, setTravelExpenseLosses] = useState<number>(0);
  const [travelSupplierPriceChange, setTravelSupplierPriceChange] = useState<number>(0);
  const [finalizeItems, setFinalizeItems] = useState<FinalizeProductItem[]>([]);
  const [compradorResponsavel, setCompradorResponsavel] = useState('Simon Carlos');

  // Sync travel expenses input on load of individual budget
  useEffect(() => {
    if (selectedBudgetToFinalize) {
      setTravelExpensePersonal(selectedBudgetToFinalize.travelPersonal || 0);
      setTravelExpenseLoaders(selectedBudgetToFinalize.travelLoaders || 0);
      setTravelExpenseTransport(selectedBudgetToFinalize.travelTransport || 0);
      setTravelExpenseLosses(0);
      setTravelSupplierPriceChange(0);

      const mapped = selectedBudgetToFinalize.items.map(item => {
        const prod = products.find(p => p.id === item.id || p.name.toUpperCase() === item.productName.toUpperCase());
        return {
          id: prod ? prod.id : item.id,
          productName: item.productName,
          quantity: item.quantity,
          estimatedPrice: item.estimatedPrice,
          actualPrice: item.estimatedPrice,
          stockBefore: prod ? prod.stock : 0,
          unit: prod ? prod.unit : 'un'
        };
      });
      setFinalizeItems(mapped);
      setCompradorResponsavel('Simon Carlos');
    }
  }, [selectedBudgetToFinalize, products]);

  // Monthly report modal
  const [showMonthlyReport, setShowMonthlyReport] = useState(false);

  // Load budgets on init and on budget changes
  useEffect(() => {
    reloadBudgetsList();
  }, []);

  const reloadBudgetsList = () => {
    const existing = dbService.getPurchaseBudgets();
    if (existing.length === 0) {
      // Create seed purchase budgets matching the Dunor setup
      const seed: PurchaseBudget[] = [
        {
          id: 'pb_seed1',
          date: new Date(Date.now() - 3600000 * 12).toISOString(),
          supplierName: 'GANT TRADING, SOCIEDADE UNIPESSOAL, LIMITADA',
          items: [
            { id: 'p30b', productName: 'CHAPA DE ZINCO (GALVANIZADA)', quantity: 10, estimatedPrice: 2400, total: 24000 }
          ],
          total: 24000,
          availableCash: 25000
        },
        {
          id: 'pb_seed2',
          date: new Date(Date.now() - 3600000 * 24).toISOString(),
          supplierName: 'IBRAHM MOHAMED AHMED, EI',
          items: [
            { id: 'p46', productName: 'ENXADA', quantity: 150, estimatedPrice: 110, total: 16500 }
          ],
          total: 16500,
          availableCash: 18000
        }
      ];
      seed.forEach(b => dbService.savePurchaseBudget(b));
      setBudgets(seed);
    } else {
      setBudgets(existing);
    }
  };

  // Safe fetch of sales for stats
  const salesList = sales.length > 0 ? sales : dbService.getSales();

  // TOP SCORECARDS CALCULATIONS
  const currentCaixaExpected = currentSession ? currentSession.expectedBalance : 0;

  // Total balance: accumulated sales of the last 7 days vs 30 days
  const nowMs = Date.now();
  const salesLast7Days = salesList.filter(s => (nowMs - new Date(s.date).getTime()) <= 3600000 * 24 * 7);
  const salesLast30Days = salesList.filter(s => (nowMs - new Date(s.date).getTime()) <= 3600000 * 24 * 30);
  const totalSales7Days = salesLast7Days.reduce((acc, s) => acc + s.total, 0);
  const totalSales30Days = salesLast30Days.reduce((acc, s) => acc + s.total, 0);

  // Maintenance/Operational despesas
  const totalMaintenanceExpenses = internalUses.reduce((acc, item) => acc + item.value, 0);

  // Compras active total allocated budget
  const totalActiveBudgetsAvailable = budgets.reduce((acc, b) => acc + b.availableCash, 0);

  const handleAddProductToBudgetDraft = () => {
    if (!selectedBudgetProdId) {
      alert("Selecione um produto!");
      return;
    }
    const prod = products.find(p => p.id === selectedBudgetProdId);
    if (!prod) return;
    
    const exists = newBudgetItems.find(item => item.id === selectedBudgetProdId);
    if (exists) {
      alert("Este produto já foi adicionado ao orçamento!");
      return;
    }

    const price = newBudgetProdPrice || prod.purchasePrice || 0;
    const item = {
      id: prod.id,
      productName: prod.name,
      quantity: newBudgetProdQty,
      estimatedPrice: price,
      total: newBudgetProdQty * price
    };

    setNewBudgetItems([...newBudgetItems, item]);
    setSelectedBudgetProdId('');
    setNewBudgetProdQty(1);
    setNewBudgetProdPrice(0);
  };

  const handleRemoveItemFromBudgetDraft = (id: string) => {
    setNewBudgetItems(newBudgetItems.filter(item => item.id !== id));
  };

  const handleAddBudgetSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (newBudgetItems.length === 0) {
      alert("Adicione pelo menos um item ao orçamento!");
      return;
    }
    const totalEstimate = newBudgetItems.reduce((acc, item) => acc + item.total, 0);
    // Calculated cost including travel:
    const totalWithTravel = totalEstimate + (newBudgetTravelPersonal || 0) + (newBudgetTravelLoaders || 0) + (newBudgetTravelTransport || 0);
    const allocatedCash = Math.max(newBudgetCash, totalWithTravel);

    const newPb: PurchaseBudget = {
      id: 'pb_user_' + Math.random().toString(36).substr(2, 9),
      date: new Date(newBudgetDate + 'T12:00:00').toISOString(),
      supplierName: newBudgetSupplier,
      items: newBudgetItems,
      total: totalEstimate,
      availableCash: allocatedCash,
      travelPersonal: newBudgetTravelPersonal,
      travelLoaders: newBudgetTravelLoaders,
      travelTransport: newBudgetTravelTransport
    };

    dbService.savePurchaseBudget(newPb);
    reloadBudgetsList();
    setShowAddBudgetModal(false);
    setNewBudgetItems([]);
    setNewBudgetCash(10000);
    setNewBudgetTravelPersonal(0);
    setNewBudgetTravelLoaders(0);
    setNewBudgetTravelTransport(0);
    setNewBudgetProductSearch('');
    setNewBudgetDate(new Date().toISOString().split('T')[0]);
    dbService.logActivity('COFRE', `Orçamento de compra criado p/ ${newBudgetSupplier}. Verba: ${allocatedCash} MT.`);
    alert("Orçamento de Compra guardado com sucesso!");
  };


  // Poupanca deposit submit
  const handlePoupancaSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (poupancaAmount <= 0) {
      alert("Por favor, indique um valor comercial válido.");
      return;
    }

    if (poupancaAction === 'depositar') {
      onUpdatePoupanca(poupancaBalance + poupancaAmount);
      dbService.logActivity('FINANCEIRO', `Depósito de ${poupancaAmount} MT adicionado à Poupança.`);
      alert(`Poupança aumentada em +${poupancaAmount} MT!`);
    } else {
      if (poupancaAmount > poupancaBalance) {
        alert("Saldo de poupança insuficiente para esta retirada!");
        return;
      }
      onUpdatePoupanca(poupancaBalance - poupancaAmount);
      dbService.logActivity('FINANCEIRO', `Retirada de ${poupancaAmount} MT efetuada da Poupança.`);
      alert(`Retirada de -${poupancaAmount} MT processada!`);
    }

    setPoupancaAmount(0);
    setShowPoupancaModal(false);
  };


  // Clean form submits for Use Internal
  const handleInternalUseSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (useValue <= 0) {
      alert("Por favor, introduza um valor estimado válido.");
      return;
    }
    if (!useReason.trim()) {
      alert("Por favor, introduza uma justificativa mandaória.");
      return;
    }

    // Handlers
    let computedDesc = useReason;
    if (useCategory === 'PERDA_DANOS' && useProductId) {
      const p = products.find(prod => prod.id === useProductId);
      if (p) {
        if (useProductQty > p.stock) {
          alert(`Estoque insuficiente! O produto ${p.name} dispõe apenas de ${p.stock} unidades.`);
          return;
        }
        // Deduct from stock
        onDeductStock(useProductId, useProductQty);
        computedDesc = `[BAIXA DE ESTOQUE] Removido ${useProductQty} unidades de "${p.name}". Motivo: ${useReason}`;
      }
    }

    const newItem: InternalUse = {
      id: 'iu_' + Math.random().toString(36).substr(2, 9),
      date: new Date().toISOString(),
      value: useValue,
      type: useCategory,
      category: useCategory,
      description: computedDesc
    };

    onAddInternalUse(newItem);
    dbService.logActivity('DESPESA', `Saída para Uso Interno registrada: ${newItem.value} MT. Categoria: ${newItem.type}`);
    
    // Clear forms
    setUseValue(0);
    setUseReason('');
    setUseProductId('');
    setUseProductQty(1);
    alert("Saída para uso interno lançada com absoluto sucesso!");
  };


  // INDIVIDUAL PURCHASE BUDGET FINALIZER CALCULATIONS
  const handleFinalizePurchaseSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBudgetToFinalize) return;

    const budget = selectedBudgetToFinalize;
    
    // Expenses
    const transportTotal = travelExpensePersonal + travelExpenseLoaders + travelExpenseTransport;
    const lossTotal = travelExpenseLosses;
    
    // Calculate total from actually customized items
    const finalSupplierPaid = finalizeItems.reduce((acc, it) => acc + (it.actualPrice * it.quantity), 0);
    const globalActualExpense = finalSupplierPaid + transportTotal + lossTotal;
    const remainingCashLeft = budget.availableCash - globalActualExpense;

    // 1. Replenish product stock & update purchasing cost
    finalizeItems.forEach(item => {
      const p = products.find(prod => prod.id === item.id);
      if (p) {
        // update stock with actual quantity
        p.stock = p.stock + item.quantity;
        // update actual price paid as purchasePrice
        p.purchasePrice = item.actualPrice;
        dbService.saveProduct(p);
      }
    });

    if (onRefreshProducts) {
      onRefreshProducts();
    }

    // 2. Add remaining to Savings / Poupança
    if (remainingCashLeft > 0) {
      onUpdatePoupanca(poupancaBalance + remainingCashLeft);
    } else if (remainingCashLeft < 0) {
      const deficit = Math.abs(remainingCashLeft);
      if (poupancaBalance >= deficit) {
        onUpdatePoupanca(poupancaBalance - deficit);
      }
    }

    // 3. Register travel operational cost as an internal expense
    if (transportTotal > 0) {
      const travelExpenseItem: InternalUse = {
        id: 'iu_travel_' + Math.random().toString(36).substr(2, 9),
        date: new Date().toISOString(),
        value: transportTotal,
        type: 'OUTROS',
        category: 'OUTROS',
        description: `Custos Operacionais de Trajeto / Viagem de Reposição de Mercadoria (${budget.supplierName}). Comprador: ${compradorResponsavel}. Uso Pessoal: ${travelExpensePersonal} MT, Carga/Ajudantes: ${travelExpenseLoaders} MT, Transporte: ${travelExpenseTransport} MT.`
      };
      onAddInternalUse(travelExpenseItem);
    }

    // 4. Log to Audit
    dbService.logActivity(
      'FORNECEDOR', 
      `Compra Finalizada: ${budget.supplierName}. Itens repostos no silo. Responsável: ${compradorResponsavel}. Fundo Inicial: ${budget.availableCash} MT, Custo de Compra: ${finalSupplierPaid} MT, Despesas Viagem: ${transportTotal} MT. Sobra de ${remainingCashLeft} MT transferida para Poupança.`
    );

    // Generate PDFs and Excels automatically
    exportInventarioRecebidoPDF(budget, finalizeItems, compradorResponsavel, travelExpensePersonal, travelExpenseLoaders, travelExpenseTransport, travelExpenseLosses);
    exportInventarioRecebidoExcel(budget, finalizeItems, compradorResponsavel, travelExpensePersonal, travelExpenseLoaders, travelExpenseTransport, travelExpenseLosses);
    
    exportInventarioAnteriorPDF(budget, finalizeItems, compradorResponsavel, travelExpensePersonal, travelExpenseLoaders, travelExpenseTransport, travelExpenseLosses);
    exportInventarioAnteriorExcel(budget, finalizeItems, compradorResponsavel, travelExpensePersonal, travelExpenseLoaders, travelExpenseTransport, travelExpenseLosses);

    // 5. Delete or update the purchase budget
    dbService.deletePurchaseBudget(budget.id);
    reloadBudgetsList();

    // 6. Alert user of successful replenishment & reports
    alert(`Pedido de Reposição Finalizado!\n\n- Produtos repostos com sucesso no Silo de Estoque.\n- Preços de compra atualizados no cadastro.\n- Custo Operacional Viagem Registrado: ${transportTotal} MT\n- Sobra de Capital depositada na Poupança: ${remainingCashLeft} MT\n- Inventários de Mercadoria Recebida e Anterior exportados automaticamente em PDF e Excel!`);

    // Reset fields
    setSelectedBudgetToFinalize(null);
    setTravelExpensePersonal(0);
    setTravelExpenseLoaders(0);
    setTravelExpenseTransport(0);
    setTravelExpenseLosses(0);
    setTravelSupplierPriceChange(0);
  };

  const exportInventarioRecebidoPDF = (
    budget: PurchaseBudget,
    items: FinalizeProductItem[],
    comprador: string,
    pessoal: number,
    ajudantes: number,
    transporte: number,
    perdas: number
  ) => {
    const doc = new jsPDF();
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(16);
    doc.setTextColor(26, 54, 93);
    doc.text('FERRAGEM DUNOR - RIBÁUÈ', 14, 20);
    
    doc.setFontSize(11);
    doc.setFont('Helvetica', 'normal');
    doc.setTextColor(51, 65, 85);
    doc.text('Silo e Controle de Estoque de Mercadorias', 14, 26);
    doc.text('INVENTÁRIO DE MERCADORIA RECEBIDA', 14, 32);
    doc.line(14, 35, 196, 35);
    
    doc.setFontSize(9.5);
    doc.text(`Data Operação: ${new Date().toLocaleString()}`, 14, 43);
    doc.text(`Fornecedor: ${budget.supplierName}`, 14, 49);
    doc.text(`Comprador Responsável: ${comprador}`, 14, 55);
    doc.text(`ID Orçamento: ${budget.id}`, 14, 61);
    
    const transportTotal = pessoal + ajudantes + transporte;
    const finalSupplierPaid = items.reduce((acc, x) => acc + (x.actualPrice * x.quantity), 0);
    
    doc.text(`Fundo Alocado: ${budget.availableCash.toLocaleString()} MT`, 120, 43);
    doc.text(`Pago Fornecedor: ${finalSupplierPaid.toLocaleString()} MT`, 120, 49);
    doc.text(`Despesas Viagem: ${transportTotal.toLocaleString()} MT`, 120, 55);
    doc.text(`Perdas Registradas: ${perdas.toLocaleString()} MT`, 120, 61);
    
    const tableColumn = ["Produto", "Quant. Recebida", "Preço Estimado", "Preço Real Pago", "Diferença", "Total Pago"];
    const tableRows = items.map(it => {
      const diff = it.actualPrice - it.estimatedPrice;
      const compSinal = diff > 0 ? `+${diff} MT` : diff < 0 ? `${diff} MT` : 'Equiparado';
      return [
        it.productName,
        `${it.quantity} ${it.unit}`,
        `${it.estimatedPrice.toLocaleString()} MT`,
        `${it.actualPrice.toLocaleString()} MT`,
        compSinal,
        `${(it.actualPrice * it.quantity).toLocaleString()} MT`
      ];
    });
    
    autoTable(doc, {
      head: [tableColumn],
      body: tableRows,
      startY: 70,
      theme: 'striped',
      headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontStyle: 'bold' },
      styles: { fontSize: 8.5 },
      margin: { left: 14, right: 14 }
    });
    
    const finalY = (doc as any).lastAutoTable?.finalY || 120;
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(10);
    doc.text('ASSINATURA DO RESPONSÁVEL DE CONTROLE:', 14, finalY + 15);
    doc.setFont('Helvetica', 'normal');
    doc.text('________________________________________', 14, finalY + 22);
    doc.text(`${comprador} - Ferragem Dunor`, 14, finalY + 27);
    
    doc.save(`Dunor_Mercadoria_Recebida_${budget.id}.pdf`);
  };

  const exportInventarioRecebidoExcel = (
    budget: PurchaseBudget,
    items: FinalizeProductItem[],
    comprador: string,
    pessoal: number,
    ajudantes: number,
    transporte: number,
    perdas: number
  ) => {
    const transportTotal = pessoal + ajudantes + transporte;
    const finalSupplierPaid = items.reduce((acc, x) => acc + (x.actualPrice * x.quantity), 0);
    const totalGeral = finalSupplierPaid + transportTotal + perdas;
    const saldoSobra = budget.availableCash - totalGeral;
    
    const rows = [
      ["FERRAGEM DUNOR - RIBÁUÈ"],
      ["INVENTÁRIO DE MERCADORIA RECEBIDA"],
      [],
      ["Data de Operação", new Date().toLocaleString()],
      ["ID Orçamento", budget.id],
      ["Comprador Responsável", comprador],
      ["Fornecedor", budget.supplierName],
      [],
      ["Fundo Pré-Alocado", budget.availableCash, "MT"],
      ["Custo Pago Fornecedor", finalSupplierPaid, "MT"],
      ["Despesas de Trajeto", transportTotal, "MT"],
      ["Perdas de Trajeto", perdas, "MT"],
      ["Sobra Retornada Poupança", saldoSobra, "MT"],
      [],
      ["DETALHE DOS PRODUTOS RECEBIDOS"],
      ["Produto", "Quant. Recebida", "Unidade", "Preço Estimado (MT)", "Preço Real Pago (MT)", "Diferença Un. (MT)", "Total Pago (MT)"]
    ];
    
    items.forEach(it => {
      const diff = it.actualPrice - it.estimatedPrice;
      rows.push([
        it.productName,
        it.quantity,
        it.unit,
        it.estimatedPrice,
        it.actualPrice,
        diff,
        it.actualPrice * it.quantity
       ]);
    });
    
    const ws = XLSX.utils.aoa_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Mercadoria Recebida");
    XLSX.writeFile(wb, `Dunor_Mercadoria_Recebida_${budget.id}.xlsx`);
  };

  const exportInventarioAnteriorPDF = (
    budget: PurchaseBudget,
    items: FinalizeProductItem[],
    comprador: string,
    pessoal: number,
    ajudantes: number,
    transporte: number,
    perdas: number
  ) => {
    const doc = new jsPDF();
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(194, 120, 3);
    doc.text('FERRAGEM DUNOR - CONTROLE ANALÍTICO', 14, 20);
    
    doc.setFontSize(11);
    doc.setFont('Helvetica', 'normal');
    doc.setTextColor(51, 65, 85);
    doc.text('INVENTÁRIO ANTERIOR DA MERCADORIA DISPONÍVEL VS RECEBIDA', 14, 26);
    doc.line(14, 30, 196, 30);
    
    doc.setFontSize(9.5);
    doc.text(`Data Emissão: ${new Date().toLocaleString()}`, 14, 37);
    doc.text(`Responsável: ${comprador}`, 14, 43);
    doc.text(`Fornecedor: ${budget.supplierName}`, 14, 49);
    
    const transportTotal = pessoal + ajudantes + transporte;
    const finalSupplierPaid = items.reduce((acc, x) => acc + (x.actualPrice * x.quantity), 0);
    const totalReposicao = finalSupplierPaid + transportTotal + perdas;
    
    doc.text(`Fundo Gasto Total: ${totalReposicao.toLocaleString()} MT`, 120, 37);
    doc.text(`Custos Operacionais Viagem: ${transportTotal.toLocaleString()} MT`, 120, 43);
    doc.text(`Danos Registrados: ${perdas.toLocaleString()} MT`, 120, 49);
    
    const tableColumn = [
      "Produto", 
      "Anterior", 
      "Recebida", 
      "Novo Estoque", 
      "Preço Estimado", 
      "Novo Preço", 
      "Variação Fornec.", 
      "Recomendação Comercial"
    ];
    
    const tableRows = items.map(it => {
      const stockBefore = it.stockBefore;
      const stockNew = stockBefore + it.quantity;
      const precoAntigo = it.estimatedPrice;
      const precoNovo = it.actualPrice;
      const aum = precoNovo - precoAntigo;
      
      let variacaoText = "Estável";
      let conselho = "Manter margem regular.";
      if (aum > 0) {
        variacaoText = `Sobe +${aum} MT`;
        conselho = "Subir p. de venda!";
      } else if (aum < 0) {
        variacaoText = `Desce ${aum} MT`;
        conselho = "Margem aumentada.";
      }
      
      return [
        it.productName,
        `${stockBefore} ${it.unit}`,
        `+${it.quantity} ${it.unit}`,
        `${stockNew} ${it.unit}`,
        `${precoAntigo.toLocaleString()} MT`,
        `${precoNovo.toLocaleString()} MT`,
        variacaoText,
        conselho
      ];
    });
    
    autoTable(doc, {
      head: [tableColumn],
      body: tableRows,
      startY: 55,
      theme: 'grid',
      headStyles: { fillColor: [194, 120, 3], textColor: [255, 255, 255], fontStyle: 'bold' },
      styles: { fontSize: 7.5 },
      margin: { left: 14, right: 14 }
    });
    
    const finalY = (doc as any).lastAutoTable?.finalY || 120;
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(10);
    doc.text('O QUE FAZER PARA AGILIZAR EM CASO DE CRÍTICA DE PREÇOS:', 14, finalY + 12);
    doc.setFont('Helvetica', 'normal');
    doc.setFontSize(8);
    doc.text('1. Sincronize Imediatamente os Preços no Balcão: Repasse a flutuação de custo ao preço público de venda.', 14, finalY + 18);
    doc.text('2. Audite Custos Adicionais de Viagem: Monitore e controle os gastos de uso pessoal e ajudantes.', 14, finalY + 24);
    doc.text('3. Faça Pedidos Antecipados em Lote: Garanta preços com fornecedor para atenuar variações sazonais.', 14, finalY + 30);
    
    doc.save(`Dunor_Inventario_Anterior_e_Comparativo_${budget.id}.pdf`);
  };

  const exportInventarioAnteriorExcel = (
    budget: PurchaseBudget,
    items: FinalizeProductItem[],
    comprador: string,
    pessoal: number,
    ajudantes: number,
    transporte: number,
    perdas: number
  ) => {
    const transportTotal = pessoal + ajudantes + transporte;
    const finalSupplierPaid = items.reduce((acc, x) => acc + (x.actualPrice * x.quantity), 0);
    const totalReposicao = finalSupplierPaid + transportTotal + perdas;
    
    const rows = [
      ["FERRAGEM DUNOR - COMPARATIVO DE ESTOQUES ANTERIORES E REPOSIÇÃO"],
      [],
      ["Data Emissão", new Date().toLocaleString()],
      ["Responsável", comprador],
      ["Fornecedor", budget.supplierName],
      [],
      ["Total Gasto Reposição (MT)", totalReposicao],
      ["Custo de Viagem Total (MT)", transportTotal],
      ["Perdas / Danos Trajeto (MT)", perdas],
      [],
      ["QUADRO COMPARATIVO E ANALÍTICO"],
      ["Produto", "Estoque Anterior", "Quant. Recebida", "Estoque Novo", "Preço Estimado (MT)", "Preço Novo (MT)", "Variação Fornecedor", "Conselho Comercial"]
    ];
    
    items.forEach(it => {
      const stockBefore = it.stockBefore;
      const stockNew = stockBefore + it.quantity;
      const precoAntigo = it.estimatedPrice;
      const precoNovo = it.actualPrice;
      const aum = precoNovo - precoAntigo;
      
      let variacaoText = "Estável";
      let conselho = "Manter valor de venda ideal.";
      if (aum > 0) {
        variacaoText = `Aumento de +${aum} MT (+${((aum/precoAntigo)*100).toFixed(1)}%)`;
        conselho = "URGENTE: Subir preço de venda público para preservar margem!";
      } else if (aum < 0) {
        variacaoText = `Desconto de ${aum} MT`;
        conselho = "Oportunidade de margem estendida cadastrada.";
      }
      
      rows.push([
        it.productName,
        stockBefore,
        it.quantity,
        stockNew,
        precoAntigo,
        precoNovo,
        variacaoText,
        conselho
      ]);
    });
    
    rows.push([]);
    rows.push(["ORIENTAÇÃO SOBRE O QUE DEVERÁ SER FEITO PARA AGILIZAR A SITUAÇÃO:"]);
    rows.push(["1. Sincronização imediata de preços cadastrados no Módulo Caixa dunor-pos."]);
    rows.push(["2. Negociar contratos de longo termo com tabelas de fornecedores de Namicopo."]);
    rows.push(["3. Minimizar perdas de trajeto acondicionando melhor cargas pesadas de ferragens."]);
    
    const ws = XLSX.utils.aoa_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Comparativo Estoque Anterior");
    XLSX.writeFile(wb, `Dunor_Inventario_Anterior_e_Comparativo_${budget.id}.xlsx`);
  };


  // MONTHLY FINANCIAL REPORT MODAL CODE
  const calculateFinancialReportData = () => {
    // Total revenues (selling prices)
    const faturamentoTotal = salesList.reduce((acc, s) => acc + s.total, 0);

    // CPV calculation: purchaseCost * qty
    const cpvTotal = salesList.reduce((accSale, s) => {
      const saleCPV = s.items.reduce((accItem, item) => {
        // Find product to see purchase cost
        const prod = products.find(p => p.id === item.id);
        const purchaseCost = prod ? prod.purchasePrice : (item.price * 0.6); // default 60% if missing
        return accItem + (purchaseCost * item.quantity);
      }, 0);
      return accSale + saleCPV;
    }, 0);

    // Operational expenses: sum of of internal uses
    const operationalExpenses = totalMaintenanceExpenses;

    const lucroLiquido = faturamentoTotal - cpvTotal - operationalExpenses;
    const margemLucroReal = faturamentoTotal > 0 ? (lucroLiquido / faturamentoTotal) * 100 : 0;

    let insight = "Margem de lucro muito baixa ou negativa. Recomendado auditar despesas operacionais ou elevar preços estratégicos de venda.";
    if (margemLucroReal > 20) {
      insight = "Excelente rentabilidade! Considere investir na reposição para a próxima época sazonal.";
    } else if (margemLucroReal >= 5) {
      insight = "Rentabilidade regular. Dica: Monitore perdas de trajeto e gastos com uso pessoal para maximizar a sobra.";
    }

    return {
      faturamentoTotal,
      cpvTotal,
      operationalExpenses,
      lucroLiquido,
      margemLucroReal,
      insight
    };
  };

  const reportMetrics = calculateFinancialReportData();

  // Low Stock Suggestions states
  const [suggestionSearch, setSuggestionSearch] = useState('');
  const [suggestionFilter, setSuggestionFilter] = useState<'all' | 'with_supplier' | 'no_supplier'>('all');

  const exportLowStockSuggestionsPDF = () => {
    const doc = new jsPDF();
    doc.setFont("Helvetica", "bold");
    doc.setFontSize(14);
    doc.text("DUNOR - RELATÓRIO DE SUGESTÕES DE REPOSIÇÃO", 14, 20);
    
    doc.setFont("Helvetica", "normal");
    doc.setFontSize(9);
    doc.text(`Gerado em: ${new Date().toLocaleDateString('pt-MZ')} ${new Date().toLocaleTimeString('pt-MZ')}`, 14, 26);
    doc.text("Este documento contém produtos abaixo do limite mínimo com sugestões de quantidades para reposição rápida.", 14, 31);
    
    const lowStockProds = products.filter(p => {
      const isLow = p.stock <= p.minStock;
      if (!isLow) return false;
      
      const isPendente = !p.supplierName || p.supplierName.trim() === '' || p.supplierName === 'Pendente';
      
      const q = suggestionSearch.toLowerCase();
      const matchesSearch = p.name.toLowerCase().includes(q) || (p.code && p.code.toLowerCase().includes(q));
      const matchesFilter = 
        suggestionFilter === 'all' || 
        (suggestionFilter === 'with_supplier' && !isPendente) || 
        (suggestionFilter === 'no_supplier' && isPendente);
        
      return matchesSearch && matchesFilter;
    });

    const headers = [[ "SKU", "Produto", "Estoque Atual", "Estoque Mín", "Reposição Recomendada", "Preço Custo", "Custo Estimado", "Fornecedor" ]];
    const rows = lowStockProds.map(p => {
      const lacking = Math.max(1, p.minStock * 2 - p.stock);
      const isPendente = !p.supplierName || p.supplierName.trim() === '' || p.supplierName === 'Pendente';
      const supplierDisp = isPendente ? "Pendente" : p.supplierName;
      return [
        String(p.code || p.id),
        String(p.name),
        `${p.stock} ${p.unit}`,
        `${p.minStock} ${p.unit}`,
        `${lacking} ${p.unit}`,
        `${(p.purchasePrice || 0).toLocaleString()} MT`,
        `${(lacking * (p.purchasePrice || 0)).toLocaleString()} MT`,
        String(supplierDisp || 'Pendente')
      ];
    });
    
    autoTable(doc, {
      startY: 36,
      head: headers,
      body: rows,
      theme: 'striped',
      headStyles: { fillColor: [30, 58, 138], textColor: [255, 255, 255] },
      styles: { fontSize: 8 },
    });
    
    doc.save(`Dunor_Sugestoes_Reposicao_${new Date().toISOString().split('T')[0]}.pdf`);
  };

  const exportLowStockSuggestionsExcel = () => {
    const lowStockProds = products.filter(p => {
      const isLow = p.stock <= p.minStock;
      if (!isLow) return false;
      
      const isPendente = !p.supplierName || p.supplierName.trim() === '' || p.supplierName === 'Pendente';
      
      const q = suggestionSearch.toLowerCase();
      const matchesSearch = p.name.toLowerCase().includes(q) || (p.code && p.code.toLowerCase().includes(q));
      const matchesFilter = 
        suggestionFilter === 'all' || 
        (suggestionFilter === 'with_supplier' && !isPendente) || 
        (suggestionFilter === 'no_supplier' && isPendente);
        
      return matchesSearch && matchesFilter;
    });

    const data = lowStockProds.map(p => {
      const lacking = Math.max(1, p.minStock * 2 - p.stock);
      const isPendente = !p.supplierName || p.supplierName.trim() === '' || p.supplierName === 'Pendente';
      const supplierDisp = isPendente ? "Pendente" : p.supplierName;
      return {
        "Código SKU": p.code || p.id,
        "Nome do Produto": p.name,
        "Categoria": p.category,
        "Estoque Atual": p.stock,
        "Unidade": p.unit,
        "Estoque Mínimo": p.minStock,
        "Quantidade Recomendada": lacking,
        "Preço de Custo (MT)": p.purchasePrice || 0,
        "Custo Estimado Total (MT)": lacking * (p.purchasePrice || 0),
        "Fornecedor Atribuído": supplierDisp
      };
    });
    
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Sugestões de Reposição");
    XLSX.writeFile(wb, `Dunor_Sugestoes_Reposicao_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  const handleQuickBudgetFromSuggestion = (prod: Product) => {
    const isPendente = !prod.supplierName || prod.supplierName.trim() === '' || prod.supplierName === 'Pendente';
    const supplierToUse = isPendente ? 'Pendente' : prod.supplierName;
    
    setNewBudgetSupplier(supplierToUse!);
    
    const lacking = Math.max(1, prod.minStock * 2 - prod.stock);
    const cost = lacking * (prod.purchasePrice || 100);
    setNewBudgetCash(Math.max(10000, cost));
    
    const item = {
      id: prod.id,
      productName: prod.name,
      quantity: lacking,
      estimatedPrice: prod.purchasePrice || 0,
      total: cost
    };
    
    setNewBudgetItems([item]);
    setShowAddBudgetModal(true);
  };

  return (
    <div id="modulo-gestao-root-refined" className="flex-grow flex flex-col gap-8 animate-in fade-in duration-200">
      
      {/* Upper navigation containing dynamic selector */}
      <div className="flex justify-between items-center bg-[#FAFBFD] p-5 rounded-3xl border border-slate-200 shadow-sm flex-wrap gap-4">
        <div>
          <h2 className="font-extrabold text-slate-800 text-sm md:text-base leading-none">Cofre e Gestão Dunor</h2>
          <p className="text-[10px] text-slate-500 mt-1.5 uppercase font-bold text-sans">Controle de Tesouraria e Despesas Viárias</p>
        </div>
        
        <button
          onClick={() => setShowMonthlyReport(true)}
          className="bg-[#15803d] hover:bg-[#166534] text-white text-[11px] font-black tracking-wider uppercase px-4.5 py-2.5 rounded-2xl shadow-lg transition-all flex items-center gap-1.5"
        >
          <Calculator className="w-4 h-4" /> Relatório Financeiro Mensal
        </button>
      </div>

      {/* TOP FIVE FINANCIAL VAULT SCORECARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-5">
        
        {/* Caixa Expected */}
        <div className="p-4 bg-white border border-slate-205 rounded-2xl shadow-xs transition-shadow hover:shadow-sm">
          <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block font-sans">Saldo em Caixa (Gaveta)</span>
          <div className="text-lg font-black text-slate-800 mt-2">
            {currentCaixaExpected.toLocaleString()} MT
          </div>
          <span className="text-[9px] text-slate-450 block mt-1 font-bold">VENDAS DIÁRIAS ATIVAS</span>
        </div>

        {/* Saldo Total (30 dias) */}
        <div className="p-4 bg-white border border-slate-205 rounded-2xl shadow-xs transition-shadow hover:shadow-sm">
          <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block font-sans">Vendas (Últimos 30 Dias)</span>
          <div className="text-lg font-black text-slate-850 mt-2">
            {totalSales30Days.toLocaleString()} MT
          </div>
          <span className="text-[9px] text-emerald-700 font-bold block mt-1 bg-emerald-50 w-fit px-1.5 rounded uppercase font-sans">
            Últimos 7 dias: {totalSales7Days.toLocaleString()} MT
          </span>
        </div>

        {/* Poupança Vault */}
        <div className="p-4 bg-emerald-50/55 border border-emerald-200/80 rounded-2xl shadow-sm hover:border-emerald-300 transition-all">
          <span className="text-[9px] font-black text-emerald-800 uppercase tracking-widest block font-sans">Poupança</span>
          <div className="text-lg font-black text-emerald-900 mt-2.5 leading-none">
            {poupancaBalance.toLocaleString()} MT
          </div>
          <button
            onClick={() => setShowPoupancaModal(true)}
            className="text-[9.5px] font-black text-white bg-emerald-700 hover:bg-emerald-800 px-3 py-1 rounded-lg mt-2.5 transition-all inline-flex items-center gap-1 shadow-sm uppercase tracking-wider"
          >
            <ArrowRightLeft className="w-3.5 h-3.5" /> Transferir
          </button>
        </div>

        {/* Manutenção (Uso interno despesas) */}
        <div className="p-4 bg-white border border-slate-205 rounded-2xl shadow-xs transition-shadow hover:shadow-sm">
          <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block font-sans">Custos EDM & Operacional</span>
          <div className="text-lg font-black text-dunor-red mt-2">
            {totalMaintenanceExpenses.toLocaleString()} MT
          </div>
          <span className="text-[9px] text-slate-450 block mt-1 font-bold">LIVRO DE USO INTERNO</span>
        </div>

        {/* Allocated Compras budget totals */}
        <div className="p-4 bg-white border border-slate-205 rounded-2xl shadow-xs transition-shadow hover:shadow-sm">
          <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block font-sans">Orçamento de Compras</span>
          <div className="text-lg font-black text-[#1e3a8a] mt-2">
            {totalActiveBudgetsAvailable.toLocaleString()} MT
          </div>
          <span className="text-[9px] text-[#2563eb] block mt-1 font-bold">PRÉ-ALOCADO FORNECEDORES</span>
        </div>

      </div>


      {/* Sub-tabs for Gestão: Orçamentos vs Painel de Fornecedores */}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setGestaoSubTab('orcamentos')}
          className={`px-5 py-2.5 rounded-xl font-black text-xs uppercase tracking-wider transition-all inline-flex items-center gap-2 border ${
            gestaoSubTab === 'orcamentos'
              ? 'bg-[#1e3a8a] text-white border-[#1e3a8a] shadow-sm font-extrabold'
              : 'bg-white text-slate-650 border-slate-200 hover:bg-slate-50'
          }`}
        >
          📂 Orçamentos de Compra / Reposição
        </button>
        <button
          type="button"
          onClick={() => setGestaoSubTab('fornecedores')}
          className={`px-5 py-2.5 rounded-xl font-black text-xs uppercase tracking-wider transition-all inline-flex items-center gap-2 border ${
            gestaoSubTab === 'fornecedores'
              ? 'bg-[#1e3a8a] text-white border-[#1e3a8a] shadow-sm font-extrabold'
              : 'bg-white text-slate-650 border-slate-200 hover:bg-slate-50'
          }`}
        >
          🤝 Painel de Fornecedores ({fornecedores.length})
        </button>
      </div>


      {gestaoSubTab === 'fornecedores' ? (
        <div className="bg-white border rounded-3xl p-6 shadow-sm flex flex-col gap-6 animate-in fade-in duration-250">
          <div className="border-b pb-4 flex justify-between items-center gap-4 flex-wrap pb-4">
            <div>
              <span className="text-[9px] font-black bg-dunor-blue text-white px-2 py-0.5 rounded uppercase">Fornecedores Dunor</span>
              <h3 className="font-extrabold text-slate-800 text-xs md:text-sm uppercase tracking-wider mt-1.5">Fornecedores Reais e Oficiais</h3>
              <p className="text-[10px] text-slate-450 font-bold uppercase mt-0.5">Lista consolidada de parceiros de suprimentos e materiais homologados pela Dunor Engenharia</p>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  clearSupplierForm();
                  setShowAddSupplierModal(true);
                }}
                className="bg-[#1e3a8a] text-white hover:bg-slate-900 border text-[11px] font-black tracking-wider uppercase px-4 py-2.5 rounded-xl shadow-xs transition-colors flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" /> Novo Fornecedor
              </button>
              <div className="text-right flex flex-col items-end gap-0.5 shrink-0">
                <span className="text-xs font-black text-[#1e3a8a] bg-[#1e3a8a]/15 px-3 py-1.5 rounded-xl">
                  {fornecedores.length} Registrados
                </span>
                <span className="text-[8px] uppercase tracking-wider font-extrabold text-slate-400 mt-1">Suporte Dunor</span>
              </div>
            </div>
          </div>

          {/* Dunor Integration Insights Box */}
          <div className="p-4 bg-blue-50/70 rounded-2xl border border-blue-105 flex flex-col gap-3">
            <h4 className="text-xs font-black text-blue-900 uppercase tracking-wider flex items-center gap-1.5">
              <span>🔍</span> Notas de Inteligência de Logística Dunor
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-slate-700 text-xs">
              <div className="bg-white p-3 rounded-xl border border-blue-50 flex flex-col gap-1 shadow-2xs">
                <span className="font-black text-blue-950 uppercase tracking-widest text-[9px] block">📍 Filtro por Proximidade Geográfica</span>
                <p className="leading-relaxed text-slate-600">
                  Os fornecedores <strong>SIYAD COMERCIAL</strong>, <strong>ABDRIRIZAK MOHAMED ALI</strong> e <strong>CONSTRUÇÃO & DESIGN (Loja INGCO)</strong> encontram-se todos localizados na <strong>Av. do Trabalho, no Bairro de Namicopo</strong>, facilitando a logística de carregamento num único ponto de paragem na cidade de Nampula.
                </p>
              </div>
              <div className="bg-white p-3 rounded-xl border border-blue-50 flex flex-col gap-1 shadow-2xs">
                <span className="font-black text-indigo-950 uppercase tracking-widest text-[9px] block">⚙️ Agrupamento por Categoria (Serralharia & Construção)</span>
                <p className="leading-relaxed text-slate-600">
                  O sistema possui mapeados os fornecedores de alta prioridade para o segmento de serralharia e construção (como <strong>GANT TRADING</strong>, <strong>JIMALE COMERCIAL</strong>, <strong>IBRAHM MOHAMED AHMED</strong> e <strong>MUSA UNIDADE</strong>) para automatizar os alertas de estoque crítico de chapas e varões.
                </p>
              </div>
            </div>
          </div>

          {/* Interactive Filters Tab Bar */}
          <div className="flex flex-wrap gap-2 pb-1">
            <button
              onClick={() => setFornecedoresFilter('todos')}
              className={`px-3.5 py-1.5 rounded-xl font-bold text-[10px] uppercase tracking-wider transition-all border ${
                fornecedoresFilter === 'todos'
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
              }`}
            >
              Todos ({fornecedores.length})
            </button>
            <button
              onClick={() => setFornecedoresFilter('namicopo')}
              className={`px-3.5 py-1.5 rounded-xl font-bold text-[10px] uppercase tracking-wider transition-all border ${
                fornecedoresFilter === 'namicopo'
                  ? 'bg-emerald-705 bg-emerald-700 text-white border-emerald-700 shadow-xs'
                  : 'bg-emerald-50 text-emerald-700 border-emerald-150 hover:bg-emerald-100'
              }`}
            >
              📍 Pólo Namicopo (3)
            </button>
            <button
              onClick={() => setFornecedoresFilter('serralharia')}
              className={`px-3.5 py-1.5 rounded-xl font-bold text-[10px] uppercase tracking-wider transition-all border ${
                fornecedoresFilter === 'serralharia'
                  ? 'bg-blue-700 text-white border-blue-700 shadow-xs'
                  : 'bg-blue-50 text-blue-700 border-blue-150 hover:bg-blue-100'
              }`}
            >
              🔧 Serralharia & Construção (4)
            </button>
            <button
              onClick={() => setFornecedoresFilter('domestico')}
              className={`px-3.5 py-1.5 rounded-xl font-bold text-[10px] uppercase tracking-wider transition-all border ${
                fornecedoresFilter === 'domestico'
                  ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                  : 'bg-amber-50 text-amber-700 border-amber-150 hover:bg-amber-100'
              }`}
            >
              🏠 Uso Doméstico (2)
            </button>
          </div>

          {/* Grid List */}
          {filteredFornecedores.length === 0 ? (
            <div className="p-8 bg-slate-50 border rounded-2xl text-center font-bold text-slate-400 text-xs uppercase tracking-wider">
              Nenhum fornecedor encontrado para este filtro.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredFornecedores.map((f) => {
                const isNamicopo = ['SIYAD COMERCIAL', 'ABDRIRIZAK MOHAMED ALI', 'CONSTRUÇÃO & DESIGN, LDA (Loja INGCO)'].includes(f.nome);
                const isSerralharia = ['GANT TRADING, SOCIEDADE UNIPESSOAL, LDA', 'JIMALE COMERCIAL', 'IBRAHM MOHAMED AHMED, EI', 'MUSA UNIDADE, EI'].includes(f.nome);
                const isDomestico = ['SHIV COMERCIAL', 'DOYOW COMERCIAL'].includes(f.nome);

                return (
                  <div key={f.id} className="p-5 bg-slate-50 border rounded-2xl hover:border-slate-300 hover:shadow-md transition-all flex flex-col justify-between border-slate-200">
                    <div className="flex flex-col gap-3">
                      <div className="flex justify-between items-start gap-4 border-b border-slate-200 pb-2.5">
                        <div>
                          <div className="flex items-center gap-1.5 flex-wrap mb-1">
                            <span className="text-[8px] font-black text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-100 uppercase tracking-widest">{f.id}</span>
                            
                            {isNamicopo && (
                              <span className="text-[8px] font-black text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-100 uppercase">
                                📍 Namicopo
                              </span>
                            )}
                            
                            {isSerralharia && (
                              <span className="text-[8px] font-black text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded border border-blue-100 uppercase">
                                🔧 Serralharia
                              </span>
                            )}

                            {isDomestico && (
                              <span className="text-[8px] font-black text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-100 uppercase">
                                🏠 Doméstico
                              </span>
                            )}
                          </div>
                          <h5 className="font-extrabold text-slate-850 text-xs leading-snug">{f.nome}</h5>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="text-[8px] font-black text-slate-400 uppercase block">NUIT</span>
                          <span className="font-black text-slate-700 text-[10.5px]">{f.nuit}</span>
                        </div>
                      </div>

                      <div className="flex flex-col gap-2.5 text-xs font-bold text-slate-650">
                        <div className="bg-white p-2.5 rounded-xl border border-slate-100">
                          <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-0.5">Contactos rápidos:</span>
                          <span className="text-slate-850 font-extrabold block">{f.contacto}</span>
                          {f.email && <span className="block text-[10px] text-blue-600 mt-1">{f.email}</span>}
                        </div>
                        
                        <div className="bg-white p-2.5 rounded-xl border border-slate-100">
                          <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-0.5">Localização / Endereço:</span>
                          <span className="text-slate-755 font-medium leading-normal block">{f.local}</span>
                        </div>

                        <div className="bg-white p-2.5 rounded-xl border border-slate-100">
                          <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-0.5">Produtos homologados:</span>
                          <span className="text-slate-700 font-medium block italic leading-tight">{f.produtos}</span>
                        </div>

                        {f.funcionarios && f.funcionarios.length > 0 && (
                          <div className="bg-white p-2.5 rounded-xl border border-slate-100">
                            <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1">Funcionários associados:</span>
                            <div className="flex flex-wrap gap-1">
                              {f.funcionarios.map((func, i) => (
                                <span key={i} className="text-[10px] font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded border border-slate-200" title={`${func.cargo} - ${func.contacto}`}>
                                  👤 {func.nome}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="border-t border-slate-200 pt-3 mt-4 flex items-center justify-between text-[10px] text-slate-500">
                      <div>
                        <span className="font-bold uppercase tracking-wider">Horário: </span>
                        <span className="font-black text-slate-750 bg-slate-200 px-2 py-0.5 rounded text-[10px] leading-none">{f.horario}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => startEditingSupplier(f)}
                          className="p-1 px-2 border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 rounded-lg flex items-center gap-1 text-[9px] font-bold transition-colors"
                          title="Editar cadastro"
                        >
                          <Edit2 className="w-2.5 h-2.5" /> Editar
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSupplier(f.id, f.nome)}
                          className="p-1 px-2 border border-red-200 bg-red-50 hover:bg-red-100 text-dunor-red rounded-lg flex items-center gap-1 text-[9px] font-bold transition-colors"
                          title="Excluir"
                        >
                          <Trash2 className="w-2.5 h-2.5" /> Excluir
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* CENTRAL AREA: ORÇAMENTO COMPRAS / REPOSIÇÃO VIAGEM */
        <div className="bg-white border rounded-3xl p-6 shadow-sm flex flex-col gap-4">
          <div className="border-b pb-3 flex justify-between items-center gap-4 flex-wrap">
            <div>
              <span className="text-[9px] font-black bg-dunor-blue text-white px-2 py-0.5 rounded uppercase">Fornecedores</span>
              <h3 className="font-extrabold text-slate-800 text-xs md:text-sm uppercase tracking-wider mt-1.5">Orçamentos Ativos para Fornecedores</h3>
              <p className="text-[10px] text-slate-450 font-bold uppercase mt-0.5">Clique em Finalizar Compra para calcular custos de viagem, registar perdas e integrar no estoque</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowAddBudgetModal(true)}
                className="bg-[#1e3a8a] text-white hover:bg-slate-900 border text-[11px] font-black tracking-wider uppercase px-4 py-2 rounded-xl shadow-xs transition-with-duration flex items-center gap-1"
              >
                <Plus className="w-4 h-4" /> Novo Orçamento
              </button>
              <span className="text-xs font-black text-[#1e3a8a] bg-[#1e3a8a]/15 px-3 py-2 rounded-xl">
                {budgets.length} Orçamentos Registrados
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {budgets.map((b) => (
              <div key={b.id} className="p-5 bg-slate-50 border rounded-2xl hover:border-slate-300 transition-all flex flex-col justify-between">
                <div>
                  <div className="flex justify-between items-start gap-4 border-b border-slate-200 pb-2.5 mb-3.5">
                    <div>
                      <span className="text-[9px] font-black text-slate-400 uppercase block">{b.id.toUpperCase()}</span>
                      <h5 className="font-extrabold text-slate-805 text-xs mt-0.5">{b.supplierName}</h5>
                    </div>
                    <div className="text-right">
                      <span className="text-[9px] font-black text-slate-400 uppercase block">Fundo Alocado</span>
                      <span className="font-black text-[#1e3a8a] text-xs">{b.availableCash.toLocaleString()} MT</span>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2.5 mb-4">
                    <span className="text-[9px] font-black text-slate-400 uppercase tracking-wider">Produtos do Orçamento:</span>
                    {b.items.map((item, idx) => (
                      <div key={idx} className="flex justify-between items-center bg-white p-2.5 rounded-lg border text-xs">
                        <div>
                          <span className="font-black text-slate-800">{item.productName}</span>
                          <p className="text-[10px] text-slate-400 font-bold mt-0.5">Qtd: {item.quantity} • Estimado: {item.estimatedPrice} MT</p>
                        </div>
                        <span className="font-black text-slate-705">{item.total.toLocaleString()} MT</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="border-t border-slate-200 pt-3 flex items-center justify-between">
                  <div>
                    <span className="text-[9px] font-bold text-slate-400 block uppercase">Custo Estimado</span>
                    <span className="font-black text-slate-700 text-xs">{b.total.toLocaleString()} MT</span>
                  </div>
                  
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const confirmAction = () => {
                          dbService.deletePurchaseBudget(b.id);
                          reloadBudgetsList();
                        };

                        if ((window as any).safeConfirm) {
                          (window as any).safeConfirm(
                            "Deseja mesmo remover permanentemente este orçamento?",
                            confirmAction,
                            "Anular Orçamento"
                          );
                        } else if (confirm("Deseja mesmo remover permanentemente este orçamento?")) {
                          confirmAction();
                        }
                      }}
                      className="border border-red-205 bg-red-50 hover:bg-red-100 text-dunor-red p-2 rounded-xl transition-colors"
                      title="Apagar orçamento"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedBudgetToFinalize(b)}
                      className="bg-[#1e3a8a] hover:bg-slate-900 text-white font-black text-[10.5px] px-4 py-2 rounded-xl transition-colors uppercase tracking-wider shadow-xs"
                    >
                      Finalizar Compra
                    </button>
                  </div>
                </div>
              </div>
            ))}

            {budgets.length === 0 && (
              <div className="col-span-2 text-center py-12 text-slate-400 font-bold font-sans">
                Todos os orçamentos de compras foram finalizados e integrados.
              </div>
            )}
          </div>

          {/* 💡 SUGESTÕES DE REPOSIÇÃO & ORÇAMENTOS SUGERIDOS PANEL */}
          <div className="bg-white border rounded-3xl p-6 shadow-sm flex flex-col gap-5 mt-6">
            <div className="border-b pb-4 flex justify-between items-center gap-4 flex-wrap">
              <div>
                <span className="text-[9px] font-black bg-amber-500 text-white px-2 py-0.5 rounded uppercase font-sans">Sugestão Automática</span>
                <h3 className="font-extrabold text-slate-800 text-xs md:text-sm uppercase tracking-wider mt-1.5 flex items-center gap-1.5">
                  <span>💡</span> Sugestões de Reposição e Alertas de Compra
                </h3>
                <p className="text-[10px] text-slate-450 font-bold uppercase mt-0.5">
                  Produtos abaixo do limite mínimo com recomendação automática de quantidade e fornecedor
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={exportLowStockSuggestionsPDF}
                  className="bg-red-50 hover:bg-red-100 text-[#b91c1c] border border-red-200 text-[10px] font-black tracking-wider uppercase px-3.5 py-2 rounded-xl transition-all flex items-center gap-1.5 shadow-xs cursor-pointer text-sans"
                >
                  <FileText className="w-3.5 h-3.5" /> Exportar PDF
                </button>
                <button
                  type="button"
                  onClick={exportLowStockSuggestionsExcel}
                  className="bg-emerald-50 hover:bg-emerald-100 text-[#15803d] border border-emerald-200 text-[10px] font-black tracking-wider uppercase px-3.5 py-2 rounded-xl transition-all flex items-center gap-1.5 shadow-xs cursor-pointer text-sans"
                >
                  <Table className="w-3.5 h-3.5" /> Exportar Excel
                </button>
              </div>
            </div>

            {/* Filtering Controls */}
            <div className="flex flex-col sm:flex-row justify-between items-center gap-3.5 bg-slate-50 p-4 rounded-2xl border border-slate-100">
              <div className="relative flex-1 w-full">
                <Search className="absolute left-3 top-2.5 text-slate-400 w-4 h-4" />
                <input
                  type="text"
                  placeholder="Filtrar sugestões por produto ou SKU..."
                  value={suggestionSearch}
                  onChange={(e) => setSuggestionSearch(e.target.value)}
                  className="pl-9 pr-4 py-1.5 text-xs rounded-xl border border-slate-200 w-full focus:outline-none focus:ring-1 focus:ring-[#1e3a8a] font-bold text-slate-800 bg-white"
                />
              </div>
              
              <div className="flex gap-1.5 items-center w-full sm:w-auto overflow-x-auto py-1">
                <button
                  type="button"
                  onClick={() => setSuggestionFilter('all')}
                  className={`text-[9.5px] font-bold px-3 py-1.5 rounded-lg whitespace-nowrap transition-all cursor-pointer ${
                    suggestionFilter === 'all'
                      ? 'bg-[#1e3a8a] text-white animate-in zoom-in-95 duration-75'
                      : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  Todos ({products.filter(p => p.stock <= p.minStock).length})
                </button>
                <button
                  type="button"
                  onClick={() => setSuggestionFilter('with_supplier')}
                  className={`text-[9.5px] font-bold px-3 py-1.5 rounded-lg whitespace-nowrap transition-all cursor-pointer ${
                    suggestionFilter === 'with_supplier'
                      ? 'bg-[#1e3a8a] text-white animate-in zoom-in-95 duration-75'
                      : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  Com Fornecedor ({products.filter(p => p.stock <= p.minStock && p.supplierName && p.supplierName !== 'Pendente').length})
                </button>
                <button
                  type="button"
                  onClick={() => setSuggestionFilter('no_supplier')}
                  className={`text-[9.5px] font-bold px-3 py-1.5 rounded-lg whitespace-nowrap transition-all cursor-pointer ${
                    suggestionFilter === 'no_supplier'
                      ? 'bg-amber-600 text-white animate-in zoom-in-95 duration-75'
                      : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  🟡 Pendente / Sem Fornecedor ({products.filter(p => p.stock <= p.minStock && (!p.supplierName || p.supplierName === 'Pendente')).length})
                </button>
              </div>
            </div>

            {/* Suggestions list */}
            <div className="overflow-x-auto border rounded-2xl bg-white shadow-xs max-h-[420px] overflow-y-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 text-slate-500 border-b border-slate-200 uppercase font-black tracking-wider text-[9px] font-sans">
                    <th className="p-3">SKU / Cód</th>
                    <th className="p-3">Produto</th>
                    <th className="p-3 text-center">Qtd Atual</th>
                    <th className="p-3 text-center">Nível Mín</th>
                    <th className="p-3">Fornecedor</th>
                    <th className="p-3 text-center bg-slate-100 text-slate-800">Qtd Sugerida</th>
                    <th className="p-3 text-right">Preço Un.</th>
                    <th className="p-3 text-right font-sans">Custo Estimado</th>
                    <th className="p-3 text-center">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-150">
                  {products
                    .filter(p => {
                      const isLow = p.stock <= p.minStock;
                      if (!isLow) return false;

                      const isPendente = !p.supplierName || p.supplierName.trim() === '' || p.supplierName === 'Pendente';

                      const q = suggestionSearch.toLowerCase();
                      const matchesSearch = p.name.toLowerCase().includes(q) || (p.code && p.code.toLowerCase().includes(q));
                      const matchesFilter = 
                        suggestionFilter === 'all' || 
                        (suggestionFilter === 'with_supplier' && !isPendente) || 
                        (suggestionFilter === 'no_supplier' && isPendente);

                      return matchesSearch && matchesFilter;
                    })
                    .map(p => {
                      const lacking = Math.max(1, p.minStock * 2 - p.stock);
                      const cost = lacking * (p.purchasePrice || 0);
                      const isPendente = !p.supplierName || p.supplierName.trim() === '' || p.supplierName === 'Pendente';

                      return (
                        <tr key={p.id} className="hover:bg-slate-50/75 transition-colors align-middle font-bold text-slate-800">
                          <td className="p-3 font-mono text-[10px] text-slate-500">{p.code || p.id.split('_')[1]}</td>
                          <td className="p-3">
                            <div>
                              <div className="text-slate-900 font-extrabold">{p.name}</div>
                              <span className="text-[8.5px] font-black bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded uppercase font-sans">
                                {p.category}
                              </span>
                            </div>
                          </td>
                          <td className="p-3 text-center">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                              p.stock === 0 
                                ? 'bg-red-100 text-red-800 animate-pulse' 
                                : 'bg-amber-100 text-amber-800'
                            }`}>
                              {p.stock} {p.unit}
                            </span>
                          </td>
                          <td className="p-3 text-center text-slate-500">{p.minStock} {p.unit}</td>
                          <td className="p-3">
                            {isPendente ? (
                              <span className="bg-amber-50 border border-amber-250 text-amber-800 text-[8.5px] font-black px-2 py-0.5 rounded uppercase flex items-center gap-1 w-fit">
                                🟡 Pendente
                              </span>
                            ) : (
                              <span className="text-slate-700 text-xs font-semibold line-clamp-1">{p.supplierName}</span>
                            )}
                          </td>
                          <td className="p-3 text-center bg-slate-50 text-slate-900 text-xs font-black">
                            {lacking} {p.unit}
                          </td>
                          <td className="p-3 text-right text-slate-500">{(p.purchasePrice || 0).toLocaleString()} MT</td>
                          <td className="p-3 text-right font-black text-[#1e3a8a]">
                            {cost.toLocaleString()} MT
                          </td>
                          <td className="p-3 text-center">
                            <button
                              type="button"
                              onClick={() => handleQuickBudgetFromSuggestion(p)}
                              className="bg-[#15803d] hover:bg-[#166534] text-white text-[9.5px] font-black uppercase tracking-wider px-2.5 py-1.5 rounded-lg shadow-xs transition-all inline-flex items-center gap-1 cursor-pointer"
                              title="Criar orçamento instantâneo para este item"
                            >
                              ⚡ Gerar Orçamento
                            </button>
                          </td>
                        </tr>
                      );
                    })}

                  {products.filter(p => p.stock <= p.minStock).length === 0 && (
                    <tr>
                      <td colSpan={9} className="text-center py-10 text-slate-400 font-bold font-sans">
                        🎉 Nenhum alerta de estoque baixo! Todos os itens estão com nível operacional adequado.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}


      {/* ADD NEW BUDGET MODAL */}
      {showAddBudgetModal && (
        <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 p-6 max-w-lg w-full shadow-2xl animate-in zoom-in-95 duration-150 max-h-[90vh] overflow-y-auto text-left">
            <h5 className="font-extrabold text-[#1e3a8a] text-xs uppercase tracking-widest border-b pb-2.5 mb-4 inline-flex items-center gap-1.5">
              <span>📂</span> Preparar Novo Orçamento de Compra
            </h5>
            
            <form onSubmit={handleAddBudgetSubmit} className="flex flex-col gap-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider block mb-1">Data do Orçamento</label>
                  <input
                    type="date"
                    value={newBudgetDate}
                    onChange={(e) => setNewBudgetDate(e.target.value)}
                    className="w-full text-xs font-bold p-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-850"
                    required
                  />
                </div>
                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider block mb-1 font-sans">Escolher Fornecedor</label>
                  <select
                    value={newBudgetSupplier}
                    onChange={(e) => setNewBudgetSupplier(e.target.value)}
                    className="w-full text-xs font-bold p-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-850 select-styling"
                  >
                    <option value="Pendente">🔍 Pendente (Sem Fornecedores)</option>
                    {fornecedores.map(f => (
                      <option key={f.id} value={f.nome}>{f.nome}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider block mb-1">Verba Alocada (MT)</label>
                  <input
                    type="number"
                    value={newBudgetCash === 0 ? '' : newBudgetCash}
                    onChange={(e) => setNewBudgetCash(Number(e.target.value) || 0)}
                    placeholder="Ex: 1050"
                    className="w-full text-xs font-bold p-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-800"
                    required
                  />
                </div>
              </div>

              {/* Add item to draft section with search filtering */}
              <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 flex flex-col gap-3 text-left">
                <span className="text-[9px] font-black text-slate-500 uppercase tracking-wider block font-sans">Adicionar Produtos ao Orçamento</span>
                
                <div className="grid grid-cols-1 gap-2.5">
                  <div>
                    <label className="text-[8.5px] font-black text-slate-450 block mb-1 font-sans">Pesquisar por letra, nome ou código SKU</label>
                    <input
                      type="text"
                      placeholder="Pesquise por letra, nome ou código SKU..."
                      value={newBudgetProductSearch}
                      onChange={(e) => setNewBudgetProductSearch(e.target.value)}
                      className="w-full text-xs font-bold p-2 bg-white border border-slate-200 rounded-lg text-slate-800 mb-2 focus:ring-1 focus:ring-[#1e3a8a] focus:outline-none"
                    />

                    <label className="text-[8.5px] font-black text-slate-450 block mb-1 font-sans">Selecione o Produto</label>
                    <select
                      value={selectedBudgetProdId}
                      onChange={(e) => {
                        const val = e.target.value;
                        setSelectedBudgetProdId(val);
                        const prod = products.find(p => p.id === val);
                        if (prod) {
                          setNewBudgetProdPrice(prod.purchasePrice || 0);
                        }
                      }}
                      className="w-full text-xs font-bold p-2 bg-white border border-slate-200 rounded-lg text-slate-800"
                    >
                      <option value="">-- Escolher Produto --</option>
                      {products
                        .filter(p => {
                          if (!newBudgetProductSearch) return true;
                          const q = newBudgetProductSearch.toLowerCase();
                          return (
                            p.name.toLowerCase().includes(q) ||
                            p.code.toLowerCase().includes(q)
                          );
                        })
                        .map(p => (
                          <option key={p.id} value={p.id}>
                            {p.code} - {p.name} (Atual: {p.stock} | Compra: {p.purchasePrice || 0} MT | Fornec: {p.supplierName || 'Pendente'})
                          </option>
                        ))
                      }
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-3.5">
                    <div>
                      <label className="text-[8.5px] font-black text-slate-500 block mb-1 font-sans">Quantidade</label>
                      <input 
                        type="number" 
                        value={newBudgetProdQty}
                        onChange={(e) => setNewBudgetProdQty(Number(e.target.value) || 1)}
                        className="w-full text-xs font-bold p-2 border border-slate-200 rounded-lg bg-white text-center text-slate-850"
                        min={1}
                      />
                    </div>
                    <div>
                      <label className="text-[8.5px] font-black text-slate-500 block mb-1 font-sans">Custo Estimado (MT)</label>
                      <input 
                        type="number" 
                        value={newBudgetProdPrice}
                        onChange={(e) => setNewBudgetProdPrice(Number(e.target.value) || 0)}
                        className="w-full text-xs font-bold p-2 border border-slate-200 rounded-lg bg-white text-center text-slate-850"
                        min={0}
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleAddProductToBudgetDraft}
                    className="bg-[#1e3a8a] hover:bg-slate-900 text-white px-4 py-2 text-[10.5px] font-black uppercase rounded-lg tracking-wider transition-all font-sans"
                  >
                    + Vincular Produto ao Orçamento
                  </button>
                </div>
              </div>

              {/* Draft List */}
              <div className="flex flex-col gap-2 max-h-40 overflow-y-auto border rounded-xl p-2.5 bg-slate-50 border-slate-200">
                <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1 leading-none text-left font-sans">Produtos Vinculados:</span>
                {newBudgetItems.map((item, index) => (
                  <div key={index} className="flex justify-between items-center bg-white border p-2.5 rounded-xl text-xs font-bold border-slate-150">
                    <div className="text-left">
                      <span className="text-slate-850 block leading-tight">{item.productName}</span>
                      <p className="text-[9.5px] text-slate-450 mt-1 font-bold">Qtd: {item.quantity} x {item.estimatedPrice} MT</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-slate-800 font-extrabold">{item.total.toLocaleString()} MT</span>
                      <button 
                        type="button"
                        onClick={() => handleRemoveItemFromBudgetDraft(item.id)}
                        className="text-dunor-red bg-red-50 hover:bg-red-100 p-1.5 rounded-lg border border-red-100"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
                {newBudgetItems.length === 0 && (
                  <span className="text-[10px] text-slate-400 italic text-center py-4 block font-sans">Sem produtos vinculados. Adicione acima.</span>
                )}
              </div>

              {/* Despesas de Viagem no Trajeto de Reposição */}
              <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 flex flex-col gap-2.5 text-left">
                <span className="text-[9px] font-black text-slate-500 uppercase tracking-wider block font-sans">
                  Despesas de Viagem no Trajeto de Reposição
                </span>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="text-[8.5px] font-black text-slate-450 block mb-1 font-sans">Uso Pessoal (MT)</label>
                    <input 
                      type="number"
                      value={newBudgetTravelPersonal || ''}
                      onChange={(e) => setNewBudgetTravelPersonal(Number(e.target.value) || 0)}
                      placeholder="Ex: 430"
                      className="w-full text-xs font-bold p-2 bg-white border border-slate-200 rounded-lg text-slate-800 text-center"
                    />
                  </div>
                  <div>
                    <label className="text-[8.5px] font-black text-slate-450 block mb-1 font-sans">Carga/Ajudantes (MT)</label>
                    <input 
                      type="number"
                      value={newBudgetTravelLoaders || ''}
                      onChange={(e) => setNewBudgetTravelLoaders(Number(e.target.value) || 0)}
                      placeholder="Ex: 20"
                      className="w-full text-xs font-bold p-2 bg-white border border-slate-200 rounded-lg text-slate-800 text-center"
                    />
                  </div>
                  <div>
                    <label className="text-[8.5px] font-black text-slate-450 block mb-1 font-sans">Transporte (MT)</label>
                    <input 
                      type="number"
                      value={newBudgetTravelTransport || ''}
                      onChange={(e) => setNewBudgetTravelTransport(Number(e.target.value) || 0)}
                      placeholder="Ex: 50"
                      className="w-full text-xs font-bold p-2 bg-white border border-slate-200 rounded-lg text-slate-800 text-center"
                    />
                  </div>
                </div>
              </div>

              <div className="border-t border-slate-200 pt-3 flex justify-between items-center text-xs mt-2">
                <div className="text-left font-sans">
                  <span className="text-[9px] text-slate-455 block uppercase font-bold leading-none mb-1">Custo Total Previsto</span>
                  <span className="text-sm font-black text-[#1e3a8a]">
                    {(
                      newBudgetItems.reduce((acc, x) => acc + x.total, 0) +
                      newBudgetTravelPersonal +
                      newBudgetTravelLoaders +
                      newBudgetTravelTransport
                    ).toLocaleString()} MT
                  </span>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowAddBudgetModal(false);
                      setNewBudgetItems([]);
                    }}
                    className="px-4 py-2 border rounded-xl text-slate-500 hover:bg-slate-50 text-[10.5px] font-black uppercase font-sans"
                  >
                    CANCELAR
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 bg-[#1e3a8a] hover:bg-slate-900 text-white rounded-xl text-[10.5px] font-black uppercase tracking-wider font-sans"
                  >
                    SALVAR ORÇAMENTO
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}


      {/* LOWER AREA: CONTEXTUAL LANCEMENT OF OPERATIONAL EXPENSES AND RECENT GRAPH LOG */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left side: Launch Expense Form */}
        <div className="lg:col-span-5">
          <h4 className="font-extrabold text-[#15803d] text-xs uppercase tracking-wider pb-1 mb-3 border-b">Lançar Saída Uso Interno</h4>
          
          <form onSubmit={handleInternalUseSubmit} className="bg-white border rounded-2xl p-5 shadow-sm flex flex-col gap-3.5">
            <div>
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider block mb-1">Categoria de Uso / Destinatário</label>
              <select
                value={useCategory}
                onChange={(e: any) => setUseCategory(e.target.value)}
                className="w-full text-xs font-bold p-2.5 bg-slate-50 border rounded-lg text-slate-705"
              >
                <option value="MANUTENCAO">Manutenção Geral</option>
                <option value="ALUGUEL">Custos de Aluguel</option>
                <option value="PERDA_DANOS">Perda / Danos de Mercadoria (Baixa Estoque)</option>
                <option value="OUTROS">Outras Saídas Administrativas</option>
              </select>
            </div>

            {/* If Perda/Danos we ask for which product and how many units */}
            {useCategory === 'PERDA_DANOS' && (
              <div className="bg-amber-50/50 p-3 border border-amber-250 rounded-xl flex flex-col gap-3 animation-fade-in duration-100">
                <div>
                  <span className="text-[9px] font-black text-amber-800 uppercase block mb-1">Qual Produto Teve Perda?</span>
                  <select
                    value={useProductId}
                    onChange={(e) => setUseProductId(e.target.value)}
                    className="w-full text-xs font-bold p-2 bg-white border rounded-lg"
                    required
                  >
                    <option value="">-- Escolher Produto --</option>
                    {products.map(p => <option key={p.id} value={p.id}>{p.name} (Restam {p.stock})</option>)}
                  </select>
                </div>
                <div>
                  <span className="text-[9px] font-black text-amber-800 uppercase block mb-1">Qtd Perdida/Danificada</span>
                  <input 
                    type="number"
                    value={useProductQty}
                    onChange={(e) => setUseProductQty(Number(e.target.value) || 1)}
                    className="w-full text-xs font-bold p-1.5 border rounded text-center bg-white"
                    min={1}
                  />
                </div>
              </div>
            )}

            <div>
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider block mb-1">Valor Estimado das Despesas (MT)</label>
              <input 
                type="number" 
                required
                value={useValue === 0 ? '' : useValue}
                onChange={(e) => setUseValue(Number(e.target.value) || 0)}
                placeholder="Ex: 1000"
                className="w-full text-xs font-bold p-2.5 bg-slate-50 border rounded-lg"
              />
            </div>

            <div>
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider block mb-1">Motivação / Justificativa Mandatória</label>
              <textarea 
                required
                value={useReason}
                onChange={(e) => setUseReason(e.target.value)}
                placeholder="Ex: EDM Energia da ferragem mês de Maio ou Perda por quebra de telha ao descarregar"
                className="w-full text-xs font-bold p-2.5 bg-slate-50 border rounded-lg h-16"
              />
            </div>

            <button
              type="submit"
              className="bg-dunor-red hover:bg-dunor-red-hover text-white text-xs font-black uppercase tracking-wider py-3.5 rounded-xl transition-all shadow"
            >
              Registrar Saída Uso Interno
            </button>
          </form>
        </div>

        {/* Right side: History List of Internal Uses */}
        <div className="lg:col-span-7 flex flex-col gap-3">
          <h4 className="font-extrabold text-[#111827] text-xs uppercase tracking-wider pb-1 mb-3 border-b">Ficha de Despesas Realizadas</h4>
          
          <div className="border border-slate-200 rounded-3xl bg-white overflow-hidden shadow-sm divide-y divide-slate-100 max-h-[460px] overflow-y-auto">
            {internalUses.length > 0 ? (
              internalUses.slice().reverse().map(item => (
                <div key={item.id} className="p-4 flex justify-between items-center hover:bg-slate-50 transition-colors">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className={`text-[8px] font-black px-2 py-0.5 rounded uppercase border ${
                        item.category === 'PERDA_DANOS' ? 'bg-red-50 text-red-700 border-red-100' : 'bg-slate-50 text-slate-700 border-slate-200'
                      }`}>
                        {item.category || item.type}
                      </span>
                      <span className="text-[10px] text-slate-400 font-bold">{new Date(item.date).toLocaleDateString('pt-MZ')}</span>
                    </div>
                    <p className="text-xs font-bold text-slate-850 mt-2 leading-relaxed">{item.description}</p>
                  </div>

                  <div className="text-right shrink-0 flex items-center gap-3 pl-4">
                    <div>
                      <span className="text-[8px] font-black text-slate-400 block uppercase">VALOR</span>
                      <span className="text-xs font-black text-dunor-red">-{item.value.toLocaleString()} MT</span>
                    </div>
                    
                    <button
                      onClick={() => {
                        const confirmAction = () => {
                          onDeleteInternalUse(item.id);
                        };

                        if ((window as any).safeConfirm) {
                          (window as any).safeConfirm(
                            "Gostaria de anular esta despesa lançada?",
                            confirmAction,
                            "Anular Despesa"
                          );
                        } else if (confirm("Gostaria de anular esta despesa lançada?")) {
                          confirmAction();
                        }
                      }}
                      className="p-1.5 text-slate-400 hover:text-dunor-red rounded-lg hover:bg-red-50 transition-colors"
                      title="Anular lançamento"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center py-20 text-slate-405 font-semibold text-xs bg-slate-50/50">
                Nenhum lançamento registrado no livro caixa de Uso Interno.
              </div>
            )}
          </div>
        </div>

      </div>


      {/* ADD / EDIT SUPPLIER MODAL */}
      {showAddSupplierModal && (
        <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 p-6 max-w-lg w-full shadow-2xl animate-in zoom-in-95 duration-150">
            <div className="flex justify-between items-center border-b pb-3 mb-4">
              <h5 className="text-xs font-black text-slate-500 uppercase tracking-widest leading-none">
                {editingSupplier ? 'Editar Fornecedor' : 'Adicionar Novo Fornecedor'}
              </h5>
              <button
                type="button"
                onClick={clearSupplierForm}
                className="p-1 hover:bg-slate-100 rounded-lg text-slate-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            
            <form onSubmit={handleSaveSupplier} className="flex flex-col gap-4 text-left">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase block mb-1">Nome Fantasia / Razão Social</label>
                  <input
                    type="text"
                    value={supNome}
                    onChange={(e) => setSupNome(e.target.value)}
                    placeholder="Ex: SIYAD COMERCIAL"
                    className="w-full text-xs font-bold p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-800"
                    required
                  />
                </div>
                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase block mb-1">NUIT</label>
                  <input
                    type="text"
                    value={supNuit}
                    onChange={(e) => setSupNuit(e.target.value)}
                    placeholder="Ex: 400123456"
                    className="w-full text-xs font-bold p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-800"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase block mb-1">Contacto(s)</label>
                  <input
                    type="text"
                    value={supContacto}
                    onChange={(e) => setSupContacto(e.target.value)}
                    placeholder="Ex: +258 84 123 4567"
                    className="w-full text-xs font-bold p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-800"
                    required
                  />
                </div>
                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase block mb-1">E-mail (Opcional)</label>
                  <input
                    type="email"
                    value={supEmail}
                    onChange={(e) => setSupEmail(e.target.value)}
                    placeholder="fornecedor@email.com"
                    className="w-full text-xs font-bold p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-800"
                  />
                </div>
              </div>

              <div>
                <label className="text-[10px] font-black text-slate-400 uppercase block mb-1">Localização / Endereço</label>
                <input
                  type="text"
                  value={supLocal}
                  onChange={(e) => setSupLocal(e.target.value)}
                  placeholder="Ex: Av. do Trabalho, Bairro Namicopo, Nampula"
                  className="w-full text-xs font-bold p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-800"
                  required
                />
              </div>

              <div>
                <label className="text-[10px] font-black text-slate-400 uppercase block mb-1">Produtos Homologados (Separados por vírgula)</label>
                <input
                  type="text"
                  value={supProdutos}
                  onChange={(e) => setSupProdutos(e.target.value)}
                  placeholder="Ex: Chapas, Varões, Cimento, Ferragens"
                  className="w-full text-xs font-bold p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-800"
                  required
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase block mb-1">Horário de Funcionamento</label>
                  <input
                    type="text"
                    value={supHorario}
                    onChange={(e) => setSupHorario(e.target.value)}
                    placeholder="Ex: 08:00 - 17:00 (Seg-Sáb)"
                    className="w-full text-xs font-bold p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-800"
                    required
                  />
                </div>
                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase block mb-1">Funcionários / Colaboradores (vírgulas)</label>
                  <input
                    type="text"
                    value={supFuncionarios}
                    onChange={(e) => setSupFuncionarios(e.target.value)}
                    placeholder="Ex: João, Silva, Maria"
                    className="w-full text-xs font-bold p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-800"
                  />
                </div>
              </div>

              <div className="flex gap-2.5 justify-end border-t pt-4 mt-2">
                <button
                  type="button"
                  onClick={clearSupplierForm}
                  className="px-4 py-2 border border-slate-250 bg-white hover:bg-slate-50 text-slate-600 rounded-xl font-bold text-xs uppercase transition-colors"
                >
                  Anular / Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#1e3a8a] hover:bg-slate-900 text-white rounded-xl font-black text-xs uppercase tracking-wider transition-colors"
                >
                  Confirmar e Salvar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}


      {/* POUPANÇA VAULT DEPOSIT MODAL */}
      {showPoupancaModal && (
        <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 p-6 max-w-md w-full shadow-2xl animate-in zoom-in-95 duration-150">
            <h5 className="text-xs font-black text-slate-400 uppercase tracking-widest border-b pb-2 mb-4">Transferir Saldo da Poupança</h5>
            
            <form onSubmit={handlePoupancaSubmit} className="flex flex-col gap-4">
              <div>
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider block mb-1.5">Ação Comercial</label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setPoupancaAction('depositar')}
                    className={`flex-1 py-2 text-xs font-black uppercase rounded-lg border transition-all ${poupancaAction === 'depositar' ? 'bg-emerald-600 border-emerald-600 text-white shadow-sm' : 'bg-white text-slate-650'}`}
                  >
                    Poupar (+)
                  </button>
                  <button
                    type="button"
                    onClick={() => setPoupancaAction('retirar')}
                    className={`flex-1 py-2 text-xs font-black uppercase rounded-lg border transition-all ${poupancaAction === 'retirar' ? 'bg-dunor-red border-dunor-red text-white shadow-sm' : 'bg-white text-slate-650'}`}
                  >
                    Retirar (-)
                  </button>
                </div>
              </div>

              <div>
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider block mb-1">Valor Comercial (MT)</label>
                <input 
                  type="number" 
                  required
                  value={poupancaAmount === 0 ? '' : poupancaAmount}
                  onChange={(e) => setPoupancaAmount(Number(e.target.value) || 0)}
                  placeholder="Ex: 5000"
                  className="w-full text-xs font-bold p-2.5 bg-slate-50 border rounded-lg"
                  min={1}
                />
              </div>

              <div className="flex justify-end gap-2 border-t pt-3 mt-2">
                <button 
                  type="button" 
                  onClick={() => setShowPoupancaModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-605 rounded-lg text-xs font-bold"
                >
                  Cancelar
                </button>
                <button 
                  type="submit" 
                  className="px-5 py-2 bg-dunor-blue hover:bg-dunor-blue-dark text-white rounded-lg text-xs font-black uppercase"
                >
                  Processar Transferência
                </button>
              </div>
            </form>
          </div>
        </div>
      )}


      {/* INDIVIDUAL PURCHASE FINALIZER CALCULATION MODAL */}
      {selectedBudgetToFinalize && (
        <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl border border-slate-200 p-6 max-w-lg w-full shadow-2xl animate-in zoom-in-95 duration-200 my-8">
            <div className="border-b pb-3 mb-4 flex justify-between items-center">
              <div>
                <span className="text-[9px] font-black text-slate-400 uppercase">CALCULADORA DE REPOSIÇÃO</span>
                <h5 className="text-xs font-black text-slate-800 uppercase tracking-wider mt-0.5">Finalizar Compra - {selectedBudgetToFinalize.supplierName}</h5>
              </div>
              <button 
                type="button" 
                onClick={() => setSelectedBudgetToFinalize(null)}
                className="text-slate-400 hover:text-slate-600 font-extrabold text-xs"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleFinalizePurchaseSubmit} className="flex flex-col gap-4 text-left">
              
              {/* Comprador Responsável */}
              <div className="bg-slate-50 border p-4 rounded-2xl flex flex-col gap-2">
                <label className="text-[9.5px] font-black text-slate-500 uppercase tracking-widest block border-b pb-1">Responsável pela Compra (Comprador)</label>
                <input 
                  type="text"
                  required
                  value={compradorResponsavel}
                  onChange={(e) => setCompradorResponsavel(e.target.value)}
                  placeholder="Ex: Simon Carlos"
                  className="w-full text-xs font-bold p-2.5 bg-white border border-slate-200 rounded-lg text-slate-800"
                />
              </div>

              {/* Lista de Produtos Cadastrados - Conferência */}
              <div className="bg-slate-50 border p-4 rounded-2xl flex flex-col gap-3">
                <span className="text-[9.5px] font-black text-slate-500 uppercase tracking-widest block border-b pb-1">Produtos Comprados (Conferência de Preço e Quantidade)</span>
                
                <div className="flex flex-col gap-3 max-h-56 overflow-y-auto pr-1">
                  {finalizeItems.map((item, index) => {
                    const priceSubio = item.actualPrice > item.estimatedPrice;
                    return (
                      <div key={item.id || index} className="p-3 bg-white border rounded-xl flex flex-col gap-2">
                        <div className="flex justify-between items-center text-xs font-extrabold text-slate-800">
                          <span>{item.productName}</span>
                          <span className="text-[9px] text-slate-400 font-bold">Estoque Anterior: {item.stockBefore} {item.unit}</span>
                        </div>
                        
                        <div className="grid grid-cols-2 gap-2 text-xs">
                          <div>
                            <label className="text-[8.5px] font-black text-slate-450 block mb-0.5">Quant. Recebida</label>
                            <input 
                              type="number"
                              min={0}
                              required
                              value={item.quantity}
                              onChange={(e) => {
                                const val = Number(e.target.value) || 0;
                                const copy = [...finalizeItems];
                                copy[index].quantity = val;
                                setFinalizeItems(copy);
                              }}
                              className="w-full p-2 bg-slate-50 border rounded font-black text-center"
                            />
                          </div>
                          <div>
                            <label className="text-[8.5px] font-black text-slate-450 block mb-0.5">Preço Unitário Pago (MT)</label>
                            <input 
                              type="number"
                              min={0}
                              required
                              value={item.actualPrice}
                              onChange={(e) => {
                                const val = Number(e.target.value) || 0;
                                const copy = [...finalizeItems];
                                copy[index].actualPrice = val;
                                setFinalizeItems(copy);
                              }}
                              className={`w-full p-2 border rounded font-black text-center ${priceSubio ? 'text-red-700 bg-red-50 border-red-200' : 'bg-slate-50'}`}
                            />
                          </div>
                        </div>
                        
                        {priceSubio && (
                          <span className="text-[8.5px] text-red-600 font-bold bg-amber-50 px-2 py-0.5 rounded border border-amber-100 flex items-center gap-1">
                            ⚠️ Preço aumentou neste fornecedor! Subida de +{(item.actualPrice - item.estimatedPrice).toLocaleString()} MT ({(((item.actualPrice - item.estimatedPrice) / item.estimatedPrice) * 100).toFixed(1)}%)
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
              
              {/* Traveler Expenditures details */}
              <div className="bg-slate-50 border p-4 rounded-2xl flex flex-col gap-3">
                <span className="text-[9.5px] font-black text-slate-500 uppercase tracking-widest block border-b pb-1">Despesas de Viagem no Trajeto de Reposição</span>
                
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-[8.5px] font-black text-slate-450 block mb-1">Uso Pessoal (MT)</label>
                    <input 
                      type="number"
                      value={travelExpensePersonal || ''}
                      onChange={(e) => setTravelExpensePersonal(Number(e.target.value) || 0)}
                      placeholder="Aluguer/Refeição"
                      className="w-full text-xs font-bold p-2 bg-white border rounded"
                    />
                  </div>
                  <div>
                    <label className="text-[8.5px] font-black text-slate-455 block mb-1">Carga/Ajudantes (MT)</label>
                    <input 
                      type="number"
                      value={travelExpenseLoaders || ''}
                      onChange={(e) => setTravelExpenseLoaders(Number(e.target.value) || 0)}
                      placeholder="Ex: Bagagens"
                      className="w-full text-xs font-bold p-2 bg-white border rounded"
                    />
                  </div>
                  <div>
                    <label className="text-[8.5px] font-black text-slate-455 block mb-1">Transporte (MT)</label>
                    <input 
                      type="number"
                      value={travelExpenseTransport || ''}
                      onChange={(e) => setTravelExpenseTransport(Number(e.target.value) || 0)}
                      placeholder="Combustível/Frete"
                      className="w-full text-xs font-bold p-2 bg-white border rounded"
                    />
                  </div>
                </div>
              </div>

              {/* Losses */}
              <div className="bg-slate-50 border p-4 rounded-2xl flex flex-col gap-3">
                <span className="text-[9.5px] font-black text-slate-500 uppercase tracking-widest block border-b pb-1 font-sans">Perdas no Trajeto</span>
                <div>
                  <label className="text-[8.5px] font-black text-slate-450 block mb-1">Danos/Quebras - MT</label>
                  <input 
                    type="number"
                    value={travelExpenseLosses || ''}
                    onChange={(e) => setTravelExpenseLosses(Number(e.target.value) || 0)}
                    placeholder="Ex: Materiais partidos ou perdidos"
                    className="w-full text-xs font-bold p-2 bg-white border rounded text-dunor-red font-black"
                  />
                </div>
              </div>

              {/* Dynamic computations summary panel */}
              <div className="p-4 bg-dunor-blue/5 border border-dunor-blue/15 rounded-2xl flex flex-col gap-2.5 text-xs text-left">
                <span className="text-[9.5px] font-black text-dunor-blue uppercase tracking-widest block border-b pb-1">Resumo Financeiro Analítico</span>
                
                <div className="grid grid-cols-2 gap-2 text-[11px] font-medium text-slate-650">
                  <span>Fundo Pré-Alocado Original:</span>
                  <span className="text-right font-black text-slate-800">{selectedBudgetToFinalize.availableCash.toLocaleString()} MT</span>
                  
                  <span>Custo Mercadoria Real Pago:</span>
                  <span className="text-right font-black text-slate-800">{finalizeItems.reduce((acc, x) => acc + (x.actualPrice * x.quantity), 0).toLocaleString()} MT</span>

                  <span>Gastos de Viagem:</span>
                  <span className="text-right font-black text-dunor-red">{(travelExpensePersonal + travelExpenseLoaders + travelExpenseTransport).toLocaleString()} MT</span>

                  <span>Prejuízo/Perdas:</span>
                  <span className="text-right font-black text-dunor-red">{travelExpenseLosses.toLocaleString()} MT</span>

                  <div className="col-span-2 border-t my-1"></div>

                  <span className="font-extrabold text-[#111827]">Sobra Retornada Poupança:</span>
                  <span className="text-right font-black text-emerald-800 text-xs">
                    {(selectedBudgetToFinalize.availableCash - (finalizeItems.reduce((acc, x) => acc + (x.actualPrice * x.quantity), 0) + travelExpensePersonal + travelExpenseLoaders + travelExpenseTransport + travelExpenseLosses)).toLocaleString()} MT
                  </span>
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t pt-3 mt-1">
                <button 
                  type="button" 
                  onClick={() => setSelectedBudgetToFinalize(null)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-lg text-xs font-bold font-sans"
                >
                  Cancelar
                </button>
                <button 
                  type="submit" 
                  className="px-5 py-2.5 bg-[#15803d] hover:bg-[#166534] text-white rounded-lg text-xs font-black uppercase tracking-wider shadow font-sans"
                >
                  Confirmar Reposição e Creditar Poupança
                </button>
              </div>
            </form>
          </div>
        </div>
      )}


      {/* MONTHLY FINANCIAL REPORT ADVISORY DASHBOARD MODAL */}
      {showMonthlyReport && (
        <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 p-6 max-w-lg w-full shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="border-b pb-3 mb-5 flex justify-between items-center">
              <div className="flex items-center gap-2">
                <Award className="w-5 h-5 text-emerald-700" />
                <h4 className="font-extrabold text-slate-800 text-xs uppercase tracking-wider">Balanço e Margem de Lucro Sazonal</h4>
              </div>
              <button 
                type="button" 
                onClick={() => setShowMonthlyReport(false)}
                className="text-slate-400 hover:text-slate-600 font-extrabold text-xs"
              >
                ✕
              </button>
            </div>

            <div className="flex flex-col gap-4">
              
              {/* Colored metrics blocks */}
              <div className="grid grid-cols-3 gap-3">
                <div className="p-3 bg-slate-50 border rounded-xl">
                  <span className="text-[8px] font-black text-slate-400 uppercase block leading-none">Faturamento</span>
                  <span className="text-xs font-black text-slate-800 tracking-tight block mt-1.5">{reportMetrics.faturamentoTotal.toLocaleString()} MT</span>
                </div>
                <div className="p-3 bg-slate-50 border rounded-xl">
                  <span className="text-[8px] font-black text-slate-400 uppercase block leading-none">Custo (CPV)</span>
                  <span className="text-xs font-black text-slate-700 tracking-tight block mt-1.5">{reportMetrics.cpvTotal.toLocaleString()} MT</span>
                </div>
                <div className="p-3 bg-red-50 border border-red-100 rounded-xl">
                  <span className="text-[8px] font-black text-red-800 uppercase block leading-none">Despesa Op</span>
                  <span className="text-xs font-black text-dunor-red tracking-tight block mt-1.5">{reportMetrics.operationalExpenses.toLocaleString()} MT</span>
                </div>
              </div>

              {/* Real net profit & Profit margin indicator */}
              <div className="p-4 bg-emerald-50 border border-emerald-150 rounded-2xl flex flex-col items-center justify-center text-center py-5">
                <span className="text-[10px] font-black text-emerald-800 uppercase tracking-widest">Margem de Lucro Líquido Real</span>
                <h2 className="text-3xl font-black text-emerald-900 mt-2 tracking-tight">
                  {reportMetrics.margemLucroReal.toFixed(1)}%
                </h2>
                <div className="text-[11px] font-bold text-emerald-800/80 mt-1">
                  Lucro Líquido do Mês: <strong>{reportMetrics.lucroLiquido.toLocaleString()} MT</strong>
                </div>
              </div>

              {/* Advisory feedback text */}
              <div className="bg-slate-50 p-4 rounded-xl border flex gap-3">
                <div className="p-1 text-dunor-blue bg-white border rounded-lg h-7 w-7 mt-0.5 flex items-center justify-center shrink-0">
                  <FileText className="w-4 h-4 text-dunor-blue" />
                </div>
                <div>
                  <h6 className="text-[9.5px] font-black text-slate-400 uppercase tracking-wider block">Insight de Auditoria e Apoio Administrativo:</h6>
                  <p className="text-xs font-medium text-slate-650 mt-1.5 leading-relaxed">{reportMetrics.insight}</p>
                </div>
              </div>

            </div>

            <div className="flex justify-end border-t pt-4 mt-5">
              <button 
                type="button" 
                onClick={() => setShowMonthlyReport(false)}
                className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-black uppercase tracking-wider"
              >
                Tornar Conhecido
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
