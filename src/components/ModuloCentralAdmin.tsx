import React, { useState, useEffect } from 'react';
import { 
  ShieldCheck, Trash2, UserPlus, Database, AlertOctagon, 
  History, ClipboardList, Check, UserX, Key, UserCheck,
  Edit2, Save, X, Search, FileText, Users, ShoppingBag, Plus, RefreshCw, ArrowLeft, MoreHorizontal
} from 'lucide-react';
import { User, ActivityLog, Sale, Customer, Product, SaleItem, CashSession, InternalUse, PurchaseBudget, DailySummary } from '../types';

interface ModuloCentralAdminProps {
  users: User[];
  onAddUser: (user: User) => void;
  onRemoveUser: (id: string) => void;
  activityLogs: ActivityLog[];
  onNormalizeCodes: () => void;
  onMasterReset: () => void;
  usuarioLogado: User | null;
  // NEW Master Control props passed from App
  sales: Sale[];
  onUpdateSales: (updatedSales: Sale[]) => void;
  customers: Customer[];
  onUpdateCustomers: (updatedCustomers: Customer[]) => void;
  onUpdateUsers: (updatedUsers: User[]) => void;
  products: Product[];
  currentSession: CashSession | null;
  onUpdateCurrentSession: (session: CashSession | null) => void;
  poupancaBalance: number;
  onUpdatePoupanca: (val: number) => void;
  internalUses: InternalUse[];
  onUpdateInternalUses: (uses: InternalUse[]) => void;
  purchaseBudgets: PurchaseBudget[];
  onUpdatePurchaseBudgets: (budgets: PurchaseBudget[]) => void;
  sessions: CashSession[];
  onUpdateSessions: (sessions: CashSession[]) => void;
  dailyReports: DailySummary[];
  onUpdateDailyReports: (reports: DailySummary[]) => void;
  generateDailyClosingPDF: (session: CashSession, counted: number, variance: number) => void;
}

