import React, { useState } from 'react';
import { 
  Users, Search, Download, Trash2, Check, AlertTriangle, 
  TrendingUp, ArrowDownLeft, ShieldCheck, HeartPulse, RefreshCw, Plus, Printer
} from 'lucide-react';
import { Customer, Product, CustomerInstallment, User } from '../types';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { drawCabecalhoDunor, drawFooterDunor, UNIFIED_TABLE_STYLES } from '../helpers/pdfUtils';

interface ModuloClientesProps {
  customers: Customer[];
  products: Product[];
  usuarioLogado: User | null;
  onPayDebt: (
    customer: Customer, 
    amount: number,
    customDescription?: string,
    customReason?: string,
    updatedInstallments?: CustomerInstallment[]
  ) => void;
  onUpdateInstallment: (customerId: string, installments: CustomerInstallment[]) => void;
  onAddCustomer: (customer: Customer) => void;
  onDeleteCustomer: (id: string) => void;
  exportCustomerHistoryPDF: (customer: Customer) => void;
  onSaveProduct: (prod: Product) => void;
}

export function ModuloClientes({
  customers,
  products,
  usuarioLogado,
  onPayDebt,
  onUpdateInstallment,
  onAddCustomer,
  onDeleteCustomer,
  exportCustomerHistoryPDF,
  onSaveProduct
}: ModuloClientesProps) {
  const [searchTermCust, setSearchTermCust] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>(customers[0]?.id || '');
  
  // Installment input states
  const [showAddInstallment, setShowAddInstallment] = useState(false);
  const [instProductName, setInstProductName] = useState('');
  const [instTotalQty, setInstTotalQty] = useState(15);
  const [instPaidQty, setInstPaidQty] = useState(14);
  const [instRemainingValue, setInstRemainingValue] = useState(50);
  const [instTotalCost, setInstTotalCost] = useState(1500);
  const [valPagoToday, setValPagoToday] = useState<{[key: string]: string}>({});
  const [deliveryQtyVal, setDeliveryQtyVal] = useState<{[key: string]: string}>({});

  // New customer modal/form states
  const [showNewCustForm, setShowNewCustForm] = useState(false);
  const [custName, setCustName] = useState('');
  const [custPhone, setCustPhone] = useState('');
  const [custAddress, setCustAddress] = useState('');
  const [custLimit, setCustLimit] = useState(15000);

  // Pay debt modal states
  const [showPayDebtModal, setShowPayDebtModal] = useState(false);
  const [payDebtAmount, setPayDebtAmount] = useState('');

  const activeCust = customers.find(c => c.id === selectedCustomerId) || customers[0];

  const handleCreateCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!custName.trim()) return;

    const newCust: Customer = {
      id: 'cust_' + Math.random().toString(36).substr(2, 9),
      name: custName,
      phone: custPhone,
      address: custAddress,
      creditLimit: custLimit,
      balanceHistory: []
    };

    onAddCustomer(newCust);
    setSelectedCustomerId(newCust.id);

    // Reset Form
    setCustName('');
    setCustPhone('');
    setCustAddress('');
    setCustLimit(15000);
    setShowNewCustForm(false);
    alert(`Cliente "${newCust.name}" cadastrado com sucesso.`);
  };

  const handleAddInstallment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCust || !instProductName.trim()) return;

    const newInst: CustomerInstallment = {
      id: 'inst_' + Math.random().toString(36).substr(2, 9),
      productName: instProductName.toUpperCase(),
      totalQty: instTotalQty,
      paidQty: instPaidQty,
      amountRemainingForNext: instRemainingValue,
      totalCost: instTotalCost
    };

    const currentInstallments = activeCust.installments || [];
    const updated = [...currentInstallments, newInst];
    onUpdateInstallment(activeCust.id, updated);

    // Reset Form
    setInstProductName('');
    setInstTotalQty(15);
    setInstPaidQty(14);
    setInstRemainingValue(50);
    setInstTotalCost(1500);
    setShowAddInstallment(false);
  };

  const handleRemoveInstallment = (instId: string) => {
    if (!activeCust) return;
    
    const confirmAction = () => {
      const currentInstallments = activeCust.installments || [];
      const updated = currentInstallments.filter(i => i.id !== instId);
      onUpdateInstallment(activeCust.id, updated);
    };

    if ((window as any).safeConfirm) {
      (window as any).safeConfirm(
        'Deseja cancelar o acordo de prestação para este produto?',
        confirmAction,
        "Cancelar Acordo de Prestação"
      );
    } else if (confirm('Deseja cancelar o acordo de prestação para este produto?')) {
      confirmAction();
    }
  };

  const handleRegisterPhysicalDelivery = (
    inst: CustomerInstallment, 
    physicalStock: number, 
    pendingToDeliver: number
  ) => {
    const rawVal = deliveryQtyVal[inst.id] || '';
    const D = parseInt(rawVal, 10);
    
    if (isNaN(D) || D <= 0) {
      alert("Por favor, insira uma quantidade de entrega física válida (inteiro maior que zero)!");
      return;
    }
    if (D > physicalStock) {
      alert(`Erro: Quantidade informada (${D} un) é maior que o estoque físico disponível no Silo (${physicalStock} un).`);
      return;
    }
    if (D > pendingToDeliver) {
      alert(`Erro: Quantidade informada (${D} un) é maior do que o cliente precisa retirar para liquidar o acordo (${pendingToDeliver} un).`);
      return;
    }

    const matchedProd = products.find(p => p.name.toUpperCase() === inst.productName.toUpperCase() || p.id === inst.productId);
    if (!matchedProd) {
      alert("Erro: Não foi possível localizar o produto de estoque correspondente para dar baixa física!");
      return;
    }

    const confirmAction = () => {
      // 1. Update the product's physical stock
      const updatedProd = { 
        ...matchedProd, 
        stock: Math.max(0, matchedProd.stock - D) 
      };
      onSaveProduct(updatedProd);

      // 2. Update the installment's delivered quantity
      const currentDelivered = inst.deliveredQty !== undefined ? inst.deliveredQty : inst.paidQty;
      const currentHistory = inst.deliveryHistory || [];
      const newDeliveryLog = {
        date: new Date().toISOString(),
        qty: D,
        operator: usuarioLogado?.name || 'Operador Dunor'
      };

      const updatedInstallments = (activeCust.installments || []).map(i => {
        if (i.id === inst.id) {
          return {
            ...i,
            deliveredQty: currentDelivered + D,
            deliveryHistory: [...currentHistory, newDeliveryLog]
          };
        }
        return i;
      });

      onUpdateInstallment(activeCust.id, updatedInstallments);

      // 3. Clear the input
      setDeliveryQtyVal(prev => {
        const copy = { ...prev };
        delete copy[inst.id];
        return copy;
      });

      alert(`Sucesso! Foram entregues ${D} un de ${inst.productName} ao cliente. O estoque do silo foi reduzido e as fichas atualizadas.`);
    };

    if ((window as any).safeConfirm) {
      (window as any).safeConfirm(
        `Registrar entrega física e retirada manual de ${D} un de ${inst.productName}? Esta ação dará baixa automática no estoque do Silo (Estoque atual: ${physicalStock} un).`,
        confirmAction,
        "Confirmar Entrega Física"
      );
    } else if (confirm(`Registrar entrega física e retirada manual de ${D} un de ${inst.productName}? Esta ação dará baixa automática no estoque do Silo (Estoque atual: ${physicalStock} un).`)) {
      confirmAction();
    }
  };

  const downloadInstallmentPDF = (customer: Customer, inst: CustomerInstallment) => {
    const doc = new jsPDF() as any;
    const unitCost = inst.totalCost / inst.totalQty;
    const totalPaidHistory = (inst.paymentsHistory || []).reduce((acc, p) => acc + p.amountPaid, 0);
    const totalPaidSoFar = inst.paymentsHistory && inst.paymentsHistory.length > 0 
      ? totalPaidHistory 
      : (inst.paidQty * unitCost + (unitCost - inst.amountRemainingForNext));
    const totalRemaining = inst.totalCost - totalPaidSoFar;
    const pendingToDeliver = inst.totalQty - inst.paidQty;

    let currentY = 74;
    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(30, 64, 175);
    doc.text(`FICHA DE ACORDO DE PRESTAÇÃO`, 14, currentY);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(50, 50, 50);
    doc.text(`Cliente Associado: ${customer.name.toUpperCase()}`, 14, currentY + 6);
    doc.text(`Contacto: ${customer.phone || 'Sem contacto registrado'}`, 14, currentY + 11);
    doc.text(`Morada: ${customer.address || 'Sem morada informada'}`, 110, currentY + 6);
    doc.text(`Ficha do Produto: ${inst.productName.toUpperCase()}`, 110, currentY + 11);

    // Sub-block detail
    doc.setFont("helvetica", "bold");
    doc.setTextColor(211, 47, 47);
    doc.text(`DADOS COMERCIAIS DO ACORDO`, 14, currentY + 18);
    
    // Box coordinates
    doc.setFillColor(248, 250, 252);
    doc.rect(14, currentY + 21, 182, 28, 'F');
    doc.setDrawColor(226, 232, 240);
    doc.rect(14, currentY + 21, 182, 28, 'D');

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    doc.text(`Quantidade Adquirida: ${inst.totalQty} unidades`, 18, currentY + 27);
    doc.text(`Custo Total do Acordo: ${inst.totalCost.toLocaleString()} MT`, 18, currentY + 33);
    doc.text(`Custo Unitário Equiv: ${(inst.totalCost / inst.totalQty).toLocaleString()} MT`, 18, currentY + 39);

    doc.text(`Unidades Pagas/Retiradas: ${inst.paidQty} un`, 110, currentY + 27);
    doc.text(`Total Pago até Hoje: ${totalPaidSoFar.toLocaleString()} MT`, 110, currentY + 33);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(220, 38, 38);
    doc.text(`VALOR RESTANTE A PAGAR: ${totalRemaining.toLocaleString()} MT`, 110, currentY + 39);

    // History of amortizations table
    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(30, 64, 175);
    doc.text(`REGISTRO DE AMORTIZAÇÕES DILUÍDAS (PAGAMENTOS DO DIA)`, 14, currentY + 56);

    const historyRows = (inst.paymentsHistory || []).map((p, idx) => [
      idx + 1,
      new Date(p.date).toLocaleString('pt-MZ', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
      `AMORTIZAÇÃO PRESTAÇÃO`,
      `OPERADOR: ${p.operator.toUpperCase()}`,
      `${p.amountPaid.toLocaleString()} MT`
    ]);

    // If empty, add a default line representing the seeded/accumulated starting items
    if (historyRows.length === 0 && totalPaidSoFar > 0) {
      historyRows.push([
        1,
        '-',
        `PAGAMENTO REGISTRADO NA ABERTURA`,
        `SISTEMA`,
        `${totalPaidSoFar.toLocaleString()} MT`
      ]);
    }

    autoTable(doc, {
      startY: currentY + 59,
      head: [['#', 'DATA E HORA', 'TIPO OPERAÇÃO', 'RESPONSÁVEL', 'VALOR RECEBIDO']],
      body: historyRows,
      ...UNIFIED_TABLE_STYLES,
    });

    // Cabecalho & Rodape styling loops
    const totalPagesCount = doc.internal.getNumberOfPages();
    for (let i = 1; i <= totalPagesCount; i++) {
      doc.setPage(i);
      drawCabecalhoDunor(doc, `Histórico de Prestações: ${inst.productName}`);
    }

    drawFooterDunor(doc);
    doc.save(`Historico_Acordo_${inst.productName.replace(/\s+/g, '_')}_${customer.name.replace(/\s+/g, '_')}.pdf`);
  };

  const activeDebt = activeCust 
    ? (activeCust.balanceHistory || []).reduce((acc, curr) => acc + (curr.type === 'CREDITO' ? curr.amount : -curr.amount), 0)
    : 0;

  const remainingLimit = activeCust ? activeCust.creditLimit - activeDebt : 0;

  // Render List of customers matching filter
  const filteredCustomers = customers.filter(c => 
    c.name.toLowerCase().includes(searchTermCust.toLowerCase()) ||
    (c.phone && c.phone.toLowerCase().includes(searchTermCust.toLowerCase()))
  );

  return (
    <div id="modulo-clientes-root" className="flex-grow flex flex-col gap-6 animate-in fade-in duration-200">
      
      {/* Top Action Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center bg-slate-50 p-5 rounded-2xl border border-slate-200 gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-1.5 bg-[#FAFBFD] text-dunor-blue rounded-lg border border-slate-200">
              <Users className="w-5 h-5 text-dunor-blue" />
            </span>
            <h3 className="font-extrabold text-slate-800 text-sm md:text-base leading-none">Controle de Dívidas & Carteira de Prestações</h3>
          </div>
          <p className="text-[10px] text-slate-400 font-semibold mt-1.5">Monitore saldo devedor fiado, amortizações e o progresso de itens adquiridos em prestações.</p>
        </div>
        <button
          onClick={() => setShowNewCustForm(true)}
          className="bg-dunor-red hover:bg-dunor-red-hover text-white text-[11px] font-black tracking-wider uppercase px-4 py-2.5 rounded-xl shadow transition-all scale-100 hover:scale-[1.02] active:scale-95"
        >
          Novo Cliente
        </button>
      </div>

      {/* Form New Customer - Inside Panel */}
      {showNewCustForm && (
        <form onSubmit={handleCreateCustomer} className="bg-white border-2 border-slate-150 p-5 rounded-2xl flex flex-col gap-4 animate-in slide-in-from-top-3 max-w-lg">
          <h4 className="text-xs font-black text-slate-800 uppercase tracking-widest border-b pb-2">Cadastrar Novo Cliente</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider block mb-1">Nome Completo</label>
              <input 
                type="text" 
                required 
                value={custName}
                onChange={(e) => setCustName(e.target.value)}
                placeholder="Ex: Alberto Carlos Mucopo"
                className="w-full text-xs font-bold p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800"
              />
            </div>
            <div>
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider block mb-1">Telefone / M-Pesa</label>
              <input 
                type="text" 
                value={custPhone}
                onChange={(e) => setCustPhone(e.target.value)}
                placeholder="Ex: +258 84 000 0000"
                className="w-full text-xs font-bold p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider block mb-1">Morada / Endereço (Ribáuè)</label>
              <input 
                type="text" 
                value={custAddress}
                onChange={(e) => setCustAddress(e.target.value)}
                placeholder="Ex: Bairro Eduardo Mondlane, Ribáuè Sede"
                className="w-full text-xs font-bold p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800"
              />
            </div>
            <div>
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider block mb-1">Limite Máximo de Fiado (MT)</label>
              <input 
                type="number" 
                value={custLimit}
                onChange={(e) => setCustLimit(Number(e.target.value))}
                placeholder="Ex: 15000"
                className="w-full text-xs font-bold p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 mt-2">
            <button 
              type="button" 
              onClick={() => setShowNewCustForm(false)}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl text-xs font-bold"
            >
              Cancelar
            </button>
            <button 
              type="submit" 
              className="px-5 py-2 bg-dunor-blue hover:bg-dunor-blue-dark text-white rounded-xl text-xs font-black uppercase tracking-wider"
            >
              Salvar Cliente
            </button>
          </div>
        </form>
      )}

      {/* Core Side-by-Side Customer Module */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* COLUMN LEFT: Customers List (5 Cols) */}
        <div className="lg:col-span-5 flex flex-col gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
            <input 
              type="text" 
              placeholder="Pesquisar cliente pelo nome..."
              value={searchTermCust}
              onChange={(e) => setSearchTermCust(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-dunor-blue/40 font-semibold bg-white text-slate-850 shadow-sm"
            />
          </div>
          
          <div className="border border-slate-200 rounded-2xl overflow-y-auto max-h-[500px] bg-white divide-y divide-slate-100 shadow-sm">
            {filteredCustomers.length > 0 ? (
              filteredCustomers.map(c => {
                const totalDebt = (c.balanceHistory || []).reduce((acc, curr) => acc + (curr.type === 'CREDITO' ? curr.amount : -curr.amount), 0);
                const hasActiveInstallments = c.installments && c.installments.length > 0;
                const isSelected = selectedCustomerId === c.id;

                return (
                  <div 
                    key={c.id} 
                    onClick={() => setSelectedCustomerId(c.id)}
                    className={`p-4 flex items-center justify-between hover:bg-slate-50/50 transition-all cursor-pointer ${
                      isSelected ? 'bg-dunor-blue/5 border-l-4 border-dunor-blue' : ''
                    }`}
                  >
                    <div className="min-w-0 pr-2">
                      <h4 className="text-xs font-black text-slate-800 truncate">{c.name}</h4>
                      <p className="text-[10px] text-slate-450 font-bold mt-0.5">{c.phone || 'Sem contacto'} • {c.address || 'Sem morada'}</p>
                      
                      {/* Badges */}
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {totalDebt > 0 && (
                          <span className="text-[9px] font-black bg-red-50 text-red-700 px-2 py-0.5 rounded-md border border-red-100">
                            FIADO: {totalDebt.toLocaleString()} MT
                          </span>
                        )}
                        {hasActiveInstallments && (
                          <span className="text-[9px] font-black bg-emerald-50 text-emerald-800 px-2 py-0.5 rounded-md border border-emerald-100">
                            📦 PRESTAÇÃO ATIVA ({c.installments?.length})
                          </span>
                        )}
                      </div>
                    </div>
                    
                    <div className="text-right shrink-0 flex flex-col items-end">
                      <span className="text-[9.5px] font-black text-slate-400 block uppercase">DÍVIDA</span>
                      <span className={`text-xs font-black mb-1.5 ${totalDebt > 0 ? 'text-dunor-red' : 'text-slate-500'}`}>
                        {totalDebt.toLocaleString()} MT
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteCustomer(c.id);
                        }}
                        className="p-1 px-1.5 bg-slate-50 hover:bg-red-50 border border-slate-200 hover:border-red-200 text-slate-400 hover:text-red-600 rounded-lg transition-all flex items-center gap-1 text-[8.5px] font-extrabold uppercase shrink-0"
                        title="Excluir Cliente"
                      >
                        <Trash2 className="w-3 h-3" />
                        Remover
                      </button>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="text-center py-12 text-slate-400 font-bold">Nenhum cliente cadastrado.</div>
            )}
          </div>
        </div>

        {/* COLUMN RIGHT: Detailed Cust Dossier & Agreement (7 Cols) */}
        <div className="lg:col-span-7">
          {activeCust ? (
            <div className="flex flex-col gap-6 animate-in fade-in duration-150">
              
              {/* Selected Customer Dossier Header info card */}
              <div className="bg-white border border-slate-200 rounded-3xl p-5 shadow-sm flex flex-col gap-4">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-slate-100 pb-3">
                  <div>
                    <span className="text-[9px] font-black text-dunor-blue bg-dunor-blue/10 px-2 py-0.5 rounded uppercase tracking-wider">MARCAÇÃO DO DOSSIÊ</span>
                    <h3 className="font-extrabold text-slate-800 text-sm md:text-base mt-1.5">{activeCust.name}</h3>
                    <p className="text-[10px] text-slate-400 font-semibold mt-0.5">{activeCust.address || 'Sem morada'} • Contacto: {activeCust.phone || 'N/A'}</p>
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => exportCustomerHistoryPDF(activeCust)}
                      className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-black text-[10px] uppercase tracking-wider px-3.5 py-2 rounded-xl border border-slate-200 flex items-center gap-1.5 shadow-sm"
                      title="Baixar Extrato Completo em PDF"
                    >
                      <Download className="w-3.5 h-3.5" /> Extrato PDF
                    </button>
                  </div>
                </div>

                {/* Stat Grid rows */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-3.5 bg-slate-50/50 border border-slate-200 rounded-2xl">
                    <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block font-sans">Dívida Comercial em Aberto</span>
                    <span className={`text-base font-black tracking-tight block mt-1 ${activeDebt > 0 ? 'text-dunor-red' : 'text-slate-500'}`}>
                      {activeDebt.toLocaleString()} MT
                    </span>
                    {activeDebt > 0 && (
                      <button
                        onClick={() => {
                          setPayDebtAmount('');
                          setShowPayDebtModal(true);
                        }}
                        className="text-[10px] font-black text-emerald-800 hover:text-emerald-950 bg-emerald-50 hover:bg-emerald-100 px-2.5 py-1.5 rounded-lg border border-emerald-100 mt-2.5 transition-colors block text-center shadow-xs cursor-pointer"
                      >
                        Amortizar Dívida Fiado
                      </button>
                    )}
                  </div>

                  <div className="p-3.5 bg-slate-50/50 border border-slate-200 rounded-2xl">
                    <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block font-sans">Limite de Crédito Disponível</span>
                    <span className="text-base font-black tracking-tight text-slate-700 block mt-1">
                      {remainingLimit.toLocaleString()} MT
                    </span>
                    <span className="text-[10px] font-semibold text-slate-450 mt-2 block leading-none">
                      Limite Máximo Autorizado: {activeCust.creditLimit.toLocaleString()} MT
                    </span>
                  </div>
                </div>
              </div>

              {/* SECTION: ACORDO DE PRODUTOS EM PRESTAÇÃO */}
              <div className="bg-gradient-to-br from-[#FAFBFD] to-white border border-slate-250 rounded-3xl p-5 shadow-sm flex flex-col gap-4">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
                  <div>
                    <h4 className="font-extrabold text-[#15803d] text-xs uppercase tracking-wider">🛍️ Módulo de Vendas em Prestação / Entregas</h4>
                    <p className="text-[9.5px] text-slate-400 font-semibold mt-0.5">Acompanhe e configure produtos em parcelas (ex. 15 chapas adquiridas, 14 pagas).</p>
                  </div>
                  <button
                    onClick={() => setShowAddInstallment(!showAddInstallment)}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-black tracking-wider uppercase px-3 py-1.5 rounded-xl transition-all shadow flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" /> Adicionar Acordo
                  </button>
                </div>

                {/* Form to setup new installment */}
                {showAddInstallment && (
                  <form onSubmit={handleAddInstallment} className="p-4 bg-white border border-slate-300 rounded-2xl flex flex-col gap-3.5 animate-in slide-in-from-top-2">
                    <h5 className="text-[11px] font-black text-slate-800 uppercase tracking-wider">Novo Acordo de Venda em Prestação</h5>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider block mb-1">Nome do Produto</label>
                        <input 
                          type="text" 
                          list="pos-products"
                          required 
                          value={instProductName}
                          onChange={(e) => setInstProductName(e.target.value)}
                          placeholder="Ex: CHAPA DE ZINCO 3M"
                          className="w-full text-xs font-bold p-2 bg-slate-50 border border-slate-250 rounded-lg"
                        />
                        <datalist id="pos-products">
                          {products.map(p => <option key={p.id} value={p.name} />)}
                        </datalist>
                      </div>
                      <div>
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider block mb-1">Custo Total Acordado (MT)</label>
                        <input 
                          type="number" 
                          required 
                          value={instTotalCost}
                          onChange={(e) => setInstTotalCost(Number(e.target.value))}
                          placeholder="Ex: 5000"
                          className="w-full text-xs font-bold p-2 bg-slate-50 border border-slate-250 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider block mb-1">Quantidade Total (Meta)</label>
                        <input 
                          type="number" 
                          required 
                          value={instTotalQty}
                          onChange={(e) => setInstTotalQty(Number(e.target.value))}
                          placeholder="Ex: 15"
                          className="w-full text-xs font-bold p-2 bg-slate-50 border border-slate-250 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider block mb-1">Quantidade Já Paga/Entregue</label>
                        <input 
                          type="number" 
                          required 
                          value={instPaidQty}
                          onChange={(e) => setInstPaidQty(Number(e.target.value))}
                          placeholder="Ex: 14"
                          className="w-full text-xs font-bold p-2 bg-slate-50 border border-slate-250 rounded-lg"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider block mb-1">Faltando MT para completar próxima unidade</label>
                        <input 
                          type="number" 
                          required 
                          value={instRemainingValue}
                          onChange={(e) => setInstRemainingValue(Number(e.target.value))}
                          placeholder="Ex: 50"
                          className="w-full text-xs font-bold p-2 bg-slate-50 border border-slate-250 rounded-lg"
                        />
                      </div>
                    </div>
                    <div className="flex justify-end gap-2 mt-1">
                      <button 
                        type="button" 
                        onClick={() => setShowAddInstallment(false)}
                        className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl text-[10px] font-bold"
                      >
                        Cancelar
                      </button>
                      <button 
                        type="submit" 
                        className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[10px] font-bold uppercase"
                      >
                        Vincular Acordo
                      </button>
                    </div>
                  </form>
                )}

                {/* List of Agreement Items */}
                <div className="flex flex-col gap-4">
                  {activeCust.installments && activeCust.installments.map((inst, index) => {
                    const matchedProd = products.find(p => p.name.toUpperCase() === inst.productName.toUpperCase() || p.id === inst.productId);
                    const physicalStock = matchedProd ? matchedProd.stock : 0;
                    const deliveredQty = inst.deliveredQty !== undefined ? inst.deliveredQty : inst.paidQty;
                    const pendingToDeliver = inst.totalQty - deliveredQty;
                    const percentPaid = Math.round((inst.paidQty / inst.totalQty) * 100);
                    const percentDelivered = Math.round((deliveredQty / inst.totalQty) * 100);

                    // Dynamic financial calculations
                    const unitCost = inst.totalQty > 0 ? inst.totalCost / inst.totalQty : 0;
                    const totalPaidHistory = (inst.paymentsHistory || []).reduce((acc, p) => acc + p.amountPaid, 0);
                    const totalPaidSoFar = inst.paymentsHistory && inst.paymentsHistory.length > 0 
                      ? totalPaidHistory 
                      : (inst.paidQty * unitCost + Math.max(0, unitCost - inst.amountRemainingForNext));
                    const totalRemainingForAgreement = Math.max(0, inst.totalCost - totalPaidSoFar);

                    // Handler for registering the actual paid value
                    const currentTypedValue = valPagoToday[inst.id] || '';
                    const numTypedVal = Number(currentTypedValue) || 0;

                    // Real-time calculation pre-evaluation
                    let tempRemaining = numTypedVal;
                    let tempPaidQty = inst.paidQty;
                    let tempAmountForNext = inst.amountRemainingForNext;
                    while (tempRemaining > 0 && tempPaidQty < inst.totalQty) {
                      if (tempRemaining >= tempAmountForNext) {
                        tempRemaining -= tempAmountForNext;
                        tempPaidQty += 1;
                        tempAmountForNext = unitCost;
                      } else {
                        tempAmountForNext -= tempRemaining;
                        tempRemaining = 0;
                      }
                    }
                    if (tempPaidQty >= inst.totalQty) {
                      tempAmountForNext = 0;
                    }
                    const extraItemsCompleted = tempPaidQty - inst.paidQty;

                    const handleRegisterAmortization = () => {
                      if (numTypedVal <= 0) {
                        alert("Por favor, introduza um valor pago válido maior que zero.");
                        return;
                      }
                      if (numTypedVal > totalRemainingForAgreement) {
                        alert(`O valor pago inserido (${numTypedVal.toLocaleString()} MT) excede o saldo restante para quitação completa deste acordo (${totalRemainingForAgreement.toLocaleString()} MT).`);
                        return;
                      }

                      const confirmAction = () => {
                        // 1. Calculate the new state after paying numTypedVal
                        const updatedInstallments = (activeCust.installments || []).map(i => {
                          if (i.id === inst.id) {
                            const unitValue = i.totalQty > 0 ? i.totalCost / i.totalQty : 0;
                            let remainingPayment = numTypedVal;
                            let newPaidQty = i.paidQty;
                            let newAmountRemaining = i.amountRemainingForNext;

                            const currentHist = i.paymentsHistory || [];
                            const newPaymentLog = {
                              date: new Date().toISOString(),
                              amountPaid: numTypedVal,
                              description: `Amortização de prestação registrada hoje: ${numTypedVal.toLocaleString()} MT`,
                              operator: usuarioLogado?.name || 'Operador Dunor'
                            };

                            while (remainingPayment > 0 && newPaidQty < i.totalQty) {
                              if (remainingPayment >= newAmountRemaining) {
                                remainingPayment -= newAmountRemaining;
                                newPaidQty += 1;
                                newAmountRemaining = unitValue;
                              } else {
                                newAmountRemaining -= remainingPayment;
                                remainingPayment = 0;
                              }
                            }

                            if (newPaidQty >= i.totalQty) {
                              newAmountRemaining = 0;
                            }

                            return {
                              ...i,
                              paidQty: newPaidQty,
                              amountRemainingForNext: newAmountRemaining,
                              paymentsHistory: [...currentHist, newPaymentLog]
                            };
                          }
                          return i;
                        });

                        // 2. Report through unified accounting integration
                        const customDescription = `AMORTIZAÇÃO PRESTAÇÃO: ${inst.productName} (Registrado: ${numTypedVal.toLocaleString()} MT)`;
                        const customReason = `Recebimento de Prestação - Produto: ${inst.productName} - Cliente: ${activeCust.name}`;
                        
                        onPayDebt(activeCust, numTypedVal, customDescription, customReason, updatedInstallments);

                        // Clear inputs
                        setValPagoToday(prev => {
                          const copy = { ...prev };
                          delete copy[inst.id];
                          return copy;
                        });
                      };

                      if ((window as any).safeConfirm) {
                        (window as any).safeConfirm(
                          `Registrar recebimento de ${numTypedVal.toLocaleString()} MT para o acordo de ${inst.productName}?`,
                          confirmAction,
                          "Confirmar Amortização Diária"
                        );
                      } else if (confirm(`Registrar recebimento de ${numTypedVal.toLocaleString()} MT para o acordo de ${inst.productName}?`)) {
                        confirmAction();
                      }
                    };

                    return (
                      <div key={inst.id || index} className="p-5 bg-white border-2 border-slate-100 rounded-3xl hover:border-slate-200 transition-colors flex flex-col gap-4 shadow-sm">
                        <div className="flex justify-between items-start gap-2">
                          <div>
                            <span className="text-[8px] font-black text-[#15803d] bg-green-50 border border-green-200 px-2 py-0.5 rounded-md uppercase tracking-wider block w-max">
                              Rastreio do Produto / Acordo Ativo
                            </span>
                            <h5 className="font-extrabold text-slate-800 text-xs tracking-tight uppercase mt-1">
                              {inst.productName}
                            </h5>
                          </div>
                          
                          <div className="flex items-center gap-1.5">
                            <span className={`text-[9px] font-black px-2 py-0.5 rounded-md uppercase tracking-wider border ${
                              pendingToDeliver === 0 ? 'bg-emerald-100 text-emerald-800 border-emerald-200' : 'bg-amber-100 text-amber-800 border-amber-200'
                            }`}>
                              {pendingToDeliver === 0 ? 'LIQUIDADO' : 'CUMPRINDO ACORDO'}
                            </span>
                            <button
                              onClick={() => handleRemoveInstallment(inst.id)}
                              className="p-1 hover:bg-red-50 text-slate-400 hover:text-red-650 rounded-lg"
                              title="Remover acordo"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Rastreio colunas explicitas por produto */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-slate-50 p-2.5 rounded-2xl border border-slate-200/50 text-[10.5px]">
                          <div className="text-center p-1.5 bg-white rounded-xl border border-slate-100">
                            <span className="text-[8px] uppercase font-bold text-slate-400 block mb-0.5">Total Comprado</span>
                            <span className="font-black text-slate-800">{inst.totalQty} un</span>
                          </div>
                          <div className="text-center p-1.5 bg-white rounded-xl border border-slate-100">
                            <span className="text-[8px] uppercase font-bold text-slate-400 block mb-0.5">Pago / Liberado</span>
                            <span className="font-black text-[#15803d]">{inst.paidQty} un</span>
                          </div>
                          <div className="text-center p-1.5 bg-white rounded-xl border border-slate-100">
                            <span className="text-[8px] uppercase font-bold text-slate-400 block mb-0.5">Retirado / Entregue</span>
                            <span className="font-black text-blue-700">{deliveredQty} un</span>
                          </div>
                          <div className="text-center p-1.5 bg-white rounded-xl border border-slate-100">
                            <span className="text-[8px] uppercase font-bold text-slate-400 block mb-0.5">Falta Entregar</span>
                            <span className="font-black text-dunor-red">{pendingToDeliver} un</span>
                          </div>
                        </div>

                        {/* Visual Progress slide */}
                        <div className="w-full flex flex-col gap-2">
                          <div>
                            <div className="flex justify-between items-center text-[10px] font-extrabold text-slate-400 mb-1">
                              <span>Progresso Financeiro: {percentPaid}% Pago</span>
                              <span>{inst.totalQty - inst.paidQty} un por pagar</span>
                            </div>
                            <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                              <div 
                                className="bg-[#16a34a] h-1.5 rounded-full transition-all duration-300"
                                style={{ width: `${percentPaid}%` }}
                              ></div>
                            </div>
                          </div>
                          
                          <div>
                            <div className="flex justify-between items-center text-[10px] font-extrabold text-slate-400 mb-1">
                              <span>Progresso de Entrega Física: {percentDelivered}% Retirado</span>
                              <span>{pendingToDeliver} un restante(s)</span>
                            </div>
                            <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                              <div 
                                className="bg-[#2563eb] h-1.5 rounded-full transition-all duration-300"
                                style={{ width: `${percentDelivered}%` }}
                              ></div>
                            </div>
                          </div>
                        </div>

                        {/* Detailed Account Balance - "Quanto falta por completar" */}
                        <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 flex flex-col gap-2.5 text-[11px]">
                          <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block">📊 DETALHES FINANCEIROS DO ACORDO</span>
                          
                          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                            <div className="bg-white p-2 rounded-lg border border-slate-150">
                              <span className="text-[8px] text-slate-400 uppercase font-bold block">VALOR DO ACORDO</span>
                              <span className="font-black text-slate-800 text-xs">{inst.totalCost.toLocaleString()} MT</span>
                            </div>
                            <div className="bg-white p-2 rounded-lg border border-slate-150">
                              <span className="text-[8px] text-slate-400 uppercase font-bold block">PAGO ATÉ HOJE</span>
                              <span className="font-black text-emerald-700 text-xs">{totalPaidSoFar.toLocaleString()} MT</span>
                            </div>
                            <div className="bg-white p-2 rounded-lg border border-slate-150">
                              <span className="text-[8px] text-slate-400 uppercase font-bold block">VALOR POR UNIDADE</span>
                              <span className="font-black text-slate-800 text-xs">{unitCost.toLocaleString()} MT</span>
                            </div>
                            <div className="bg-white p-2 rounded-lg border border-rose-100 bg-rose-50/50">
                              <span className="text-[8px] text-rose-500 uppercase font-black block">FALTA COMPLETAR</span>
                              <span className="font-black text-rose-700 text-xs">{totalRemainingForAgreement.toLocaleString()} MT</span>
                            </div>
                          </div>

                          <div className="pt-2 border-t border-slate-205/60 mt-0.5 text-slate-600 leading-relaxed font-semibold">
                            Progresso: Falta pagar <strong className="text-dunor-red font-semibold">{inst.amountRemainingForNext} MT</strong> para completar e liberar a unidade de número <strong className="font-bold">#{inst.paidQty + 1}</strong>.
                          </div>
                        </div>

                        {/* Inventory cross audit / Alerta de estoque por cliente e Controle de Entrega */}
                        <div className="p-3.5 bg-slate-50/70 rounded-2xl border border-slate-150 flex flex-col gap-3 text-[11px] font-semibold text-slate-600 font-sans">
                          <div className="flex flex-col gap-1">
                            <div className="flex justify-between items-center">
                              <span>Estoque Disponível no Silo / Balcão:</span>
                              <span className="text-slate-800 font-extrabold">{physicalStock} un</span>
                            </div>
                            <div className="flex justify-between items-center text-slate-500">
                              <span>Quantidade que o cliente ainda deve retirar:</span>
                              <span className="text-slate-800 font-extrabold">{pendingToDeliver} un</span>
                            </div>
                            {deliveredQty < inst.paidQty && (
                              <div className="flex justify-between items-center text-[#d97706]">
                                <span>Quantidade paga mas não retirada física:</span>
                                <span className="font-extrabold bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded text-[#b45309]">{inst.paidQty - deliveredQty} un</span>
                              </div>
                            )}
                          </div>
                          
                          {physicalStock < pendingToDeliver && pendingToDeliver > 0 && (
                            <div className="flex items-center gap-2 text-rose-800 font-bold text-[10px] bg-rose-55 border border-rose-100 p-2 text-center rounded-xl animate-pulse uppercase tracking-wider">
                              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                              <span>⚠️ ESTOQUE FÍSICO INSUFICIENTE NO SILO PARA COBRIR A RETIRADA PENDENTE!</span>
                            </div>
                          )}

                          {/* MANUAL PHYSICAL DELIVERY SECTION FOR CURRENT ITEM */}
                          {pendingToDeliver > 0 && (
                            <div className="border-t border-slate-200/60 pt-3 mt-1 flex flex-col gap-2">
                              <span className="text-[9px] font-black text-slate-500 uppercase tracking-wider flex items-center gap-1">
                                <RefreshCw className="w-3.5 h-3.5 text-blue-600 shrink-0 animate-spin-slow" />
                                Registrar Saída Física de Material
                              </span>
                              
                              <div className="flex flex-col sm:flex-row gap-2">
                                <div className="relative flex-grow max-w-[140px]">
                                  <input 
                                    type="number"
                                    min="1"
                                    max={Math.min(physicalStock, pendingToDeliver)}
                                    value={deliveryQtyVal[inst.id] || ''}
                                    onChange={(e) => setDeliveryQtyVal(prev => ({ ...prev, [inst.id]: e.target.value }))}
                                    placeholder="Quant. un"
                                    className="w-full text-xs font-black p-2 pr-8 bg-white border border-slate-250 rounded-xl"
                                  />
                                  <span className="absolute right-2.5 top-2.5 text-[9px] font-bold text-slate-400">un</span>
                                </div>
                                
                                <button
                                  type="button"
                                  onClick={() => handleRegisterPhysicalDelivery(inst, physicalStock, pendingToDeliver)}
                                  className="flex-grow bg-blue-600 hover:bg-blue-700 text-white font-black text-[10.5px] uppercase px-4 py-2.5 rounded-xl transition-all shadow-sm flex items-center justify-center gap-1 cursor-pointer"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  Confirmar Entrega
                                </button>
                              </div>

                              {/* REAL TIME FEEDBACK: "e mostre que ficou" */}
                              {Number(deliveryQtyVal[inst.id]) > 0 && (
                                <div className="text-[10px] bg-blue-50/75 border border-blue-150 p-2.5 rounded-xl font-bold text-blue-800 flex flex-col gap-1 mt-1">
                                  <span className="text-[9px] uppercase tracking-wider text-blue-900 block mb-0.5">Previsão das Fichas após Entrega:</span>
                                  <div className="flex flex-col gap-1 text-slate-600 font-semibold text-[9.5px]">
                                    <div className="flex justify-between">
                                      <span>Estoque físico restante no Silo:</span>
                                      <strong className="text-slate-800">{Math.max(0, physicalStock - Number(deliveryQtyVal[inst.id]))} un</strong>
                                    </div>
                                    <div className="flex justify-between">
                                      <span>Quantidade pendente ao cliente:</span>
                                      <strong className="text-slate-800">{Math.max(0, pendingToDeliver - Number(deliveryQtyVal[inst.id]))} un</strong>
                                    </div>
                                    <div className="flex justify-between text-blue-900">
                                      <span>Pago pendente de retirar:</span>
                                      <strong className="text-blue-900">{Math.max(0, inst.paidQty - (deliveredQty + Number(deliveryQtyVal[inst.id])))} un</strong>
                                    </div>
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Custom daily operator paid block */}
                        {pendingToDeliver > 0 && (
                          <div className="bg-slate-50 border border-slate-200 p-4 rounded-2xl flex flex-col gap-3">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                              <label className="text-[10.5px] font-black text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                                <ArrowDownLeft className="w-4 h-4 text-emerald-600 shrink-0" />
                                Valor que o cliente pagou hoje (MT):
                              </label>
                              <span className="text-[9px] font-bold text-slate-400 bg-white border px-2 py-0.5 rounded-md">
                                Sugestão: {inst.amountRemainingForNext} MT
                              </span>
                            </div>

                            <div className="flex gap-2">
                              <input 
                                type="number"
                                min="1"
                                max={totalRemainingForAgreement}
                                value={currentTypedValue}
                                onChange={(e) => setValPagoToday(prev => ({ ...prev, [inst.id]: e.target.value }))}
                                placeholder={`Ex: ${inst.amountRemainingForNext}`}
                                className="flex-grow text-xs font-black p-2.5 bg-white border border-slate-250 rounded-xl max-w-[200px]"
                              />
                              <button
                                type="button"
                                onClick={handleRegisterAmortization}
                                className="flex-grow bg-emerald-600 hover:bg-emerald-700 text-white font-black text-[10px] uppercase px-4 py-2.5 rounded-xl transition-all shadow-sm flex items-center justify-center gap-1 cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                                Registrar Amortização
                              </button>
                            </div>

                            {numTypedVal > 0 && (
                              <div className="text-[10.5px] text-emerald-800 bg-emerald-50 border border-emerald-100 p-2.5 rounded-xl font-semibold leading-snug">
                                {extraItemsCompleted > 0 ? (
                                  <span>
                                    💡 Com este valor de <strong>{numTypedVal.toLocaleString()} MT</strong>, o cliente liquidará <strong>+{extraItemsCompleted}</strong> unidade(s) de {inst.productName} e restará <strong>{tempAmountForNext.toLocaleString()} MT</strong> pendente para a unidade de número #{tempPaidQty + 1}.
                                  </span>
                                ) : (
                                  <span>
                                    💡 Com este valor de <strong>{numTypedVal.toLocaleString()} MT</strong> (amortização parcial), o saldo restante para a unidade #{inst.paidQty + 1} cairá para <strong>{tempAmountForNext.toLocaleString()} MT</strong>.
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        )}

                        {/* Isolated specific history receipt statement downloader */}
                        <div className="pt-2 border-t border-slate-100 flex justify-end">
                          <button
                            type="button"
                            onClick={() => downloadInstallmentPDF(activeCust, inst)}
                            className="bg-slate-900 hover:bg-slate-800 text-white text-[9.5px] font-black uppercase px-4 py-2.5 rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-sm shadow-slate-900/10"
                            title="Baixar histórico específico apenas deste produto"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            Histórico do Acordo (PDF)
                          </button>
                        </div>
                      </div>
                    );
                  })}
                  {(!activeCust.installments || activeCust.installments.length === 0) && (
                    <div className="text-center py-8 text-slate-400 font-semibold text-xs border border-dashed rounded-2xl bg-white">
                      Nenhum acordo ativo de prestação vinculado a este cliente.
                    </div>
                  )}
                </div>
              </div>

              {/* SECTION: HISTÓRICO DE DÍVIDAS / CONTA CORRENTE */}
              <div className="bg-white border border-slate-200 rounded-3xl p-5 shadow-sm flex flex-col gap-4">
                <h4 className="font-extrabold text-slate-800 text-xs uppercase tracking-wider pb-2 border-b">Ficha de Movimentações (Conta Corrente)</h4>
                <div className="flex flex-col gap-2.5 overflow-y-auto max-h-[250px] pr-1.5">
                  {activeCust.balanceHistory && activeCust.balanceHistory.map((hist, index) => (
                    <div key={index} className="flex justify-between items-center p-3 bg-slate-50 border border-slate-150 rounded-xl">
                      <div>
                        <span className={`text-[8.5px] font-black px-1.5 py-0.5 rounded uppercase mr-2 ${
                          hist.type === 'CREDITO' ? 'bg-red-50 text-red-700 border border-red-100' : 'bg-emerald-50 text-emerald-800 border border-emerald-100'
                        }`}>
                          {hist.type === 'CREDITO' ? 'FIADO / DÉBITO' : 'AMORTIZAÇÃO'}
                        </span>
                        <span className="text-xs font-bold text-slate-800">{hist.description}</span>
                        <p className="text-[10px] text-slate-400 mt-1 font-semibold">{new Date(hist.date).toLocaleString('pt-MZ')}</p>
                      </div>
                      <span className={`text-xs font-black ${hist.type === 'CREDITO' ? 'text-dunor-red' : 'text-emerald-700'}`}>
                        {hist.type === 'CREDITO' ? '+' : '-'}{hist.amount.toLocaleString()} MT
                      </span>
                    </div>
                  ))}
                  {(!activeCust.balanceHistory || activeCust.balanceHistory.length === 0) && (
                    <div className="text-center py-6 text-slate-400 font-semibold">Sem lançamentos na conta devedora comercial.</div>
                  )}
                </div>
              </div>

            </div>
          ) : (
            <div className="bg-[#FAFBFD] border border-slate-200 rounded-3xl p-8 text-center text-slate-400 font-bold shadow-sm">
              <Users className="w-10 h-10 mx-auto mb-3 text-slate-350 stroke-1" />
              <p className="text-xs">Por favor, cadastre ou selecione um cliente à esquerda.</p>
            </div>
          )}
        </div>

      </div>

      {showPayDebtModal && (
        <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-white rounded-3xl p-6 border shadow-2xl max-w-sm w-full animate-in zoom-in-95 duration-150 relative">
            <div className="flex justify-between items-center border-b pb-3 mb-4">
              <h4 className="text-xs font-black text-slate-705 uppercase tracking-wider">Amortizar Dívida Fiado</h4>
              <button 
                onClick={() => setShowPayDebtModal(false)}
                className="text-slate-400 hover:text-slate-600 transition font-black text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>
            
            <div className="flex flex-col gap-4">
              <div className="bg-slate-50 p-4 rounded-xl border flex flex-col gap-1.5 text-xs text-slate-600">
                <div className="flex justify-between items-center">
                  <span className="font-semibold text-[10px] text-slate-400 uppercase">Cliente:</span>
                  <span className="font-black text-slate-800 uppercase">{activeCust?.name}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="font-semibold text-[10px] text-slate-400 uppercase">Dívida Atual:</span>
                  <span className="font-black text-[#b91c1c] bg-red-50 border border-red-100 px-2 py-0.5 rounded">{activeDebt?.toLocaleString()} MT</span>
                </div>
              </div>

              <div>
                <label className="text-[9px] font-black text-slate-400 uppercase tracking-wider block mb-1.5">Qual o valor pago que deseja registrar?</label>
                <div className="relative">
                  <input 
                    type="number"
                    required
                    min={1}
                    max={activeDebt}
                    value={payDebtAmount}
                    onChange={(e) => setPayDebtAmount(e.target.value)}
                    placeholder="Ex: 500"
                    className="w-full p-3 pr-10 border border-slate-200 bg-slate-50 text-xs font-bold rounded-xl text-slate-800 focus:bg-white focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition"
                  />
                  <span className="absolute right-3 top-3 text-[10px] font-black text-slate-400">MT</span>
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t pt-4 mt-1">
                <button
                  type="button"
                  onClick={() => setShowPayDebtModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-lg text-xs font-black cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const parsed = Number(payDebtAmount);
                    if (isNaN(parsed) || parsed <= 0) {
                      alert("Por favor, insira um valor de amortização válido maior que zero!");
                      return;
                    }
                    if (parsed > activeDebt) {
                      alert(`O valor máximo que pode ser abatido é de ${activeDebt} MT.`);
                      return;
                    }
                    onPayDebt(activeCust, parsed);
                    alert("O pagamento parcial da dívida foi amortizado com sucesso!");
                    setShowPayDebtModal(false);
                  }}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-black uppercase cursor-pointer"
                >
                  Confirmar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
