import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { 
  X, Menu, LogOut, ShieldCheck, FileText, Download, Trash2, Calendar, Edit2,
  BookOpen, Plus, ShieldAlert, Info, Clock, Check, AlertTriangle, KeyRound, Search
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { dbService, normalizarCodigo } from './services/dbService';
import { 
  Product, Customer, CustomerInstallment, Sale, CashSession, 
  Quotation, PurchaseBudget, Loan, DailySummary, User, ActivityLog, InternalUse 
} from './types';
import { drawCabecalhoDunor, drawFooterDunor, UNIFIED_TABLE_STYLES } from './helpers/pdfUtils';

// Importing Tab Components
import { Sidebar } from './components/Sidebar';
import { PainelInicial } from './components/PainelInicial';
import { ModuloCaixa } from './components/ModuloCaixa';
import { ModuloClientes } from './components/ModuloClientes';
import { ModuloEstoque } from './components/ModuloEstoque';
import { ModuloGestao } from './components/ModuloGestao';
import { ModuloCentralAdmin } from './components/ModuloCentralAdmin';

export default function App() {
  // Authentication & Layout States
  const [activeTab, setActiveTab] = useState<string>('Painel');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [users, setUsers] = useState<User[]>([]);
  const [usuarioLogado, setUsuarioLogado] = useState<User | null>(null);
  const [pinInput, setPinInput] = useState('');

  // Password / PIN Change Modal States
  const [showChangePasswordModal, setShowChangePasswordModal] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');

  // Domain states
  const [products, setProducts] = useState<Product[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [sessions, setSessions] = useState<CashSession[]>([]);
  const [currentSession, setCurrentSession] = useState<CashSession | null>(null);
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [purchaseBudgets, setPurchaseBudgets] = useState<PurchaseBudget[]>([]);
  const [loans, setLoans] = useState<Loan[]>([]);
  const [dailyReports, setDailyReports] = useState<DailySummary[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);
  const [poupancaBalance, setPoupancaBalance] = useState<number>(25000);
  const [internalUses, setInternalUses] = useState<InternalUse[]>([]);
  const [categories, setCategories] = useState<string[]>([]);

  // Relatório Financeiro States
  const [finReportRange, setFinReportRange] = useState<'7d' | '2w' | '1m' | '3m' | '6m' | '1y'>('3m');
  const [finReportOperator, setFinReportOperator] = useState<string>('todos');
  const [finSearchTerm, setFinSearchTerm] = useState<string>('');

  // State for inline report/fechamento adjustments
  const [editingReportIdx, setEditingReportIdx] = useState<number | null>(null);
  const [editingReportDate, setEditingReportDate] = useState<string>('');

  // Dialog & Connection States
  const [customDialog, setCustomDialog] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    confirmText?: string;
    cancelText?: string;
    onConfirm: () => void;
    onCancel?: () => void;
    isAlert?: boolean;
    isSuccess?: boolean;
  } | null>(null);

  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [supabaseError, setSupabaseError] = useState<string | null>(null);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    const handleSupabaseStatus = (e: Event) => {
      const customEvent = e as CustomEvent<{ online: boolean; error: string | null }>;
      setIsOnline(customEvent.detail.online);
      setSupabaseError(customEvent.detail.error || null);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('supabase-status', handleSupabaseStatus);

    // Synchronize native alert and confirm flows where possible
    const originalAlert = window.alert;
    window.alert = (message: string) => {
      console.log('App alert intercepted:', message);
      safeAlert(message);
    };

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('supabase-status', handleSupabaseStatus);
      window.alert = originalAlert;
    };
  }, []);

  useEffect(() => {
    if (usuarioLogado) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') {
        return;
      }

      const key = e.key;

      if (/^[0-9]$/.test(key)) {
        setPinInput(prev => {
          if (prev.length < 4) {
            return prev + key;
          }
          return prev;
        });
      } else if (key === 'Backspace') {
        setPinInput(prev => prev.slice(0, -1));
      } else if (key === 'Enter') {
        e.preventDefault();
        if (pinInput.length === 0) return;
        const matched = users.find(u => u.password === pinInput);
        if (matched) {
          handleLogin(matched);
          setPinInput('');
        } else {
          alert("⚠️ PIN Secreto de acesso incorreto!");
          setPinInput('');
        }
      } else if (key === 'Escape' || key === 'Delete') {
        setPinInput('');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [usuarioLogado, pinInput, users]);

  const safeConfirm = (message: string, onConfirm: () => void, title: string = "Confirmação Requerida") => {
    setCustomDialog({
      isOpen: true,
      title,
      message,
      confirmText: "Confirmar",
      cancelText: "Cancelar",
      onConfirm: () => {
        onConfirm();
        setCustomDialog(null);
      },
      onCancel: () => setCustomDialog(null)
    });
  };

  const safeAlert = (message: string, title: string = "Aviso do Sistema", isSuccess?: boolean) => {
    const isSuccessDerived = isSuccess || 
      title.toLowerCase().includes("sucesso") || 
      title.toLowerCase().includes("êxito") ||
      message.toLowerCase().includes("sucesso") || 
      message.toLowerCase().includes("concluíd") || 
      message.toLowerCase().includes("registrad") ||
      message.toLowerCase().includes("normalizado") ||
      message.startsWith("✅");

    setCustomDialog({
      isOpen: true,
      title,
      message,
      confirmText: "Ok",
      isAlert: true,
      isSuccess: isSuccessDerived,
      onConfirm: () => setCustomDialog(null)
    });
  };

  // Expose safety methods to child components and system-wide overrides
  useEffect(() => {
    (window as any).safeConfirm = safeConfirm;
    (window as any).safeAlert = safeAlert;
  }, [customDialog]);

  const handleAddCategory = (catName: string): boolean => {
    const clean = catName.trim().toUpperCase();
    if (!clean) return false;
    const current = dbService.getCategories();
    if (current.includes(clean)) {
      return false;
    }
    const updated = dbService.saveCategory(clean);
    setCategories(updated);
    dbService.logActivity('ESTOQUE', `Nova categoria de produto criada: ${clean}`);
    return true;
  };

  const handleDeleteCategory = (catName: string): void => {
    const clean = catName.trim().toUpperCase();
    if (!clean) return;
    safeConfirm(
      `Deseja mesmo remover permanentemente a categoria "${clean}"? Observação: os produtos desta categoria não serão excluídos, apenas a categoria será eliminada da lista de opções.`,
      () => {
        const updated = dbService.deleteCategory(clean);
        setCategories(updated);
        dbService.logActivity('ESTOQUE', `Categoria de produto excluída: ${clean}`);
        safeAlert(`Categoria "${clean}" removida com sucesso.`, "Sucesso");
      },
      "Remover Categoria"
    );
  };

  // Loan draft state for the reports tab
  const [loanDraft, setLoanDraft] = useState<Partial<Loan>>({
    lender: '',
    lenderRole: 'Fornecedor',
    borrower: 'SIMON CARLOS SIVELEQUE SAREIA',
    borrowerRole: 'Administrador',
    type: 'Valor',
    amount: 0,
    description: ''
  });

  // Init Data Hydration
  useEffect(() => {
    const hydrate = () => {
      // 1. Core tables load
      let currentProds = dbService.getProducts();
      const cleanProds = currentProds.filter(p => {
        const uName = (p.name || '').toUpperCase().trim();
        return uName !== "LÂMPADA DE 15 W ALLYONS" && uName !== "PANELAS 29" && uName !== "PANELAS 30";
      });
      if (cleanProds.length !== currentProds.length) {
        localStorage.setItem('dunor_products', JSON.stringify(cleanProds));
        setProducts(cleanProds);
      } else {
        setProducts(currentProds);
      }
      setCustomers(dbService.getCustomers());
      setSales(dbService.getSales());
      setSessions(dbService.getSessions());
      setCurrentSession(dbService.getCurrentSession());
      setQuotations(dbService.getQuotations());
      setPurchaseBudgets(dbService.getPurchaseBudgets());
      setLoans(dbService.getLoans());
      setDailyReports(dbService.getDailyReports());
      setActivityLogs(dbService.getActivityLogs());
      setPoupancaBalance(dbService.getPoupancaBalance());
      setInternalUses(dbService.getInternalUses());
      setCategories(dbService.getCategories());

      // 2. Auth load
      const loadedUsers = dbService.getUsers();
      setUsers(loadedUsers);

      // Force PIN login screen on load
      setUsuarioLogado(null);
    };

    // Load instantly from localStorage cache
    hydrate();

    // Initialize Supabase in background and refresh on sync
    dbService.initDB().then(() => {
      hydrate();
    }).catch(err => {
      console.error('Falha na inicialização do Supabase:', err);
    });
  }, []);

  // Collapse sidebar on workspace click to prevent visual blocking
  useEffect(() => {
    const handleWorkspaceInteraction = (e: Event) => {
      const target = e.target as HTMLElement;
      if (!target) return;
      if (target.closest('main')) {
        setSidebarOpen(false);
      }
    };
    document.addEventListener('mousedown', handleWorkspaceInteraction, true);
    document.addEventListener('focusin', handleWorkspaceInteraction, true);
    return () => {
      document.removeEventListener('mousedown', handleWorkspaceInteraction, true);
      document.removeEventListener('focusin', handleWorkspaceInteraction, true);
    };
  }, []);

  // PDF Layout Drawing Helpers
  const drawLogoAndHeader = (doc: jsPDF, title: string) => {
    drawCabecalhoDunor(doc, title);
  };

  const drawStandardFooter = (doc: any) => {
    const totalPages = doc.internal.pages.length - 1;
    for (let i = 1; i <= totalPages; i++) {
      doc.setPage(i);
      doc.setDrawColor(229, 231, 235);
      doc.setLineWidth(0.5);
      doc.line(14, 280, 196, 280);

      doc.setFont("Helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(156, 163, 175);
      doc.text("Dunor Software | Ribáuè, Nampula, Moçambique. Gestão de Ferragens.", 14, 285);
      doc.text(`Página ${i} de ${totalPages}`, 180, 285);
    }
  };

  // PDF Export Generation Modules
  const generateDailyClosingPDF = (session: CashSession, counted: number, variance: number) => {
    const doc = new jsPDF() as any;

    let currentY = 74;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(30, 64, 175);
    doc.text("INFORMAÇÕES DA SESSÃO", 14, currentY);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(50, 50, 50);
    doc.text(`Nº do Caixa / Sessão: ${session.sessionNumber}`, 14, currentY + 6);
    doc.text(`ID Único: ${session.id}`, 14, currentY + 11);
    doc.text(`Abertura: ${new Date(session.openedAt).toLocaleString('pt-MZ')}`, 14, currentY + 16);

    const fechoTimeString = session.closedAt ? new Date(session.closedAt).toLocaleString('pt-MZ') : new Date().toLocaleString('pt-MZ');
    doc.text(`Fechamento: ${fechoTimeString}`, 110, currentY + 6);
    doc.text(`Operador / Responsável: ${usuarioLogado?.name || 'ssareia'}`, 110, currentY + 11);
    doc.text(`Estado da Sessão: ${session.status.toUpperCase()}`, 110, currentY + 16);

    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.5);
    doc.line(14, currentY + 20, 196, currentY + 20);

    // Filter database entities for this session
    const sessionSales = dbService.getSales().filter(sale => {
      const saleTime = new Date(sale.date).getTime();
      const openTime = new Date(session.openedAt).getTime();
      const closeTime = session.closedAt ? new Date(session.closedAt).getTime() : Date.now();
      return saleTime >= openTime && saleTime <= closeTime;
    });

    const sessionAmorti: { customerName: string; amount: number; date: string }[] = [];
    dbService.getCustomers().forEach(cust => {
      if (cust.balanceHistory) {
        cust.balanceHistory.forEach(hist => {
          if (hist.type === 'PAGAMENTO') {
            const histTime = new Date(hist.date).getTime();
            const openTime = new Date(session.openedAt).getTime();
            const closeTime = session.closedAt ? new Date(session.closedAt).getTime() : Date.now();
            if (histTime >= openTime && histTime <= closeTime) {
              sessionAmorti.push({
                customerName: cust.name,
                amount: hist.amount,
                date: hist.date
              });
            }
          }
        });
      }
    });

    const totalVendas = sessionSales.reduce((sum, s) => sum + s.total, 0);
    const totalFees = sessionSales.reduce((sum, s) => sum + (s.mobileFee || 0), 0);
    const totalVendasComTaxa = totalVendas + totalFees;
    const totalAmorti = sessionAmorti.reduce((sum, a) => sum + a.amount, 0);
    const totalTrocos = sessionSales.reduce((sum, s) => sum + (s.change || 0), 0);

    // SECÇÃO 2: RESUMO FINANCEIRO
    currentY = currentY + 26;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(30, 64, 175);
    doc.text("SECÇÃO 2: RESUMO FINANCEIRO", 14, currentY);

    const financialData = [
      ['Vendas realizadas', `${totalVendas.toLocaleString()} MT`],
      ['Débitos pagos (Amortizações)', `${totalAmorti.toLocaleString()} MT`],
      ['Taxas de Carteira Móvel Cobradas', `${totalFees.toLocaleString()} MT`],
      ['Total de Trocos devolvidos aos clientes', `${totalTrocos.toLocaleString()} MT`],
      ['Outros valores recebidos', '0 MT'],
      ['Total recebido (Vendas + Amortizações + Taxas)', `${(totalVendasComTaxa + totalAmorti).toLocaleString()} MT`],
      ['Saldo Inicial (Fundo de Maneio de Abertura)', `${(session.openingBalance || 0).toLocaleString()} MT`],
      ['Saldo Final Esperado', `${(session.expectedBalance || 0).toLocaleString()} MT`],
      ['Saldo Físico Informado (Contado)', `${counted.toLocaleString()} MT`],
      ['Diferença apurada: Quebra/Sobra de Caixa', `${variance.toLocaleString()} MT`],
    ];

    autoTable(doc, {
      startY: currentY + 3,
      body: financialData,
      theme: 'striped',
      ...UNIFIED_TABLE_STYLES,
      styles: { fontSize: 8, cellPadding: 2.2 },
      columnStyles: { 
        0: { fontStyle: 'bold' }, 
        1: { halign: 'right', fontStyle: 'bold' } 
      }
    });

    currentY = (doc as any).lastAutoTable.finalY + 6;

    // Variance alert placard
    doc.setFillColor(variance === 0 ? 240 : 254, variance === 0 ? 253 : 242, variance === 0 ? 250 : 242);
    doc.rect(14, currentY, 182, 11, 'F');
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(variance === 0 ? 22 : 185, variance === 0 ? 101 : 28, variance === 0 ? 52 : 28);
    const varText = variance === 0 
      ? `SESSÃO FECHADA SEM DIVERGÊNCIAS (CONCILIAÇÃO PERFEITA: 0 MT)` 
      : variance < 0 
        ? `SINALIZADO QUEBRA DE CAIXA: DEFICIT DE CONCILIAÇÃO DE ${Math.abs(variance).toLocaleString()} MT`
        : `SINALIZADO SOBRA NO GAVETA: EXCESSO DE CONCILIAÇÃO DE ${variance.toLocaleString()} MT`;
    doc.text(varText, 105, currentY + 7, { align: 'center' });

    currentY = currentY + 18;

    const checkPageBreak = (neededHeight: number) => {
      if (currentY + neededHeight > 268) {
        doc.addPage();
        currentY = 74;
      }
    };

    // SECÇÃO 3: TOTAL POR MEIO DE PAGAMENTO
    checkPageBreak(50);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(30, 64, 175);
    doc.text("SECÇÃO 3: TOTAL POR MEIO DE PAGAMENTO", 14, currentY);

    const methods = ['Dinheiro', 'Cartão', 'M-Pesa', 'e-Mola', 'mKesh', 'Fiado'];
    let sumVendas = 0;
    let sumTotal = 0;

    const paymentRows = methods.map(method => {
      const salesOfMethod = sessionSales.filter(s => s.paymentMethod === method);
      const netVendas = salesOfMethod.reduce((acc, s) => acc + s.total, 0);
      const netFees = salesOfMethod.reduce((acc, s) => acc + (s.mobileFee || 0), 0);
      const salesAndFee = netVendas + netFees;

      let sangria = '-';
      let suprimento = '-';
      let rowTotal = salesAndFee;

      if (method === 'Dinheiro') {
        sangria = `${(session.totalSangrias || 0).toLocaleString()} MT`;
        suprimento = `${(session.totalSuprimentos || 0).toLocaleString()} MT`;
        rowTotal = netVendas + (session.openingBalance || 0) + (session.totalSuprimentos || 0) - (session.totalSangrias || 0) + totalAmorti;
      }

      sumVendas += salesAndFee;
      sumTotal += rowTotal;

      const displayMethodLabel = method === 'M-Pesa' || method === 'e-Mola' || method === 'mKesh' 
        ? `${method} (+ taxa cobrada)` 
        : method;

      return [
        displayMethodLabel.toUpperCase(),
        `${salesAndFee.toLocaleString()} MT`,
        '0 MT', // Devoluções
        sangria,
        suprimento,
        `${rowTotal.toLocaleString()} MT`
      ];
    });

    paymentRows.push([
      'TOTAL GERAL',
      `${sumVendas.toLocaleString()} MT`,
      '0 MT',
      `${(session.totalSangrias || 0).toLocaleString()} MT`,
      `${(session.totalSuprimentos || 0).toLocaleString()} MT`,
      `${sumTotal.toLocaleString()} MT`
    ]);

    autoTable(doc, {
      startY: currentY + 3,
      head: [['MEIO DE PAGAMENTO', 'VENDAS', 'DEVOLUÇÕES', 'SANGRIA', 'SUPRIMENTO', 'TOTAL']],
      body: paymentRows,
      ...UNIFIED_TABLE_STYLES,
      didParseCell: (data) => {
        if (data.row.index === paymentRows.length - 1) {
          data.cell.styles.fontStyle = 'bold';
          data.cell.styles.fillColor = [241, 245, 249];
        }
      }
    });

    currentY = (doc as any).lastAutoTable.finalY + 8;

    // SECÇÃO 4: VENDAS E MOVIMENTAÇÃO DE PRODUTOS
    checkPageBreak(50);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(30, 64, 175);
    doc.text("SECÇÃO 4: VENDAS E MOVIMENTAÇÃO DE PRODUTOS", 14, currentY);

    const productSalesMap: { [prodId: string]: { name: string; qty: number; totalValue: number } } = {};
    sessionSales.forEach(s => {
      s.items.forEach(it => {
        if (!productSalesMap[it.id]) {
          productSalesMap[it.id] = { name: it.productName.toUpperCase(), qty: 0, totalValue: 0 };
        }
        productSalesMap[it.id].qty += it.quantity;
        productSalesMap[it.id].totalValue += (it.quantity * it.price);
      });
    });

    let totalMoveQty = 0;
    let totalMoveVal = 0;

    const movementRows = Object.keys(productSalesMap).map(id => {
      const pSales = productSalesMap[id];
      const prodInDb = dbService.getProducts().find(p => p.id === id);
      const currentStock = prodInDb ? prodInDb.stock : 0;
      const initialStock = currentStock + pSales.qty;
      const entradas = 0;

      totalMoveQty += pSales.qty;
      totalMoveVal += pSales.totalValue;

      return [
        pSales.name,
        `${initialStock} UN`,
        `${entradas} UN`,
        `${pSales.qty} UN`,
        `${currentStock} UN`,
        `${pSales.totalValue.toLocaleString()} MT`
      ];
    });

    if (movementRows.length === 0) {
      movementRows.push(['Nenhuma venda de produtos nesta sessão', '-', '-', '-', '-', '-']);
    }

    autoTable(doc, {
      startY: currentY + 3,
      head: [['PRODUTO', 'SALDO INICIAL', 'ENTRADAS', 'SAÍDAS', 'SALDO FINAL', 'VL.VENDAS']],
      body: movementRows,
      ...UNIFIED_TABLE_STYLES,
    });

    currentY = (doc as any).lastAutoTable.finalY + 8;

    // SECÇÃO 5: TRANSACÇÕES DO DIA
    checkPageBreak(60);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(30, 64, 175);
    doc.text("SECÇÃO 5: COMPILADO DE TRANSACÇÕES DO DIA", 14, currentY);

    const transactionList: {
      number: string;
      date: string;
      type: string;
      value: number;
      customer: string;
      desc: string;
      paid: number;
    }[] = [];

    transactionList.push({
      number: `SESS-${session.sessionNumber}`,
      date: session.openedAt,
      type: 'ABERTURA DE CAIXA',
      value: session.openingBalance,
      customer: '-',
      desc: 'Fundo de Maneio de Abertura',
      paid: session.openingBalance
    });

    sessionSales.forEach(s => {
      const fullValue = s.total + (s.mobileFee || 0);
      transactionList.push({
        number: s.saleNumber || `VDA-${s.id.substring(0,6).toUpperCase()}`,
        date: s.date,
        type: `VENDA (${s.paymentMethod.toUpperCase()})`,
        value: fullValue,
        customer: s.customerName || 'Consumidor Final',
        desc: `${s.items.length} itens vendidos`,
        paid: fullValue
      });
    });

    sessionAmorti.forEach((a, idx) => {
      transactionList.push({
        number: `PAGO-${idx + 1}`,
        date: a.date,
        type: 'AMORTIZAÇÃO DÉBITO',
        value: a.amount,
        customer: a.customerName,
        desc: 'Abatimento saldo fiado',
        paid: a.amount
      });
    });

    (session.movements || []).forEach((m, idx) => {
      transactionList.push({
        number: `MOV-${idx + 1}`,
        date: m.timestamp,
        type: m.type.toUpperCase(),
        value: m.amount,
        customer: '-',
        desc: m.reason,
        paid: m.amount
      });
    });

    transactionList.sort((a,b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    const txRows = transactionList.map(tx => [
      tx.number,
      new Date(tx.date).toLocaleTimeString('pt-MZ') + ' ' + new Date(tx.date).toLocaleDateString('pt-MZ'),
      tx.type,
      `${tx.value.toLocaleString()} MT`,
      tx.customer.toUpperCase(),
      tx.desc.substring(0, 35),
      `${tx.paid.toLocaleString()} MT`
    ]);

    autoTable(doc, {
      startY: currentY + 3,
      head: [['Nº TRANS', 'DATA E HORA', 'TIPO', 'VALOR', 'CLIENTE / FORN', 'DESCRIÇÃO', 'TOTAL PAGO']],
      body: txRows,
      ...UNIFIED_TABLE_STYLES,
    });

    currentY = (doc as any).lastAutoTable.finalY + 8;

    // SECÇÃO 6: VENDAS POR CATEGORIA
    checkPageBreak(50);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(30, 64, 175);
    doc.text("SECÇÃO 6: VENDAS POR CATEGORIA", 14, currentY);

    const categoryMap: { [cat: string]: { qty: number; total: number } } = {};
    sessionSales.forEach(s => {
      s.items.forEach(it => {
        const prod = dbService.getProducts().find(p => p.id === it.id);
        const cat = prod?.category ? prod.category.toUpperCase() : 'OUTROS';
        if (!categoryMap[cat]) {
          categoryMap[cat] = { qty: 0, total: 0 };
        }
        categoryMap[cat].qty += it.quantity;
        categoryMap[cat].total += (it.quantity * it.price);
      });
    });

    const categoryRows = Object.keys(categoryMap).map(cat => [
      cat,
      `${categoryMap[cat].qty} UN`,
      `${categoryMap[cat].total.toLocaleString()} MT`
    ]);

    if (categoryRows.length === 0) {
      categoryRows.push(['Nenhuma venda de categoria nesta sessão', '-', '-']);
    }

    autoTable(doc, {
      startY: currentY + 3,
      head: [['CATEGORIA', 'QUANTIDADE', 'TOTAL (MT)']],
      body: categoryRows,
      ...UNIFIED_TABLE_STYLES,
    });

    currentY = (doc as any).lastAutoTable.finalY + 8;

    // SECÇÃO 7: PRODUTOS COM ESTOQUE ABAIXO DO MÍNIMO
    checkPageBreak(55);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(220, 38, 38);
    doc.text("SECÇÃO 7: ALERTA DE PRODUTOS ABAIXO DO ESTOQUE MÍNIMO", 14, currentY);

    const outOfStockProducts = dbService.getProducts().filter(p => p.stock <= p.minStock);
    
    const warningRows = outOfStockProducts.map(p => {
      const maxStock = p.minStock * 4;
      const reorderQty = Math.max(0, maxStock - p.stock);
      const statusText = p.stock === 0 ? '🚫 ESGOTADO' : '⚠️ CRÍTICO';

      return [
        p.name.toUpperCase(),
        `${p.stock} UN`,
        `${p.minStock} UN`,
        `${maxStock} UN`,
        `${reorderQty} UN`,
        statusText
      ];
    });

    if (warningRows.length === 0) {
      warningRows.push(['Todos os produtos com nível de estoque regular!', '-', '-', '-', '-', 'NORMAL']);
    }

    autoTable(doc, {
      startY: currentY + 3,
      head: [['PRODUTO EM ALERTA', 'ESTOQUE ACTUAL', 'ESTOQUE MÍN.', 'ESTOQUE MÁX.', 'QUANT. REPOS.', 'SITUAÇÃO']],
      body: warningRows,
      ...UNIFIED_TABLE_STYLES,
      headStyles: {
        fillColor: [185, 28, 28], // Bright Crimson Header
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 8,
        halign: 'center'
      }
    });

    currentY = (doc as any).lastAutoTable.finalY + 15;

    // Double operator signatures footer
    checkPageBreak(30);
    let finalY = currentY + 5;
    if (finalY > 260) {
      doc.addPage();
      finalY = 80;
    }

    doc.setDrawColor(200, 200, 200);
    doc.setLineWidth(0.5);
    doc.line(14, finalY, 90, finalY);
    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(110, 110, 110);
    doc.text("Assinatura do Operador responsável", 52, finalY + 5, { align: 'center' });

    doc.line(116, finalY, 192, finalY);
    doc.text("Assinatura da Auditoria / Gerência", 154, finalY + 5, { align: 'center' });

    // Overlay Header & Footer on all pages dynamically
    const totalPagesCount = doc.internal.getNumberOfPages();
    for (let i = 1; i <= totalPagesCount; i++) {
      doc.setPage(i);
      drawCabecalhoDunor(doc, "RELATÓRIO DE FECHAMENTO DE CAIXA COMPLETO");
    }
    
    drawFooterDunor(doc);

    const closingDateStr = new Date(session.closedAt || session.openedAt).toISOString().split('T')[0];
    doc.save(`Fechamento_Caixa_${session.sessionNumber}_${closingDateStr}.pdf`);
  };

  const generateReceiptPDF = (sale: Sale) => {
    const doc = new jsPDF() as any;

    let currentY = 74;
    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(30, 64, 175);
    doc.text("DADOS RELEVANTES DO DOCUMENTO", 14, currentY);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(50, 50, 50);
    doc.text(`Recibo Número: ${sale.saleNumber}`, 14, currentY + 6);
    doc.text(`Forma de Faturação: ${sale.paymentMethod.toUpperCase()}`, 14, currentY + 11);
    doc.text(`Data e Hora: ${new Date(sale.date).toLocaleString('pt-MZ')}`, 14, currentY + 16);
    doc.text(`Cliente Associado: ${sale.customerName || 'Consumidor Final'}`, 110, currentY + 6);
    doc.text(`Operador POS: ${sale.operator || 'ssareia'}`, 110, currentY + 11);

    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.5);
    doc.line(14, currentY + 21, 196, currentY + 21);

    const rows = sale.items.map((it, idx) => [
      idx + 1,
      it.productName.toUpperCase(),
      `${it.quantity} un`,
      `${it.price.toLocaleString()} MT`,
      `${(it.price * it.quantity).toLocaleString()} MT`
    ]);

    autoTable(doc, {
      startY: currentY + 24,
      head: [['ITEM', 'PRODUTO SOLICITADO', 'QUANTIDADE', 'PREÇO UNITÁRIO', 'TOTAL DO ITEM']],
      body: rows,
      ...UNIFIED_TABLE_STYLES,
    });

    currentY = (doc as any).lastAutoTable.finalY + 10;
    
    // Defensive summary page-break check to avoid overlap/cut-off at the bottom margin
    let summaryHeight = 8;
    if (sale.receivedAmount !== undefined && sale.receivedAmount > 0) summaryHeight += 6;
    if (sale.observation && sale.observation.trim() !== '') summaryHeight += 8;
    
    if (currentY + summaryHeight > 268) {
      doc.addPage();
      currentY = 74;
    }

    doc.setFontSize(11);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(30, 64, 175);
    
    // The sale.total already includes the mobile fee from the POS. We do not double add it.
    const feeLabel = (sale.mobileFee && sale.mobileFee > 0) ? ` (TAXA ADICIONADA: ${sale.mobileFee} MT)` : '';
    doc.text(`VALOR TOTAL COBRADO: ${sale.total.toLocaleString()} MT${feeLabel}`, 14, currentY);

    if (sale.receivedAmount !== undefined && sale.receivedAmount > 0) {
      currentY += 6;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      doc.setTextColor(60, 60, 60);
      doc.text(`Valor Entregue: ${sale.receivedAmount.toLocaleString()} MT`, 14, currentY);
      doc.text(`Troco Devolvido: ${(sale.change || 0).toLocaleString()} MT`, 110, currentY);
    }

    if (sale.observation && sale.observation.trim() !== '') {
      currentY += 8;
      doc.setFontSize(9);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(80, 80, 80);
      doc.text(`Observações: ${sale.observation}`, 14, currentY);
    }

    // Dynamic header and footer overlay loop on all pages to ensure no overlapping
    const totalPagesCount = doc.internal.getNumberOfPages();
    for (let i = 1; i <= totalPagesCount; i++) {
      doc.setPage(i);
      drawCabecalhoDunor(doc, `Recibo Simplificado de Venda / Invoice`);
    }

    drawFooterDunor(doc);
    const receiptDateStr = new Date(sale.date).toISOString().split('T')[0];
    doc.save(`Recibo_Venda_${sale.saleNumber}_${receiptDateStr}.pdf`);
  };

  const exportCustomerHistoryPDF = (customer: Customer) => {
    const doc = new jsPDF() as any;

    let currentY = 74;
    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(30, 64, 175);
    doc.text(`FICHA CADASTRAL CLIENTE`, 14, currentY);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(50, 50, 50);
    doc.text(`Nome completo: ${customer.name.toUpperCase()}`, 14, currentY + 6);
    doc.text(`Contacto: ${customer.phone || 'Sem contacto registrado'}`, 14, currentY + 11);
    doc.text(`Morada: ${customer.address || 'Sem morada informada'}`, 110, currentY + 6);
    doc.text(`Limite de Crédito Atribuído: ${customer.creditLimit.toLocaleString()} MT`, 110, currentY + 11);

    const rawBal = customer.balanceHistory?.reduce((a, b) => a + (b.type === 'CREDITO' ? b.amount : -b.amount), 0) || 0;
    doc.setFont("helvetica", "bold");
    doc.setTextColor(220, 38, 38);
    doc.text(`SALDO DEVEDOR CORRENTE: ${rawBal.toLocaleString()} MT`, 14, currentY + 18);

    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.5);
    doc.line(14, currentY + 23, 196, currentY + 23);

    const historyRows = (customer.balanceHistory || []).map((b, idx) => [
      idx + 1,
      new Date(b.date).toLocaleString('pt-MZ', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
      b.type.toUpperCase(),
      b.description.toUpperCase(),
      `${b.amount.toLocaleString()} MT`
    ]);

    autoTable(doc, {
      startY: currentY + 26,
      head: [['#', 'DATA E HORA', 'TIPO MOVMTO', 'DESCRIÇÃO OPERACIONAL', 'VALOR']],
      body: historyRows,
      ...UNIFIED_TABLE_STYLES,
    });

    currentY = (doc as any).lastAutoTable.finalY + 12;

    if (customer.installments && customer.installments.length > 0) {
      if (currentY + 35 > 268) {
        doc.addPage();
        currentY = 74;
      }
      doc.setFontSize(9);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(16, 185, 129);
      doc.text(`RASTREIO DE PRODUTOS ADQUIRIDOS EM PRESTAÇÃO / ENTREGAS`, 14, currentY);

      const instRows = customer.installments.map((inst, index) => {
        const pendingToDeliver = inst.totalQty - inst.paidQty;
        return [
          index + 1,
          inst.productName.toUpperCase(),
          `${inst.totalCost.toLocaleString()} MT`,
          `${inst.paidQty} un`,
          `${pendingToDeliver} un`,
          `${inst.amountRemainingForNext.toLocaleString()} MT`
        ];
      });

      autoTable(doc, {
        startY: currentY + 4,
        head: [['#', 'PRODUTO / ACORDO', 'CUSTO ACORDADO', 'JÁ PAGOU / RETIROU', 'FALTAM ENTREGAR', 'DÉBITO P/ PRÓXIMO ITEM']],
        body: instRows,
        ...UNIFIED_TABLE_STYLES,
      });
    }

    // Dynamic header and footer overlay loop on all pages to ensure no overlapping
    const totalPagesCount = doc.internal.getNumberOfPages();
    for (let i = 1; i <= totalPagesCount; i++) {
      doc.setPage(i);
      drawCabecalhoDunor(doc, `Extrato de Conta Corrente e Fiados`);
    }

    drawFooterDunor(doc);
    doc.save(`Extrato_Fiados_${customer.name.replace(/\s+/g, '_')}.pdf`);
  };

  const exportQuotationPDF = (quotation: Quotation) => {
    const doc = new jsPDF() as any;

    let currentY = 74;
    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(30, 64, 175);
    doc.text("INFORMAÇÕES COMERCIAIS ADICIONAIS", 14, currentY);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(50, 50, 50);
    doc.text(`Cliente Prospectado: ${quotation.customerName.toUpperCase()}`, 14, currentY + 6);
    doc.text(`Identificador: ${quotation.id}`, 14, currentY + 11);
    doc.text(`Data de Emissão: ${new Date(quotation.date).toLocaleDateString('pt-MZ')}`, 14, currentY + 16);

    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.5);
    doc.line(14, currentY + 21, 196, currentY + 21);

    const rows = quotation.items.map((it, idx) => [
      idx + 1,
      it.productName.toUpperCase(),
      `${it.quantity} un`,
      `${it.price.toLocaleString()} MT`,
      `${it.total.toLocaleString()} MT`
    ]);

    autoTable(doc, {
      startY: currentY + 24,
      head: [['#', 'PRODUTO REQUISITADO', 'QUANTIDADE', 'PREÇO COM DISPONIBILIDADE', 'SUBTOTAL']],
      body: rows,
      ...UNIFIED_TABLE_STYLES,
    });

    currentY = (doc as any).lastAutoTable.finalY + 10;
    
    // Defensive summary page-break check
    let summaryHeight = 6;
    if (quotation.observation) summaryHeight += 8;

    if (currentY + summaryHeight > 268) {
      doc.addPage();
      currentY = 74;
    }

    doc.setFontSize(11);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(30, 64, 175);
    doc.text(`VALOR TOTAL ESTIMADO: ${quotation.total.toLocaleString()} MT`, 14, currentY);

    if (quotation.observation) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      doc.setTextColor(80, 80, 80);
      doc.text(`Observações importantes: ${quotation.observation}`, 14, currentY + 8);
    }

    // Dynamic header and footer overlay loop on all pages to ensure no overlapping
    const totalPagesCount = doc.internal.getNumberOfPages();
    for (let i = 1; i <= totalPagesCount; i++) {
      doc.setPage(i);
      drawCabecalhoDunor(doc, `Cotação de Venda Formal`);
    }

    drawFooterDunor(doc);
    const dateStr = new Date(quotation.date).toISOString().split('T')[0];
    doc.save(`Cotacao_Dunor_${dateStr}_${quotation.id.substring(0, 8)}.pdf`);
  };

  const getFilteredSalesForReport = () => {
    const now = Date.now();
    let rangeMs = 90 * 24 * 60 * 60 * 1000;
    if (finReportRange === '7d') rangeMs = 7 * 24 * 60 * 60 * 1000;
    else if (finReportRange === '2w') rangeMs = 14 * 24 * 60 * 60 * 1000;
    else if (finReportRange === '1m') rangeMs = 30 * 24 * 60 * 60 * 1000;
    else if (finReportRange === '3m') rangeMs = 90 * 24 * 60 * 60 * 1000;
    else if (finReportRange === '6m') rangeMs = 180 * 24 * 60 * 60 * 1000;
    else if (finReportRange === '1y') rangeMs = 365 * 24 * 60 * 60 * 1000;

    return sales.filter(s => {
      const saleTime = new Date(s.date).getTime();
      const inTimeRange = (now - saleTime) <= rangeMs;
      const matchOp = finReportOperator === 'todos' || s.operator.trim().toUpperCase() === finReportOperator.trim().toUpperCase();
      return inTimeRange && matchOp;
    });
  };

  const getAggregatedProducts = () => {
    const filteredSales = getFilteredSalesForReport();
    const map: Record<string, { id: string; name: string; qty: number; value: number }> = {};

    filteredSales.forEach(s => {
      s.items.forEach(it => {
        if (!map[it.id]) {
          map[it.id] = { id: it.id, name: it.productName, qty: 0, value: 0 };
        }
        map[it.id].qty += it.quantity;
        map[it.id].value += it.total;
      });
    });

    const result = Object.values(map);
    result.sort((a, b) => b.qty - a.qty);
    return result;
  };

  const exportFinanceReportPDF = () => {
    const doc = new jsPDF() as any;

    let currentY = 74;
    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(30, 64, 175);
    doc.text(`AUDITORIA FINANCEIRA DA LOGÍSTICA DE VENDAS`, 14, currentY);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(50, 50, 50);
    const rangeLabel = {
      '7d': 'Últimos 7 Dias',
      '2w': 'Últimas 2 Semanas',
      '1m': 'Último Mês',
      '3m': 'Último Trimestre',
      '6m': 'Último Semestre',
      '1y': 'Último Ano'
    }[finReportRange];

    doc.text(`Período analisado: ${rangeLabel}`, 14, currentY + 6);
    doc.text(`Operador / Responsável: ${finReportOperator === 'todos' ? 'TODOS OS OPERADORES' : finReportOperator.toUpperCase()}`, 110, currentY + 6);

    const data = getAggregatedProducts();
    const totalItens = data.reduce((sum, d) => sum + d.qty, 0);
    const totalValor = data.reduce((sum, d) => sum + d.value, 0);

    doc.text(`Quantidade Geral Saída: ${totalItens.toLocaleString()} UN`, 14, currentY + 12);
    doc.text(`Faturamento Total das Saídas: ${totalValor.toLocaleString()} MT`, 110, currentY + 12);

    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.5);
    doc.line(14, currentY + 17, 196, currentY + 17);

    const rows = data
      .filter(d => d.name.toUpperCase().includes(finSearchTerm.toUpperCase()))
      .map((d, index) => [
        index + 1,
        d.name.toUpperCase(),
        `${d.qty.toLocaleString()} UN`,
        `${d.value.toLocaleString()} MT`
      ]);

    autoTable(doc, {
      startY: currentY + 20,
      head: [['#', 'PRODUTO / ITEM', 'QUANTIDADE GERAL SAÍDA', 'FATURAMENTO OPERACIONAL']],
      body: rows,
      ...UNIFIED_TABLE_STYLES,
    });

    // Dynamic header and footer overlay loop on all pages to ensure no overlapping
    const totalPagesCount = doc.internal.getNumberOfPages();
    for (let i = 1; i <= totalPagesCount; i++) {
      doc.setPage(i);
      drawCabecalhoDunor(doc, `Relatório Financeiro (Saída de Itens)`);
    }

    drawFooterDunor(doc);
    doc.save(`Relatorio_Financeiro_Saidas_${finReportRange}_${new Date().toISOString().split('T')[0]}.pdf`);
  };

  const exportMonthlyCategoryReportPDF = () => {
    const doc = new jsPDF() as any;

    const monthNamesPT = [
      "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
      "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
    ];

    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth();
    const monthLabel = `${monthNamesPT[currentMonth]} de ${currentYear}`;

    // Filter sales of current month
    const monthlySales = sales.filter(sale => {
      const d = new Date(sale.date);
      return d.getFullYear() === currentYear && d.getMonth() === currentMonth;
    });

    // Group items by category
    const categoryStats: {
      [category: string]: {
        categoryName: string;
        totalQty: number;
        totalValue: number;
        items: { productName: string; qty: number; value: number }[];
      }
    } = {};

    monthlySales.forEach(sale => {
      sale.items.forEach(item => {
        const prod = products.find(p => p.id === item.id);
        const categoryName = (prod?.category || 'Sem Categoria').trim().toUpperCase();

        if (!categoryStats[categoryName]) {
          categoryStats[categoryName] = {
            categoryName,
            totalQty: 0,
            totalValue: 0,
            items: []
          };
        }

        const catInfo = categoryStats[categoryName];
        catInfo.totalQty += item.quantity;
        catInfo.totalValue += item.total;

        const existingItem = catInfo.items.find(i => i.productName.toUpperCase() === item.productName.toUpperCase());
        if (existingItem) {
          existingItem.qty += item.quantity;
          existingItem.value += item.total;
        } else {
          catInfo.items.push({
            productName: item.productName,
            qty: item.quantity,
            value: item.total
          });
        }
      });
    });

    const categories = Object.values(categoryStats).sort((a, b) => b.totalValue - a.totalValue);
    const totalMonthValue = categories.reduce((sum, c) => sum + c.totalValue, 0);
    const totalMonthQty = categories.reduce((sum, c) => sum + c.totalQty, 0);

    let currentY = 74;
    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(30, 64, 175);
    doc.text(`RELATÓRIO MENSAL DE FATURAMENTO POR CATEGORIA DE PRODUTO`, 14, currentY);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(50, 50, 50);
    doc.text(`Mês de Referência: ${monthLabel.toUpperCase()}`, 14, currentY + 6);
    doc.text(`Total de Vendas no Mês: ${monthlySales.length} transações`, 110, currentY + 6);

    doc.text(`Total de Itens Vendidos: ${totalMonthQty.toLocaleString()} UN`, 14, currentY + 12);
    doc.text(`Volume Financeiro Faturado: ${totalMonthValue.toLocaleString()} MT`, 110, currentY + 12);

    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.5);
    doc.line(14, currentY + 17, 196, currentY + 17);

    if (categories.length === 0) {
      doc.setFont("helvetica", "italic");
      doc.setFontSize(10);
      doc.text("Nenhuma venda registrada no mês atual.", 14, currentY + 28);
    } else {
      // 1. Resumo Geral por Categoria
      const summaryRows = categories.map(c => {
        const participation = totalMonthValue > 0 ? ((c.totalValue / totalMonthValue) * 100).toFixed(1) + '%' : '0.0%';
        return [
          c.categoryName,
          `${c.totalQty.toLocaleString()} UN`,
          `${c.totalValue.toLocaleString()} MT`,
          participation
        ];
      });

      autoTable(doc, {
        startY: currentY + 22,
        head: [['CATEGORIA', 'QUANTIDADE TOTAL', 'FATURAMENTO COMBINADO', 'PARTICIPAÇÃO %']],
        body: summaryRows,
        foot: [['TOTAL DOS GRUPOS', `${totalMonthQty.toLocaleString()} UN`, `${totalMonthValue.toLocaleString()} MT`, '100%']],
        ...UNIFIED_TABLE_STYLES,
      });

      currentY = (doc as any).lastAutoTable.finalY + 14;

      // 2. Detalhes de Produtos por Categoria
      categories.forEach((cat) => {
        // Check if heading will fit, otherwise break page
        if (currentY + 25 > 268) {
          doc.addPage();
          currentY = 74;
        }

        doc.setFontSize(9);
        doc.setFont("helvetica", "bold");
        doc.setTextColor(211, 47, 47); // Crimson red for Category title
        doc.text(`📂 CATEGORIA: ${cat.categoryName} (${cat.totalValue.toLocaleString()} MT • ${cat.totalQty.toLocaleString()} UN)`, 14, currentY);

        const catProductRows = cat.items
          .sort((a,b) => b.value - a.value)
          .map((prod, idx) => [
            idx + 1,
            prod.productName.toUpperCase(),
            `${prod.qty.toLocaleString()} UN`,
            `${prod.value.toLocaleString()} MT`
          ]);

        autoTable(doc, {
          startY: currentY + 3,
          head: [['#', 'PRODUTO / MERCADORIA', 'QUANTIDADE SAÍDA', 'FATURAMENTO OPERACIONAL']],
          body: catProductRows,
          ...UNIFIED_TABLE_STYLES,
        });

        currentY = (doc as any).lastAutoTable.finalY + 12;
      });
    }

    // Dynamic header and footer overlay loop on all pages to ensure no overlapping
    const totalPagesCount = doc.internal.getNumberOfPages();
    for (let i = 1; i <= totalPagesCount; i++) {
      doc.setPage(i);
      drawCabecalhoDunor(doc, `Relatório Mensal de Vendas por Categoria`);
    }

    drawFooterDunor(doc);
    doc.save(`Relatorio_Mensal_Categoria_${now.getFullYear()}_${now.getMonth() + 1}.pdf`);
  };

  const exportFinanceReportCSV = () => {
    const data = getAggregatedProducts();
    let csvContent = "\uFEFF";
    csvContent += "POSIÇÃO;PRODUTO;QUANTIDADE SAÍDA;TOTAL FATURADO (MT)\r\n";
    data
      .filter(d => d.name.toUpperCase().includes(finSearchTerm.toUpperCase()))
      .forEach((d, idx) => {
        csvContent += `${idx + 1};${d.name.replace(/;/g, ',')};${d.qty};${d.value}\r\n`;
      });
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `Relatorio_Financeiro_Saidas_${finReportRange}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const exportLoanStatementPDF = (loan: Loan) => {
    const doc = new jsPDF() as any;

    let currentY = 74;
    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(30, 64, 175);
    doc.text("DADOS DO AJUSTE DE CRÉDITO COMERCIAL", 14, currentY);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(50, 50, 50);
    doc.text(`Entidade Auxiliar (Lender): ${loan.lender.toUpperCase()}`, 14, currentY + 6);
    doc.text(`Perfil/Cargo correspondente: ${loan.lenderRole || 'Fornecedor'}`, 14, currentY + 11);
    doc.text(`Beneficiário: ${loan.borrower || 'Não especificado'}`, 110, currentY + 6);
    doc.text(`Assinatura Perfil/Cargo: ${loan.borrowerRole || 'Operador'}`, 110, currentY + 11);

    currentY += 18;
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.5);
    doc.line(14, currentY, 196, currentY);

    currentY += 8;
    doc.setFont("helvetica", "bold");
    doc.setTextColor(30, 64, 175);
    doc.text("PARÂMETROS DA OPERAÇÃO:", 14, currentY);
    
    doc.setFont("helvetica", "normal");
    doc.setTextColor(50, 50, 50);
    doc.text(`Modalidade do Crédito: ${loan.type === 'Material' ? 'Lote de Material Requisitado' : 'Valor em Dinheiro (Meticais)'}`, 14, currentY + 6);
    doc.text(`Saldo Acordado: ${loan.amount.toLocaleString()} MT`, 14, currentY + 11);
    doc.text(`Data do Lançamento: ${new Date(loan.date).toLocaleString('pt-MZ')}`, 14, currentY + 16);
    doc.text(`Situação Atual: ${loan.status.toUpperCase()}`, 14, currentY + 21);
    doc.text(`Descrição/Nota de Material: ${loan.description || 'Nenhuma observação detalhada.'}`, 14, currentY + 26);

    currentY += 34;
    doc.line(14, currentY, 196, currentY);

    doc.setFontSize(8);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(30, 64, 175);
    doc.text("Cláusula de Compromisso Co-Assinada:", 14, currentY + 6);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(80, 80, 80);
    doc.text("Os signatários declaram estar cientes e concordes com o saldo comercial acima discriminado, comprometendo-se", 14, currentY + 11);
    doc.text("à liquidação fiel do montante/material descrito de acordo com os termos de cooperação de Ribáuè.", 14, currentY + 16);

    let finalY = currentY + 36;
    if (finalY > 268) {
      doc.addPage();
      finalY = 80;
    }

    doc.setDrawColor(200, 200, 200);
    doc.setLineWidth(0.5);
    doc.line(14, finalY, 90, finalY);
    doc.text(`${loan.lender.toUpperCase()} (Assinatura Mutuante)`, 52, finalY + 5, { align: 'center' });

    doc.line(116, finalY, 192, finalY);
    doc.text(`${(loan.borrower || 'Devedor').toUpperCase()} (Assinatura Mutuário)`, 154, finalY + 5, { align: 'center' });

    // Dynamic header overlay loop on all pages
    const totalPagesCount = doc.internal.getNumberOfPages();
    for (let i = 1; i <= totalPagesCount; i++) {
      doc.setPage(i);
      drawCabecalhoDunor(doc, "Contrato e Ficha de Adiantamento");
    }

    drawFooterDunor(doc);
    doc.save(`Contrato_Emprestimo_${loan.lender.replace(/\s+/g, '_')}_${loan.id.substring(0, 5)}.pdf`);
  };

  // State mutator wrappers for dynamic component callbacks
  const handleAddUser = (u: User) => {
    dbService.saveUser(u);
    setUsers(dbService.getUsers());
  };

  const handleRemoveUser = (id: string) => {
    dbService.deleteUser(id);
    setUsers(dbService.getUsers());
  };

  const handleUpdateSales = (updatedSales: Sale[]) => {
    localStorage.setItem('dunor_sales', JSON.stringify(updatedSales));
    setSales(updatedSales);
    setActivityLogs(dbService.getActivityLogs()); // refresh logs
    
    // Add activity log manually
    const newLog = {
      id: 'log_' + Math.random().toString(36).substr(2, 9),
      timestamp: new Date().toISOString(),
      type: 'AJUSTE',
      description: 'ADMIN [CONTROLE MESTRE]: Alterações aplicadas aos registros de vendas realizadas.'
    };
    const currentLogs = dbService.getActivityLogs();
    const updatedLogs = [newLog, ...currentLogs];
    localStorage.setItem('dunor_logs', JSON.stringify(updatedLogs));
    setActivityLogs(updatedLogs);
  };

  const handleUpdateCustomersMaster = (updatedCustomers: Customer[]) => {
    localStorage.setItem('dunor_customers', JSON.stringify(updatedCustomers));
    setCustomers(updatedCustomers);
    
    const newLog = {
      id: 'log_' + Math.random().toString(36).substr(2, 9),
      timestamp: new Date().toISOString(),
      type: 'SISTEMA',
      description: 'ADMIN [CONTROLE MESTRE]: Atualização cadastral na carteira de clientes.'
    };
    const currentLogs = dbService.getActivityLogs();
    const updatedLogs = [newLog, ...currentLogs];
    localStorage.setItem('dunor_logs', JSON.stringify(updatedLogs));
    setActivityLogs(updatedLogs);
  };

  const handleUpdateUsersMaster = (updatedUsers: User[]) => {
    localStorage.setItem('dunor_users', JSON.stringify(updatedUsers));
    setUsers(updatedUsers);
    
    // Sync current logged-in user if their stats/role changed
    if (usuarioLogado) {
      const match = updatedUsers.find(u => u.id === usuarioLogado.id);
      if (match) {
        localStorage.setItem('dunor_logged_user', JSON.stringify(match));
        setUsuarioLogado(match);
      }
    }
    
    const newLog = {
      id: 'log_' + Math.random().toString(36).substr(2, 9),
      timestamp: new Date().toISOString(),
      type: 'SISTEMA',
      description: 'ADMIN [CONTROLE MESTRE]: Atualização cadastral de operadores/usuários.'
    };
    const currentLogs = dbService.getActivityLogs();
    const updatedLogs = [newLog, ...currentLogs];
    localStorage.setItem('dunor_logs', JSON.stringify(updatedLogs));
    setActivityLogs(updatedLogs);
  };

  const handleUpdateSessionsMaster = (updatedSessions: CashSession[]) => {
    localStorage.setItem('dunor_sessions', JSON.stringify(updatedSessions));
    setSessions(updatedSessions);
  };

  const handleUpdateDailyReportsMaster = (updatedReports: DailySummary[]) => {
    localStorage.setItem('dunor_daily_reports', JSON.stringify(updatedReports));
    setDailyReports(updatedReports);
  };

  const handleUpdatePoupanca = (val: number) => {
    dbService.savePoupancaBalance(val);
    setPoupancaBalance(val);
    logActivity('COFRE', `Dotação da Poupança redefinido para: ${val.toLocaleString()} MT.`);
  };

  const handleSaveReportDate = (idx: number) => {
    if (!editingReportDate) {
      alert("Por favor selecione uma data válida!");
      return;
    }
    const updated = [...dailyReports];
    const oldDate = updated[idx].date;
    updated[idx] = {
      ...updated[idx],
      date: editingReportDate
    };
    dbService.saveDailyReports(updated);
    setDailyReports(updated);
    setEditingReportIdx(null);
    logActivity('AJUSTE', `ADMIN [CONTROLE MESTRE]: Alterou data do fechamento de caixa #${updated[idx].sessionNumber} de "${oldDate}" para "${editingReportDate}".`);
  };

  const handleDeleteReport = (idx: number) => {
    const reportToDelete = dailyReports[idx];
    safeConfirm(
      `Deseja realmente anular e apagar permanentemente o fechamento de caixa #${reportToDelete.sessionNumber} datado de ${reportToDelete.date}?`,
      () => {
        const updated = dailyReports.filter((_, i) => i !== idx);
        dbService.saveDailyReports(updated);
        setDailyReports(updated);
        logActivity('AJUSTE', `ADMIN [CONTROLE MESTRE]: Apagou/Anulou o fechamento de caixa #${reportToDelete.sessionNumber} datado de ${reportToDelete.date}.`);
        safeAlert("Fechamento removido com sucesso!", "Sucesso");
      },
      "Anular Fechamento"
    );
  };

  const handleUpdateCurrentSession = (updatedSession: CashSession | null) => {
    if (updatedSession) {
      dbService.saveSession(updatedSession);
      setCurrentSession(updatedSession);
      setSessions(dbService.getSessions());
    } else {
      setCurrentSession(null);
    }
  };

  const handleUpdateInternalUses = (updatedUses: InternalUse[]) => {
    localStorage.setItem('dunor_internal_uses', JSON.stringify(updatedUses));
    setInternalUses(updatedUses);
  };

  const handleUpdatePurchaseBudgets = (updatedBudgets: PurchaseBudget[]) => {
    localStorage.setItem('dunor_purchase_budgets', JSON.stringify(updatedBudgets));
    setPurchaseBudgets(updatedBudgets);
  };

  const handleAddInternalUse = (item: InternalUse) => {
    dbService.saveInternalUse(item);
    setInternalUses(dbService.getInternalUses());

    // Refund / deduct in currently active cash sessions
    if (currentSession) {
      const updated = {
        ...currentSession,
        expectedBalance: Math.max(0, currentSession.expectedBalance - item.value),
        totalSangrias: currentSession.totalSangrias + item.value
      };
      dbService.saveSession(updated);
      setCurrentSession(updated);
      setSessions(dbService.getSessions());
    }

    logActivity('USO_INTERNO', `Gasto lançado: ${item.description}. Valor: ${item.value.toLocaleString()} MT.`);
  };

  const handleDeleteInternalUse = (id: string) => {
    dbService.deleteInternalUse(id);
    setInternalUses(dbService.getInternalUses());
    logActivity('USO_INTERNO', `Ficha de Gasto Uso Interno #${id.substring(0, 5)} removida.`);
  };

  const handleDeductStock = (productId: string, qty: number) => {
    const prod = products.find(p => p.id === productId);
    if (prod) {
      const updated = {
        ...prod,
        stock: Math.max(0, prod.stock - qty)
      };
      dbService.saveProduct(updated);
      setProducts(dbService.getProducts());
    }
  };

  const handlePayCustomerDebt = (
    customer: Customer, 
    amount: number,
    customDescription?: string,
    customReason?: string,
    updatedInstallments?: CustomerInstallment[]
  ) => {
    if (amount <= 0) return;
    const cleanHistory = customer.balanceHistory ? [...customer.balanceHistory] : [];
    cleanHistory.push({
      date: new Date().toISOString(),
      type: 'PAGAMENTO' as const,
      amount: amount,
      description: customDescription || 'Liquidação de Dívida / Pagamento no Balcão'
    });

    const updated: Customer = {
      ...customer,
      balanceHistory: cleanHistory,
      ...(updatedInstallments ? { installments: updatedInstallments } : {})
    };

    dbService.saveCustomer(updated);
    setCustomers(dbService.getCustomers());

    // Abate da dívida com registro no caixa (Suprimento / Entrada) se houver sessão ativa
    if (currentSession) {
      const mvt = {
        timestamp: new Date().toISOString(),
        type: 'Suprimento' as const,
        amount: amount,
        reason: customReason || `Amortização de Fiado - Cliente: ${customer.name}`
      };
      const updatedSess = { ...currentSession };
      if (!updatedSess.movements) updatedSess.movements = [];
      updatedSess.movements.push(mvt);
      updatedSess.totalSuprimentos = (updatedSess.totalSuprimentos || 0) + amount;
      updatedSess.expectedBalance += amount;

      dbService.saveSession(updatedSess);
      setCurrentSession(updatedSess);
      setSessions(dbService.getSessions());
    }

    if ((window as any).safeAlert) {
      (window as any).safeAlert("Pagamento registrado e computado no fluxo de caixa!", "Sucesso");
    } else {
      alert("Pagamento registrado e computado no fluxo de caixa!");
    }
    logActivity('CLIENTE', `Dívida de ${customer.name} liquidada parcial/total: ${amount.toLocaleString()} MT.`);
  };

  const handleUpdateInstallment = (customerId: string, installments: CustomerInstallment[]) => {
    const cust = customers.find(c => c.id === customerId);
    if (cust) {
      const updated = { ...cust, installments };
      dbService.saveCustomer(updated);
      setCustomers(dbService.getCustomers());
      logActivity('CLIENTE', `Lançamento de prestações do cliente ${cust.name} atualizadas.`);
    }
  };

  const handleAddCustomer = (cust: Customer) => {
    dbService.saveCustomer(cust);
    setCustomers(dbService.getCustomers());
    logActivity('CLIENTE', `Novo cliente cadastrado no Silo: ${cust.name}`);
  };

  const handleDeleteCustomer = (id: string) => {
    const cust = customers.find(c => c.id === id);
    const name = cust ? cust.name : "Cliente";
    safeConfirm(
      `Deseja mesmo remover permanentemente o cliente "${name}" e todo o seu histórico do sistema?`,
      () => {
        dbService.deleteCustomer(id);
        setCustomers(dbService.getCustomers());
        logActivity('CLIENTE', `Cliente "${name}" excluído do Silo.`);
      },
      "Excluir Cliente"
    );
  };

  const handleSaveProduct = (prod: Product) => {
    dbService.saveProduct(prod);
    setProducts(dbService.getProducts());
    logActivity('PRODUTO', `Produto adicionado/editado: ${prod.name} (SKU: ${prod.code})`);
  };

  const handleDeleteProduct = (id: string) => {
    safeConfirm(
      "Deseja mesmo remover permanentemente este produto do inventário?",
      () => {
        dbService.deleteProduct(id);
        setProducts(dbService.getProducts());
        logActivity('PRODUTO', `Produto excluído do Silo.`);
        safeAlert("Produto removido com sucesso do inventário!", "Sucesso");
      },
      "Remover Produto"
    );
  };

  const handleNormalizeCodes = () => {
    safeConfirm(
      "Deseja normalizar os códigos de todos os produtos com a nova lógica?",
      () => {
        try {
          let count = 0;
          const updated = products.map(p => {
            const check = normalizarCodigo(p.code);
            if (check !== p.code) {
              count++;
              return { ...p, code: check };
            }
            return p;
          });
          if (count > 0) {
            updated.forEach(p => dbService.saveProduct(p));
            setProducts(dbService.getProducts());
            safeAlert(`${count} códigos de SKU normalizados com sucesso!`, "Sucesso");
            logActivity('AJUSTE', `Códigos normalizados em lote: ${count} SKUs atualizados para a nova lógica.`);
          } else {
            safeAlert("Todos os produtos já estão com os códigos devidamente normalizados.", "Status");
          }
        } catch(err: any) {
          safeAlert("Erro ao normalizar: " + err.message, "Erro");
        }
      },
      "Normalizar Códigos"
    );
  };

  const handleImportCompleted = (list: Product[]) => {
    dbService.saveProducts(list);
    setProducts(dbService.getProducts());
    logActivity('ESTOQUE', `Lote importado / reajustado com sucesso (${list.length} linhas analisadas).`);
  };

  const handleAbrirCaixa = (openingBalance: number, openingDate?: string) => {
    const nextNum = sessions.length + 1;
    const openedTime = openingDate ? new Date(openingDate).toISOString() : new Date().toISOString();
    const newSession: CashSession = {
      id: 'sess_' + Math.random().toString(36).substr(2, 9),
      sessionNumber: nextNum,
      openedAt: openedTime,
      closedAt: null,
      openingBalance,
      expectedBalance: openingBalance,
      totalSales: 0,
      totalSangrias: 0,
      totalSuprimentos: 0,
      movements: [],
      status: 'Aberto',
      salesByMethod: {
        'Dinheiro': 0, 'Cartão': 0, 'M-Pesa': 0, 'e-Mola': 0, 'mKesh': 0, 'Fiado': 0
      }
    };
    dbService.saveSession(newSession);
    setCurrentSession(newSession);
    setSessions(dbService.getSessions());
    logActivity('CAIXA', `Abertura de Caixa #${nextNum} registrada. Fundo inicial: ${openingBalance.toLocaleString()} MT.`);
  };

  const handleFecharCaixa = (counted: number, variance: number) => {
    if (!currentSession) return;
    const updated = {
      ...currentSession,
      status: 'Fechado' as const,
      closedAt: new Date().toISOString()
    };
    dbService.saveSession(updated);

    const report: DailySummary = {
      date: new Date().toISOString().split('T')[0],
      sessionNumber: updated.sessionNumber,
      openingBalance: updated.openingBalance,
      expectedBalance: updated.expectedBalance,
      totalSales: updated.totalSales,
      totalSangrias: updated.totalSangrias,
      totalSuprimentos: updated.totalSuprimentos,
      countedBalance: counted,
      variance: variance,
      totalCash: updated.salesByMethod?.['Dinheiro'] || 0,
      totalOther: updated.salesByMethod?.['Cartão'] || 0,
      totalMPesa: updated.salesByMethod?.['M-Pesa'] || 0,
      totalEMola: updated.salesByMethod?.['e-Mola'] || 0,
      totalMKesh: updated.salesByMethod?.['mKesh'] || 0
    };
    dbService.saveDailyReport(report);

    setCurrentSession(null);
    setSessions(dbService.getSessions());
    setDailyReports(dbService.getDailyReports());
    
    // Auto-download cerrar PDF
    generateDailyClosingPDF(updated, counted, variance);
    logActivity('CAIXA', `Caixa #${updated.sessionNumber} encerrado com sucesso.`);
  };

  const handleAddMovement = (type: 'Sangria' | 'Suprimento', amount: number, reason: string) => {
    if (!currentSession) return;
    const mvt = {
      timestamp: new Date().toISOString(),
      type,
      amount,
      reason
    };
    const updated = { ...currentSession };
    updated.movements.push(mvt);

    if (type === 'Sangria') {
      updated.totalSangrias += amount;
      updated.expectedBalance -= amount;
    } else {
      updated.totalSuprimentos += amount;
      updated.expectedBalance += amount;
    }

    dbService.saveSession(updated);
    setCurrentSession(updated);
    setSessions(dbService.getSessions());
    logActivity('CAIXA', `Ajuste Gaveta de ${type}: ${amount.toLocaleString()} MT. Justificativa: ${reason}`);
  };

  const handleFinalizeSale = (sale: Sale, linkedQuoteId?: string | null) => {
    dbService.saveSale(sale);
    
    // Deduct warehouse balances automatically
    sale.items.forEach(it => {
      const p = products.find(prod => prod.id === it.id);
      if (p) {
        dbService.saveProduct({
          ...p,
          stock: Math.max(0, p.stock - it.quantity)
        });
      }
    });

    if (linkedQuoteId) {
      const qList = dbService.getQuotations();
      const matched = qList.findIndex(q => q.id === linkedQuoteId);
      if (matched >= 0) {
        qList[matched].status = 'VENDA CONCLUÍDA';
        dbService.saveQuotation(qList[matched]);
        setQuotations(dbService.getQuotations());
      }
    }

    if (currentSession) {
      const updated = { ...currentSession };
      updated.totalSales += sale.total;
      updated.expectedBalance += (sale.paymentMethod === 'Dinheiro') ? sale.total : 0;
      if (!updated.salesByMethod) updated.salesByMethod = {};
      updated.salesByMethod[sale.paymentMethod] = (updated.salesByMethod[sale.paymentMethod] || 0) + sale.total;
      dbService.saveSession(updated);
      setCurrentSession(updated);
      setSessions(dbService.getSessions());
    }

    setProducts(dbService.getProducts());
    setCustomers(dbService.getCustomers());
    setSales(dbService.getSales());

    logActivity('VENDA', `Venda #${sale.saleNumber} faturada. Valor: ${sale.total.toLocaleString()} MT (${sale.paymentMethod})`);
  };

  const handleSaveQuotation = (custName: string, items: Array<any>, obs?: string) => {
    const newQuote: Quotation = {
      id: 'q_' + Math.random().toString(36).substr(2, 9),
      date: new Date().toISOString(),
      customerName: custName,
      items: items.map(it => ({
        id: it.id,
        productName: it.name,
        quantity: it.qty,
        price: it.price,
        total: it.qty * it.price
      })),
      total: items.reduce((sum, it) => sum + (it.qty * it.price), 0),
      observation: obs || '',
      status: 'Pendente'
    };

    dbService.saveQuotation(newQuote);
    setQuotations(dbService.getQuotations());
    exportQuotationPDF(newQuote);
    logActivity('AJUSTE', `Nova Cotação Formal gerada para: ${custName}`);
  };

  const handleUpdateQuotationStatus = (id: string, status: 'Pendente' | 'VENDA CONCLUÍDA') => {
    const list = dbService.getQuotations();
    const idx = list.findIndex(q => q.id === id);
    if (idx >= 0) {
      list[idx].status = status;
      dbService.saveQuotation(list[idx]);
      setQuotations(dbService.getQuotations());
    }
  };

  const handleDeleteQuotation = (id: string) => {
    const q = quotations.find(item => item.id === id);
    const clientName = q ? q.customerName : 'Cotação';
    dbService.deleteQuotation(id);
    setQuotations(dbService.getQuotations());
    logActivity('AJUSTE', `Cotação excluída para: ${clientName}`);
  };

  const handleSaveLoan = (loan: Partial<Loan>) => {
    if (!loan.lender || !loan.amount) {
      alert("Preencha Mutuante e Valor Comercial!");
      return;
    }
    const fullLoan: Loan = {
      id: 'ln_' + Math.random().toString(36).substr(2, 9),
      lender: loan.lender,
      lenderRole: loan.lenderRole || 'Fornecedor',
      borrower: loan.borrower || 'SIMON CARLOS SIVELEQUE SAREIA',
      borrowerRole: loan.borrowerRole || 'Administrador',
      type: loan.type || 'Valor',
      amount: Number(loan.amount) || 0,
      description: loan.description || '',
      status: 'Ativo',
      date: new Date().toISOString()
    };
    dbService.saveLoan(fullLoan);
    setLoans(dbService.getLoans());
    alert("Acordo cadastrado com contrato assinado!");
    logActivity('AJUSTE', `Ajuste mútuo de contrato: recebido ${fullLoan.amount} MT de ${fullLoan.lender}.`);
  };

  const handleUpdateLoanStatus = (id: string, status: 'Ativo' | 'Pago') => {
    const list = [...loans];
    const index = list.findIndex(l => l.id === id);
    if (index >= 0) {
      list[index].status = status;
      dbService.saveLoan(list[index]);
      setLoans(dbService.getLoans());
      logActivity('AJUSTE', `Contrato de dívida de ${list[index].lender} marcado como ${status}.`);
    }
  };

  const handleMasterReset = () => {
    if (usuarioLogado?.cargo !== 'admin') {
      safeAlert("Operação bloqueada. Apenas Administração Central possui dotação fiscal para redefinição.", "Acesso Recusado");
      return;
    }
    safeConfirm(
      "ALERTA MÁXIMO FISCAL: Isto apagará permanentemente todas as vendas, fechamentos de caixa, despesas, cadastros de clientes e redefinirá os estoques ao padrão de fábrica da Dunor. Tens a certeza de que desejas continuar?",
      () => {
        dbService.resetAllData();
        setProducts(dbService.getProducts());
        setCustomers(dbService.getCustomers());
        setSales(dbService.getSales());
        setSessions([]);
        setCurrentSession(null);
        setQuotations([]);
        setPurchaseBudgets([]);
        setLoans([]);
        setDailyReports(dbService.getDailyReports());
        setActivityLogs(dbService.getActivityLogs());
        setPoupancaBalance(25000);
        setInternalUses([]);
        safeAlert("⚡ Banco de dados comercial redefinido com sucesso.", "Sucesso");
      },
      "Redefinição Geral do Silo"
    );
  };

  const handleLogin = (user: User) => {
    setUsuarioLogado(user);
    localStorage.setItem('dunor_logged_user', JSON.stringify(user));
    dbService.logActivity('LOGIN', `Acesso do operador ${user.name} validado.`);
    setActivityLogs(dbService.getActivityLogs());
  };

  const handleLogout = () => {
    setUsuarioLogado(null);
    localStorage.removeItem('dunor_logged_user');
  };

  const logActivity = (type: string, description: string) => {
    dbService.logActivity(type, description);
    setActivityLogs(dbService.getActivityLogs());
  };

  const handleChangePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!usuarioLogado) return;

    if (usuarioLogado.password !== currentPassword) {
      alert("⚠️ A senha/PIN atual está incorreta!");
      return;
    }

    if (newPassword !== confirmNewPassword) {
      alert("⚠️ O novo PIN e a confirmação não coincidem!");
      return;
    }

    if (!/^\d{4}$/.test(newPassword)) {
      alert("⚠️ O novo PIN deve conter exatamente 4 dígitos numéricos!");
      return;
    }

    const updatedUser: User = {
      ...usuarioLogado,
      password: newPassword
    };

    dbService.saveUser(updatedUser);
    setUsuarioLogado(updatedUser);
    localStorage.setItem('dunor_logged_user', JSON.stringify(updatedUser));
    setUsers(dbService.getUsers());

    setCurrentPassword('');
    setNewPassword('');
    setConfirmNewPassword('');
    setShowChangePasswordModal(false);

    dbService.logActivity('SISTEMA', `Usuário "${usuarioLogado.name}" alterou sua senha/PIN com sucesso.`);
    setActivityLogs(dbService.getActivityLogs());
    alert("✅ Senha/PIN de acesso comercial atualizado com sucesso!");
  };

  const handlePainelNavigate = (tab: string, subtab?: string) => {
    if (tab === 'painel') setActiveTab('Painel');
    else if (tab === 'caixa') setActiveTab('Caixa');
    else if (tab === 'clientes') setActiveTab('Clientes');
    else if (tab === 'estoque') setActiveTab('Estoque');
    else if (tab === 'gestao') setActiveTab('Gestao');
    else if (tab === 'relatorios') setActiveTab('Relatorios');
    else setActiveTab('Gestao');
  };

  // 1. PIN Keypad validation overlay if no user is connected/authorized
  if (!usuarioLogado) {
    const handlePinKeyPress = (digit: string) => {
      if (pinInput.length < 4) {
        setPinInput(prev => prev + digit);
      }
    };

    const handlePinCheckSubmit = (e: React.FormEvent) => {
      e.preventDefault();
      const matched = users.find(u => u.password === pinInput);
      if (matched) {
        handleLogin(matched);
        setPinInput('');
      } else {
        alert("⚠️ PIN Secreto de acesso incorreto!");
        setPinInput('');
      }
    };

    return (
      <div id="pin-login-overlay" className="min-h-screen bg-slate-900 flex flex-col items-center justify-center font-sans p-6 text-white bg-radial from-slate-800 to-slate-950">
        <div className="bg-slate-900/85 backdrop-blur-2xl border border-white/15 rounded-3xl p-8 max-w-sm w-full shadow-[0_0_50px_rgba(239,68,68,0.07)] flex flex-col gap-6 text-center animate-in zoom-in-95 duration-200 hover:border-white/20 transition-all duration-300">
          <div className="flex flex-col items-center gap-2">
            <div className="bg-dunor-red font-black text-2xl p-2 rounded-2xl shadow-lg w-12 h-12 flex items-center justify-center text-white animate-pulse">
              D
            </div>
            <h1 className="text-lg font-black tracking-widest text-[#ef4444]">DUNOR FERRAGENS</h1>
            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">TERMINAL FISCAL • RIBÁUÈ</p>
          </div>

          <form onSubmit={handlePinCheckSubmit} className="flex flex-col gap-4">
            <span className="text-[11px] font-bold text-slate-350 block uppercase tracking-wide">DIGITE SEU PIN SECRETO COMERCIAL</span>
            
            <div className="relative bg-slate-950/85 border border-slate-800 focus-within:border-[#ef4444]/60 rounded-2xl py-4 flex justify-center tracking-[1.5em] text-xl font-black text-[#5ba4e5] select-none shadow-inner transition-all duration-200">
              {pinInput.padEnd(4, '•').split('').join(' ')}
              <input
                id="pin-hidden-input"
                type="password"
                maxLength={4}
                pattern="[0-9]*"
                inputMode="numeric"
                autoFocus
                value={pinInput}
                onChange={(e) => {
                  const val = e.target.value.replace(/[^0-9]/g, '');
                  if (val.length <= 4) {
                    setPinInput(val);
                  }
                }}
                className="opacity-0 absolute inset-0 w-full h-full cursor-text text-center focus:outline-none"
              />
            </div>

            {/* Simulated Keyboard Pad for fast touch interfaces */}
            <div className="grid grid-cols-3 gap-3 my-2 font-black text-sm">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(d => (
                <button
                  type="button"
                  key={d}
                  onClick={() => handlePinKeyPress(d)}
                  className="py-3.5 bg-white/5 hover:bg-white/10 active:scale-95 border border-white/5 hover:border-white/10 rounded-xl transition-all"
                >
                  {d}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setPinInput('')}
                className="py-3.5 bg-[#ef4444]/13 hover:bg-[#ef4444]/20 border border-red-500/10 rounded-xl text-red-400 transition-all text-xs"
              >
                LIMPAR
              </button>
              <button
                type="button"
                onClick={() => handlePinKeyPress('0')}
                className="py-3.5 bg-white/5 hover:bg-white/10 border border-white/5 rounded-xl transition-all"
              >
                0
              </button>
              <button
                type="submit"
                className="py-3.5 bg-dunor-blue hover:bg-dunor-blue-dark border border-blue-400/20 rounded-xl text-white transition-all text-xs"
              >
                ENTRAR
              </button>
            </div>
          </form>

          <div className="text-[9.5px] text-slate-550 border-t border-white/5 pt-3.5 italic leading-relaxed">
            Utilize os PINs cadastrados no sistema para liberação do teclado.
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
      
      {/* Dynamic Header with dunor branding */}
      <header className="bg-dunor-blue border-b-4 border-dunor-red text-white shadow-xl shadow-dunor-blue/5 shrink-0">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4 animate-in fade-in slide-in-from-top duration-300">
            <div className="bg-dunor-red font-black text-2xl p-2.5 rounded-2xl shadow-lg shadow-dunor-red/25 select-none text-white tracking-widest flex items-center justify-center w-12 h-12 transition-transform duration-200 hover:scale-105">
              D
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 id="brand-title" className="text-2xl font-black tracking-tight leading-none text-white">
                  DUNOR ENGENHARIA
                </h1>
                <span className="text-[10px] font-extrabold uppercase bg-dunor-red text-white px-2 py-0.5 rounded-md tracking-widest">
                  MOÇAMBIQUE
                </span>
              </div>
              <p className="text-xs text-blue-200/90 font-medium tracking-wide mt-1">
                FERRAGEM EM RIBÁUÈ - Ribáuè • Nampula • Moçambique
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-4">
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="bg-dunor-red hover:bg-dunor-red-hover text-white px-3.5 py-2 rounded-xl transition-all shadow shadow-dunor-red/20 flex items-center gap-1.5 font-bold text-xs"
              title="Alternar Menu de Navegação"
            >
              {sidebarOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
              <span className="uppercase tracking-wider">Menu</span>
            </button>

            {/* Status de Conexão - Online/Offline */}
            <div className={`flex items-center gap-2 px-3.5 py-2.5 rounded-2xl border text-xs font-black transition-all ${
              isOnline 
                ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300' 
                : 'bg-amber-500/10 border-amber-500/20 text-amber-300 animate-pulse'
            }`} title={isOnline ? "Conexão Ativa - Silo de Dados Local Sincronizado" : "Modo Offline Ativo - Operando Localmente de Forma Segura"}>
              <span className="relative flex h-2 w-2">
                <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${isOnline ? 'bg-emerald-400' : 'bg-amber-400'}`}></span>
                <span className={`relative inline-flex rounded-full h-2 w-2 ${isOnline ? 'bg-emerald-400' : 'bg-amber-400'}`}></span>
              </span>
              <span className="uppercase tracking-wider text-[9.5px]">
                {isOnline ? 'Sistema Online' : 'Modo Offline'}
              </span>
            </div>

            <div className="hidden sm:flex bg-dunor-blue-dark/50 px-4 py-2 rounded-2xl border border-white/10 items-center gap-2.5">
              <span className="relative flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-400"></span>
              </span>
              <span className="text-xs font-bold tracking-wide text-white">
                {usuarioLogado.name} <span className="text-[9px] uppercase bg-white/10 text-blue-200 px-2 py-0.5 rounded-md font-extrabold ml-1.5">{usuarioLogado.cargo}</span>
              </span>
            </div>

            <button 
              onClick={() => setShowChangePasswordModal(true)} 
              className="bg-dunor-blue-dark/50 hover:bg-slate-800 text-white px-3 py-2 rounded-xl transition-all border border-white/10 flex items-center gap-1.5 font-bold text-xs"
              title="Alterar Senha de Acesso (PIN)"
            >
              <span>🔑</span>
              <span className="hidden md:inline uppercase tracking-wider">Alterar PIN</span>
            </button>

            <button 
              onClick={handleLogout} 
              className="bg-dunor-red hover:bg-dunor-red-hover text-white p-2.5 rounded-xl transition-all shadow hover:shadow-lg shadow-dunor-red/20"
              title="Sair do terminal"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Container workspace */}
      <div className="max-w-7xl w-full mx-auto px-6 py-8 flex-1 flex flex-col md:flex-row gap-8 min-h-0">
        
        {/* Dynamic Sidebar */}
        <Sidebar 
          ativo={activeTab} 
          onChange={setActiveTab} 
          sidebarOpen={sidebarOpen}
          setSidebarOpen={setSidebarOpen}
          usuarioLogado={usuarioLogado}
          currentSession={currentSession}
          onLogout={handleLogout}
          onChangePasswordClick={() => setShowChangePasswordModal(true)}
        />

        {/* Dynamic Active Tab Content Frame */}
        <main className="flex-1 bg-white p-6 md:p-8 rounded-3xl shadow-xl shadow-slate-200/50 border border-slate-200/50 flex flex-col min-w-0">
          
          {supabaseError && (
            <div className="mb-6 p-4 bg-amber-50 border border-amber-200 rounded-2xl text-amber-800 text-xs sm:text-sm flex flex-col gap-2 shadow-sm animate-fade-in">
              <div className="flex items-start gap-2.5">
                <span className="text-base mt-0.5">⚠️</span>
                <div className="flex-1">
                  <h4 className="font-extrabold text-amber-900 uppercase tracking-wide text-xs">Aviso de Permissão do Supabase (Modo Offline Ativo)</h4>
                  <p className="mt-1 leading-relaxed text-amber-800 text-xs">
                    O Supabase recusou o acesso devido a permissões insuficientes: <code className="bg-amber-100 px-1.5 py-0.5 rounded font-mono text-[10.5px] font-bold text-amber-950">{supabaseError}</code>.
                  </p>
                  <p className="mt-1.5 text-amber-700 leading-relaxed text-xs">
                    Isso significa que o <strong>Row Level Security (RLS)</strong> está ativado nas suas tabelas do Supabase, mas nenhuma política de acesso (Policy) pública ou para a role <code>anon</code> foi definida.
                  </p>
                </div>
              </div>
              <div className="mt-1.5 p-3 bg-amber-100/50 rounded-xl border border-amber-200/50 text-[11px] text-amber-900 flex flex-col gap-1 leading-relaxed">
                <p className="font-bold">Como resolver isto no painel do seu Supabase:</p>
                <ol className="list-decimal pl-4 flex flex-col gap-0.5">
                  <li>Abra o painel do seu projeto no <strong>Supabase</strong>.</li>
                  <li>Vá para <strong>Table Editor</strong> ou <strong>Authentication &gt; Policies</strong>.</li>
                  <li>Selecione a tabela listada (ex: <code>usuarios</code>, <code>products</code>) e clique em <strong>Disable RLS</strong> no canto superior direito para liberar o acesso, ou adicione uma política permissiva para leitura/gravação pública.</li>
                </ol>
                <p className="mt-1 font-semibold text-emerald-800">💡 O aplicativo continua operando normalmente em Modo Offline com LocalStorage integrado. Todas as vendas e operações efetuadas serão preservadas localmente e você não perderá nenhuma informação!</p>
              </div>
            </div>
          )}
          
          {activeTab === 'Painel' && (
            <PainelInicial 
              products={products}
              customers={customers}
              sales={sales}
              currentSession={currentSession}
              onNavigate={handlePainelNavigate}
              onQuickCreateProductFromSeason={(nName) => {
                setActiveTab('Estoque');
                // Auto prefill forms can be wired, simply navigating handles user intent gracefully
              }}
            />
          )}

          {activeTab === 'Caixa' && (
            <ModuloCaixa 
              products={products}
              customers={customers}
              sales={sales}
              quotations={quotations}
              currentSession={currentSession}
              usuarioLogado={usuarioLogado}
              categories={categories}
              onAbrirCaixa={handleAbrirCaixa}
              onFecharCaixa={handleFecharCaixa}
              onAddMovement={handleAddMovement}
              onFinalizeSale={handleFinalizeSale}
              onSaveQuotation={handleSaveQuotation}
              onUpdateQuotationStatus={handleUpdateQuotationStatus}
              onDeleteQuotation={handleDeleteQuotation}
              generateReceiptPDF={generateReceiptPDF}
              generateDailyClosingPDF={generateDailyClosingPDF}
              exportQuotationPDF={exportQuotationPDF}
            />
          )}

          {activeTab === 'Clientes' && (
            <ModuloClientes 
              customers={customers}
              products={products}
              usuarioLogado={usuarioLogado}
              onPayDebt={handlePayCustomerDebt}
              onUpdateInstallment={handleUpdateInstallment}
              onAddCustomer={handleAddCustomer}
              onDeleteCustomer={handleDeleteCustomer}
              exportCustomerHistoryPDF={exportCustomerHistoryPDF}
              onSaveProduct={handleSaveProduct}
            />
          )}

          {activeTab === 'Estoque' && (
            <ModuloEstoque 
              products={products}
              categories={categories}
              sales={sales}
              onAddCategory={handleAddCategory}
              onDeleteCategory={handleDeleteCategory}
              onSaveProduct={handleSaveProduct}
              onDeleteProduct={handleDeleteProduct}
              onNormalizeCodes={handleNormalizeCodes}
              onImportCompleted={handleImportCompleted}
            />
          )}

          {activeTab === 'Gestao' && (
            <ModuloGestao 
              products={products}
              currentSession={currentSession}
              poupancaBalance={poupancaBalance}
              onUpdatePoupanca={handleUpdatePoupanca}
              internalUses={internalUses}
              onAddInternalUse={handleAddInternalUse}
              onDeleteInternalUse={handleDeleteInternalUse}
              onDeductStock={handleDeductStock}
              sales={sales}
              onRefreshProducts={() => setProducts(dbService.getProducts())}
            />
          )}

          {activeTab === 'CentralAdmin' && (
            <ModuloCentralAdmin 
              users={users}
              onAddUser={handleAddUser}
              onRemoveUser={handleRemoveUser}
              activityLogs={activityLogs}
              onNormalizeCodes={handleNormalizeCodes}
              onMasterReset={handleMasterReset}
              usuarioLogado={usuarioLogado}
              sales={sales}
              onUpdateSales={handleUpdateSales}
              customers={customers}
              onUpdateCustomers={handleUpdateCustomersMaster}
              onUpdateUsers={handleUpdateUsersMaster}
              products={products}
              currentSession={currentSession}
              onUpdateCurrentSession={handleUpdateCurrentSession}
              poupancaBalance={poupancaBalance}
              onUpdatePoupanca={handleUpdatePoupanca}
              internalUses={internalUses}
              onUpdateInternalUses={handleUpdateInternalUses}
              purchaseBudgets={purchaseBudgets}
              onUpdatePurchaseBudgets={handleUpdatePurchaseBudgets}
              sessions={sessions}
              onUpdateSessions={handleUpdateSessionsMaster}
              dailyReports={dailyReports}
              onUpdateDailyReports={handleUpdateDailyReportsMaster}
              generateDailyClosingPDF={generateDailyClosingPDF}
            />
          )}

          {activeTab === 'Relatorios' && (
            <div className="flex-grow flex flex-col gap-6 animate-in fade-in duration-200">
              
              {/* Top Summary Banner */}
              <div className="flex items-center gap-3 border-b pb-4 shrink-0">
                <div className="p-2.5 bg-dunor-blue/10 text-dunor-blue rounded-xl">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-800 text-sm md:text-base leading-none">Fechamentos Históricos e Reposição</h3>
                  <p className="text-[10px] text-slate-400 font-semibold mt-1">Inspeção de Auditoria Co-assinada • Saldos Ativos e Contratos de Crédito</p>
                </div>
              </div>

              {/* Grid: Fechamentos List & New Credito Acordo */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 min-h-0 flex-1">
                
                {/* Fechamentos List table */}
                <div className="lg:col-span-7 flex flex-col gap-3 min-h-0">
                  <h4 className="text-xs font-black text-slate-500 uppercase tracking-wider">Histórico de Fechamentos de Caixa</h4>
                  <div className="border border-slate-200 rounded-2xl bg-white overflow-hidden shadow-xs flex-1 max-h-[420px] overflow-y-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#FAFBFD] uppercase font-black text-[9px] text-slate-400 border-b">
                        <tr>
                          <th className="p-3">Data</th>
                          <th className="p-3 text-center">Nº Caixa</th>
                          <th className="p-3 text-right">Faturado</th>
                          <th className="p-3 text-right">Variância</th>
                          <th className="p-3 text-center">Exportar</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-semibold text-slate-600">
                        {dailyReports.map((rep, idx) => {
                          const absoluteVariance = rep.variance || 0;
                          return (
                            <tr key={idx} className="hover:bg-slate-50/50 transition-colors">
                              <td className="p-3 font-bold text-slate-700">
                                {editingReportIdx === idx && usuarioLogado?.cargo === 'admin' ? (
                                  <input 
                                    type="date" 
                                    value={editingReportDate} 
                                    onChange={(e) => setEditingReportDate(e.target.value)} 
                                    className="px-2.5 py-1 text-xs border border-slate-300 rounded-lg text-slate-805 font-bold focus:outline-none focus:ring-1 focus:ring-[#1e3a8a] max-w-[130px] font-sans"
                                  />
                                ) : (
                                  rep.date
                                )}
                              </td>
                              <td className="p-3 text-center font-black text-dunor-blue"># {rep.sessionNumber || 0}</td>
                              <td className="p-3 text-right">{rep.totalSales.toLocaleString()} MT</td>
                              <td className="p-3 text-right">
                                <span className={`px-2 py-0.5 rounded text-[10px] font-black ${
                                  absoluteVariance < 0 ? 'bg-red-50 text-red-650' : absoluteVariance > 0 ? 'bg-emerald-50 text-emerald-750' : 'bg-slate-50 text-slate-400'
                                }`}>
                                  {absoluteVariance > 0 ? '+' : ''}{absoluteVariance.toLocaleString()} MT
                                </span>
                              </td>
                              <td className="p-3 text-center min-w-[140px]">
                                {editingReportIdx === idx && usuarioLogado?.cargo === 'admin' ? (
                                  <div className="flex items-center justify-center gap-1.5">
                                    <button
                                      onClick={() => handleSaveReportDate(idx)}
                                      className="p-1 px-2 border border-emerald-200 bg-emerald-50 hover:bg-emerald-150 text-emerald-700 rounded-lg text-[9px] font-extrabold transition-colors uppercase tracking-wider flex items-center gap-0.5"
                                      title="Confirmar alteração"
                                    >
                                      <Check className="w-3 h-3" /> Salvar
                                    </button>
                                    <button
                                      onClick={() => setEditingReportIdx(null)}
                                      className="p-1 px-2 border border-slate-200 bg-white hover:bg-slate-100 text-slate-500 rounded-lg text-[9px] font-extrabold transition-colors uppercase tracking-wider flex items-center gap-0.5"
                                      title="Anular"
                                    >
                                      <X className="w-3 h-3" /> Anular
                                    </button>
                                  </div>
                                ) : (
                                  <div className="flex items-center justify-center gap-2">
                                    <button
                                      onClick={() => {
                                        const mockSession: CashSession = {
                                          id: 'HIST-' + Math.random().toString(36).substr(2, 5),
                                          sessionNumber: rep.sessionNumber || 0,
                                          openedAt: rep.date.includes('T') ? rep.date : `${rep.date}T00:00:00`,
                                          closedAt: rep.date.includes('T') ? rep.date : `${rep.date}T23:59:59`,
                                          openingBalance: rep.openingBalance || 0,
                                          expectedBalance: rep.expectedBalance || (rep.openingBalance || 0) + (rep.totalSales || 0) + (rep.totalSuprimentos || 0) - (rep.totalSangrias || 0),
                                          totalSales: rep.totalSales || 0,
                                          totalSangrias: rep.totalSangrias || 0,
                                          totalSuprimentos: rep.totalSuprimentos || 0,
                                          movements: [],
                                          status: 'Fechado',
                                          salesByMethod: {
                                            'Dinheiro': rep.totalCash || 0,
                                            'Cartão': rep.totalOther || 0,
                                            'M-Pesa': rep.totalMPesa || 0,
                                            'e-Mola': rep.totalEMola || 0,
                                            'mKesh': rep.totalMKesh || 0,
                                            'Fiado': 0
                                          }
                                        };
                                        generateDailyClosingPDF(mockSession, rep.countedBalance || rep.expectedBalance || rep.totalSales || 0, absoluteVariance);
                                      }}
                                      className="text-dunor-blue hover:text-dunor-blue-dark hover:underline font-black uppercase text-[10px]"
                                    >
                                      PDF
                                    </button>

                                    {usuarioLogado?.cargo === 'admin' && (
                                      <div className="flex items-center gap-1.5 ml-2 border-l pl-2 border-slate-200">
                                        <button
                                          onClick={() => {
                                            setEditingReportIdx(idx);
                                            setEditingReportDate(rep.date.includes('T') ? rep.date.split('T')[0] : rep.date);
                                          }}
                                          className="p-1 text-slate-400 hover:text-dunor-blue rounded transition-colors"
                                          title="Editar data"
                                        >
                                          <Edit2 className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                          onClick={() => handleDeleteReport(idx)}
                                          className="p-1 text-slate-400 hover:text-red-600 rounded transition-[#1e3a8a]"
                                          title="Excluir / Anular"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                        {dailyReports.length === 0 && (
                          <tr>
                            <td colSpan={5} className="text-center py-12 text-slate-400">Nenhum fechamento arquivado no sistema.</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Loans Ledger */}
                <div className="lg:col-span-5 flex flex-col gap-3 min-h-0">
                  <h4 className="text-xs font-black text-slate-500 uppercase tracking-wider">Créditos de Fornecedores</h4>
                  
                  <div className="bg-slate-50 border p-4 rounded-2xl flex flex-col gap-3 shrink-0">
                    <span className="text-[9.5px] font-black text-slate-400 uppercase tracking-widest block border-b pb-1">Novo Acordo Mútuo</span>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <span className="text-[8.5px] font-black text-slate-400 block mb-1">CREDOR</span>
                        <input 
                          type="text" 
                          placeholder="Ex: Armazéns Nacala"
                          value={loanDraft.lender || ''}
                          onChange={(e) => setLoanDraft({ ...loanDraft, lender: e.target.value })}
                          className="w-full text-xs font-bold p-2 bg-white border rounded"
                        />
                      </div>
                      <div>
                        <span className="text-[8.5px] font-black text-slate-400 block mb-1">VALOR (MT)</span>
                        <input 
                          type="number" 
                          placeholder="Ex: 15000"
                          value={loanDraft.amount === 0 ? '' : loanDraft.amount}
                          onChange={(e) => setLoanDraft({ ...loanDraft, amount: Number(e.target.value) || 0 })}
                          className="w-full text-xs font-bold p-2 bg-white border rounded"
                        />
                      </div>
                    </div>
                    <div>
                      <span className="text-[8.5px] font-black text-slate-400 block mb-1">DETALHAMENTO MATERIAL OU RAZÃO</span>
                      <input 
                        type="text" 
                        placeholder="Ex: Adiantamento de 50 sacos de cimento 42.5N"
                        value={loanDraft.description || ''}
                        onChange={(e) => setLoanDraft({ ...loanDraft, description: e.target.value })}
                        className="w-full text-xs font-bold p-2 bg-white border rounded"
                      />
                    </div>
                    <button
                      onClick={() => handleSaveLoan(loanDraft)}
                      className="bg-dunor-blue hover:bg-dunor-blue-dark text-white text-[10px] font-black uppercase tracking-wider py-2.5 rounded-lg transition-all"
                    >
                      Lançar Acordo Acordado
                    </button>
                  </div>

                  {/* Loans list */}
                  <div className="border border-slate-200 rounded-2xl bg-white flex-1 overflow-y-auto max-h-[190px] divide-y divide-slate-100 p-2 text-xs">
                    {loans.length > 0 ? (
                      loans.map(l => (
                        <div key={l.id} className="p-2.5 flex justify-between items-center hover:bg-slate-50 rounded-xl transition-colors">
                          <div>
                            <span className="text-[9px] font-black text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded mr-1.5 uppercase">
                              {l.status}
                            </span>
                            <span className="font-extrabold text-[#1e3a8a]">{l.lender}</span>
                            <p className="font-medium text-slate-500 mt-1 line-clamp-1">{l.description}</p>
                          </div>
                          <div className="text-right shrink-0 flex items-center gap-2">
                            <div>
                              <span className="text-[9px] font-bold text-slate-400 uppercase block">VALOR</span>
                              <span className="font-black text-slate-700 text-xs">{l.amount.toLocaleString()} MT</span>
                            </div>
                            <button
                              onClick={() => exportLoanStatementPDF(l)}
                              className="text-slate-400 hover:text-dunor-blue p-1 rounded"
                              title="Baixar Contrato e Ficha em PDF"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                            {l.status === 'Ativo' && (
                              <button
                                onClick={() => handleUpdateLoanStatus(l.id, 'Pago')}
                                className="bg-emerald-50 text-emerald-600 hover:bg-emerald-100 p-1 rounded font-black text-[9px] uppercase px-1.5"
                                title="Liquidar Contrato"
                              >
                                PAGAR
                              </button>
                            )}
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="text-center py-10 font-bold text-slate-400">Nenhum acordo mútuo pendente.</div>
                    )}
                  </div>
                </div>

              </div>

              {/* Relatório Financeiro: Curva de Saída e Monitoria de Valores */}
              <div className="bg-white border border-slate-200 rounded-3xl p-5 shadow-xs flex flex-col gap-4 mt-2">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b pb-3.5 gap-3">
                  <div>
                    <h4 className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                      📊 Relatório Financeiro - Monitoria de Saída de Itens
                    </h4>
                    <p className="text-[10px] text-slate-400 font-semibold mt-1">Ranking de produtos com maiores saídas e faturamento operacional.</p>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <button
                      onClick={exportMonthlyCategoryReportPDF}
                      className="p-2 px-3 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 rounded-xl text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 transition-all cursor-pointer"
                      title="Exportar Relatório Mensal por Categoria PDF"
                    >
                      <FileText className="w-3.5 h-3.5 text-rose-700" /> Relatório Mensal
                    </button>
                    <button
                      onClick={exportFinanceReportCSV}
                      className="p-2 px-3 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 rounded-xl text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 transition-all cursor-pointer"
                      title="Exportar para Excel (CSV)"
                    >
                      <Download className="w-3.5 h-3.5 text-emerald-700" /> Excel
                    </button>
                    <button
                      onClick={exportFinanceReportPDF}
                      className="p-2 px-3 bg-dunor-blue/5 hover:bg-dunor-blue/15 border border-dunor-blue/20 text-dunor-blue rounded-xl text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 transition-all cursor-pointer"
                      title="Exportar Relatório PDF"
                    >
                      <FileText className="w-3.5 h-3.5 text-dunor-blue" /> PDF
                    </button>
                  </div>
                </div>

                {/* Filters */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <span className="text-[9px] font-black text-slate-404 uppercase block mb-1">Período de Análise</span>
                    <select
                      value={finReportRange}
                      onChange={(e) => setFinReportRange(e.target.value as any)}
                      className="w-full text-xs font-bold p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-800"
                    >
                      <option value="7d">Últimos 7 Dias</option>
                      <option value="2w">Últimas 2 Semanas</option>
                      <option value="1m">Último Mês</option>
                      <option value="3m">Último Trimestre</option>
                      <option value="6m">Último Semestre</option>
                      <option value="1y">Último Ano</option>
                    </select>
                  </div>
                  <div>
                    <span className="text-[9px] font-black text-slate-404 uppercase block mb-1">Filtrar por Operador</span>
                    <select
                      value={finReportOperator}
                      onChange={(e) => setFinReportOperator(e.target.value)}
                      className="w-full text-xs font-bold p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-800"
                    >
                      <option value="todos">Todos os Operadores</option>
                      {users.map(u => (
                        <option key={u.id} value={u.username}>{u.username.toUpperCase()} ({u.cargo.toUpperCase()})</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <span className="text-[9px] font-black text-slate-404 uppercase block mb-1">Buscar Item</span>
                    <div className="relative">
                      <input
                        type="text"
                        placeholder="Buscar produto analítico..."
                        value={finSearchTerm}
                        onChange={(e) => setFinSearchTerm(e.target.value)}
                        className="w-full text-xs font-bold p-2.5 pl-8 bg-slate-50 border border-slate-200 rounded-xl text-slate-800"
                      />
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-3" />
                    </div>
                  </div>
                </div>

                {/* Metric Box Card Indicators */}
                {(() => {
                  const data = getAggregatedProducts();
                  const totalItens = data.reduce((sum, d) => sum + d.qty, 0);
                  const totalValor = data.reduce((sum, d) => sum + d.value, 0);
                  return (
                    <div className="grid grid-cols-2 gap-4 bg-[#FAFBFD] p-3 rounded-2xl border border-slate-100">
                      <div>
                        <span className="text-[8px] font-black text-slate-400 uppercase tracking-wider block">Volume Geral Saídas</span>
                        <span className="text-sm font-black text-slate-800 mt-0.5 block">{totalItens.toLocaleString()} Unidades</span>
                      </div>
                      <div className="border-l pl-4 border-slate-200">
                        <span className="text-[8px] font-black text-slate-400 uppercase tracking-wider block">Faturamento Comercial do Período</span>
                        <span className="text-sm font-black text-[#1e3a8a] mt-0.5 block">{totalValor.toLocaleString()} MT</span>
                      </div>
                    </div>
                  );
                })()}

                {/* Products ranking list table */}
                <div className="border border-slate-200 rounded-2xl overflow-hidden max-h-[300px] overflow-y-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#FAFBFD] uppercase font-black text-[9px] text-slate-400 border-b sticky top-0 backdrop-blur-md">
                      <tr>
                        <th className="p-3 text-center w-12">Pos</th>
                        <th className="p-3">Item / Mercadoria</th>
                        <th className="p-3 text-center">Saídas Acumuladas</th>
                        <th className="p-3 text-right">Faturamento</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-semibold text-slate-605">
                      {getAggregatedProducts()
                        .filter(d => d.name.toUpperCase().includes(finSearchTerm.toUpperCase()))
                        .map((d, index) => (
                          <tr key={d.id} className="hover:bg-slate-50/40 transition-colors">
                            <td className="p-3 text-center font-bold text-slate-404">#{index + 1}</td>
                            <td className="p-3 font-extrabold text-slate-705">{d.name.toUpperCase()}</td>
                            <td className="p-3 text-center">
                              <span className="px-2 py-0.5 bg-slate-100 rounded text-[10px] font-extrabold text-slate-650">
                                {d.qty.toLocaleString()} UN
                              </span>
                            </td>
                            <td className="p-3 text-right font-black text-slate-700">{d.value.toLocaleString()} MT</td>
                          </tr>
                        ))}
                      {getAggregatedProducts().filter(d => d.name.toUpperCase().includes(finSearchTerm.toUpperCase())).length === 0 && (
                        <tr>
                          <td colSpan={4} className="text-center py-10 text-slate-404">Nenhum produto com movimentação de saída nos filtros atuais.</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Master debug panel */}
              <div className="bg-red-50/50 border border-red-200/50 p-4.5 rounded-2xl shrink-0 flex items-center justify-between flex-wrap gap-4 mt-2">
                <div>
                  <h5 className="text-[11px] font-black text-dunor-red uppercase flex items-center gap-1.5">
                    <ShieldAlert className="w-4 h-4" /> Reset Geral de Auditoria Comercial
                  </h5>
                  <p className="text-[10.5px] text-slate-650 font-medium leading-relaxed mt-1">Limpa permanentemente todos os lançamentos, sessões, clientes e estoque inicial ao padrão Dunor.</p>
                </div>
                <button
                  onClick={handleMasterReset}
                  className="bg-dunor-red hover:bg-dunor-red-hover text-white text-[10.5px] font-black uppercase px-4 py-2 rounded-xl transition-all shadow shadow-dunor-red/10"
                >
                  Redefinir Banco de Dados
                </button>
              </div>

            </div>
          )}

        </main>
      </div>

      {/* Styled Footer */}
      <footer className="bg-slate-800 text-slate-400 text-center py-4 border-t border-slate-700 text-[10px] font-medium tracking-wide shrink-0">
        &copy; {new Date().getFullYear()} DUNOR COMERCIAL SOFTWARE. Desenvolvido para Ferragem Dunor, Ribáuè Sede - Moçambique. Todos os direitos reservados.
      </footer>

      {showChangePasswordModal && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 p-6 max-w-sm w-full shadow-2xl animate-in zoom-in-95 duration-150 text-left">
            <h5 className="font-extrabold text-[#1a365d] text-xs uppercase tracking-widest border-b pb-2.5 mb-4 inline-flex items-center gap-1.5">
              <span>🔑</span> Alterar Senha de Acesso (PIN)
            </h5>
            
            <form onSubmit={handleChangePasswordSubmit} className="flex flex-col gap-4">
              <div>
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider block mb-1">PIN Atual</label>
                <input
                  type="password"
                  maxLength={4}
                  required
                  value={currentPassword}
                  onChange={(e) => {
                    const val = e.target.value.replace(/\D/g, ''); // only digits
                    setCurrentPassword(val);
                  }}
                  placeholder="Seu PIN atual de 4 dígitos"
                  className="w-full text-xs font-bold p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-850 tracking-widest text-center"
                />
              </div>

              <div>
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider block mb-1">Novo PIN (4 dígitos)</label>
                <input
                  type="password"
                  maxLength={4}
                  required
                  value={newPassword}
                  onChange={(e) => {
                    const val = e.target.value.replace(/\D/g, ''); // only digits
                    setNewPassword(val);
                  }}
                  placeholder="Novo PIN de 4 dígitos"
                  className="w-full text-xs font-bold p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-850 tracking-widest text-center"
                />
              </div>

              <div>
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider block mb-1">Confirmar Novo PIN</label>
                <input
                  type="password"
                  maxLength={4}
                  required
                  value={confirmNewPassword}
                  onChange={(e) => {
                    const val = e.target.value.replace(/\D/g, ''); // only digits
                    setConfirmNewPassword(val);
                  }}
                  placeholder="Confirme o novo PIN"
                  className="w-full text-xs font-bold p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-850 tracking-widest text-center"
                />
              </div>

              <div className="border-t border-slate-200 pt-3 flex justify-end gap-2 text-xs mt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowChangePasswordModal(false);
                    setCurrentPassword('');
                    setNewPassword('');
                    setConfirmNewPassword('');
                  }}
                  className="px-4 py-2 border rounded-xl text-slate-500 hover:bg-slate-50 text-[10.5px] font-black uppercase"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#1e3a8a] hover:bg-slate-900 text-white rounded-xl text-[10.5px] font-black uppercase tracking-wider shadow-xs"
                >
                  Salvar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {customDialog && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-[9999] animate-in fade-in duration-250" id="custom-dialog-overlay">
          <div className="bg-white rounded-3xl border border-slate-100 shadow-2xl max-w-sm w-full overflow-hidden p-6 gap-4 flex flex-col scale-in animate-in zoom-in-95 duration-200">
            {customDialog.isSuccess ? (
              <div className="flex flex-col items-center text-center gap-4 py-2">
                <div className="relative flex items-center justify-center">
                  <motion.div 
                    initial={{ scale: 0.8, opacity: 0 }}
                    animate={{ scale: [1, 1.25, 1], opacity: [0.1, 0.25, 0.1] }}
                    transition={{ repeat: Infinity, duration: 2, ease: "easeInOut" }}
                    className="absolute w-20 h-20 bg-emerald-500 rounded-full"
                  />
                  <motion.div 
                    initial={{ scale: 0.8, opacity: 0 }}
                    animate={{ scale: [1, 1.12, 1], opacity: [0.2, 0.35, 0.2] }}
                    transition={{ repeat: Infinity, duration: 1.5, ease: "easeInOut" }}
                    className="absolute w-16 h-16 bg-emerald-500 rounded-full"
                  />
                  <motion.div 
                    initial={{ scale: 0, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: "spring", stiffness: 300, damping: 15 }}
                    className="relative w-12 h-12 bg-emerald-500 rounded-full flex items-center justify-center border-2 border-emerald-400 shadow-lg shadow-emerald-500/35"
                  >
                    <motion.svg 
                      xmlns="http://www.w3.org/2000/svg" 
                      fill="none" 
                      viewBox="0 0 24 24" 
                      stroke="currentColor" 
                      className="w-6 h-6 text-white stroke-[3.5]"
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
                <div className="flex flex-col gap-1.5 mt-1">
                  <h3 className="text-sm font-black text-emerald-600 uppercase tracking-wide leading-none">
                    {customDialog.title}
                  </h3>
                  <p className="text-[11.5px] font-semibold text-slate-500 leading-relaxed whitespace-pre-line max-w-[280px]">
                    {customDialog.message}
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex items-start gap-4">
                <div className={`p-3.5 rounded-2xl shrink-0 ${customDialog.isAlert ? 'bg-dunor-blue/10 text-dunor-blue' : 'bg-dunor-red/10 text-dunor-red'}`}>
                  {customDialog.isAlert ? (
                    <Info className="w-5 h-5 stroke-[2.5]" />
                  ) : (
                    <AlertTriangle className="w-5 h-5 text-dunor-red stroke-[2.5]" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-sm font-black text-slate-900 uppercase tracking-wide leading-none mb-1.5">
                    {customDialog.title}
                  </h3>
                  <p className="text-[11.5px] font-semibold text-slate-500 leading-relaxed whitespace-pre-line">
                    {customDialog.message}
                  </p>
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 text-xs">
              {!customDialog.isAlert && (
                <button
                  type="button"
                  onClick={() => {
                    if (customDialog.onCancel) customDialog.onCancel();
                    setCustomDialog(null);
                  }}
                  className="px-4 py-2 border rounded-xl text-slate-500 hover:bg-slate-50 text-[10.5px] font-black uppercase tracking-wider h-10 transition-all cursor-pointer"
                >
                  {customDialog.cancelText || 'Cancelar'}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  customDialog.onConfirm();
                }}
                className={`px-5 py-2 text-white rounded-xl text-[10.5px] font-black uppercase tracking-wider h-10 shadow-xs cursor-pointer transition-all ${
                  customDialog.isSuccess
                    ? 'bg-emerald-600 hover:bg-emerald-700 shadow-md shadow-emerald-500/20'
                    : customDialog.isAlert 
                      ? 'bg-dunor-blue hover:bg-dunor-blue-dark shadow-sm shadow-dunor-blue/10' 
                      : 'bg-dunor-red hover:bg-dunor-red-hover shadow-md shadow-dunor-red/20'
                }`}
              >
                {customDialog.confirmText || 'Confirmar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