export function ModuloCentralAdmin({
  users,
  onAddUser,
  onRemoveUser,
  activityLogs,
  onNormalizeCodes,
  onMasterReset,
  usuarioLogado,
  sales,
  onUpdateSales,
  customers,
  onUpdateCustomers,
  onUpdateUsers,
  products,
  currentSession,
  onUpdateCurrentSession,
  poupancaBalance,
  onUpdatePoupanca,
  internalUses,
  onUpdateInternalUses,
  purchaseBudgets,
  onUpdatePurchaseBudgets,
  sessions,
  onUpdateSessions,
  dailyReports,
  onUpdateDailyReports,
  generateDailyClosingPDF
}: ModuloCentralAdminProps) {
  // Main Sub-Tab State
  const [activeAdminSubTab, setActiveAdminSubTab] = useState<'security' | 'sales' | 'entities' | 'finances'>('security');

  // Security Tab States
  const [showAddUser, setShowAddUser] = useState(false);
  const [newUserName, setNewUserName] = useState('');
  const [newUserPin, setNewUserPin] = useState('');
  const [newUserRole, setNewUserRole] = useState<'admin' | 'operador'>('operador');

  // Sales Master Edit States
  const [selectedSaleToEdit, setSelectedSaleToEdit] = useState<Sale | null>(null);
  const [saleSearchQuery, setSaleSearchQuery] = useState('');
  const [editingSaleItems, setEditingSaleItems] = useState<SaleItem[]>([]);
  const [editingSalePaymentMethod, setEditingSalePaymentMethod] = useState('');
  const [editingSaleObservation, setEditingSaleObservation] = useState('');
  
  // States for adding a new product inside the past sale edit
  const [newSaleItemProductId, setNewSaleItemProductId] = useState('');
  const [newSaleItemQuantity, setNewSaleItemQuantity] = useState(1);

  // Finances Master Override States
  const [admExpected, setAdmExpected] = useState<number>(0);
  const [admOpening, setAdmOpening] = useState<number>(0);
  const [admPoupanca, setAdmPoupanca] = useState<number>(0);

  // Synchronize master values on tab entry or prop modifications
  useEffect(() => {
    if (activeAdminSubTab === 'finances') {
      setAdmExpected(currentSession?.expectedBalance || 0);
      setAdmOpening(currentSession?.openingBalance || 0);
      setAdmPoupanca(poupancaBalance);
    }
  }, [activeAdminSubTab, currentSession, poupancaBalance]);

  // States for budget adjustments
  const [editingBudgetId, setEditingBudgetId] = useState<string | null>(null);
  const [editingBudgetVal, setEditingBudgetVal] = useState<number>(0);

  // States for internal use adjustments
  const [editingInternalId, setEditingInternalId] = useState<string | null>(null);
  const [editingInternalVal, setEditingInternalVal] = useState<number>(0);
  const [editingInternalDesc, setEditingInternalDesc] = useState<string>('');

  // Entities Edit States (Users & Customers)
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [editingUserFields, setEditingUserFields] = useState({ name: '', username: '', password: '', cargo: 'operador' });

  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [editingCustomerFields, setEditingCustomerFields] = useState({ name: '', phone: '', address: '', creditLimit: 0 });

  // -----------------------------------------
  // 1. SECURITY & LOGS HANDLERS
  // -----------------------------------------
  const handleCreateUserSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUserName.trim() || !newUserPin.trim()) {
      alert("Por favor, preencha todos os campos do operador.");
      return;
    }

    const newUser: User = {
      id: 'usr_' + Math.random().toString(36).substr(2, 9),
      username: newUserName.toLowerCase().trim().replace(/\s+/g, ''),
      name: newUserName.trim(),
      cargo: newUserRole,
      password: newUserPin.trim()
    };

    onAddUser(newUser);

    setNewUserName('');
    setNewUserPin('');
    setNewUserRole('operador');
    setShowAddUser(false);
    alert(`Operador "${newUser.name}" registrado com sucesso no sistema.`);
  };

  const handleRunMassNormalization = () => {
    const confirmAction = () => {
      onNormalizeCodes();
      if ((window as any).safeAlert) {
        (window as any).safeAlert("Normalização de códigos finalizada com êxito!", "Sucesso");
      } else {
        alert("Normalização de códigos finalizada com êxito!");
      }
    };

    if ((window as any).safeConfirm) {
      (window as any).safeConfirm(
        "Deseja executar a Normalização em Massa? Todos os códigos SKU começados por '01' serão convertidos para '00' em todo o estoque.",
        confirmAction,
        "Normalização em Massa"
      );
    } else if (confirm("Deseja executar a Normalização em Massa? Todos os códigos SKU começados por '01' serão convertidos para '00' em todo o estoque.")) {
      confirmAction();
    }
  };

  const handleRunMasterReset = () => {
    const confirmAction = () => {
      onMasterReset();
      if ((window as any).safeAlert) {
        (window as any).safeAlert("Master Reset efetuado! O sistema foi redefinido para o padrão.", "Sucesso");
      } else {
        alert("Master Reset efetuado! O sistema foi redefinido para o padrão.");
      }
    };

    if ((window as any).safeConfirm) {
      (window as any).safeConfirm(
        "⚠️ ALERTA MÁXIMO! Esta ação redefinirá completamente o banco de dados Dunor para as configurações de fábrica. Todas as vendas diárias, sessões, clientes e estoque serão apagados e substituídos por dados teste semente de simulação.\n\nTem certeza de que deseja continuar?",
        confirmAction,
        "Redefinição Central do Silo"
      );
    } else if (confirm("⚠️ ALERTA MÁXIMO! Esta ação redefinirá completamente o banco de dados Dunor para as configurações de fábrica. Todas as vendas diárias, sessões, clientes e estoque serão apagados e substituídos por dados teste semente de simulação.\n\nTem certeza de que deseja continuar?")) {
      confirmAction();
    }
  };

  const handleDeleteSale = (saleId: string, saleNo: string) => {
    const saleToDelete = sales.find(s => s.id === saleId);

    const confirmAction = () => {
      const updatedSales = sales.filter(s => s.id !== saleId);
      onUpdateSales(updatedSales);

      // Handle client balance correction if it was a "Fiado" sale
      if (saleToDelete && saleToDelete.paymentMethod === 'Fiado' && saleToDelete.customerId) {
        const updatedCustomers = customers.map(c => {
          if (c.id === saleToDelete.customerId) {
            const updatedHistory = (c.balanceHistory || []).filter(hist => 
              hist.description !== `Venda Nº ${saleToDelete.saleNumber}`
            );
            return {
              ...c,
              balanceHistory: updatedHistory
            };
          }
          return c;
        });
        onUpdateCustomers(updatedCustomers);
      }

      // Sync cash drawer balance and reports (diff is -original_total, new total is 0)
      if (saleToDelete) {
        syncSessionAndReportsForSaleChange(saleToDelete, 0, '', true);
      }

      if ((window as any).safeAlert) {
         (window as any).safeAlert(`Venda nº ${saleNo} foi anulada com sucesso! O caixa foi atualizado e um novo relatório de fechamento foi baixado.`, "Sucesso");
      } else {
        alert(`Venda nº ${saleNo} foi anulada com sucesso! O caixa foi atualizado e um novo relatório de fechamento foi baixado.`);
      }
    };

    if ((window as any).safeConfirm) {
      (window as any).safeConfirm(
        `ADMIN: Deseja realmente anular e excluir permanentemente a venda nº ${saleNo}? O saldo do caixa e o relatório de fechamento serão atualizados automaticamente.`,
        confirmAction,
        "Anular Venda"
      );
    } else if (confirm(`ADMIN: Deseja realmente anular e excluir permanentemente a venda nº ${saleNo}? O saldo do caixa e o relatório de fechamento serão atualizados automaticamente.`)) {
      confirmAction();
    }
  };

  const handleSaveAdmGaveta = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentSession) {
      alert("Não há sessão de caixa ativa!");
      return;
    }
    const updated = {
      ...currentSession,
      expectedBalance: admExpected,
      openingBalance: admOpening
    };
    onUpdateCurrentSession(updated);
    alert("Saldo e fundo de abertura de caixa (Gaveta) atualizados!");
  };

  const handleSaveAdmPoupanca = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdatePoupanca(admPoupanca);
    alert("Saldo retido na Poupança atualizado!");
  };

  const startEditingBudget = (budget: PurchaseBudget) => {
    setEditingBudgetId(budget.id);
    setEditingBudgetVal(budget.availableCash);
  };

  const handleSaveBudgetOverride = (id: string) => {
    const updated = purchaseBudgets.map(b => {
      if (b.id === id) {
        return { ...b, availableCash: editingBudgetVal };
      }
      return b;
    });
    onUpdatePurchaseBudgets(updated);
    setEditingBudgetId(null);
    alert("Orçamento do Fornecedor atualizado com sucesso!");
  };

  const handleDeleteBudgetOverride = (id: string, supplier: string) => {
    const confirmAction = () => {
      const updated = purchaseBudgets.filter(b => b.id !== id);
      onUpdatePurchaseBudgets(updated);
      if ((window as any).safeAlert) {
        (window as any).safeAlert("Orçamento excluído.", "Sucesso");
      } else {
        alert("Orçamento excluído.");
      }
    };

    if ((window as any).safeConfirm) {
      (window as any).safeConfirm(
        `ADMIN: Deseja realmente anular e apagar o orçamento para ${supplier}?`,
        confirmAction,
        "Anular Orçamento"
      );
    } else if (confirm(`ADMIN: Deseja realmente anular e apagar o orçamento para ${supplier}?`)) {
      confirmAction();
    }
  };

  const startEditingInternal = (item: InternalUse) => {
    setEditingInternalId(item.id);
    setEditingInternalVal(item.value);
    setEditingInternalDesc(item.description || '');
  };

  const handleSaveInternalUseOverride = (id: string) => {
    const updated = internalUses.map(u => {
      if (u.id === id) {
        return { ...u, amount: editingInternalVal, description: editingInternalDesc };
      }
      return u;
    });
    onUpdateInternalUses(updated);
    setEditingInternalId(null);
    alert("Custo operacional atualizado com sucesso!");
  };

  const handleDeleteInternalUseOverride = (id: string, desc: string) => {
    const confirmAction = () => {
      const updated = internalUses.filter(u => u.id !== id);
      onUpdateInternalUses(updated);
      if ((window as any).safeAlert) {
        (window as any).safeAlert("Custo operacional excluído.", "Sucesso");
      } else {
        alert("Custo operacional excluído.");
      }
    };

    if ((window as any).safeConfirm) {
      (window as any).safeConfirm(
        `ADMIN: Deseja realmente anular e apagar o custo operacional para "${desc}"?`,
        confirmAction,
        "Anular Custo Operacional"
      );
    } else if (confirm(`ADMIN: Deseja realmente anular e apagar o custo operacional para "${desc}"?`)) {
      confirmAction();
    }
  };

  // -----------------------------------------
  // 2. PAST SALES MASTER EDIT HANDLERS
  // -----------------------------------------
  const startEditingSale = (sale: Sale) => {
    setSelectedSaleToEdit(sale);
    setEditingSaleItems([...sale.items]);
    setEditingSalePaymentMethod(sale.paymentMethod);
    setEditingSaleObservation(sale.observation || '');
    setNewSaleItemProductId('');
    setNewSaleItemQuantity(1);
  };

  const handleQuantityChangeInEditingSale = (index: number, newQty: number) => {
    if (newQty < 1) return;
    const itemsCopy = [...editingSaleItems];
    itemsCopy[index].quantity = newQty;
    itemsCopy[index].total = newQty * itemsCopy[index].price;
    setEditingSaleItems(itemsCopy);
  };

  const handlePriceChangeInEditingSale = (index: number, newPrice: number) => {
    if (newPrice < 0) return;
    const itemsCopy = [...editingSaleItems];
    itemsCopy[index].price = newPrice;
    itemsCopy[index].total = itemsCopy[index].quantity * newPrice;
    setEditingSaleItems(itemsCopy);
  };

  const handleRemoveProductFromEditingSale = (index: number) => {
    const itemsCopy = editingSaleItems.filter((_, idx) => idx !== index);
    setEditingSaleItems(itemsCopy);
  };

  const handleAddItemToEditingSale = () => {
    if (!newSaleItemProductId) {
      alert("Selecione um produto do catálogo.");
      return;
    }
    const foundProduct = products.find(p => p.id === newSaleItemProductId);
    if (!foundProduct) return;

    // Check if product already exists in item list
    const existingIndex = editingSaleItems.findIndex(item => item.id === foundProduct.id);
    if (existingIndex >= 0) {
      const itemsCopy = [...editingSaleItems];
      itemsCopy[existingIndex].quantity += newSaleItemQuantity;
      itemsCopy[existingIndex].total = itemsCopy[existingIndex].quantity * itemsCopy[existingIndex].price;
      setEditingSaleItems(itemsCopy);
    } else {
      const newItem: SaleItem = {
        id: foundProduct.id,
        productName: foundProduct.name,
        quantity: newSaleItemQuantity,
        price: foundProduct.sellingPrice,
        total: newSaleItemQuantity * foundProduct.sellingPrice
      };
      setEditingSaleItems([...editingSaleItems, newItem]);
    }

    setNewSaleItemProductId('');
    setNewSaleItemQuantity(1);
  };

  const syncSessionAndReportsForSaleChange = (
    sale: Sale, 
    newTotalSum: number, 
    newPaymentMethod: string,
    isDeletion: boolean = false
  ) => {
    const oldTotal = sale.total;
    const oldPaymentMethod = sale.paymentMethod;

    // 1. Locate and update corresponding CashSession
    let sessionToUpdate: CashSession | null = null;
    const updatedSessions = sessions.map(sess => {
      const saleTime = new Date(sale.date).getTime();
      const openedTime = new Date(sess.openedAt).getTime();
      const closedTime = sess.closedAt ? new Date(sess.closedAt).getTime() : Date.now();
      
      const isMatch = (saleTime >= openedTime && saleTime <= (closedTime + 1800000)) || 
                      (sess.status === 'Aberto' && currentSession?.id === sess.id);

      if (isMatch && !sessionToUpdate) {
        sessionToUpdate = sess;
        
        const updatedSess = { ...sess };
        updatedSess.totalSales = Math.max(0, updatedSess.totalSales + (newTotalSum - oldTotal));
        
        const oldCashContrib = (oldPaymentMethod === 'Dinheiro') ? oldTotal : 0;
        const newCashContrib = (newPaymentMethod === 'Dinheiro') ? newTotalSum : 0;
        updatedSess.expectedBalance = Math.max(0, updatedSess.expectedBalance + (newCashContrib - oldCashContrib));

        if (!updatedSess.salesByMethod) {
          updatedSess.salesByMethod = {
            'Dinheiro': 0, 'Cartão': 0, 'M-Pesa': 0, 'e-Mola': 0, 'mKesh': 0, 'Fiado': 0
          };
        }
        
        updatedSess.salesByMethod[oldPaymentMethod] = Math.max(0, (updatedSess.salesByMethod[oldPaymentMethod] || 0) - oldTotal);
        if (newPaymentMethod) {
          updatedSess.salesByMethod[newPaymentMethod] = (updatedSess.salesByMethod[newPaymentMethod] || 0) + newTotalSum;
        }

        return updatedSess;
      }
      return sess;
    });

    if (!sessionToUpdate && sessions.length > 0) {
      const activeSess = sessions.find(s => s.status === 'Aberto') || sessions[sessions.length - 1];
      if (activeSess) {
        const updatedSessionsFallback = sessions.map(sess => {
          if (sess.id === activeSess.id) {
            sessionToUpdate = sess;
            const updatedSess = { ...sess };
            updatedSess.totalSales = Math.max(0, updatedSess.totalSales + (newTotalSum - oldTotal));
            
            const oldCashContrib = (oldPaymentMethod === 'Dinheiro') ? oldTotal : 0;
            const newCashContrib = (newPaymentMethod === 'Dinheiro') ? newTotalSum : 0;
            updatedSess.expectedBalance = Math.max(0, updatedSess.expectedBalance + (newCashContrib - oldCashContrib));

            if (!updatedSess.salesByMethod) {
              updatedSess.salesByMethod = {
                'Dinheiro': 0, 'Cartão': 0, 'M-Pesa': 0, 'e-Mola': 0, 'mKesh': 0, 'Fiado': 0
              };
            }
            updatedSess.salesByMethod[oldPaymentMethod] = Math.max(0, (updatedSess.salesByMethod[oldPaymentMethod] || 0) - oldTotal);
            if (newPaymentMethod) {
              updatedSess.salesByMethod[newPaymentMethod] = (updatedSess.salesByMethod[newPaymentMethod] || 0) + newTotalSum;
            }
            return updatedSess;
          }
          return sess;
        });
        onUpdateSessions(updatedSessionsFallback);
      }
    } else {
      onUpdateSessions(updatedSessions);
    }

    if (sessionToUpdate && (sessionToUpdate as CashSession).status === 'Aberto') {
      onUpdateCurrentSession(sessionToUpdate);
    }

    // 2. Locate and update corresponding DailySummary
    const saleDateStr = sale.date.split('T')[0];
    let dailyReportToUpdate: DailySummary | null = null;
    
    const updatedDailyReports = dailyReports.map(rep => {
      const isRepMatch = rep.date === saleDateStr || 
                         (sessionToUpdate && rep.sessionNumber === (sessionToUpdate as CashSession).sessionNumber);
      
      if (isRepMatch && !dailyReportToUpdate) {
        dailyReportToUpdate = rep;
        const updatedRep = { ...rep };
        updatedRep.totalSales = Math.max(0, updatedRep.totalSales + (newTotalSum - oldTotal));

        const oldCashContrib = (oldPaymentMethod === 'Dinheiro') ? oldTotal : 0;
        const newCashContrib = (newPaymentMethod === 'Dinheiro') ? newTotalSum : 0;
        updatedRep.totalCash = Math.max(0, updatedRep.totalCash + (newCashContrib - oldCashContrib));
        updatedRep.expectedBalance = Math.max(0, (updatedRep.expectedBalance || 0) + (newCashContrib - oldCashContrib));

        if (oldPaymentMethod === 'Cartão') {
          updatedRep.totalOther = Math.max(0, updatedRep.totalOther - oldTotal);
        } else if (oldPaymentMethod === 'M-Pesa') {
          updatedRep.totalMPesa = Math.max(0, updatedRep.totalMPesa - oldTotal);
        } else if (oldPaymentMethod === 'e-Mola') {
          updatedRep.totalEMola = Math.max(0, updatedRep.totalEMola - oldTotal);
        } else if (oldPaymentMethod === 'mKesh') {
          updatedRep.totalMKesh = Math.max(0, updatedRep.totalMKesh - oldTotal);
        }

        if (newPaymentMethod === 'Cartão') {
          updatedRep.totalOther = (updatedRep.totalOther || 0) + newTotalSum;
        } else if (newPaymentMethod === 'M-Pesa') {
          updatedRep.totalMPesa = (updatedRep.totalMPesa || 0) + newTotalSum;
        } else if (newPaymentMethod === 'e-Mola') {
          updatedRep.totalEMola = (updatedRep.totalEMola || 0) + newTotalSum;
        } else if (newPaymentMethod === 'mKesh') {
          updatedRep.totalMKesh = (updatedRep.totalMKesh || 0) + newTotalSum;
        }

        if (updatedRep.countedBalance !== undefined) {
          updatedRep.variance = updatedRep.countedBalance - updatedRep.expectedBalance;
        }

        return updatedRep;
      }
      return rep;
    });

    onUpdateDailyReports(updatedDailyReports);

    // 3. SEJA BAIXADO UM NOVO RELATÓRIO DE FECHAMENTO DE CAIXA
    if (sessionToUpdate) {
      const finalSess = sessionToUpdate as CashSession;
      setTimeout(() => {
        const counted = finalSess.status === 'Fechado' 
          ? (dailyReportToUpdate?.countedBalance || finalSess.expectedBalance) 
          : finalSess.expectedBalance;
        const variance = finalSess.status === 'Fechado'
          ? (dailyReportToUpdate?.variance || 0)
          : 0;

        generateDailyClosingPDF(finalSess, counted, variance);
      }, 300);
    }
  };

  const saveEditedSale = () => {
    if (!selectedSaleToEdit) return;
    if (editingSaleItems.length === 0) {
      alert("A venda precisa conter pelo menos 1 item de produto.");
      return;
    }

    // Recalculate transaction totals
    const finalItems = editingSaleItems.map(item => ({
      ...item,
      total: item.quantity * item.price
    }));
    const newTotalSum = finalItems.reduce((acc, current) => acc + current.total, 0);

    // Save actual change inside the list
    const updatedSales = sales.map(s => {
      if (s.id === selectedSaleToEdit.id) {
        return {
          ...s,
          items: finalItems,
          total: newTotalSum,
          paymentMethod: editingSalePaymentMethod,
          observation: editingSaleObservation || undefined
        };
      }
      return s;
    });

    // Handle updating client's balance history if this was a "Fiado" sale
    let updatedCustomers = [...customers];
    if (selectedSaleToEdit.paymentMethod === 'Fiado' && selectedSaleToEdit.customerId) {
      updatedCustomers = customers.map(c => {
        if (c.id === selectedSaleToEdit.customerId) {
          const updatedHistory = (c.balanceHistory || []).map(hist => {
            if (hist.description === `Venda Nº ${selectedSaleToEdit.saleNumber}`) {
              return {
                ...hist,
                amount: newTotalSum
              };
            }
            return hist;
          });
          return {
            ...c,
            balanceHistory: updatedHistory
          };
        }
        return c;
      });
    }

    onUpdateSales(updatedSales);
    if (JSON.stringify(updatedCustomers) !== JSON.stringify(customers)) {
      onUpdateCustomers(updatedCustomers);
    }

    // Sync session and closing reports and download updated PDF report and alert
    syncSessionAndReportsForSaleChange(
      selectedSaleToEdit, 
      newTotalSum, 
      editingSalePaymentMethod, 
      false
    );

    alert(`CONCLUÍDO! O registro da Venda Nº ${selectedSaleToEdit.saleNumber} foi alterado no banco de dados e um novo relatório de fechamento de caixa atualizado foi baixado.`);
    setSelectedSaleToEdit(null);
  };

  // -----------------------------------------
  // 3. ENTITIES EDIT HANDLERS (Users & Customers)
  // -----------------------------------------
  const startEditingUser = (u: User) => {
    setEditingUser(u);
    setEditingUserFields({
      name: u.name,
      username: u.username,
      password: u.password || '',
      cargo: u.cargo
    });
  };

  const handleSaveUserEdits = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    if (!editingUserFields.name.trim()) return;

    const updated = users.map(u => {
      if (u.id === editingUser.id) {
        return {
          ...u,
          name: editingUserFields.name.trim(),
          username: editingUserFields.username.trim() || u.username,
          password: editingUserFields.password.trim() || undefined,
          cargo: editingUserFields.cargo as 'admin' | 'operador'
        };
      }
      return u;
    });

    onUpdateUsers(updated);
    setEditingUser(null);
    alert(`Informações do operador "${editingUserFields.name}" salvas com sucesso.`);
  };

  const startEditingCustomer = (c: Customer) => {
    setEditingCustomer(c);
    setEditingCustomerFields({
      name: c.name,
      phone: c.phone || '',
      address: c.address || '',
      creditLimit: c.creditLimit || 0
    });
  };

  const handleSaveCustomerEdits = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCustomer) return;
    if (!editingCustomerFields.name.trim()) return;

    const updated = customers.map(c => {
      if (c.id === editingCustomer.id) {
        return {
          ...c,
          name: editingCustomerFields.name.trim(),
          phone: editingCustomerFields.phone.trim() || undefined,
          address: editingCustomerFields.address.trim() || undefined,
          creditLimit: editingCustomerFields.creditLimit
        };
      }
      return c;
    });

    onUpdateCustomers(updated);
    setEditingCustomer(null);
    alert(`Cadastro do cliente "${editingCustomerFields.name}" atualizado.`);
  };

  // Search filter implementation for Sales
  const filteredSalesList = sales.filter(s => {
    if (!saleSearchQuery) return true;
    const query = saleSearchQuery.toLowerCase();
    return (
      s.saleNumber.toLowerCase().includes(query) ||
      (s.customerName && s.customerName.toLowerCase().includes(query)) ||
      s.operator.toLowerCase().includes(query) ||
      s.paymentMethod.toLowerCase().includes(query)
    );
  });

  return (
    <div id="modulo-central-admin-root" className="flex-grow flex flex-col gap-6 animate-in fade-in duration-200">
      
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center bg-slate-950 text-white p-5 rounded-3xl border border-slate-800 shadow-xl gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="p-2 bg-dunor-red/25 text-dunor-red rounded-xl flex items-center justify-center">
              <ShieldCheck className="w-5 h-5 text-dunor-red animate-pulse" />
            </span>
            <span className="text-[10px] text-dunor-red font-black tracking-widest uppercase bg-dunor-red/10 px-2.5 py-0.5 rounded-full">Painel Admin</span>
            <h2 className="font-extrabold text-white text-base md:text-lg leading-none">Controle Mestre & Governança</h2>
          </div>
          <p className="text-[11px] text-slate-400 mt-2 font-medium">
            Gerencie operadores de caixa, audite logs comerciais, altere registros consolidados de vendas de balcão e gerencie carteiras de clientes.
          </p>
        </div>
        <div className="bg-slate-900 border border-slate-700 px-3.5 py-2 rounded-xl text-[10px] font-mono tracking-wider text-slate-400 leading-tight">
          OPERADOR ATIVO:<br />
          <span className="font-extrabold text-white text-xs">{usuarioLogado?.name?.toUpperCase() || 'SIMON CARLOS'}</span>
        </div>
      </div>

      {/* Sub-NavigationBar Tabs */}
      <div className="flex items-center border-b border-slate-250 gap-2 overflow-x-auto pb-1 mt-1 shrink-0">
        <button
          onClick={() => { setActiveAdminSubTab('security'); setSelectedSaleToEdit(null); }}
          className={`px-4 py-2.5 text-xs font-black uppercase tracking-wider rounded-xl flex items-center gap-2 transition-all shrink-0 ${
            activeAdminSubTab === 'security'
              ? 'bg-slate-900 text-white shadow-md'
              : 'text-slate-500 hover:text-slate-850 hover:bg-slate-100'
          }`}
        >
          <Key className="w-3.5 h-3.5" /> Auditoria & Segurança
        </button>
        <button
          onClick={() => setActiveAdminSubTab('sales')}
          className={`px-4 py-2.5 text-xs font-black uppercase tracking-wider rounded-xl flex items-center gap-2 transition-all shrink-0 ${
            activeAdminSubTab === 'sales'
              ? 'bg-slate-900 text-white shadow-md'
              : 'text-slate-500 hover:text-slate-850 hover:bg-slate-100'
          }`}
        >
          <ShoppingBag className="w-3.5 h-3.5" /> ✏️ Ajustar Vendas Consolidadas
        </button>
        <button
          onClick={() => { setActiveAdminSubTab('entities'); setSelectedSaleToEdit(null); }}
          className={`px-4 py-2.5 text-xs font-black uppercase tracking-wider rounded-xl flex items-center gap-2 transition-all shrink-0 ${
            activeAdminSubTab === 'entities'
              ? 'bg-slate-900 text-white shadow-md'
              : 'text-slate-500 hover:text-slate-850 hover:bg-slate-100'
          }`}
        >
          <Users className="w-3.5 h-3.5" /> 👥 Clientes & Usuários
        </button>
        <button
          onClick={() => { setActiveAdminSubTab('finances'); setSelectedSaleToEdit(null); }}
          className={`px-4 py-2.5 text-xs font-black uppercase tracking-wider rounded-xl flex items-center gap-2 transition-all shrink-0 ${
            activeAdminSubTab === 'finances'
              ? 'bg-slate-900 text-white shadow-md'
              : 'text-slate-500 hover:text-slate-850 hover:bg-slate-100'
          }`}
        >
          <span>💰</span> Ajustes de Tesouraria Mestre
        </button>
      </div>

      {/* ------------------------------------------- */}
      {/* 1. SECURITY & LOGS SUB-TAB */}
      {/* ------------------------------------------- */}
      {activeAdminSubTab === 'security' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* User Management & Danger Zone */}
          <div className="lg:col-span-5 flex flex-col gap-6">
            <div className="bg-white border border-slate-200 rounded-3xl p-5 shadow-sm flex flex-col gap-4">
              <div className="flex justify-between items-center border-b pb-2.5">
                <div>
                  <h4 className="font-extrabold text-[#111827] text-xs uppercase tracking-wider">Acessos Operacionais</h4>
                  <span className="text-[10px] text-slate-400 font-bold uppercase">Operadores de Balcão e Administrativos</span>
                </div>
                <button
                  onClick={() => setShowAddUser(!showAddUser)}
                  className="bg-dunor-blue hover:bg-dunor-blue-dark text-white text-[10px] font-black uppercase tracking-wider px-3 py-1.5 rounded-xl flex items-center gap-1 shadow-sm transition-all"
                >
                  <UserPlus className="w-3.5 h-3.5" /> Novo Operador
                </button>
              </div>

              {showAddUser && (
                <form onSubmit={handleCreateUserSubmit} className="bg-slate-50 border border-slate-200 p-4 rounded-2xl flex flex-col gap-3 animate-in slide-in-from-top-3">
                  <h5 className="text-[11px] font-black text-slate-800 uppercase tracking-wider border-b pb-1">Novo Acesso Operacional</h5>
                  <div>
                    <label className="text-[9px] font-black text-slate-400 uppercase block mb-1">Nome Completo</label>
                    <input 
                      type="text" 
                      required
                      placeholder="Ex: Simon Carlos"
                      value={newUserName}
                      onChange={(e) => setNewUserName(e.target.value)}
                      className="w-full text-xs font-bold p-2 bg-white border border-slate-250 rounded text-slate-800"
                    />
                  </div>
                  <div>
                    <label className="text-[9px] font-black text-slate-400 uppercase block mb-1">PIN Secreto (Apenas números)</label>
                    <input 
                      type="password" 
                      required
                      pattern="[0-9]*"
                      inputMode="numeric"
                      placeholder="Ex: 5782"
                      value={newUserPin}
                      onChange={(e) => setNewUserPin(e.target.value)}
                      className="w-full text-xs font-bold p-2 bg-white border border-slate-250 rounded text-slate-00"
                    />
                  </div>
                  <div>
                    <label className="text-[9px] font-black text-slate-400 uppercase block mb-1">Nível de Acesso</label>
                    <select
                      value={newUserRole}
                      onChange={(e: any) => setNewUserRole(e.target.value)}
                      className="w-full text-xs font-bold p-2 bg-white border border-slate-250 rounded text-slate-700 cursor-pointer"
                    >
                      <option value="operador">Operador de Caixa Balcão</option>
                      <option value="admin">Administrador Central</option>
                    </select>
                  </div>
                  <div className="flex justify-end gap-2 mt-2 pt-2 border-t text-xs font-bold">
                    <button 
                      type="button" 
                      onClick={() => setShowAddUser(false)}
                      className="px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-600 rounded border"
                    >
                      Cancelar
                    </button>
                    <button 
                      type="submit" 
                      className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded font-black uppercase tracking-wider"
                    >
                      Confirmar
                    </button>
                  </div>
                </form>
              )}

              {/* Simple grid list for security tab */}
              <div className="border border-slate-150 rounded-2xl overflow-hidden shadow-xs bg-white">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#FAFBFD] uppercase font-black text-[9px] text-slate-450 border-b">
                    <tr>
                      <th className="p-3 pl-4">Colaborador</th>
                      <th className="p-3">Acesso / Cargo</th>
                      <th className="p-3 text-center pr-4">Ação</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-semibold text-slate-650">
                    {users.map(u => (
                      <tr key={u.id} className="hover:bg-slate-50/45 transition-colors">
                        <td className="p-3 pl-4 font-black text-slate-800">
                          <div>
                            {u.name}
                            <span className="block text-[8px] text-slate-400 font-mono">ID: {u.id}</span>
                          </div>
                        </td>
                        <td className="p-3">
                          <span className={`text-[9px] font-black px-2 py-0.5 rounded-full ${
                            u.cargo === 'admin' ? 'bg-dunor-red/10 text-dunor-red' : 'bg-dunor-blue/10 text-dunor-blue'
                          }`}>
                            {u.cargo === 'admin' ? 'ADMIN' : 'OPERADOR'}
                          </span>
                        </td>
                        <td className="p-3 text-center pr-4">
                          {u.name !== 'admin' ? (
                            <button
                              onClick={() => {
                                const confirmAction = () => {
                                  onRemoveUser(u.id);
                                };

                                if ((window as any).safeConfirm) {
                                  (window as any).safeConfirm(
                                    `Remover operador "${u.name}" permanentemente do sistema da Dunor?`,
                                    confirmAction,
                                    "Remover Operador"
                                  );
                                } else if (confirm(`Remover operador "${u.name}" permanentemente do sistema da Dunor?`)) {
                                  confirmAction();
                                }
                              }}
                              className="text-slate-400 hover:text-dunor-red p-1 rounded hover:bg-red-50"
                              title="Remover Operador"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          ) : (
                            <span className="text-[10px] text-slate-400 italic font-bold">Permanente</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* DANGER DESTRUCTIVE ZONE */}
            <div className="bg-red-50/45 border border-red-200 rounded-3xl p-5 shadow-sm flex flex-col gap-4">
              <h4 className="font-extrabold text-dunor-red text-xs uppercase tracking-wider pb-1 border-b border-red-200/50 flex items-center gap-1.5">
                <AlertOctagon className="w-4 h-4" /> Zona Crítica de Manutenção (Reset & Norm)
              </h4>
              <p className="text-[11px] text-slate-600 leading-relaxed font-semibold">
                Use com máxima cautela. Estas operações afetam dados transacionais crus.
              </p>
              <div className="flex flex-col gap-3 mt-1.5">
                <button
                  type="button"
                  onClick={handleRunMassNormalization}
                  className="w-full bg-slate-900 hover:bg-slate-800 text-white font-black text-[10px] uppercase py-3 px-4 rounded-xl shadow-xs transition-all flex items-center justify-between gap-1 border border-slate-800"
                >
                  <span>🚀 Normalização Massiva SKU (01 → 00)</span>
                  <span className="text-[8px] bg-dunor-blue px-2 py-0.5 rounded font-black text-white">CONVERSOR</span>
                </button>
                <button
                  type="button"
                  onClick={handleRunMasterReset}
                  className="w-full bg-dunor-red hover:bg-[#b71c1c] text-white font-black text-[10px] uppercase py-3 px-4 rounded-xl shadow-xs transition-all flex items-center justify-between gap-1"
                >
                  <span>⚠️ Limpar Dados (Master Reset de Fábrica)</span>
                  <span className="text-[8px] bg-white text-dunor-red px-2 py-0.5 rounded font-black border border-red-200">RESET TOTAL</span>
                </button>
              </div>
            </div>
          </div>

          {/* Audit trail activity log right-side */}
          <div className="lg:col-span-7 flex flex-col gap-3">
            <div className="flex items-center justify-between border-b pb-2">
              <div>
                <h4 className="font-extrabold text-slate-800 text-xs uppercase tracking-wider flex items-center gap-1.5">
                  <History className="w-4 h-4 text-slate-600" /> Registro Auditado de Operações (Imutável)
                </h4>
                <p className="text-[10px] text-slate-400 font-bold uppercase mt-1">Histórico chronológico de movimentos comerciais</p>
              </div>
              <span className="bg-slate-100 text-slate-600 text-[9px] px-2.5 py-0.5 rounded-md font-black">LOG SEGURO</span>
            </div>

            <div className="border border-slate-200 rounded-3xl bg-white overflow-hidden shadow-sm divide-y divide-slate-100 max-h-[500px] overflow-y-auto">
              {activityLogs.length > 0 ? (
                activityLogs.map((log) => {
                  let badgeVariant = 'bg-slate-100 text-slate-700';
                  if (log.type === 'VENDA') badgeVariant = 'bg-emerald-50 text-emerald-850 border border-emerald-100';
                  else if (log.type === 'SESSÃO' || log.type === 'CAIXA') badgeVariant = 'bg-dunor-blue/10 text-dunor-blue border border-dunor-blue/20';
                  else if (log.type === 'AJUSTE') badgeVariant = 'bg-amber-50 text-amber-800 border border-amber-250';
                  else if (log.type === 'SISTEMA') badgeVariant = 'bg-purple-100 text-purple-800';

                  return (
                    <div key={log.id} className="p-3.5 hover:bg-slate-50/50 transition-colors flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 text-xs">
                      <div className="flex items-start gap-2">
                        <span className={`text-[8px] font-black px-1.5 py-0.5 rounded uppercase shrink-0 ${badgeVariant}`}>
                          {log.type}
                        </span>
                        <p className="font-bold text-slate-800 leading-relaxed">{log.description}</p>
                      </div>
                      <div className="text-left sm:text-right font-mono text-[9px] text-slate-400 shrink-0 uppercase font-black">
                        {new Date(log.timestamp).toLocaleDateString('pt-MZ')} - {new Date(log.timestamp).toLocaleTimeString('pt-MZ', { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="text-center py-20 text-slate-400 font-black flex flex-col items-center justify-center">
                  <ClipboardList className="w-10 h-10 mb-2 text-slate-350 stroke-1" />
                  Nenhum registro encontrado.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------- */}
      {/* 2. RE-ADJUST CONCLUDED PAST SALES */}
      {/* ------------------------------------------- */}
      {activeAdminSubTab === 'sales' && (
        <div className="bg-white border border-slate-200 rounded-3xl p-5 shadow-sm flex flex-col gap-5">
          {!selectedSaleToEdit ? (
            <>
              {/* Filter and selector screen */}
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center border-b pb-4 gap-3">
                <div>
                  <h4 className="font-extrabold text-slate-900 text-xs uppercase tracking-wider flex items-center gap-1.5">
                    <ShoppingBag className="w-4 h-4 text-slate-800" /> Modificação Corretiva de Vendas Consolidadas
                  </h4>
                  <span className="text-[10px] text-amber-600 font-bold uppercase tracking-wider bg-amber-50 px-2 py-0.5 rounded block mt-1 w-fit">ADMIN CONTROLE DIRETOR</span>
                </div>
                
                {/* Search input bar */}
                <div className="relative w-full md:w-80">
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3">
                    <Search className="w-4 h-4 text-slate-400" />
                  </span>
                  <input
                    type="text"
                    value={saleSearchQuery}
                    onChange={(e) => setSaleSearchQuery(e.target.value)}
                    placeholder="Pesquise por Nº Venda, Cliente ou Caixa..."
                    className="w-full text-xs font-bold pl-9 pr-4 py-2 border border-slate-250 bg-slate-50 hover:bg-white rounded-2xl text-slate-800 focus:outline-none focus:ring-1 focus:ring-slate-900 focus:bg-white"
                  />
                </div>
              </div>

              {/* Transactions List */}
              <div className="border border-slate-150 rounded-2xl overflow-hidden bg-white">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#FAFBFD] uppercase font-black text-[9.5px] text-slate-450 border-b">
                    <tr>
                      <th className="p-3 pl-4">Nº Venda</th>
                      <th className="p-3">Data / Atendente</th>
                      <th className="p-3">Cliente</th>
                      <th className="p-3 text-right">Itens</th>
                      <th className="p-3 text-right">Total Acumulado</th>
                      <th className="p-3 text-center">Forma de Pagto</th>
                      <th className="p-3 text-center pr-4">Ação Especial</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-bold text-slate-700">
                    {filteredSalesList.length > 0 ? (
                      filteredSalesList.map(sale => {
                        return (
                          <tr key={sale.id} className="hover:bg-slate-50/45 transition-colors">
                            <td className="p-3 pl-4 font-black text-slate-900">{sale.saleNumber}</td>
                            <td className="p-3">
                              <span className="text-slate-800">{new Date(sale.date).toLocaleDateString('pt-MZ')}</span>
                              <span className="block text-[9px] text-slate-400 font-mono">CAIXA: {sale.operator}</span>
                            </td>
                            <td className="p-3">
                              <span className="text-slate-900">{sale.customerName || 'Consumidor Geral'}</span>
                            </td>
                            <td className="p-3 text-right font-mono text-[11px] text-slate-600">{sale.items.length} itens</td>
                            <td className="p-3 text-right font-black font-mono text-[11px] text-emerald-750">
                              {sale.total.toLocaleString()} MT
                            </td>
                            <td className="p-3 text-center">
                              <span className={`text-[9px] font-black px-2.5 py-0.5 rounded-full uppercase tracking-wider ${
                                sale.paymentMethod === 'Fiado' ? 'bg-amber-100 text-amber-800' :
                                sale.paymentMethod === 'Cartão' || sale.paymentMethod === 'Dinheiro' ? 'bg-emerald-100 text-emerald-800' :
                                'bg-blue-105 text-blue-800'
                              }`}>
                                {sale.paymentMethod}
                              </span>
                            </td>
                            <td className="p-3 text-center pr-4">
                              <div className="flex items-center justify-center gap-1.5">
                                <button
                                  onClick={() => startEditingSale(sale)}
                                  className="bg-slate-900 hover:bg-slate-800 text-white text-[9px] uppercase font-black px-2.5 py-1.5 rounded-xl flex items-center gap-1 transition-all shadow-xs"
                                  title="Editar Produtos"
                                >
                                  <Edit2 className="w-2.5 h-2.5" /> Editar
                                </button>
                                {usuarioLogado?.cargo === 'admin' && (
                                  <button
                                    onClick={() => handleDeleteSale(sale.id, sale.saleNumber)}
                                    className="bg-red-50 hover:bg-red-100 text-[#ef4444] border border-red-200 text-[9px] uppercase font-black px-2.5 py-1.5 rounded-xl flex items-center gap-1 transition-all"
                                    title="Anular Venda"
                                  >
                                    <Trash2 className="w-2.5 h-2.5" /> Anular
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={7} className="text-center py-16 text-slate-400 font-bold">
                          Nenhum registro de venda coincide com os filtros atuais.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            /* Active Sale Items Editor Workspace */
            <div className="flex flex-col gap-6 animate-in zoom-in-95">
              
              {/* Back breadcrumb bar */}
              <div className="flex items-center justify-between border-b pb-4">
                <button
                  onClick={() => setSelectedSaleToEdit(null)}
                  className="flex items-center gap-1.5 text-slate-600 hover:text-slate-900 text-xs font-black uppercase transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" /> Voltar ao Histórico
                </button>
                <div className="text-right">
                  <span className="text-[10px] text-slate-400 uppercase font-black">Editor de registro</span>
                  <h3 className="font-black text-slate-900 text-sm">TRANSACTION ID: {selectedSaleToEdit.saleNumber}</h3>
                </div>
              </div>

              {/* Master Form Configuration row */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-50 p-4 rounded-2xl border">
                <div>
                  <label className="text-[9px] font-black text-slate-400 uppercase block mb-1">Método de Liquidação</label>
                  <select
                    value={editingSalePaymentMethod}
                    onChange={(e) => setEditingSalePaymentMethod(e.target.value)}
                    className="w-full text-xs font-black p-2 bg-white border border-slate-250 rounded-xl"
                  >
                    <option value="Dinheiro">Dinheiro Físico</option>
                    <option value="Cartão">Cartão de Débito/Crédito</option>
                    <option value="Fiado">Fiado (Caderneta)</option>
                    <option value="M-Pesa">Carteira M-Pesa</option>
                    <option value="e-Mola">Carteira e-Mola</option>
                    <option value="mKesh">Carteira mKesh</option>
                  </select>
                </div>

                <div>
                  <label className="text-[9px] font-black text-slate-400 uppercase block mb-1">Observações de Registro</label>
                  <input
                    type="text"
                    value={editingSaleObservation}
                    onChange={(e) => setEditingSaleObservation(e.target.value)}
                    placeholder="Escreva notas administrativas sobre o reajuste..."
                    className="w-full text-xs font-bold p-2 bg-white border border-slate-250 rounded-xl"
                  />
                </div>
              </div>

              {/* Add dynamic item form catalog selector inline */}
              <div className="bg-slate-50 p-4 rounded-2xl border border-slate-150 flex flex-col sm:flex-row items-end gap-3.5">
                <div className="flex-grow">
                  <label className="text-[9px] font-black text-slate-400 uppercase block mb-1">Catálogo - Adicionar Novo Produto à Venda</label>
                  <select
                    value={newSaleItemProductId}
                    onChange={(e) => setNewSaleItemProductId(e.target.value)}
                    className="w-full text-xs font-semibold p-2 bg-white border border-slate-250 rounded-xl"
                  >
                    <option value="">-- Escolha um produto para adicionar --</option>
                    {products.map(p => (
                      <option key={p.id} value={p.id}>
                        {p.code} - {p.name} ({p.unit}) - {p.sellingPrice.toLocaleString()} MT
                      </option>
                    ))}
                  </select>
                </div>
                
                <div className="w-full sm:w-24">
                  <label className="text-[9px] font-black text-slate-400 uppercase block mb-1">Quantidade</label>
                  <input
                    type="number"
                    min="1"
                    value={newSaleItemQuantity}
                    onChange={(e) => setNewSaleItemQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                    className="w-full text-xs font-black p-2 bg-white border border-slate-250 rounded-xl text-center"
                  />
                </div>

                <button
                  type="button"
                  onClick={handleAddItemToEditingSale}
                  className="bg-dunor-blue hover:bg-dunor-blue-dark text-white text-xs font-black uppercase px-4 h-9.5 rounded-xl flex items-center justify-center gap-1"
                >
                  <Plus className="w-4 h-4" /> Adicionar
                </button>
              </div>

              {/* Editable items list spreadsheet */}
              <div className="border border-slate-150 rounded-2xl overflow-hidden bg-white shadow-xs">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#FAFBFD] uppercase font-black text-[9px] text-slate-400 border-b">
                    <tr>
                      <th className="p-3 pl-4">Produto</th>
                      <th className="p-3 text-center w-28">Quantidade</th>
                      <th className="p-3 text-center w-36">Preço Unitário (MT)</th>
                      <th className="p-3 text-right">Subtotal Calculado</th>
                      <th className="p-3 text-center pr-4">Excluir</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-bold text-slate-700">
                    {editingSaleItems.map((item, idx) => {
                      return (
                        <tr key={`${item.id}-${idx}`} className="hover:bg-slate-50/25 transition-colors">
                          <td className="p-3 pl-4 font-black text-slate-900">{item.productName}</td>
                          <td className="p-3 text-center">
                            <input
                              type="number"
                              min="1"
                              value={item.quantity}
                              onChange={(e) => handleQuantityChangeInEditingSale(idx, Math.max(1, parseInt(e.target.value) || 1))}
                              className="w-20 font-black font-mono text-center p-1 bg-slate-50 hover:bg-white border text-slate-800 rounded focus:outline-slate-800"
                            />
                          </td>
                          <td className="p-3 text-center">
                            <input
                              type="number"
                              min="0"
                              value={item.price}
                              onChange={(e) => handlePriceChangeInEditingSale(idx, Math.max(0, parseFloat(e.target.value) || 0))}
                              className="w-28 font-black font-mono text-center p-1 bg-slate-50 hover:bg-white border text-slate-800 rounded focus:outline-slate-800"
                            />
                          </td>
                          <td className="p-3 text-right font-mono font-black text-slate-900 text-[11px]">
                            {item.total.toLocaleString()} MT
                          </td>
                          <td className="p-3 text-center pr-4">
                            <button
                              type="button"
                              onClick={() => handleRemoveProductFromEditingSale(idx)}
                              className="text-slate-400 hover:text-dunor-red p-1 rounded hover:bg-red-50"
                              title="Remover Item"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Recalculation outcome footer action banner */}
              <div className="flex flex-col sm:flex-row justify-between items-center bg-slate-50 p-5 rounded-3xl border gap-4">
                <div>
                  <span className="text-[10px] text-slate-400 uppercase font-black">Total recalculado em Tempo Real</span>
                  <div className="text-xl font-black font-mono text-emerald-800">
                    {editingSaleItems.reduce((acc, current) => acc + current.total, 0).toLocaleString()} MT
                  </div>
                </div>

                <div className="flex gap-2 text-xs font-black uppercase tracking-wider">
                  <button
                    type="button"
                    onClick={() => setSelectedSaleToEdit(null)}
                    className="px-4 py-2 border rounded-xl hover:bg-slate-100 text-slate-600 transition-all font-black text-[10px]"
                  >
                    Descartar Mudanças
                  </button>
                  <button
                    type="button"
                    onClick={saveEditedSale}
                    className="px-5 py-2.5 bg-slate-950 hover:bg-slate-850 text-white rounded-xl shadow-md transition-all flex items-center gap-1 font-black text-[10px]"
                  >
                    <Save className="w-3.5 h-3.5" /> Salvar & Sobregravar Registro
                  </button>
                </div>
              </div>

            </div>
          )}
        </div>
      )}

      {/* ------------------------------------------- */}
      {/* 3. EDIT SYSTEM USER AND CLIENT ENTITIES */}
      {/* ------------------------------------------- */}
      {activeAdminSubTab === 'entities' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* USER PROFILES MASTER EDITOR */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-3xl p-5 shadow-sm flex flex-col gap-4">
            <h4 className="font-extrabold text-[#111827] text-xs uppercase tracking-wider border-b pb-2">
              ✏️ Ajuste Cadastral de Operadores (Users)
            </h4>

            {editingUser ? (
              <form onSubmit={handleSaveUserEdits} className="bg-slate-50 border border-slate-200 p-4 rounded-2xl flex flex-col gap-3 animate-in fade-in">
                <div className="flex justify-between items-center border-b pb-1">
                  <span className="text-[10px] font-black text-slate-800 uppercase tracking-widest">Editando Acesso Operador</span>
                  <button type="button" onClick={() => setEditingUser(null)} className="text-slate-400 hover:text-slate-700">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div>
                  <label className="text-[9px] font-black text-slate-400 uppercase block mb-1">Nome Exibido</label>
                  <input
                    type="text"
                    required
                    value={editingUserFields.name}
                    onChange={(e) => setEditingUserFields({ ...editingUserFields, name: e.target.value })}
                    className="w-full text-xs font-bold p-2 bg-white border border-slate-250 rounded text-slate-850"
                  />
                </div>

                <div>
                  <label className="text-[9px] font-black text-slate-400 uppercase block mb-1">Login Username</label>
                  <input
                    type="text"
                    required
                    value={editingUserFields.username}
                    onChange={(e) => setEditingUserFields({ ...editingUserFields, username: e.target.value })}
                    className="w-full text-xs font-bold p-2 bg-white border border-slate-250 rounded text-slate-850"
                  />
                </div>

                <div>
                  <label className="text-[9px] font-black text-slate-400 uppercase block mb-1">PIN / Código Secreto d'Acesso</label>
                  <input
                    type="text"
                    value={editingUserFields.password}
                    onChange={(e) => setEditingUserFields({ ...editingUserFields, password: e.target.value })}
                    placeholder="Digite o novo PIN se quiser alterar..."
                    className="w-full text-xs font-bold p-2 bg-white border border-slate-250 rounded text-slate-850 font-mono"
                  />
                </div>

                <div>
                  <label className="text-[9px] font-black text-slate-400 uppercase block mb-1">Nível / Cargo</label>
                  <select
                    value={editingUserFields.cargo}
                    onChange={(e) => setEditingUserFields({ ...editingUserFields, cargo: e.target.value as any })}
                    className="w-full text-xs font-bold p-2 bg-white border border-slate-250 rounded text-slate-750"
                  >
                    <option value="operador">Operador de Caixa Rápido</option>
                    <option value="admin">Administrador Geral</option>
                  </select>
                </div>

                <div className="flex justify-end gap-2 text-xs font-black uppercase mt-1">
                  <button type="button" onClick={() => setEditingUser(null)} className="px-3 py-1.5 border hover:bg-slate-100 rounded text-slate-550 text-[10px]">
                    Cancelar
                  </button>
                  <button type="submit" className="px-4 py-1.5 bg-slate-900 hover:bg-slate-850 text-white rounded font-black text-[10px]">
                    Salvar Dados
                  </button>
                </div>
              </form>
            ) : (
              <p className="text-[10px] text-slate-400 font-bold uppercase">Toque em "Editar" para alterar nomes, PIN ou permissões dos operadores cadastrados.</p>
            )}

            {/* List to choose user */}
            <div className="border border-slate-150 rounded-2xl overflow-hidden bg-white max-h-[380px] overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAFBFD] uppercase font-black text-[9px] text-slate-400 border-b">
                  <tr>
                    <th className="p-3 pl-4">Colaborador</th>
                    <th className="p-3 text-center pr-4">Cargo / Edição</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-bold text-slate-700">
                  {users.map(u => (
                    <tr key={u.id} className="hover:bg-slate-50/30 transition-colors">
                      <td className="p-3 pl-4">
                        <span className="font-extrabold text-slate-900 block">{u.name}</span>
                        <span className="text-[8px] text-slate-400 font-mono">USER: @{u.username} | PIN: {u.password || 'N/A'}</span>
                      </td>
                      <td className="p-1.5 text-center pr-4">
                        <button
                          onClick={() => startEditingUser(u)}
                          className="bg-slate-100 hover:bg-slate-200 text-slate-800 text-[9.5px] uppercase font-black px-2.5 py-1 rounded shadow-2xs"
                        >
                          ✏️ Editar Nome/Pin
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* CUSTOMERS MASTER EDITOR */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-3xl p-5 shadow-sm flex flex-col gap-4">
            <h4 className="font-extrabold text-[#111827] text-xs uppercase tracking-wider border-b pb-2">
              ✏️ Ajuste Cadastral de Clientes Registrados
            </h4>

            {editingCustomer ? (
              <form onSubmit={handleSaveCustomerEdits} className="bg-slate-50 border border-slate-200 p-4 rounded-2xl flex flex-col gap-3.5 animate-in fade-in mb-2">
                <div className="flex justify-between items-center border-b pb-1">
                  <span className="text-[10px] font-black text-slate-800 uppercase tracking-widest">Editando Perfil Cliente</span>
                  <button type="button" onClick={() => setEditingCustomer(null)} className="text-slate-400 hover:text-slate-700">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[9px] font-black text-slate-400 uppercase block mb-1">Nome Completo</label>
                    <input
                      type="text"
                      required
                      value={editingCustomerFields.name}
                      onChange={(e) => setEditingCustomerFields({ ...editingCustomerFields, name: e.target.value })}
                      className="w-full text-xs font-bold p-2 bg-white border border-slate-250 rounded text-slate-850"
                    />
                  </div>
                  <div>
                    <label className="text-[9px] font-black text-slate-400 uppercase block mb-1">Contacto Telefônico</label>
                    <input
                      type="text"
                      value={editingCustomerFields.phone}
                      onChange={(e) => setEditingCustomerFields({ ...editingCustomerFields, phone: e.target.value })}
                      className="w-full text-xs font-bold p-2 bg-white border border-slate-250 rounded text-slate-850"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[9px] font-black text-slate-400 uppercase block mb-1">Endereço Residencial/Comercial</label>
                    <input
                      type="text"
                      value={editingCustomerFields.address}
                      onChange={(e) => setEditingCustomerFields({ ...editingCustomerFields, address: e.target.value })}
                      className="w-full text-xs font-bold p-2 bg-white border border-slate-250 rounded text-slate-850"
                    />
                  </div>
                  <div>
                    <label className="text-[9px] font-black text-slate-400 uppercase block mb-1">Limite Máximo de Fiado (MT)</label>
                    <input
                      type="number"
                      value={editingCustomerFields.creditLimit}
                      onChange={(e) => setEditingCustomerFields({ ...editingCustomerFields, creditLimit: Math.max(0, parseFloat(e.target.value) || 0) })}
                      className="w-full text-xs font-bold p-2 bg-white border border-slate-250 rounded text-slate-850 font-mono"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 text-xs font-black uppercase pt-1">
                  <button type="button" onClick={() => setEditingCustomer(null)} className="px-3 py-1.5 border hover:bg-slate-100 rounded text-slate-550 text-[10px]">
                    Cancelar
                  </button>
                  <button type="submit" className="px-4 py-1.5 bg-slate-900 hover:bg-slate-850 text-white rounded font-black text-[10px]">
                    Salvar Cadastro
                  </button>
                </div>
              </form>
            ) : (
              <p className="text-[10px] text-slate-400 font-bold uppercase">Toque em "Editar" para alterar cadastros, telefones ou limite de crédito dos clientes de caderneta.</p>
            )}

            {/* List to choose customer */}
            <div className="border border-slate-150 rounded-2xl overflow-hidden bg-white max-h-[380px] overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAFBFD] uppercase font-black text-[9px] text-slate-400 border-b">
                  <tr>
                    <th className="p-3 pl-4">Cliente</th>
                    <th className="p-3">Contacto / Localização</th>
                    <th className="p-3 text-right">Limite de Fiado</th>
                    <th className="p-3 text-center pr-4">Edição</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-bold text-slate-705">
                  {customers.map(c => (
                    <tr key={c.id} className="hover:bg-slate-50/30 transition-colors">
                      <td className="p-3 pl-4">
                        <span className="font-extrabold text-slate-900 block">{c.name}</span>
                        <span className="text-[8px] text-slate-400 font-mono font-black">ID: {c.id}</span>
                      </td>
                      <td className="p-3 text-slate-500 font-medium">
                        <span className="block text-slate-850">{c.phone || 'Sem telefone'}</span>
                        <span className="block text-[10px] text-slate-400 italic font-semibold">{c.address || 'Sem endereço'}</span>
                      </td>
                      <td className="p-3 text-right font-black font-mono text-amber-800 text-[11px]">
                        {(c.creditLimit || 0).toLocaleString()} MT
                      </td>
                      <td className="p-3 text-center pr-4">
                        <button
                          onClick={() => startEditingCustomer(c)}
                          className="bg-slate-100 hover:bg-slate-200 text-slate-800 text-[9.5px] uppercase font-black px-2.5 py-1 rounded shadow-2xs"
                        >
                          ✏️ Editar Perfil
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

        </div>
      )}

      {/* ------------------------------------------- */}
      {/* 4. MASTER FINANCIAL OVERRIDES SUB-TAB */}
      {/* ------------------------------------------- */}
      {activeAdminSubTab === 'finances' && (
        <div className="flex flex-col gap-6 animate-in fade-in duration-200">
          
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            
            {/* 4.1. GAVETA Overrides Form */}
            <div className="bg-white border rounded-3xl p-5 shadow-sm">
              <div className="border-b pb-2.5 mb-4">
                <span className="text-[9px] font-black bg-dunor-blue text-white px-2 py-0.5 rounded uppercase font-mono">Gaveta POS</span>
                <h4 className="font-extrabold text-[#111827] text-xs uppercase tracking-wider mt-1.5ClassName">Override do Saldo em Caixa (Gaveta)</h4>
                <p className="text-[10px] text-slate-400 font-bold uppercase mt-0.5">Ajuste os valores estimados e de abertura do turno operacional de balcão ativo.</p>
              </div>

              {currentSession ? (
                <form onSubmit={handleSaveAdmGaveta} className="flex flex-col gap-4">
                  <div className="bg-slate-50 p-3 rounded-2xl border border-slate-100 flex items-center justify-between mb-1">
                    <div>
                      <span className="text-[9px] font-black text-slate-400 uppercase block">Código do Turno:</span>
                      <span className="text-slate-905 font-mono font-black text-xs"># {currentSession.sessionNumber}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-[9px] font-black text-slate-400 uppercase block">Hora de Abertura:</span>
                      <span className="text-slate-600 font-mono text-[10px]">{new Date(currentSession.openedAt).toLocaleTimeString('pt-MZ')}</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="text-[10px] font-black text-slate-400 uppercase block mb-1">Fundo de Abertura / Maneio (MT)</label>
                      <input
                        type="number"
                        value={admOpening}
                        onChange={(e) => setAdmOpening(Number(e.target.value) || 0)}
                        className="w-full text-xs font-bold p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-800"
                        required
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-black text-slate-400 uppercase block mb-1">Saldo Estimado / Gaveta Atual (MT)</label>
                      <input
                        type="number"
                        value={admExpected}
                        onChange={(e) => setAdmExpected(Number(e.target.value) || 0)}
                        className="w-full text-xs font-bold p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-800"
                        required
                      />
                    </div>
                  </div>

                  <div className="flex justify-end pt-2">
                    <button
                      type="submit"
                      onClick={(e) => handleSaveAdmGaveta(e)}
                      className="px-5 py-2.5 bg-[#1e3a8a] hover:bg-slate-900 text-white font-black text-[10px] uppercase tracking-wider rounded-xl shadow-xs transition-colors"
                    >
                      Confirmar e Atualizar Gaveta
                    </button>
                  </div>
                </form>
              ) : (
                <div className="py-8 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200 text-slate-400">
                  <span className="text-xs block font-bold uppercase mb-1">Nenhum turno de caixa aberto</span>
                  <p className="text-[10px] px-4 font-medium leading-relaxed max-w-sm mx-auto uppercase">Abra o caixa do balcão para poder ajustar fisicamente o saldo atual estimado ou fundo de abertura no controle master.</p>
                </div>
              )}
            </div>

            {/* 4.2. POUPANÇA (COFRE) Overrides Form */}
            <div className="bg-white border rounded-3xl p-5 shadow-sm flex flex-col justify-between">
              <div>
                <div className="border-b pb-2.5 mb-4">
                  <span className="text-[9px] font-black bg-amber-500 text-white px-2 py-0.5 rounded uppercase font-mono">Cofre Retido</span>
                  <h4 className="font-extrabold text-[#111827] text-xs uppercase tracking-wider mt-1.5">Override do Saldo da Poupança</h4>
                  <p className="text-[10px] text-slate-400 font-bold uppercase mt-0.5">Altere diretamente os fundos acumulados retidos no cofre do estabelecimento.</p>
                </div>

                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 flex items-center justify-between mb-4">
                  <div>
                    <span className="text-[9px] font-black text-slate-400 uppercase block">Saldo Registrado:</span>
                    <span className="text-amber-800 font-mono font-black text-lg">{poupancaBalance.toLocaleString()} MT</span>
                  </div>
                  <span className="text-2xl">🏦</span>
                </div>
              </div>

              <form onSubmit={handleSaveAdmPoupanca} className="flex flex-col gap-3">
                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase block mb-1">Novo Saldo Total da Poupança (MT)</label>
                  <input
                    type="number"
                    value={admPoupanca}
                    onChange={(e) => setAdmPoupanca(Number(e.target.value) || 0)}
                    className="w-full text-xs font-bold p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-800"
                    required
                  />
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    className="px-5 py-2.5 bg-[#1e3a8a] hover:bg-slate-900 text-white font-black text-[10px] uppercase tracking-wider rounded-xl shadow-xs transition-colors"
                  >
                    Salvar Override Poupança
                  </button>
                </div>
              </form>
            </div>

          </div>

          {/* 4.3. PRE-ALLOCATED SUPPLIERS OVERRIDES */}
          <div className="bg-white border rounded-3xl p-5 shadow-sm">
            <div className="border-b pb-2.5 mb-4">
              <span className="text-[9px] font-black bg-emerald-600 text-white px-2 py-0.5 rounded uppercase font-mono">Pré-Alocados</span>
              <h4 className="font-extrabold text-[#111827] text-xs uppercase tracking-wider mt-1.5">Orçamentos de Compras Ativos</h4>
              <p className="text-[10px] text-slate-400 font-bold uppercase mt-0.5">Override ou cancelamento das verbas alocadas pendentes para reabastecimento junto aos fornecedores.</p>
            </div>

            <div className="border border-slate-150 rounded-2xl overflow-hidden bg-white overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAFBFD] uppercase font-black text-[9px] text-slate-400 border-b">
                  <tr>
                    <th className="p-3 pl-4">Fornecedor</th>
                    <th className="p-3">Data Estimada</th>
                    <th className="p-3">Comprador</th>
                    <th className="p-3 text-right">Verba Pré-Alocada</th>
                    <th className="p-3 text-center pr-4">Controle Especial</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-bold text-slate-705">
                  {purchaseBudgets.map(b => (
                    <tr key={b.id} className="hover:bg-slate-50/30 transition-colors">
                      <td className="p-3 pl-4">
                        <span className="font-black text-slate-900 block">{b.supplierName.toUpperCase()}</span>
                        <span className="text-[8px] text-slate-400 font-mono font-black block mt-0.5">REF: {b.id.substring(0, 8).toUpperCase()}</span>
                      </td>
                      <td className="p-3 text-slate-500 font-medium">{b.date}</td>
                      <td className="p-3 text-slate-800">Administrador</td>
                      <td className="p-3 text-right">
                        {editingBudgetId === b.id ? (
                          <input
                            type="number"
                            value={editingBudgetVal}
                            onChange={(e) => setEditingBudgetVal(Number(e.target.value) || 0)}
                            className="px-2 py-1 text-xs border border-slate-300 rounded text-slate-800 font-bold text-right max-w-[100px]"
                          />
                        ) : (
                          <span className="font-black text-slate-900 font-mono">{(b.availableCash || 0).toLocaleString()} MT</span>
                        )}
                      </td>
                      <td className="p-3 text-center pr-4">
                        {editingBudgetId === b.id ? (
                          <div className="flex items-center justify-center gap-1.5 font-sans">
                            <button
                              onClick={() => handleSaveBudgetOverride(b.id)}
                              className="px-2 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] uppercase font-black rounded-lg transition-all"
                            >
                              Salvar
                            </button>
                            <button
                              onClick={() => setEditingBudgetId(null)}
                              className="px-2 py-1 bg-white border text-slate-500 text-[10px] uppercase font-black rounded-lg transition-all"
                            >
                              Anular
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center justify-center gap-2">
                            <button
                              onClick={() => startEditingBudget(b)}
                              className="p-1.5 hover:bg-slate-100 rounded text-slate-500 hover:text-dunor-blue"
                              title="Editar orçamento"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteBudgetOverride(b.id, b.supplierName)}
                              className="p-1.5 hover:bg-slate-100 rounded text-slate-450 hover:text-red-650"
                              title="Anular Budget / Estornar"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                  {purchaseBudgets.length === 0 && (
                    <tr>
                      <td colSpan={5} className="text-center py-8 text-slate-400 font-semibold uppercase text-[10px]">Não existem orçamentos pré-alocados para compras ativos.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* 4.4. INTERNAL USES EDM OPERATIONS OVERRIDES */}
          <div className="bg-white border rounded-3xl p-5 shadow-sm">
            <div className="border-b pb-2.5 mb-4">
              <span className="text-[9px] font-black bg-[#9333ea] text-white px-2 py-0.5 rounded uppercase font-mono">Internal Uses</span>
              <h4 className="font-extrabold text-[#111827] text-xs uppercase tracking-wider mt-1.5">Custos EDM & Lançamentos Operacionais</h4>
              <p className="text-[10px] text-slate-400 font-bold uppercase mt-0.5">Gerencie os custos de electricidade EDM, alimentação e suprimentos retirados diretamente da tesouraria do POS.</p>
            </div>

            <div className="border border-slate-150 rounded-2xl overflow-hidden bg-white overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAFBFD] uppercase font-black text-[9px] text-slate-400 border-b">
                  <tr>
                    <th className="p-3 pl-4">Custo / Lançamento</th>
                    <th className="p-3">Data / Horário</th>
                    <th className="p-3">Operador</th>
                    <th className="p-3 text-right">Valor Operado</th>
                    <th className="p-3 text-center pr-4">Controle Especial</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-bold text-slate-705">
                  {internalUses.map(u => (
                    <tr key={u.id} className="hover:bg-slate-50/30 transition-colors">
                      <td className="p-3 pl-4">
                        {editingInternalId === u.id ? (
                          <input
                            type="text"
                            value={editingInternalDesc}
                            onChange={(e) => setEditingInternalDesc(e.target.value)}
                            className="px-2 py-1 text-xs border border-slate-300 rounded text-slate-800 font-bold w-full max-w-[200px]"
                          />
                        ) : (
                          <span className="font-bold text-slate-900 block">{u.description}</span>
                        )}
                        <span className="text-[8px] text-slate-400 font-mono font-black mt-0.5 block uppercase">ID: {u.id}</span>
                      </td>
                      <td className="p-3 text-slate-500 font-medium">{new Date(u.date).toLocaleString('pt-MZ')}</td>
                      <td className="p-3 text-slate-800">{u.operator || "Administrador"}</td>
                      <td className="p-3 text-right">
                        {editingInternalId === u.id ? (
                          <input
                            type="number"
                            value={editingInternalVal}
                            onChange={(e) => setEditingInternalVal(Number(e.target.value) || 0)}
                            className="px-2 py-1 text-xs border border-slate-300 rounded text-slate-800 font-bold text-right max-w-[90px]"
                          />
                        ) : (
                          <span className="font-black text-slate-900 font-mono">{(u.value || 0).toLocaleString()} MT</span>
                        )}
                      </td>
                      <td className="p-3 text-center pr-4">
                        {editingInternalId === u.id ? (
                          <div className="flex items-center justify-center gap-1.5 font-sans">
                            <button
                              onClick={() => handleSaveInternalUseOverride(u.id)}
                              className="px-2 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] uppercase font-black rounded-lg transition-all"
                            >
                              Salvar
                            </button>
                            <button
                              onClick={() => setEditingInternalId(null)}
                              className="px-2 py-1 bg-white border text-slate-500 text-[10px] uppercase font-black rounded-lg transition-all"
                            >
                              Anular
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center justify-center gap-2">
                            <button
                              onClick={() => startEditingInternal(u)}
                              className="p-1.5 hover:bg-slate-100 rounded text-slate-500 hover:text-dunor-blue"
                              title="Editar lançamento"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteInternalUseOverride(u.id, u.description || '')}
                              className="p-1.5 hover:bg-slate-100 rounded text-slate-450 hover:text-red-650"
                              title="Anular Custo / Estornar"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                  {internalUses.length === 0 && (
                    <tr>
                      <td colSpan={5} className="text-center py-8 text-slate-400 font-semibold uppercase text-[10px]">Não existem custos operacionais ou lançamentos de EDM declarados.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

        </div>
      )}

    </div>
  );
}
