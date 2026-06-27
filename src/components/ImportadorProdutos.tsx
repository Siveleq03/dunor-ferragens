import React, { useState, useRef } from 'react';
import { 
  Plus, Upload, FileText, Check, AlertTriangle, Trash2, HelpCircle, Download, FileSpreadsheet, RefreshCw
} from 'lucide-react';
import { Product } from '../types';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { dbService } from '../services/dbService';
import { drawCabecalhoDunor, drawFooterDunor, UNIFIED_TABLE_STYLES } from '../helpers/pdfUtils';

interface ImportadorProdutosProps {
  products: Product[];
  categories: string[];
  onImportCompleted: (updatedList: Product[]) => void;
}

interface ParsedRow {
  code: string;
  name: string;
  category: string;
  unit: string;
  previousStock: number;
  stockAdded: number; // Quantity received in this import
  finalStock: number;
  purchasePrice: number;
  sellingPrice: number;
  supplierName: string;
  status: 'REPOSICAO' | 'NOVO_PRODUTO' | 'NAO_ALTERADO';
}

export function ImportadorProdutos({ products, categories, onImportCompleted }: ImportadorProdutosProps) {
  const [dragActive, setDragActive] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const [parsedRows, setParsedRows] = useState<ParsedRow[]>([]);
  const [mappingFeedback, setMappingFeedback] = useState<string | null>(null);
  const [pasteContent, setPasteContent] = useState('');
  const [pasteOption, setPasteOption] = useState(false);
  const [activeFilterTab, setActiveFilterTab] = useState<'todos' | 'reposicao' | 'novo' | 'nao_alterado'>('todos');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Helper: Try to find an existing product by name (case-insensitive fuzzy/exact) or code (SKU)
  const findMatchInDatabase = (name: string, code: string): Product | undefined => {
    const cleanName = name.trim().toLowerCase();
    const cleanCode = code.trim().toLowerCase();
    
    // 1. Try match by SKU code if valid and not a random placeholder
    if (cleanCode && cleanCode !== '000000') {
      const byCode = products.find(p => p.code.toLowerCase() === cleanCode);
      if (byCode) return byCode;
    }

    // 2. Try exact match by name
    const exactByName = products.find(p => p.name.trim().toLowerCase() === cleanName);
    if (exactByName) return exactByName;

    // 3. Try fuzzy name match (e.g. if one contains the other)
    const fuzzyByName = products.find(p => 
      cleanName.includes(p.name.toLowerCase().trim()) || 
      p.name.toLowerCase().trim().includes(cleanName)
    );
    return fuzzyByName;
  };

  // Convert raw records to ParsedRow array comparing against existing database
  const processRawRecords = (records: Array<Omit<ParsedRow, 'previousStock' | 'finalStock' | 'status'>>) => {
    const matchingResults: ParsedRow[] = [];
    const matchedProductIds = new Set<string>();

    records.forEach(rec => {
      const match = findMatchInDatabase(rec.name, rec.code);
      if (match) {
        matchedProductIds.add(match.id);
        matchingResults.push({
          code: match.code, // keep existing normalized code
          name: match.name, // keep existing normalized name
          category: match.category || rec.category,
          unit: match.unit || rec.unit,
          previousStock: match.stock,
          stockAdded: rec.stockAdded,
          finalStock: match.stock + rec.stockAdded,
          purchasePrice: rec.purchasePrice > 0 ? rec.purchasePrice : match.purchasePrice,
          sellingPrice: rec.sellingPrice > 0 ? rec.sellingPrice : match.sellingPrice,
          supplierName: match.supplierName || rec.supplierName,
          status: 'REPOSICAO'
        });
      } else {
        // It's a completely brand new product
        matchingResults.push({
          code: rec.code || Math.floor(100000 + Math.random() * 900000).toString(),
          name: rec.name.trim().toUpperCase(),
          category: rec.category || categories[0] || 'Geral',
          unit: rec.unit || 'Peça',
          previousStock: 0,
          stockAdded: rec.stockAdded,
          finalStock: rec.stockAdded,
          purchasePrice: rec.purchasePrice,
          sellingPrice: rec.sellingPrice,
          supplierName: rec.supplierName || 'Fornecedor Local',
          status: 'NOVO_PRODUTO'
        });
      }
    });

    // Add all remaining database products that were NOT included in the Excel import file
    // These are classified as NAO_ALTERADO
    products.forEach(p => {
      if (!matchedProductIds.has(p.id)) {
        matchingResults.push({
          code: p.code,
          name: p.name,
          category: p.category,
          unit: p.unit,
          previousStock: p.stock,
          stockAdded: 0,
          finalStock: p.stock,
          purchasePrice: p.purchasePrice,
          sellingPrice: p.sellingPrice,
          supplierName: p.supplierName || 'Fornecedor Local',
          status: 'NAO_ALTERADO'
        });
      }
    });

    setParsedRows(matchingResults);
  };

  // Parse text pasted from excel/csv
  const handlePasteParse = () => {
    if (!pasteContent.trim()) {
      alert("Por favor, cole as linhas antes de tentar analisar.");
      return;
    }

    const records = dbService.parseImportText(pasteContent, products, categories);

    if (records.length > 0) {
      processRawRecords(records);
      setMappingFeedback(`Sucesso! ${records.length} produtos analisados com base no inventário sincronizado de Ribáuè.`);
      setPasteOption(false);
      setPasteContent('');
    } else {
      alert("Não foi possível processar as colunas. Certifica-te de que incluíste pelo menos o Nome do Produto e que o ficheiro contém cabeçalhos compatíveis (ex: CÓDIGO, PRODUTO, CATEGORIA) ou o separador está correto.");
    }
  };

  // Drag and drop setup classes
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  // Simulated professional Excel/PDF file readers mapping against existing silo
  const processFile = (file: File) => {
    setFileName(file.name);
    
    let simulatedInput: Array<Omit<ParsedRow, 'previousStock' | 'finalStock' | 'status'>> = [];
    
    // Mocking matching depending on common files loaded
    if (file.name.toLowerCase().endsWith('.pdf')) {
      simulatedInput = [
        // Match existing item 'ENXADA'
        { code: '000016', name: 'ENXADA', category: 'Ferramentas', unit: 'Peça', stockAdded: 50, purchasePrice: 130, sellingPrice: 220, supplierName: 'Importações Maputo' },
        // Match existing item 'VARÃO DE FERRO NERVURADO 10 MM'
        { code: '000021', name: 'VARÃO DE FERRO NERVURADO 10 MM', category: 'Metais', unit: 'Peça', stockAdded: 30, purchasePrice: 380, sellingPrice: 580, supplierName: 'Importações Maputo' },
        // Match existing item 'CHAPA DE ZINCO (SIMPLES)'
        { code: '000011', name: 'CHAPA DE ZINCO (SIMPLES)', category: 'Materiais de Construção', unit: 'Peça', stockAdded: 45, purchasePrice: 450, sellingPrice: 680, supplierName: 'Ferragens Nampula' },
        // New item that doesn't exist
        { code: '000022', name: 'LONA PLÁSTICA GROSSA BRANCA 4X50M', category: 'Acessórios', unit: 'Rolo', stockAdded: 15, purchasePrice: 1800, sellingPrice: 2600, supplierName: 'Ferragens Nampula' }
      ];
    } else {
      // simulated Excel/CSV file reading
      simulatedInput = [
        // Match existing items
        { code: '000019', name: 'PREGOS DE CHAPA DE ZINCO 3"', category: 'Materiais de Construção', unit: 'Peça', stockAdded: 80, purchasePrice: 180, sellingPrice: 280, supplierName: 'Ferragens Nampula' },
        { code: '000016', name: 'ENXADA', category: 'Ferramentas', unit: 'Peça', stockAdded: 40, purchasePrice: 130, sellingPrice: 220, supplierName: 'Importações Maputo' },
        // New items
        { code: '000023', name: 'SACO DA RÁFIA BLUE STRIPS 1X1000', category: 'Acessórios', unit: 'Peça', stockAdded: 1200, purchasePrice: 9, sellingPrice: 15, supplierName: 'Sementes e Lonas do Niassa' },
        { code: '000024', name: 'CATANA TRADICIONAL CABO MADEIRA FEISU', category: 'Ferramentas', unit: 'Peça', stockAdded: 150, purchasePrice: 140, sellingPrice: 240, supplierName: 'Serralharia Ribáuè' }
      ];
    }

    processRawRecords(simulatedInput);
    setMappingFeedback(`Ficheiro de notas de compra "${file.name}" importado e cruzado com o Silo Central. Auditados ${simulatedInput.length} produtos.`);
  };

  // Interactive inline corrections
  const handleUpdateCell = (index: number, field: keyof ParsedRow, val: any) => {
    const backup = [...parsedRows];
    
    if (field === 'stockAdded' || field === 'purchasePrice' || field === 'sellingPrice') {
      const numVal = Number(val) || 0;
      backup[index][field] = numVal as any;
      if (field === 'stockAdded') {
        backup[index].finalStock = backup[index].previousStock + numVal;
      }
    } else {
      (backup[index] as any)[field] = val;
    }
    setParsedRows(backup);
  };

  // Complete and commit changes to parent database
  const handleCommitImport = () => {
    const changesToApply = parsedRows.filter(row => row.status !== 'NAO_ALTERADO');
    if (changesToApply.length === 0) {
      alert("Cancelado: Nenhuma alteração foi realizada (todas as linhas estão como 'Não Alterado').");
      return;
    }

    // Convert rows back to Product schema representation
    const updatedProducts: Product[] = [];

    // 1. Process existing products with restocks/edits
    // 2. Add brand-new products
    parsedRows.forEach(row => {
      // Find exact matches currently in products DB
      const originalProduct = products.find(p => p.code === row.code || p.name.trim().toUpperCase() === row.name.toUpperCase());
      
      if (originalProduct) {
        updatedProducts.push({
          ...originalProduct,
          category: row.category,
          unit: row.unit,
          stock: row.finalStock, // update to calculated final stock (prev + added)
          purchasePrice: row.purchasePrice,
          sellingPrice: row.sellingPrice,
          supplierName: row.supplierName || originalProduct.supplierName
        });
      } else if (row.status === 'NOVO_PRODUTO') {
        updatedProducts.push({
          id: 'prod_' + Math.random().toString(36).substr(2, 9),
          code: row.code,
          name: row.name,
          category: row.category,
          unit: row.unit,
          stock: row.finalStock,
          minStock: Math.round(row.finalStock * 0.2) || 5,
          purchasePrice: row.purchasePrice,
          sellingPrice: row.sellingPrice,
          supplierName: row.supplierName
        });
      } else {
        // Unchanged
        const target = products.find(p => p.code === row.code);
        if (target) updatedProducts.push(target);
      }
    });

    // Make sure we include products that aren't in parsedRows just in case
    products.forEach(p => {
      if (!updatedProducts.some(up => up.code === p.code || up.id === p.id)) {
        updatedProducts.push(p);
      }
    });

    // Final robust deduplication by ID and Code to eliminate any duplicate elements
    const uniqueMap = new Map<string, Product>();
    updatedProducts.forEach(p => {
      if (p && p.id) {
        uniqueMap.set(p.id, p);
      }
    });
    const finalUniqueProducts = Array.from(uniqueMap.values());

    onImportCompleted(finalUniqueProducts);
    
    setFileName(null);
    setParsedRows([]);
    setMappingFeedback(null);
    alert(`⚡ AUDITORIA COMERCIAL FINALIZADA!\n\nLançado com sucesso no estoque total de Ribáuè.`);
  };

  // RELATÓRIO DO INVENTÁRIO (PDF GENERATOR DE RECEBIMENTO DE MERCADORIA)
  const downloadBalançoPDF = () => {
    const doc = new jsPDF() as any;
    
    // Header leaves space up to Y=62, so our standard content starts at Y=70
    let currentY = 70;
    
    // Draw Summary Cards
    const totalReposicoes = parsedRows.filter(r => r.status === 'REPOSICAO').length;
    const totalNovos = parsedRows.filter(r => r.status === 'NOVO_PRODUTO').length;
    const totalNaoAlterados = parsedRows.filter(r => r.status === 'NAO_ALTERADO').length;

    doc.setFillColor(243, 244, 246);
    doc.rect(14, currentY, 182, 18, 'F');
    doc.setTextColor(31, 41, 55);
    doc.setFontSize(9.5);
    doc.setFont("helvetica", "bold");
    doc.text(`Resumo do Documento Comercial:`, 18, currentY + 7);
    doc.setFont("helvetica", "normal");
    doc.text(`Produtos Reabastecidos: ${totalReposicoes}   |   Novos Portfólio: ${totalNovos}   |   Não Alterados: ${totalNaoAlterados}`, 18, currentY + 13);

    currentY += 25;

    // Build Table Rows
    const tableBody = parsedRows.map(row => [
      row.code,
      row.name,
      row.category,
      row.status === 'REPOSICAO' ? 'REPOSIÇÃO' : row.status === 'NOVO_PRODUTO' ? 'NOVO ITEM' : 'NÃO ALTERADO',
      `${row.previousStock} un`,
      `+ ${row.stockAdded} un`,
      `${row.finalStock} un`
    ]);

    autoTable(doc, {
      startY: currentY,
      margin: { left: 14, right: 14 },
      head: [['Código SKU', 'Descrição do Produto', 'Categoria', 'Estado', 'Stock Anterior', 'Adicionado', 'Total Disponível']],
      body: tableBody,
      theme: 'striped',
      headStyles: UNIFIED_TABLE_STYLES.headStyles,
      alternateRowStyles: UNIFIED_TABLE_STYLES.alternateRowStyles,
      styles: { fontSize: 8, cellPadding: 2.5 },
      columnStyles: { 
        0: { fontStyle: 'bold' }, 
        3: { fontStyle: 'bold', halign: 'center' }, 
        4: { halign: 'center' }, 
        5: { halign: 'center', fontStyle: 'bold' }, 
        6: { halign: 'center', fontStyle: 'bold' } 
      }
    });

    currentY = (doc as any).lastAutoTable.finalY + 20;

    if (currentY > 240) {
      doc.addPage();
      currentY = 70;
    }

    // Signatures block
    doc.setStrokeColor(156, 163, 175);
    doc.line(14, currentY, 90, currentY);
    doc.setFontSize(8);
    doc.text("Conferido por (Assinatura)", 52, currentY + 5, { align: 'center' });

    doc.line(116, currentY, 192, currentY);
    doc.text("Autorizado Gerente Geral", 154, currentY + 5, { align: 'center' });

    // Overlay Header & Footer on all pages dynamically
    const totalPagesCount = doc.internal.getNumberOfPages();
    for (let i = 1; i <= totalPagesCount; i++) {
      doc.setPage(i);
      drawCabecalhoDunor(doc, "AUTO-INVENTÁRIO E RECEPÇÃO DE MERCADORIA");
    }

    drawFooterDunor(doc);

    doc.save(`Inventario_Carga_Balanço_${new Date().toISOString().split('T')[0]}.pdf`);
  };

  // EXPORT BALANÇO EXCEL (NATIVE MOZAMBIQUE EXCEL COMPATIBLE WITH DECORATED HEADERS)
  const downloadBalançoExcel = () => {
    // Generate Semicolon layout mapping excel Portuguese formats
    let csvContent = "\uFEFF"; // BOM for Excel UTF-8 UTF-16
    csvContent += "CÓDIGO SKU;NOME COMERCIAL;CATEGORIA;ESTADO DO ITEM;STOCK ANTERIOR;QUANTIDADE RECEBIDA;STOCK FINAL ACUMULADO;PREÇO DE CUSTO (MT);PREÇO DE VENDA (MT)\r\n";
    
    parsedRows.forEach(row => {
      const statusLabel = row.status === 'REPOSICAO' 
        ? 'REPOSICAO DE ESTOQUE' 
        : row.status === 'NOVO_PRODUTO' 
          ? 'NOVO ADICIONADO PERMANENTE' 
          : 'NAO ALTERADO';
          
      csvContent += `${row.code};${row.name};${row.category};${statusLabel};${row.previousStock};${row.stockAdded};${row.finalStock};${row.purchasePrice};${row.sellingPrice}\r\n`;
    });

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `Inventario_Balanço_Entrada_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const filteredRows = parsedRows.filter(row => {
    if (activeFilterTab === 'todos') return true;
    if (activeFilterTab === 'reposicao') return row.status === 'REPOSICAO';
    if (activeFilterTab === 'novo') return row.status === 'NOVO_PRODUTO';
    return row.status === 'NAO_ALTERADO';
  });

  return (
    <div id="re-stock-module-root" className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm flex flex-col gap-6">
      
      <div className="flex justify-between items-start flex-wrap gap-4">
        <div>
          <h4 className="font-extrabold text-slate-800 text-sm md:text-base uppercase tracking-wider flex items-center gap-2">
            <Upload className="w-5 h-5 text-dunor-blue animate-bounce" /> Módulo de Entrada de Carga por Excel / PDF
          </h4>
          <p className="text-xs text-slate-500 font-medium mt-1">
            Cruza e audita arquivos de compras de produtos em PDF/Excel. O cérebro local reconhece itens duplicados, reabastece stock e sinaliza novidades comerciais.
          </p>
        </div>

        <button
          onClick={() => setPasteOption(!pasteOption)}
          className="bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs px-4 py-2.5 rounded-xl transition-all font-bold border border-slate-250 shrink-0"
        >
          {pasteOption ? 'Fechar Caixa de Texto' : 'Copiar & Colar Carga Excel'}
        </button>
      </div>

      {pasteOption && (
        <div className="p-4.5 bg-slate-50 border border-slate-200 rounded-2xl flex flex-col gap-3.5 animate-in slide-in-from-top-3">
          <label className="text-[10px] font-black tracking-wider text-slate-500 uppercase">Cole suas colunas copiadas diretamente da planilha Excel ou Bloco de Notas:</label>
          <div className="bg-slate-150 p-3 rounded-xl border border-slate-200 text-[10px] font-bold text-slate-600 leading-relaxed">
            <span className="text-dunor-blue font-black">Modelo de Colunas Aceitáveis (separado por TABs/Semicolons):</span><br/>
            CÓDIGO / SKU  |  NOME COMERCIAL  |  CATEGORIA  |  UNIDADE  |  QTD COMPRADA  | PREÇO DE CUSTO | PREÇO DE VENDA | FORNECEDOR
          </div>
          <textarea
            className="w-full p-3 font-mono text-xs border border-slate-250 rounded-xl bg-white h-28 text-slate-700 focus:outline-none focus:border-dunor-blue"
            placeholder="Ex: 000016&#9;ENXADA&#9;Ferramentas&#9;Peça&#9;150&#9;130&#9;220&#9;Importações Maputo"
            value={pasteContent}
            onChange={(e) => setPasteContent(e.target.value)}
          />
          <button
            onClick={handlePasteParse}
            className="bg-dunor-blue hover:bg-dunor-blue-dark text-white font-extrabold text-xs px-5 py-2.5 rounded-xl self-end transition-all shadow-md shadow-dunor-blue/15"
          >
            Processar Texto Colado
          </button>
        </div>
      )}

      {/* Upload Drag zone */}
      <div 
        onDragEnter={handleDrag}
        onDragOver={handleDrag}
        onDragLeave={handleDrag}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        className={`border-4 border-dashed rounded-3xl p-8 text-center cursor-pointer transition-all duration-150 flex flex-col items-center justify-center gap-3 ${
          dragActive 
            ? 'border-dunor-blue bg-dunor-blue/5 scale-[0.992]' 
            : 'border-slate-200 bg-slate-50/50 hover:bg-slate-50 hover:border-slate-350'
        }`}
      >
        <input 
          ref={fileInputRef}
          type="file" 
          accept=".xlsx,.xls,.csv,.pdf,.txt" 
          className="hidden" 
          onChange={handleFileChange}
        />
        
        <div className="w-12 h-12 bg-slate-100 border border-slate-200 rounded-2xl flex items-center justify-center text-slate-400">
          <Upload className="w-6 h-6 text-slate-500" />
        </div>

        <div>
          <p className="text-xs font-black text-slate-700">Arraste e solte o ficheiro de inventário em PDF ou Excel / CSV</p>
          <p className="text-[10.5px] text-slate-400 font-semibold mt-1">Carregar ficheiro simula a leitura de layout de faturas e notas de entrega de fornecedores locais</p>
        </div>
      </div>

      {mappingFeedback && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center gap-3 text-emerald-800 text-xs font-semibold animate-in slide-in-from-top-2">
          <Check className="w-5 h-5 text-emerald-600 shrink-0" />
          <span>{mappingFeedback}</span>
        </div>
      )}

      {/* Main comparative workspace */}
      {parsedRows.length > 0 && (
        <div className="flex flex-col gap-4 animate-in fade-in duration-200 border-2 border-slate-100 p-5 rounded-3xl bg-slate-50/30">
          
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 pb-3 border-b border-slate-200">
            <div>
              <h5 className="font-extrabold text-slate-800 text-xs uppercase tracking-wider">Detetalhamento do Balanço e Organização de Carga</h5>
              <p className="text-[10px] text-slate-400 font-bold uppercase mt-1">Sincronizado em tempo real com seu silo principal de mercadorias</p>
            </div>

            {/* Downloader Exports */}
            <div className="flex items-center gap-2">
              <button
                onClick={downloadBalançoPDF}
                className="bg-rose-50 border border-rose-100 hover:bg-rose-100/80 text-rose-700 text-[10.5px] font-black px-3.5 py-2 rounded-xl flex items-center gap-1.5 transition-all shadow-sm"
              >
                <FileText className="w-4 h-4 text-rose-500" /> Baixar PDF Inventário
              </button>
              <button
                onClick={downloadBalançoExcel}
                className="bg-emerald-50 border border-emerald-100 hover:bg-emerald-100/85 text-emerald-700 text-[10.5px] font-black px-3.5 py-2 rounded-xl flex items-center gap-1.5 transition-all shadow-sm"
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-500" /> Exportar Balanço Excel
              </button>
            </div>
          </div>

          {/* Interactive Categories/Filter Tabs */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              onClick={() => setActiveFilterTab('todos')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${activeFilterTab === 'todos' ? 'bg-dunor-blue text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-250'}`}
            >
              Todos ({parsedRows.length})
            </button>
            <button
              onClick={() => setActiveFilterTab('reposicao')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${activeFilterTab === 'reposicao' ? 'bg-indigo-600 text-white' : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100'}`}
            >
              Reposição Reastocada ({parsedRows.filter(r => r.status === 'REPOSICAO').length})
            </button>
            <button
              onClick={() => setActiveFilterTab('novo')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${activeFilterTab === 'novo' ? 'bg-amber-600 text-white' : 'bg-amber-50 text-amber-700 hover:bg-amber-100'}`}
            >
              Novos Adicionados ({parsedRows.filter(r => r.status === 'NOVO_PRODUTO').length})
            </button>
            <button
              onClick={() => setActiveFilterTab('nao_alterado')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${activeFilterTab === 'nao_alterado' ? 'bg-slate-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
            >
              Não Alterados ({parsedRows.filter(r => r.status === 'NAO_ALTERADO').length})
            </button>
          </div>

          {/* Comparative Table */}
          <div className="border border-slate-200 rounded-2xl overflow-x-auto bg-white max-h-[350px] shadow-sm">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-[#FAFBFD] border-b border-slate-200 sticky top-0 font-black text-[9px] tracking-wider uppercase text-slate-400">
                <tr>
                  <th className="p-3 pl-4">Código SKU</th>
                  <th className="p-3">Nome / Detalhamento</th>
                  <th className="p-3">Categoria</th>
                  <th className="p-3 text-center">Estado Auditoria</th>
                  <th className="p-3 text-center bg-slate-50/70">Estoque Anterior</th>
                  <th className="p-3 text-center bg-dunor-blue/5">Carga Recebida</th>
                  <th className="p-3 text-center bg-emerald-50/20">Novo Estoque</th>
                  <th className="p-3 text-right">Custo Unit</th>
                  <th className="p-3 text-right">Venda Unit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-semibold text-slate-700">
                {filteredRows.map((row, idx) => {
                  const globalIdx = parsedRows.findIndex(r => r.code === row.code && r.name === row.name);
                  
                  return (
                    <tr key={idx} className="hover:bg-slate-50/40">
                      <td className="p-2.5 pl-4 font-black text-dunor-blue">{row.code}</td>
                      <td className="p-2.5 font-bold text-slate-800 tracking-tight">{row.name}</td>
                      <td className="p-2.5">
                        <span className="text-slate-500 font-semibold bg-slate-100 px-2 py-0.5 rounded text-[10px]">
                          {row.category}
                        </span>
                      </td>
                      <td className="p-2.5 text-center">
                        {row.status === 'REPOSICAO' && (
                          <span className="inline-flex items-center gap-1.5 text-[9px] font-black text-indigo-700 bg-indigo-50 border border-indigo-100 px-2.5 py-0.5 rounded-md">
                            <RefreshCw className="w-2.5 h-2.5 shrink-0" /> REPOSIÇÃO
                          </span>
                        )}
                        {row.status === 'NOVO_PRODUTO' && (
                          <span className="inline-flex items-center gap-1.5 text-[9px] font-black text-amber-700 bg-amber-50 border border-amber-100 px-2.5 py-0.5 rounded-md">
                            <Plus className="w-2.5 h-2.5 shrink-0" /> NOVO ADICIONADO
                          </span>
                        )}
                        {row.status === 'NAO_ALTERADO' && (
                          <span className="inline-flex items-center gap-1.5 text-[9px] font-black text-slate-500 bg-slate-100 border border-slate-200 px-2.5 py-0.5 rounded-md">
                            NÃO ALTERADO
                          </span>
                        )}
                      </td>
                      <td className="p-2.5 text-center font-bold bg-slate-50/70 text-slate-500">{row.previousStock} {row.unit}s</td>
                      <td className="p-2.5 text-center bg-dunor-blue/5">
                        {row.status === 'NAO_ALTERADO' ? (
                          <span className="text-slate-400 font-bold">0 {row.unit}s</span>
                        ) : (
                          <input 
                            type="number"
                            value={row.stockAdded === 0 ? '' : row.stockAdded}
                            onChange={(e) => handleUpdateCell(globalIdx, 'stockAdded', e.target.value)}
                            className="p-1 border border-indigo-200 bg-white rounded-lg text-xs font-black text-indigo-700 w-16 text-center"
                            placeholder="0"
                          />
                        )}
                      </td>
                      <td className="p-2.5 text-center font-black bg-emerald-50/20 text-emerald-800">{row.finalStock} {row.unit}s</td>
                      <td className="p-2.5 text-right font-medium">
                        <input 
                          type="number"
                          value={row.purchasePrice === 0 ? '' : row.purchasePrice}
                          onChange={(e) => handleUpdateCell(globalIdx, 'purchasePrice', e.target.value)}
                          className="p-1 border border-slate-200 bg-white rounded-lg text-xs font-bold text-slate-600 w-16 text-right"
                          placeholder="0"
                        />
                      </td>
                      <td className="p-2.5 text-right font-black text-slate-800">
                        <input 
                          type="number"
                          value={row.sellingPrice === 0 ? '' : row.sellingPrice}
                          onChange={(e) => handleUpdateCell(globalIdx, 'sellingPrice', e.target.value)}
                          className="p-1 border border-emerald-200 bg-white rounded-lg text-xs font-black text-slate-800 w-16 text-right"
                          placeholder="0"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Action commit footer */}
          <div className="flex justify-between items-center bg-white p-4.5 rounded-2xl border border-slate-200/50 mt-2">
            <span className="text-[10.5px] font-bold text-slate-500">
              Detectamos <strong className="text-slate-800">{parsedRows.filter(r => r.status === 'REPOSICAO').length} repetições</strong> a atualizar e <strong className="text-slate-800">{parsedRows.filter(r => r.status === 'NOVO_PRODUTO').length} novos itens</strong> a injetar no silo.
            </span>
            <div className="flex gap-2.5">
              <button
                onClick={() => setParsedRows([])}
                className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs px-5 py-2.5 rounded-xl transition-all"
              >
                Cancelar Tudo
              </button>
              <button
                onClick={handleCommitImport}
                className="bg-dunor-blue hover:bg-dunor-blue-dark text-white font-black text-xs px-6 py-2.5 rounded-xl flex items-center gap-1.5 transition-all shadow-md shadow-dunor-blue/20"
              >
                <Check className="w-4 h-4" /> Confirmar Entrada no Silo (Atualizar Banco)
              </button>
            </div>
          </div>

        </div>
      )}

    </div>
  );
}
