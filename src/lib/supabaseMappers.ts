export function productToSupabase(p: any) {
  return {
    id: p.id,
    codigo: p.code,
    nome: p.name,
    categoria: p.category,
    unidade: p.unit,
    stock: p.stock,
    min_stock: p.minStock,
    preco_compra: p.purchasePrice,
    preco_venda: p.sellingPrice,
    fornecedor_id: p.supplierId || null,
    fornecedor_nome: p.supplierName || null,
  };
}

export function productFromSupabase(row: any) {
  return {
    id: row.id,
    code: row.codigo,
    name: row.nome,
    category: row.categoria,
    unit: row.unidade,
    stock: row.stock,
    minStock: row.min_stock,
    purchasePrice: row.preco_compra,
    sellingPrice: row.preco_venda,
    supplierId: row.fornecedor_id,
    supplierName: row.fornecedor_nome,
  };
}

export function supplierToSupabase(s: any) {
  return {
    id: s.id,
    nome: s.nome,
    nuit: s.nuit,
    contacto: s.contacto,
    local: s.local,
    produtos: s.produtos,
    horario: s.horario,
    email: s.email || null,
    funcionarios: s.funcionarios ? JSON.stringify(s.funcionarios) : '[]',
  };
}

export function supplierFromSupabase(row: any) {
  let funcionarios = [];
  if (row.funcionarios) {
    try {
      funcionarios = typeof row.funcionarios === 'string' ? JSON.parse(row.funcionarios) : row.funcionarios;
    } catch {
      funcionarios = [];
    }
  }
  return {
    id: row.id,
    nome: row.nome,
    nuit: row.nuit,
    contacto: row.contacto,
    local: row.local,
    produtos: row.produtos,
    horario: row.horario,
    email: row.email,
    funcionarios,
  };
}

export function customerToSupabase(c: any) {
  return {
    id: c.id,
    nome: c.name,
    telefone: c.phone || null,
    email: c.email || null,
    endereco: c.address || null,
    limite_credito: c.creditLimit,
    historico_saldo: c.balanceHistory ? JSON.stringify(c.balanceHistory) : '[]',
    parcelas: c.installments ? JSON.stringify(c.installments) : '[]',
  };
}

export function customerFromSupabase(row: any) {
  let balanceHistory = [];
  if (row.historico_saldo) {
    try {
      balanceHistory = typeof row.historico_saldo === 'string' ? JSON.parse(row.historico_saldo) : row.historico_saldo;
    } catch {
      balanceHistory = [];
    }
  }
  let installments = [];
  if (row.parcelas) {
    try {
      installments = typeof row.parcelas === 'string' ? JSON.parse(row.parcelas) : row.parcelas;
    } catch {
      installments = [];
    }
  }
  return {
    id: row.id,
    name: row.nome,
    phone: row.telefone,
    email: row.email,
    address: row.endereco,
    creditLimit: row.limite_credito,
    balanceHistory,
    installments,
  };
}

export function saleToSupabase(s: any) {
  return {
    id: s.id,
    numero_venda: s.saleNumber,
    data: s.date,
    itens: s.items ? JSON.stringify(s.items) : '[]',
    total: s.total,
    metodo_pagamento: s.paymentMethod,
    cliente_nome: s.customerName || null,
    cliente_id: s.customerId || null,
    operador: s.operator,
    taxa_movel: s.mobileFee || 0,
    observacao: s.observation || null,
    valor_recebido: s.receivedAmount || 0,
    troco: s.change || 0,
  };
}

export function saleFromSupabase(row: any) {
  let items = [];
  if (row.itens) {
    try {
      items = typeof row.itens === 'string' ? JSON.parse(row.itens) : row.itens;
    } catch {
      items = [];
    }
  }
  return {
    id: row.id,
    saleNumber: row.numero_venda,
    date: row.data,
    items,
    total: row.total,
    paymentMethod: row.metodo_pagamento,
    customerName: row.cliente_nome,
    customerId: row.cliente_id,
    operator: row.operador,
    mobileFee: row.taxa_movel,
    observation: row.observacao,
    receivedAmount: row.valor_recebido,
    change: row.troco,
  };
}

export function userToSupabase(u: any) {
  return {
    id: u.id,
    username: u.username,
    nome: u.name,
    cargo: u.cargo,
    senha: u.password || null,
  };
}

export function userFromSupabase(row: any) {
  return {
    id: row.id,
    username: row.username,
    name: row.nome,
    cargo: row.cargo,
    password: row.senha,
  };
}

export function cashSessionToSupabase(cs: any) {
  return {
    id: cs.id,
    numero_sessao: cs.sessionNumber,
    aberto_em: cs.openedAt,
    fechado_em: cs.closedAt || null,
    saldo_abertura: cs.openingBalance,
    saldo_esperado: cs.expectedBalance,
    total_vendas: cs.totalSales,
    total_sangrias: cs.totalSangrias,
    total_suprimentos: cs.totalSuprimentos,
    movimentos: cs.movements ? JSON.stringify(cs.movements) : '[]',
    status: cs.status,
    vendas_por_metodo: cs.salesByMethod ? JSON.stringify(cs.salesByMethod) : '{}',
  };
}

export function cashSessionFromSupabase(row: any) {
  let movements = [];
  if (row.movimentos) {
    try {
      movements = typeof row.movimentos === 'string' ? JSON.parse(row.movimentos) : row.movimentos;
    } catch {
      movements = [];
    }
  }
  let salesByMethod = {};
  if (row.vendas_por_metodo) {
    try {
      salesByMethod = typeof row.vendas_por_metodo === 'string' ? JSON.parse(row.vendas_por_metodo) : row.vendas_por_metodo;
    } catch {
      salesByMethod = {};
    }
  }
  return {
    id: row.id,
    sessionNumber: row.numero_sessao,
    openedAt: row.aberto_em,
    closedAt: row.fechado_em,
    openingBalance: row.saldo_abertura,
    expectedBalance: row.saldo_esperado,
    totalSales: row.total_vendas,
    totalSangrias: row.total_sangrias,
    totalSuprimentos: row.total_suprimentos,
    movements,
    status: row.status,
    salesByMethod,
  };
}

export function activityLogToSupabase(al: any) {
  return {
    id: al.id,
    timestamp: al.timestamp,
    tipo: al.type,
    descricao: al.description,
  };
}

export function activityLogFromSupabase(row: any) {
  return {
    id: row.id,
    timestamp: row.timestamp,
    type: row.tipo,
    description: row.descricao,
  };
}
