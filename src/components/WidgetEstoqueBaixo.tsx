import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Truck, AlertTriangle, Search, ShoppingBag, Check, ShieldAlert, ArrowRight } from 'lucide-react';
import { Product } from '../types';

interface WidgetEstoqueBaixoProps {
  products: Product[];
  onNavigate: (tab: 'painel' | 'caixa' | 'clientes' | 'estoque' | 'gestao' | 'relatorios' | 'admin', subtab?: string) => void;
}

export function WidgetEstoqueBaixo({ products, onNavigate }: WidgetEstoqueBaixoProps) {
  const [searchTerm, setSearchTerm] = useState('');

  // Filter products where current stock is equal to or less than the minimum stock
  const lowStockProductsMap = new Map<string, Product>();
  products
    .filter((p) => p && p.stock <= p.minStock)
    .forEach((p) => {
      if (p.id) {
        lowStockProductsMap.set(p.id, p);
      }
    });

  const lowStockProducts = Array.from(lowStockProductsMap.values());

  // Apply search filtering
  const filteredProducts = lowStockProducts.filter((p) =>
    p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (p.code && p.code.includes(searchTerm)) ||
    (p.supplierName && p.supplierName.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const handleReposter = (prod: Product) => {
    onNavigate('gestao', 'compras');
    const supplierInfo = prod.supplierName ? ` com o fornecedor "${prod.supplierName}"` : '';
    alert(
      `Direcionando para o Módulo de Gestão & Compras!\nRecomendado solicitar cotação de reposição para o produto: "${prod.name}"${supplierInfo}.`
    );
  };

  // Spring transition profile matching physical specs
  const cardSpring = {
    type: 'spring' as const,
    stiffness: 260,
    damping: 20,
  };

  const buttonSpring = {
    type: 'spring' as const,
    stiffness: 400,
    damping: 15,
  };

  return (
    <div 
      id="widget-estoque-critico-complexo" 
      className="border-2 border-amber-200 bg-amber-50/10 rounded-3xl p-5 md:p-6 shadow-md shadow-amber-500/5 flex flex-col gap-4.5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-amber-200/60 pb-3">
        <div className="flex items-center gap-2.5">
          <span className="p-2 bg-amber-500/10 text-amber-700 rounded-xl flex items-center justify-center">
            <Truck className="w-5 h-5 text-amber-700" />
          </span>
          <div>
            <h4 className="font-extrabold text-[#111827] text-sm md:text-base leading-none">
              Widget de Reposição & Fornecedores
            </h4>
            <p className="text-[10.5px] text-slate-500 font-semibold mt-1">
              Produtos com estoque crítico e atalhos de reposição de fornecedor em Ribáuè.
            </p>
          </div>
        </div>
        <span className="text-[10px] self-start sm:self-center font-black bg-amber-500/15 text-amber-800 px-3 py-1 rounded-xl uppercase tracking-wider">
          {lowStockProducts.length} Alertas Ativos
        </span>
      </div>

      {lowStockProducts.length > 0 && (
        <div className="relative">
          <span className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
            <Search className="h-4 w-4 text-slate-400" />
          </span>
          <input
            type="text"
            placeholder="Filtrar por produto, SKU ou fornecedor..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2.5 text-xs bg-white border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-amber-500/30 text-slate-700 font-medium placeholder-slate-400 shadow-inner"
          />
        </div>
      )}

      <div className="flex flex-col gap-3.5 overflow-y-auto max-h-[300px] pr-1 scrollbar-thin scrollbar-thumb-slate-250">
        {filteredProducts.map((prod, index) => {
          const isZeroStock = prod.stock === 0;
          const statusPercent = Math.min(100, Math.max(0, (prod.stock / (prod.minStock || 1)) * 100));
          
          return (
            <motion.div
              key={prod.id}
              initial={{ opacity: 0, y: 15, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ ...cardSpring, delay: index * 0.04 }}
              whileHover={{ scale: 1.018, y: -2 }}
              className={`p-4 border rounded-2xl flex flex-col md:flex-row justify-between md:items-center gap-4 hover:shadow-md transition-shadow duration-300 bg-white ${
                isZeroStock
                  ? 'border-red-200 hover:border-red-300'
                  : 'border-slate-200 hover:border-amber-300'
              }`}
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                  <span className="text-[9px] font-mono font-bold text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-150">
                    SKU: {prod.code}
                  </span>
                  <span className="text-[9px] font-bold bg-dunor-blue/5 text-dunor-blue px-2 py-0.5 rounded-md uppercase">
                    {prod.category}
                  </span>
                </div>
                
                <h5 className="font-extrabold text-slate-800 text-sm leading-tight tracking-tight mb-2">
                  {prod.name}
                </h5>

                <div className="flex flex-wrap items-center gap-y-1.5 gap-x-4 text-xs font-bold text-slate-500 mb-2">
                  <span className="flex items-center gap-1">
                    Estoque: 
                    <strong className={`font-black ${isZeroStock ? 'text-dunor-red' : 'text-amber-600'}`}>
                      {prod.stock} {prod.unit}
                    </strong>
                  </span>
                  <span className="w-1.5 h-1.5 rounded-full bg-slate-200"></span>
                  <span>
                    Estoque Mínimo: <strong>{prod.minStock} {prod.unit}</strong>
                  </span>
                </div>

                <div className="w-full bg-slate-150 rounded-full h-1 mt-1.5 overflow-hidden">
                  <div 
                    className={`h-full rounded-full transition-all duration-300 ${isZeroStock ? 'bg-dunor-red' : 'bg-amber-500'}`}
                    style={{ width: `${statusPercent}%` }}
                  />
                </div>

                <div className="mt-3.5 flex items-center gap-1.5 text-emerald-800 bg-emerald-50 border border-emerald-100 px-2 py-0.5 rounded-md font-semibold text-[11px] w-fit">
                  <Truck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span className="line-clamp-1">
                    Fornecedor: <span className="font-bold">{prod.supplierName || 'Fornecedor Sede'}</span>
                  </span>
                </div>
              </div>

              <div className="shrink-0 flex items-center">
                <motion.button
                  whileHover={{ scale: 1.04 }}
                  whileTap={{ scale: 0.96 }}
                  transition={buttonSpring}
                  onClick={() => handleReposter(prod)}
                  className="w-full md:w-auto text-center bg-amber-600 hover:bg-amber-700 text-white font-black text-[10.5px] uppercase tracking-wider py-2.5 px-4.5 rounded-xl flex items-center justify-center gap-1.5 shadow-md shadow-amber-600/10 hover:shadow-lg hover:shadow-amber-600/20 active:scale-95 transition-all self-stretch md:self-center"
                >
                  <ShoppingBag className="w-3.5 h-3.5" /> Repor
                </motion.button>
              </div>
            </motion.div>
          );
        })}

        {lowStockProducts.length === 0 && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={cardSpring}
            className="text-center py-10 bg-white border border-slate-150 rounded-2xl p-6 shadow-inner"
          >
            <Check className="w-10 h-10 mx-auto mb-2.5 text-emerald-500" />
            <h6 className="font-extrabold text-slate-700 text-xs uppercase tracking-wider">
              Estoque Totalmente Abastecido
            </h6>
            <p className="text-[11px] text-slate-400 font-bold mt-1">
              Todos os produtos residem com quantidades confortáveis acima do estoque mínimo.
            </p>
          </motion.div>
        )}

        {lowStockProducts.length > 0 && filteredProducts.length === 0 && (
          <div className="text-center py-10 bg-white border border-slate-150 rounded-2xl p-6 shadow-inner flex flex-col items-center justify-center gap-1.5">
            <span className="text-xl">🔍</span>
            <p className="text-xs text-slate-500 font-medium">Nenhum produto em estoque crítico corresponde à busca.</p>
          </div>
        )}
      </div>
    </div>
  );
}
