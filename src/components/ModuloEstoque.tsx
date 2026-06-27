import React, { useState } from 'react';
import { 
  Package, Search, Plus, Upload, Trash2, ArrowRight, 
  Check, RefreshCw, AlertTriangle, ChevronRight, Download,
  Sparkles, FileText
} from 'lucide-react';
import { Product, Sale } from '../types';
import { ImportadorProdutos } from './ImportadorProdutos';
import { OFFICIAL_SUPPLIER_NAMES } from '../seedData';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { drawCabecalhoDunor, drawFooterDunor, UNIFIED_TABLE_STYLES } from '../helpers/pdfUtils';

interface ModuloEstoqueProps {
  products: Product[];
  categories: string[];
  sales?: Sale[];
  onAddCategory: (catName: string) => boolean;
  onDeleteCategory: (catName: string) => void;
  onSaveProduct: (product: Product) => void;
  onDeleteProduct: (id: string) => void;
  onNormalizeCodes: () => void;
  onImportCompleted: (updatedList: Product[]) => void;
}

export function ModuloEstoque({
  products,
  categories,
  sales = [],
  onAddCategory,
  onDeleteCategory,
  onSaveProduct,
  onDeleteProduct,
  onNormalizeCodes,
  onImportCompleted
}: ModuloEstoqueProps) {
  const [productSubTab, setProductSubTab] = useState<'lista' | 'importar'>('lista');
  const [searchTermProd, setSearchTermProd] = useState('');
  const [selectedCatProd, setSelectedCatProd] = useState('');
  const [sortBy, setSortBy] = useState<string>('alfabetica');

  // New/Edit product form modal states
  const [showProductModal, setShowProductModal] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  
  // New Category states
  const [showNewCatInput, setShowNewCatInput] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [showCategoryQuickAdd, setShowCategoryQuickAdd] = useState(false);
  const [quickCatName, setQuickCatName] = useState('');
  
  // Form fields
  const [prodCode, setProdCode] = useState('');
  const [prodName, setProdName] = useState('');
  const [prodCategory, setProdCategory] = useState(categories[0] || 'ABRAÇADEIRAS METÁLICAS');
  const [prodUnit, setProdUnit] = useState('Peça');
  const [prodStock, setProdStock] = useState(0);
  const [prodMinStock, setProdMinStock] = useState(5);
  const [prodPurchasePrice, setProdPurchasePrice] = useState(0);
  const [prodSellingPrice, setProdSellingPrice] = useState(0);
  const [prodSupplier, setProdSupplier] = useState('');

  // Drag states for features container
  const featuresContainerRef = React.useRef<HTMLDivElement>(null);
  const [isFeatureDragging, setIsFeatureDragging] = useState(false);
  const [featureStartX, setFeatureStartX] = useState(0);
  const [featureScrollLeft, setFeatureScrollLeft] = useState(0);

  const handleFeatureMouseDown = (e: React.MouseEvent) => {
    if (!featuresContainerRef.current) return;
    setIsFeatureDragging(true);
    setFeatureStartX(e.pageX - featuresContainerRef.current.offsetLeft);
    setFeatureScrollLeft(featuresContainerRef.current.scrollLeft);
  };

  const handleFeatureMouseLeave = () => {
    setIsFeatureDragging(false);
  };

  const handleFeatureMouseUp = () => {
    setIsFeatureDragging(false);
  };

  const handleFeatureMouseMove = (e: React.MouseEvent) => {
    if (!isFeatureDragging || !featuresContainerRef.current) return;
    e.preventDefault();
    const x = e.pageX - featuresContainerRef.current.offsetLeft;
    const walk = (x - featureStartX) * 1.5;
    featuresContainerRef.current.scrollLeft = featureScrollLeft - walk;
  };

  const handleEditClick = (product: Product) => {
    setSelectedProduct(product);
    setProdCode(product.code);
    setProdName(product.name);
    setProdCategory(product.category);
    setProdUnit(product.unit);
    setProdStock(product.stock);
    setProdMinStock(product.minStock);
    setProdPurchasePrice(product.purchasePrice);
    setProdSellingPrice(product.sellingPrice);
    setProdSupplier(product.supplierName || '');
    setShowProductModal(true);
  };

  const handleAddClick = () => {
    setSelectedProduct(null);
    const maxCode = products.reduce((max, p) => {
      const parsed = parseInt(p.code, 10);
      return !isNaN(parsed) && parsed > max ? parsed : max;
    }, 0);
    const nextCodeStr = String(maxCode + 1).padStart(6, '0');
    setProdCode(nextCodeStr);
    setProdName('');
    setProdCategory(categories[0] || 'ABRAÇADEIRAS METÁLICAS');
    setProdUnit('Peça');
    setProdStock(0);
    setProdMinStock(5);
    setProdPurchasePrice(0);
    setProdSellingPrice(0);
    setProdSupplier('');
    setShowProductModal(true);
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!prodName.trim()) {
      alert("Por favor, preencha o nome do produto.");
      return;
    }
    if (prodSellingPrice <= 0) {
      alert("Preço de venda deve ser maior que 0 MT.");
      return;
    }

    const maxCodeVal = products.reduce((max, p) => {
      const parsed = parseInt(p.code, 10);
      return !isNaN(parsed) && parsed > max ? parsed : max;
    }, 0);
    const autoCode = String(maxCodeVal + 1).padStart(6, '0');

    const newProd: Product = {
      id: selectedProduct?.id || 'prod_' + Math.random().toString(36).substr(2, 9),
      code: prodCode ? prodCode.padStart(6, '0') : autoCode,
      name: prodName.toUpperCase(),
      category: prodCategory,
      unit: prodUnit,
      stock: Number(prodStock) || 0,
      minStock: Number(prodMinStock) || 0,
      purchasePrice: Number(prodPurchasePrice) || 0,
      sellingPrice: Number(prodSellingPrice) || 0,
      supplierName: prodSupplier || 'Pendente'
    };

    onSaveProduct(newProd);
    setShowProductModal(false);
    setSelectedProduct(null);
  };

  // Filter list
  const filteredProdList = products.filter(prod => {
    const matchesSearch = prod.name.toLowerCase().includes(searchTermProd.toLowerCase()) || 
                          prod.code.toLowerCase().includes(searchTermProd.toLowerCase());
    const matchesCategory = selectedCatProd === '' || prod.category === selectedCatProd;
    return matchesSearch && matchesCategory;
  });

  // Sorting logic based on selected sortBy option
  const sortedProdList = [...filteredProdList].sort((a, b) => {
    if (sortBy === 'alfabetica') {
      return a.name.localeCompare(b.name);
    }
    
    if (sortBy === 'codigo') {
      const numA = parseInt(a.code, 10);
      const numB = parseInt(b.code, 10);
      if (!isNaN(numA) && !isNaN(numB)) {
        return numA - numB;
      }
      return a.code.localeCompare(b.code);
    }
    
    if (sortBy === 'estoque_baixo') {
      const isLowA = a.stock <= a.minStock ? 1 : 0;
      const isLowB = b.stock <= b.minStock ? 1 : 0;
      if (isLowA !== isLowB) return isLowB - isLowA; // low stock first
      return a.stock - b.stock; // lowest stock quantity first
    }
    
    if (sortBy === 'estoque_regular') {
      const isRegA = a.stock > a.minStock ? 1 : 0;
      const isRegB = b.stock > b.minStock ? 1 : 0;
      if (isRegA !== isRegB) return isRegB - isRegA; // regular stock first
      return b.stock - a.stock; // highest stock quantity first
    }
    
    if (sortBy === 'sem_movimentacao') {
      const soldProductIds = new Set(sales.flatMap(s => s.items.map(i => i.id)));
      const hasA = soldProductIds.has(a.id) ? 1 : 0;
      const hasB = soldProductIds.has(b.id) ? 1 : 0;
      if (hasA !== hasB) return hasA - hasB; // Not sold first
      return a.name.localeCompare(b.name);
    }
    
    if (sortBy === 'total_mercadoria') {
      const valA = a.stock * a.sellingPrice;
      const valB = b.stock * b.sellingPrice;
      if (valA !== valB) return valB - valA; // highest total value first
      return b.stock - a.stock; // highest quantity second
    }
    
    // Default fallback
    return a.name.localeCompare(b.name);
  });

  const handleExportarInventario = () => {
    let csvContent = "\uFEFF"; // UTF-8 BOM encoding for proper MS Excel display in Portuguese
    csvContent += "CÓDIGO;PRODUTO;CATEGORIA;UNIDADE;ESTOQUE;ESTOQUE MÍN.;PREÇO DE COMPRA;PREÇO DE VENDA;FORNECEDOR;MARGEM %;TOTAL LUCRO BRUTO\r\n";
    
    sortedProdList.forEach(prod => {
      const codigo = prod.code;
      const produto = prod.name.replace(/;/g, ',');
      const categoria = prod.category.replace(/;/g, ',');
      const unidade = prod.unit.replace(/;/g, ',');
      const estoque = prod.stock;
      const estoqueMin = prod.minStock;
      const precoCompra = prod.purchasePrice;
      const precoVenda = prod.sellingPrice;
      const fornecedor = prod.supplierName || 'Pendente';
      
      const margem = precoVenda > 0 ? ((precoVenda - precoCompra) / precoVenda) * 100 : 0;
      const totalLucroBruto = (precoVenda - precoCompra) * estoque;
      
      csvContent += `${codigo};${produto};${categoria};${unidade};${estoque};${estoqueMin};${precoCompra};${precoVenda};${fornecedor};${margem.toFixed(2)}%;${totalLucroBruto}\r\n`;
    });

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `Inventario_Dunor_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportarPDF = () => {
    const doc = new jsPDF() as any;

    let currentY = 74;
    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(30, 64, 175);
    doc.text(`INVENTÁRIO COMPLETO E VALORAÇÃO DO ESTOQUE`, 14, currentY);

    const totalSKUs = sortedProdList.length;
    const totalPhysicalItems = sortedProdList.reduce((sum, p) => sum + p.stock, 0);
    const totalAssetValue = sortedProdList.reduce((sum, p) => sum + (p.stock * p.sellingPrice), 0);
    const totalCostValue = sortedProdList.reduce((sum, p) => sum + (p.stock * p.purchasePrice), 0);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(50, 50, 50);
    doc.text(`Total de SKUs: ${totalSKUs}`, 14, currentY + 6);
    doc.text(`Total Itens Estocados: ${totalPhysicalItems.toLocaleString()} UN`, 110, currentY + 6);
    doc.text(`Valoração (Preço de Venda): ${totalAssetValue.toLocaleString()} MT`, 14, currentY + 12);
    doc.text(`Custo Total do Estoque: ${totalCostValue.toLocaleString()} MT`, 110, currentY + 12);

    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.5);
    doc.line(14, currentY + 17, 196, currentY + 17);

    const tableRows = sortedProdList.map((prod) => {
      return [
        prod.code,
        prod.name.toUpperCase(),
        prod.category.toUpperCase(),
        prod.unit,
        `${prod.stock.toLocaleString()} UN`,
        `${prod.sellingPrice.toLocaleString()} MT`,
        `${(prod.stock * prod.sellingPrice).toLocaleString()} MT`
      ];
    });

    autoTable(doc, {
      startY: currentY + 22,
      head: [['SKU', 'PRODUTO / MERCADORIA', 'CATEGORIA', 'UNID.', 'QTD', 'P. VENDA', 'VALOR TOTAL']],
      body: tableRows,
      foot: [['TOTAL', 'VALORAÇÃO TOTAL DO ESTOQUE', '', '', `${totalPhysicalItems.toLocaleString()} UN`, '', `${totalAssetValue.toLocaleString()} MT`]],
      ...UNIFIED_TABLE_STYLES,
    });

    const totalPagesCount = doc.internal.getNumberOfPages();
    for (let i = 1; i <= totalPagesCount; i++) {
      doc.setPage(i);
      drawCabecalhoDunor(doc, `Inventário Geral e Valoração de Itens`);
    }

    drawFooterDunor(doc);
    doc.save(`Inventario_Dunor_${new Date().toISOString().split('T')[0]}.pdf`);
  };

  return (
    <div id="modulo-estoque-root" className="flex-grow flex flex-col gap-6 animate-in fade-in duration-200">
      
      {/* Top action header */}
      <div className="flex justify-between items-center bg-[#f8fafc] p-5 rounded-2xl border border-slate-200 flex-wrap gap-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-dunor-blue/10 text-dunor-blue rounded-xl">
            <Package className="w-5 h-5 text-dunor-blue" />
          </div>
          <div>
            <h3 className="font-extrabold text-slate-800 text-sm md:text-base leading-none">
              Cadastro Central de Itens
            </h3>
            <p className="text-[10px] text-slate-400 font-semibold mt-1">Silo e Estoque de Mercadorias Dunor • Ribáuè Sede</p>
          </div>
        </div>
        
        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="flex items-center gap-2 bg-indigo-50/70 border border-indigo-200/80 text-xs px-4 py-2.5 rounded-xl transition-all shrink-0 shadow-xs">
            <span className="font-extrabold text-[#1e3a8a] uppercase tracking-wider text-[10px]">Organizar por:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="bg-transparent border-none text-slate-800 font-extrabold text-xs focus:ring-0 focus:outline-none cursor-pointer p-0 select-none font-sans"
            >
              <option value="alfabetica">Ordem Alfabética (A-Z)</option>
              <option value="codigo">Código SKU</option>
              <option value="estoque_baixo">Estoque Baixo</option>
              <option value="estoque_regular">Estoque Regular</option>
              <option value="sem_movimentacao">Sem Movimentação</option>
              <option value="total_mercadoria">Total de Mercadoria</option>
            </select>
          </div>

          <button 
            type="button"
            onClick={() => {
              onNormalizeCodes();
              alert("Normalização de códigos realizada de forma segura!");
            }}
            className="bg-slate-100 hover:bg-slate-200 text-slate-705 text-xs px-4 py-2.5 rounded-xl font-bold tracking-wide transition-all border border-slate-250 shrink-0"
            title="Remove os prefixos 01 duplicados das planilhas antigas e formata em 6 dígitos"
          >
            Normalizar Códigos (01)
          </button>
          
          <button 
            type="button"
            onClick={handleExportarInventario}
            className="bg-emerald-50 text-emerald-750 border border-emerald-250 hover:bg-emerald-100/70 text-xs px-4 py-2.5 rounded-xl font-extrabold tracking-wide transition-all shrink-0 flex items-center gap-1.5 cursor-pointer"
            title="Exportar inventário completo para Excel/CSV no formato homologado"
          >
            <Download className="w-4 h-4 text-emerald-600" /> Exportar Excel
          </button>

          <button 
            type="button"
            onClick={handleExportarPDF}
            className="bg-rose-50 text-rose-750 border border-rose-200 hover:bg-rose-100/70 text-xs px-4 py-2.5 rounded-xl font-extrabold tracking-wide transition-all shrink-0 flex items-center gap-1.5 cursor-pointer"
            title="Exportar pdf de inventário completo"
          >
            <FileText className="w-4 h-4 text-rose-600" /> Exportar PDF
          </button>

          <button
            onClick={() => setProductSubTab(productSubTab === 'lista' ? 'importar' : 'lista')}
            className={`text-xs px-4 py-2.5 rounded-xl font-bold tracking-wide transition-all border shrink-0 ${
              productSubTab === 'importar' 
                ? 'bg-dunor-blue text-white border-dunor-blue shadow-md shadow-dunor-blue/15' 
                : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
            }`}
          >
            {productSubTab === 'importar' ? '🔍 Ver Silo Central' : '📥 Importar Planilha (Excel/PDF)'}
          </button>

          <button 
            onClick={handleAddClick}
            className="bg-dunor-red text-white text-xs px-4 py-2.5 rounded-xl font-extrabold hover:bg-dunor-red-hover flex items-center gap-2 shadow-lg shadow-dunor-red/20 transition-all scale-100 hover:scale-[1.02] active:scale-95 duration-100 shrink-0"
          >
            <Plus className="w-4 h-4" /> Adicionar Produto
          </button>
        </div>
      </div>

      {/* MODAL / FORM ON-TOP SCREEN */}
      {showProductModal && (
        <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4 animate-in fade-in duration-200 backdrop-blur-xs">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl p-6 max-w-lg w-full animate-in zoom-in-95 duration-150">
            <h4 className="text-xs font-black text-slate-400 uppercase tracking-widest border-b pb-2 mb-4">
              {selectedProduct ? 'Editar Produto' : 'Cadastrar Novo Item no Silo'}
            </h4>

            <form onSubmit={handleFormSubmit} className="flex flex-col gap-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider block mb-1">Código SKU</label>
                  <input 
                    type="text" 
                    value={prodCode}
                    onChange={(e) => setProdCode(e.target.value)}
                    placeholder="Ref. EX: 000001"
                    className="w-full text-xs font-bold p-2.5 bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider block mb-1">Unidade Fiel</label>
                  <input 
                    type="text" 
                    value={prodUnit}
                    onChange={(e) => setProdUnit(e.target.value)}
                    placeholder="Peça, Rolo, Kg, Metro, Saco..."
                    className="w-full text-xs font-bold p-2.5 bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider block mb-1">Nome do Item</label>
                  <input 
                    type="text" 
                    required
                    value={prodName}
                    onChange={(e) => setProdName(e.target.value)}
                    placeholder="EX: VARÃO DE FERRO 12MM"
                    className="w-full text-xs font-bold p-2.5 bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider block mb-1">Categoria</label>
                  {!showNewCatInput ? (
                    <div className="flex gap-1.5">
                      <select 
                        value={prodCategory}
                        onChange={(e) => setProdCategory(e.target.value)}
                        className="flex-1 text-xs font-bold p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-805"
                      >
                        {categories.map(c => <option key={c} value={c}>{c}</option>)}
                      </select>
                      <button
                        type="button"
                        onClick={() => setShowNewCatInput(true)}
                        className="px-3 bg-slate-100 border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-200 active:scale-95 transition-all text-xs font-extrabold flex items-center justify-center gap-1 shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5 text-dunor-red" />
                        Nova
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-1.5 bg-slate-50 p-2 rounded-xl border border-slate-200">
                      <input
                        type="text"
                        placeholder="Nome da categoria..."
                        value={newCatName}
                        onChange={(e) => setNewCatName(e.target.value)}
                        className="w-full text-xs font-bold p-2 bg-white border border-slate-200 rounded-lg uppercase text-slate-805"
                        autoFocus
                      />
                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setShowNewCatInput(false);
                            setNewCatName('');
                          }}
                          className="px-2.5 py-1 text-[10px] bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-lg font-bold"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const trimmed = newCatName.trim().toUpperCase();
                            if (!trimmed) return;
                            if (categories.includes(trimmed)) {
                              setProdCategory(trimmed);
                              setShowNewCatInput(false);
                              setNewCatName('');
                              return;
                            }
                            const success = onAddCategory(trimmed);
                            if (success) {
                              setProdCategory(trimmed);
                              setShowNewCatInput(false);
                              setNewCatName('');
                            }
                          }}
                          className="px-2.5 py-1 text-[10px] bg-dunor-blue text-white hover:bg-dunor-blue-dark rounded-lg font-bold"
                        >
                          Salvar
                        </button>
                      </div>
                    </div>
                  )}
                </div>
                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider block mb-1">Fornecedor Habitual</label>
                  <select 
                    value={prodSupplier}
                    onChange={(e) => setProdSupplier(e.target.value)}
                    className="w-full text-xs font-bold p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800"
                  >
                    <option value="">-- Selecione Fornecedor --</option>
                    <option value="Pendente">🔍 Pendente (Sem Fornecedor)</option>
                    {OFFICIAL_SUPPLIER_NAMES.map(name => (
                      <option key={name} value={name}>{name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider block mb-1">Estoque Inicial</label>
                  <input 
                    type="number" 
                    value={prodStock}
                    onChange={(e) => setProdStock(Number(e.target.value))}
                    className="w-full text-xs font-bold p-2.5 bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider block mb-1">Estoque Mínimo Alerta</label>
                  <input 
                    type="number" 
                    value={prodMinStock}
                    onChange={(e) => setProdMinStock(Number(e.target.value))}
                    className="w-full text-xs font-bold p-2.5 bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider block mb-1">Preço de Custo (MT)</label>
                  <input 
                    type="number" 
                    value={prodPurchasePrice}
                    onChange={(e) => setProdPurchasePrice(Number(e.target.value))}
                    className="w-full text-xs font-bold p-2.5 bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider block mb-1">Preço de Venda (MT)</label>
                  <input 
                    type="number" 
                    value={prodSellingPrice}
                    onChange={(e) => setProdSellingPrice(Number(e.target.value))}
                    className="w-full text-xs font-bold p-2.5 bg-slate-50 border border-emerald-250 rounded-lg"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2.5 mt-3 pt-3 border-t">
                <button 
                  type="button" 
                  onClick={() => {
                    setShowProductModal(false);
                    setSelectedProduct(null);
                  }}
                  className="px-4.5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-650 rounded-xl text-xs font-bold"
                >
                  Cancelar
                </button>
                <button 
                  type="submit" 
                  className="px-5 py-2.5 bg-dunor-blue hover:bg-dunor-blue-dark text-white rounded-xl text-xs font-black uppercase tracking-wider"
                >
                  Confirmar Cadastro
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {productSubTab === 'lista' ? (
        <>
          {/* Filtering */}
          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-2.5 text-slate-400 w-4 h-4" />
              <input 
                type="text" 
                placeholder="Filtrar por nome do produto ou SKU..."
                value={searchTermProd}
                onChange={(e) => setSearchTermProd(e.target.value)}
                className="pl-9 pr-4 py-2 text-xs rounded-xl border border-slate-200 w-full focus:outline-none focus:ring-2 focus:ring-dunor-blue/40 font-medium text-slate-850"
              />
            </div>
            
            <div className="flex gap-2 items-center flex-wrap sm:flex-nowrap">
              <select
                value={selectedCatProd}
                onChange={(e) => setSelectedCatProd(e.target.value)}
                className="py-2 px-3.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-dunor-blue/40 bg-white font-semibold text-slate-705 cursor-pointer shadow-sm transition-all"
              >
                <option value="">Todas Categorias</option>
                {categories.map(c => <option key={c} value={c}>{c}</option>)}
              </select>

              {selectedCatProd && (
                <button
                  type="button"
                  onClick={() => {
                    onDeleteCategory(selectedCatProd);
                    setSelectedCatProd('');
                  }}
                  className="py-2 px-3 text-xs font-bold text-dunor-red border border-red-200 bg-red-50 hover:bg-red-100 transition-all rounded-xl cursor-pointer flex items-center gap-1.5 shrink-0"
                  title={`Excluir categoria "${selectedCatProd}"`}
                >
                  <Trash2 className="w-3.5 h-3.5 text-dunor-red" />
                  <span className="hidden sm:inline">Excluir Categoria</span>
                </button>
              )}

              {!showCategoryQuickAdd ? (
                <button
                  type="button"
                  onClick={() => setShowCategoryQuickAdd(true)}
                  className="py-2 px-3 text-xs font-bold text-slate-700 border border-slate-200 bg-white hover:bg-slate-50 transition-all rounded-xl cursor-pointer flex items-center gap-1.5 shrink-0"
                  title="Criar nova Categoria rápida"
                >
                  <Plus className="w-3.5 h-3.5 text-dunor-red" />
                  <span className="hidden sm:inline">Nova Categoria</span>
                </button>
              ) : (
                <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 p-1 rounded-xl shrink-0 animate-in slide-in-from-right-2 duration-200">
                  <input
                    type="text"
                    placeholder="Nova categoria..."
                    value={quickCatName}
                    onChange={(e) => setQuickCatName(e.target.value)}
                    className="px-2 py-1 text-xs border border-slate-200 rounded-lg uppercase w-28 sm:w-36 bg-white font-semibold text-slate-805"
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const trimmed = quickCatName.trim().toUpperCase();
                      if (trimmed) {
                        onAddCategory(trimmed);
                      }
                      setQuickCatName('');
                      setShowCategoryQuickAdd(false);
                    }}
                    className="p-1 px-2.5 bg-dunor-blue text-white rounded-lg text-xs font-bold hover:bg-dunor-blue-dark active:scale-95"
                  >
                    OK
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setQuickCatName('');
                      setShowCategoryQuickAdd(false);
                    }}
                    className="p-1 px-2.5 bg-slate-200 text-slate-600 hover:bg-slate-300 rounded-lg text-xs font-bold"
                  >
                    X
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Total da Mercadoria Banner */}
          <div className="bg-emerald-50/80 border border-emerald-200/60 p-4 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4 text-emerald-800 shadow-xs">
            <div className="flex items-center gap-2">
              <span className="p-1.5 bg-emerald-150/70 text-emerald-700 rounded-lg text-sm">📊</span>
              <span className="text-xs font-black uppercase tracking-wider text-emerald-900">Total da Mercadoria</span>
            </div>
            <div className="flex items-center gap-6 flex-wrap text-xs font-black">
              <div>
                <span className="text-slate-500 font-bold uppercase mr-1">SKUs Únicos:</span>
                <span className="text-emerald-800 text-sm font-extrabold">{sortedProdList.length}</span>
              </div>
              <div>
                <span className="text-slate-500 font-bold uppercase mr-1">Itens em Estoque:</span>
                <span className="text-emerald-800 text-sm font-extrabold">
                  {sortedProdList.reduce((sum, p) => sum + p.stock, 0).toLocaleString()} UN
                </span>
              </div>
              <div>
                <span className="text-slate-500 font-bold uppercase mr-1">Valor do Patrimônio:</span>
                <span className="text-indigo-900 text-sm font-black">
                  {sortedProdList.reduce((sum, p) => sum + (p.stock * p.sellingPrice), 0).toLocaleString()} MT
                </span>
              </div>
            </div>
          </div>

          {/* Table */}
          <div className="border border-slate-200 rounded-2xl overflow-hidden shadow-sm flex-1 max-h-[485px] overflow-y-auto overflow-x-auto bg-white">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-[#FAFBFD] text-slate-450 uppercase font-black text-[9px] tracking-wider sticky top-0 border-b border-slate-200 backdrop-blur-md">
                <tr>
                  <th className="p-3.5 pl-4 text-slate-500">CÓDIGO</th>
                  <th className="p-3.5 text-slate-500">PRODUTO</th>
                  <th className="p-3.5 text-slate-500">CATEGORIA</th>
                  <th className="p-3.5 text-center text-slate-500">UNIDADE</th>
                  <th className="p-3.5 text-center text-slate-500">ESTOQUE</th>
                  <th className="p-3.5 text-center text-slate-500">QUANTIDADE MIN.</th>
                  <th className="p-3.5 text-right text-slate-500">CUSTO</th>
                  <th className="p-3.5 text-right text-slate-500">VENDA</th>
                  <th className="p-3.5 text-right text-emerald-700 font-black">LUCRO BRUTO</th>
                  <th className="p-3.5 text-slate-500">FORNECEODORES</th>
                  <th className="p-3.5 text-center pr-4 text-slate-500">AÇÕES</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-semibold text-slate-700">
                {sortedProdList.length > 0 ? (
                  sortedProdList.map(prod => {
                    const isLow = prod.stock <= prod.minStock;
                    const lucroBruto = prod.sellingPrice - prod.purchasePrice;
                    return (
                      <tr key={prod.id} className="hover:bg-slate-50/50 transition-colors">
                        <td className="p-3.5 pl-4 font-black text-dunor-blue tracking-wider">{prod.code}</td>
                        <td className="p-3.5 font-bold text-slate-850 tracking-tight">
                          <div className="flex flex-col gap-0.5">
                            <span className="block font-bold">{prod.name}</span>
                            {isLow && (
                              <span className="inline-flex items-center gap-1 bg-red-50 text-red-700 border border-red-100 text-[8px] font-black uppercase px-1.5 py-0.5 rounded tracking-wider w-max animate-pulse mt-0.5">
                                <AlertTriangle className="w-2.5 h-2.5 text-red-600" /> Reposição Urgente
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="p-3.5">
                          <span className="text-slate-550 font-bold bg-slate-50 border border-slate-200/40 px-2 py-0.5 rounded text-[10.5px]">
                            {prod.category}
                          </span>
                        </td>
                        <td className="p-3.5 text-center text-slate-500 font-semibold">{prod.unit}</td>
                        <td className="p-3.5 text-center font-bold">
                          <span className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold ${isLow ? 'bg-dunor-red/10 text-dunor-red animate-pulse' : 'bg-emerald-50 text-emerald-750 border border-emerald-100'}`}>
                            {prod.stock}
                          </span>
                        </td>
                        <td className="p-3.5 text-center text-slate-500 font-bold">{prod.minStock}</td>
                        <td className="p-3.5 text-right text-slate-450 font-medium">{prod.purchasePrice.toLocaleString()} MT</td>
                        <td className="p-3.5 text-right font-black text-slate-800">{prod.sellingPrice.toLocaleString()} MT</td>
                        <td className="p-3.5 text-right font-black text-emerald-600">
                          {lucroBruto > 0 ? `+${lucroBruto.toLocaleString()}` : lucroBruto.toLocaleString()} MT
                        </td>
                        <td className="p-3.5 text-slate-500 max-w-[150px] truncate">{prod.supplierName || 'Pendente'}</td>
                        <td className="p-3.5 text-center pr-4">
                          <div className="flex items-center justify-center gap-2">
                            <button 
                              onClick={() => handleEditClick(prod)}
                              className="text-dunor-blue hover:text-dunor-blue-light font-black text-[10px] uppercase tracking-wider hover:underline transition-all"
                            >
                              Editar
                            </button>
                            <span className="text-slate-350">|</span>
                            <button 
                              onClick={() => onDeleteProduct(prod.id)}
                              className="text-dunor-red hover:text-red-700 font-black text-[10px] uppercase tracking-wider hover:underline transition-all"
                            >
                              Apagar
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={11} className="text-center py-12 text-slate-400 font-bold">Nenhum produto cadastrado que corresponda ao filtro.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <ImportadorProdutos 
          products={products}
          categories={categories}
          onImportCompleted={(updatedList) => {
            onImportCompleted(updatedList);
            setProductSubTab('lista');
          }}
        />
      )}
    </div>
  );
}
