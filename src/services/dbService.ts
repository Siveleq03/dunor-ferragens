import { Product, Customer, Sale, CashSession, Quotation, PurchaseBudget, Loan, DailySummary, User, ActivityLog, Expense, InternalUse, Supplier } from '../types';
import { INITIAL_PRODUCTS, INITIAL_CUSTOMERS, INITIAL_USERS, INITIAL_DAILY_REPORTS } from '../seedData';
import { supabase } from '../lib/supabaseClient';
import {
  productToSupabase, productFromSupabase,
  supplierToSupabase, supplierFromSupabase,
  customerToSupabase, customerFromSupabase,
  saleToSupabase, saleFromSupabase,
  userToSupabase, userFromSupabase,
  cashSessionToSupabase, cashSessionFromSupabase,
  activityLogToSupabase, activityLogFromSupabase
} from '../lib/supabaseMappers';

let isOnline = false;
function updateStatus(status: boolean, errorMsg: string | null = null) {
  const previousOnline = isOnline;
  if (isOnline !== status) {
    isOnline = status;
  }
  window.dispatchEvent(new CustomEvent('supabase-status', { detail: { online: status, error: errorMsg } }));
  if (status && !previousOnline) {
    setTimeout(() => {
      dbService.processSyncQueue().catch(err => console.error("Erro ao sincronizar fila offline:", err));
    }, 100);
  }
}

function getTableName(storeName: string): string {
  switch (storeName) {
    case 'products':
    case 'dunor_products_hq_v2':
      return 'products';
    case 'customers':
    case 'dunor_customers':
      return 'customers';
    case 'sales':
    case 'dunor_sales':
      return 'sales';
    case 'sessions':
    case 'dunor_sessions':
    case 'cash_sessions':
      return 'cash_sessions';
    case 'users':
    case 'dunor_users':
    case 'usuarios':
      return 'usuarios';
    case 'logs':
    case 'dunor_logs':
    case 'activity_logs':
      return 'activity_logs';
    case 'fornecedores':
    case 'dunor_fornecedores':
    case 'suppliers':
      return 'suppliers';
    default:
      return storeName;
  }
}

function mapToSupabase(storeName: string, item: any): any {
  const table = getTableName(storeName);
  switch (table) {
    case 'products': return productToSupabase(item);
    case 'suppliers': return supplierToSupabase(item);
    case 'sales': return saleToSupabase(item);
    case 'customers': return customerToSupabase(item);
    case 'usuarios': return userToSupabase(item);
    case 'cash_sessions': return cashSessionToSupabase(item);
    case 'activity_logs': return activityLogToSupabase(item);
    default: return item;
  }
}

function mapFromSupabase(storeName: string, row: any): any {
  const table = getTableName(storeName);
  switch (table) {
    case 'products': return productFromSupabase(row);
    case 'suppliers': return supplierFromSupabase(row);
    case 'sales': return saleFromSupabase(row);
    case 'customers': return customerFromSupabase(row);
    case 'usuarios': return userFromSupabase(row);
    case 'cash_sessions': return cashSessionFromSupabase(row);
    case 'activity_logs': return activityLogFromSupabase(row);
    default: return row;
  }
}

const KEY_PRODUCTS = 'dunor_products_hq_v2';
const KEY_CUSTOMERS = 'dunor_customers';
const KEY_SALES = 'dunor_sales';
const KEY_SESSIONS = 'dunor_sessions';
const KEY_QUOTATIONS = 'dunor_quotations';
const KEY_BUDGETS = 'dunor_budgets';
const KEY_LOANS = 'dunor_loans';
const KEY_USERS = 'dunor_users';
const KEY_DAILY_REPORTS = 'dunor_daily_reports';
const KEY_LOGS = 'dunor_logs';
const KEY_EXPENSES = 'dunor_expenses';
const KEY_INTERNAL_USE = 'dunor_internal_use';
const KEY_POUPANCA = 'dunor_poupanca';

export const INITIAL_CATEGORIES = Array.from(new Set(INITIAL_PRODUCTS.map(p => p.category))).sort();

export function normalizarCodigo(codigo: string | number): string {
  let str = String(codigo);
  return str.startsWith("01") ? str.replace("01", "00") : str;
}

export const FORNECEDORES_OFICIAIS: Supplier[] = [
  {
    id: 'f1',
    nome: 'JIMALE COMERCIAL',
    nuit: '158 180 030',
    contacto: '+258 870300221 / +258 847090262',
    local: 'Cidade de Nampula, Av. do Trabalho, Namutequeliaua, Próximo da Padaria Nampula',
    produtos: 'Produtos diversos, chapas de ferro, chapas simples, catanas, enxadas, tintas, entre outros.',
    horario: '08:00 - 17:00'
  },
  {
    id: 'f2',
    nome: 'IBRAHM MOHAMED AHMED, EI',
    nuit: '164 913 937',
    contacto: '+258 878899773',
    local: 'Cidade de Nampula, Av. das F.P.L.M., Bairro Muahivire-Faina',
    produtos: 'Materiais diversos, discos, enxadas, chapas simples, cantoneira, tubos de ferro, chapa de ferro, entre outros.',
    horario: '08:00 - 17:00'
  },
  {
    id: 'f3',
    nome: 'SIYAD COMERCIAL',
    nuit: '175 302 417',
    contacto: '+258 871346266',
    local: 'Cidade de Nampula, Av. do Trabalho, Bairro de Namicopo, Próximo à Loja INGCO',
    produtos: 'Chapas simples, discos, entre outros produtos.',
    horario: '08:00 - 17:00'
  },
  {
    id: 'f4',
    nome: 'SHIV COMERCIAL',
    nuit: '300 273 459',
    contacto: '+258 871728298',
    local: 'Cidade de Nampula, Av. Paulo S. Kankhomba, Bairro Central, Via da Redonda, próximo aos Correios',
    produtos: 'Sacos ráfia, baldes, bacias, copos e panelas.',
    horario: '08:00 - 17:00'
  },
  {
    id: 'f5',
    nome: 'ABDRIRIZAK MOHAMED ALI',
    nuit: '152 187 815',
    contacto: '+258 845134446',
    local: 'Cidade de Nampula, Av. do Trabalho, Bairro de Namicopo, Próximo à Loja INGCO',
    produtos: 'Chapas de ferro, discos, entre outros materiais.',
    horario: '08:00 - 17:00'
  },
  {
    id: 'f6',
    nome: 'GANT TRADING, SOCIEDADE UNIPESSOAL, LDA',
    nuit: '401 590 242',
    contacto: '+258 867379222',
    email: 'ganttradsunip@gmail.com',
    local: 'Cidade de Nampula, Av. do Trabalho, Próximo das Bombas Êxito, cruzamento da Resta',
    produtos: 'Chapas de ferro, chapas simples, varão, cantoneira e barras.',
    horario: '08:00 - 17:00'
  },
  {
    id: 'f7',
    nome: 'DOYOW COMERCIAL',
    nuit: '160 393 238',
    contacto: '+258 849125000',
    local: 'Cidade de Nampula, Av./Rua Daniel Napatima, Bairro Central, Próximo da Redonda',
    produtos: 'Esfregonas e produtos de uso doméstico.',
    horario: '08:00 - 17:00'
  },
  {
    id: 'f8',
    nome: 'CONSTRUÇÃO & DESIGN, LDA (Loja INGCO)',
    nuit: '402 085 959',
    contacto: '+258 871118111',
    local: 'Cidade de Nampula, Av. do Trabalho, Bairro Namicopo',
    produtos: 'Maquinário diverso, discos, rebarbadeira, entre outros.',
    horario: '08:00 - 17:00'
  },
  {
    id: 'f9',
    nome: 'MUSA UNIDADE, EI',
    nuit: '183 754 726',
    contacto: '+258 861690088',
    local: 'Cidade de Nampula, Av. do Trabalho, Zona da Faina',
    produtos: 'Chapas simples e varões.',
    horario: '08:00 - 17:00'
  }
];

const OFFICIAL_SUP_NAMES = FORNECEDORES_OFICIAIS.map(f => f.nome);

interface QueueItem {
  id: string;
  type: 'put' | 'putAll' | 'delete' | 'clear';
  storeName: string;
  payload: any;
  timestamp: number;
}

function getSyncQueue(): QueueItem[] {
  const raw = localStorage.getItem('dunor_sync_queue');
  if (!raw) return [];
  try {
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

function saveSyncQueue(queue: QueueItem[]) {
  localStorage.setItem('dunor_sync_queue', JSON.stringify(queue));
}

function addToSyncQueue(type: 'put' | 'putAll' | 'delete' | 'clear', storeName: string, payload: any) {
  const queue = getSyncQueue();
  const newItem: QueueItem = {
    id: Math.random().toString(36).substring(2, 9) + Date.now(),
    type,
    storeName,
    payload,
    timestamp: Date.now()
  };
  queue.push(newItem);
  saveSyncQueue(queue);
  console.log(`Operação [${type}] na store "${storeName}" adicionada à fila de sincronização offline.`);
}

function isSupabaseConfigured(): boolean {
  const url = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
  return !!(url && key && url !== 'https://your-project.supabase.co' && key !== 'your-anon-key');
}

function getLocalStorageKey(storeName: string): string {
  switch (storeName) {
    case 'products':
    case 'dunor_products_hq_v2':
      return KEY_PRODUCTS;
    case 'customers':
    case 'dunor_customers':
      return KEY_CUSTOMERS;
    case 'sales':
    case 'dunor_sales':
      return KEY_SALES;
    case 'sessions':
    case 'dunor_sessions':
      return KEY_SESSIONS;
    case 'quotations':
    case 'dunor_quotations':
      return KEY_QUOTATIONS;
    case 'budgets':
    case 'dunor_budgets':
      return KEY_BUDGETS;
    case 'loans':
    case 'dunor_loans':
      return KEY_LOANS;
    case 'users':
    case 'dunor_users':
      return KEY_USERS;
    case 'daily_reports':
    case 'dunor_daily_reports':
      return KEY_DAILY_REPORTS;
    case 'logs':
    case 'dunor_logs':
      return KEY_LOGS;
    case 'expenses':
    case 'dunor_expenses':
      return KEY_EXPENSES;
    case 'internal_use':
    case 'dunor_internal_use':
      return KEY_INTERNAL_USE;
    case 'poupanca':
    case 'dunor_poupanca':
      return KEY_POUPANCA;
    case 'fornecedores':
    case 'dunor_fornecedores':
      return 'dunor_fornecedores';
    case 'categories':
    case 'dunor_categories_hq_v2':
      return 'dunor_categories_hq_v2';
    default:
      return storeName;
  }
}

export const dbService = {
  // --- OFFLINE WRITES SYNCHRONIZATION QUEUE ---
  async processSyncQueue(): Promise<void> {
    if (!isSupabaseConfigured() || !isOnline) return;

    const queue = getSyncQueue();
    if (queue.length === 0) return;

    console.log(`Processando fila de sincronização offline: ${queue.length} itens pendentes.`);
    
    const remainingQueue: QueueItem[] = [];
    let hasFailed = false;

    for (const item of queue) {
      if (hasFailed) {
        remainingQueue.push(item);
        continue;
      }

      const table = getTableName(item.storeName);
      try {
        if (item.type === 'put') {
          const mapped = mapToSupabase(item.storeName, item.payload);
          const { error } = await supabase.from(table).upsert(mapped);
          if (error) throw error;
        } else if (item.type === 'putAll') {
          const mappedItems = item.payload.map((x: any) => mapToSupabase(item.storeName, x));
          const chunkSize = 100;
          for (let i = 0; i < mappedItems.length; i += chunkSize) {
            const chunk = mappedItems.slice(i, i + chunkSize);
            const { error } = await supabase.from(table).upsert(chunk);
            if (error) throw error;
          }
        } else if (item.type === 'delete') {
          const { error } = await supabase.from(table).delete().eq('id', item.payload);
          if (error) throw error;
        } else if (item.type === 'clear') {
          const { error } = await supabase.from(table).delete().neq('id', '0');
          if (error) throw error;
        }
        console.log(`Item da fila (${item.type} na store ${item.storeName}) sincronizado com sucesso.`);
      } catch (err: any) {
        console.error(`Falha ao sincronizar item da fila (${item.type} na store ${item.storeName}):`, err.message || err);
        hasFailed = true;
        updateStatus(false, `${table}: ${err.message || String(err)}`);
        remainingQueue.push(item);
      }
    }

    saveSyncQueue(remainingQueue);
    if (remainingQueue.length === 0) {
      console.log('Todos os itens da fila de sincronização offline foram enviados com sucesso!');
      updateStatus(true);
    } else {
      console.log(`Sincronização offline interrompida. ${remainingQueue.length} itens restantes na fila.`);
    }
  },

  // --- PUBLIC GENERIC SUPABASE INTERFACE ---
  async initDB(): Promise<void> {
    if (!isSupabaseConfigured()) {
      console.log('Supabase não configurado. Operando em modo LocalStorage offline.');
      updateStatus(false);
      return;
    }

    try {
      // 1. Sincronizar 'usuarios'
      const { data: usersData, error: usersError } = await supabase
        .from('usuarios')
        .select('*');

      if (usersError) {
        console.warn('Aviso ao carregar usuários do Supabase (operando offline):', usersError.message);
        updateStatus(false, `usuarios: ${usersError.message}`);
        return;
      }

      // 2. Sincronizar 'products'
      const { data: prodsData, error: prodsError } = await supabase.from('products').select('*');
      if (prodsError) {
        console.warn('Aviso ao carregar produtos do Supabase (operando offline):', prodsError.message);
        updateStatus(false, `products: ${prodsError.message}`);
        return;
      }

      // 3. Sincronizar 'suppliers'
      const { data: supsData, error: supsError } = await supabase.from('suppliers').select('*');
      if (supsError) {
        console.warn('Aviso ao carregar fornecedores do Supabase (operando offline):', supsError.message);
        updateStatus(false, `suppliers: ${supsError.message}`);
        return;
      }

      // 4. Sincronizar 'customers'
      const { data: custData, error: custError } = await supabase.from('customers').select('*');
      if (custError) {
        console.warn('Aviso ao carregar clientes do Supabase (operando offline):', custError.message);
        updateStatus(false, `customers: ${custError.message}`);
        return;
      }

      // 5. Sincronizar 'sales'
      const { data: salesData, error: salesError } = await supabase.from('sales').select('*');
      if (salesError) {
        console.warn('Aviso ao carregar vendas do Supabase (operando offline):', salesError.message);
        updateStatus(false, `sales: ${salesError.message}`);
        return;
      }

      // 6. Sincronizar 'cash_sessions'
      const { data: sessionsData, error: sessionsError } = await supabase.from('cash_sessions').select('*');
      if (sessionsError) {
        console.warn('Aviso ao carregar sessões de caixa do Supabase (operando offline):', sessionsError.message);
        updateStatus(false, `cash_sessions: ${sessionsError.message}`);
        return;
      }

      // 7. Sincronizar 'activity_logs'
      const { data: logsData, error: logsError } = await supabase.from('activity_logs').select('*');
      if (logsError) {
        console.warn('Aviso ao carregar logs do Supabase (operando offline):', logsError.message);
        updateStatus(false, `activity_logs: ${logsError.message}`);
        return;
      }

      // Se todas as consultas acima foram executadas com sucesso, definimos status de online
      updateStatus(true);
      console.log('Conexão com o Supabase estabelecida e permissões verificadas com sucesso!');

      // Agora semeamos ou hidratamos com segurança
      // 1. Usuarios
      if (!usersData || usersData.length === 0) {
        console.log('Tabela "usuarios" no Supabase está vazia. Semeando...');
        const localUsers = this.getUsers();
        await this.putAll('usuarios', localUsers);
      } else {
        const mappedUsers = usersData.map(row => userFromSupabase(row));
        localStorage.setItem(KEY_USERS, JSON.stringify(mappedUsers));
      }

      // 2. Products
      if (!prodsData || prodsData.length === 0) {
        console.log('Tabela "products" no Supabase está vazia. Semeando...');
        const localProds = this.getProducts();
        await this.putAll('products', localProds);
      } else {
        const mappedProds = prodsData.map(row => productFromSupabase(row));
        localStorage.setItem(KEY_PRODUCTS, JSON.stringify(mappedProds));
      }

      // 3. Suppliers
      if (!supsData || supsData.length === 0) {
        console.log('Tabela "suppliers" no Supabase está vazia. Semeando...');
        const localSups = this.getFornecedores();
        await this.putAll('suppliers', localSups);
      } else {
        const mappedSups = supsData.map(row => supplierFromSupabase(row));
        localStorage.setItem('dunor_fornecedores', JSON.stringify(mappedSups));
      }

      // 4. Customers
      if (!custData || custData.length === 0) {
        console.log('Tabela "customers" no Supabase está vazia. Semeando...');
        const localCusts = this.getCustomers();
        await this.putAll('customers', localCusts);
      } else {
        const mappedCusts = custData.map(row => customerFromSupabase(row));
        localStorage.setItem(KEY_CUSTOMERS, JSON.stringify(mappedCusts));
      }

      // 5. Sales
      if (salesData && salesData.length > 0) {
        const mappedSales = salesData.map(row => saleFromSupabase(row));
        localStorage.setItem(KEY_SALES, JSON.stringify(mappedSales));
      }

      // 6. Cash Sessions
      if (sessionsData && sessionsData.length > 0) {
        const mappedSessions = sessionsData.map(row => cashSessionFromSupabase(row));
        localStorage.setItem(KEY_SESSIONS, JSON.stringify(mappedSessions));
      }

      // 7. Activity Logs
      if (logsData && logsData.length > 0) {
        const mappedLogs = logsData.map(row => activityLogFromSupabase(row));
        localStorage.setItem(KEY_LOGS, JSON.stringify(mappedLogs));
      }

    } catch (err) {
      console.error('Falha geral na sincronização inicial do Supabase:', err);
      updateStatus(false);
    }
  },

  async getAll(storeName: string): Promise<any[]> {
    const table = getTableName(storeName);
    const isSupportedTable = ['products', 'suppliers', 'sales', 'customers', 'usuarios', 'cash_sessions', 'activity_logs'].includes(table);

    if (!isSupabaseConfigured() || !isSupportedTable || !isOnline) {
      const key = getLocalStorageKey(storeName);
      const raw = localStorage.getItem(key);
      if (!raw) return [];
      try {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [parsed];
      } catch {
        return [];
      }
    }

    try {
      const { data, error } = await supabase
        .from(table)
        .select('*');

      if (error) {
        console.error(`Erro ao obter registros da tabela Supabase "${table}":`, error.message);
        updateStatus(false, `${table}: ${error.message}`);
        const key = getLocalStorageKey(storeName);
        const raw = localStorage.getItem(key);
        if (!raw) return [];
        try {
          const parsed = JSON.parse(raw);
          return Array.isArray(parsed) ? parsed : [parsed];
        } catch {
          return [];
        }
      }

      updateStatus(true);
      const mapped = data ? data.map(row => mapFromSupabase(storeName, row)) : [];
      const key = getLocalStorageKey(storeName);
      localStorage.setItem(key, JSON.stringify(mapped));
      return mapped;
    } catch (err) {
      console.error(`Exceção no getAll da tabela "${table}":`, err);
      updateStatus(false);
      const key = getLocalStorageKey(storeName);
      const raw = localStorage.getItem(key);
      if (!raw) return [];
      try {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [parsed];
      } catch {
        return [];
      }
    }
  },

  async put(storeName: string, item: any): Promise<void> {
    const key = getLocalStorageKey(storeName);
    const table = getTableName(storeName);
    const isSupportedTable = ['products', 'suppliers', 'sales', 'customers', 'usuarios', 'cash_sessions', 'activity_logs'].includes(table);

    // 1. Escrever primeiro localmente para maior velocidade
    const id = item.id || item.date || item.username || item.timestamp || 'default';
    if (key === KEY_POUPANCA) {
      const val = typeof item === 'object' && item !== null && 'value' in item ? item.value : item;
      localStorage.setItem(key, String(val));
    } else {
      const raw = localStorage.getItem(key);
      let list: any[] = [];
      if (raw) {
        try {
          list = JSON.parse(raw);
          if (!Array.isArray(list)) list = [list];
        } catch {
          list = [];
        }
      }
      const idx = list.findIndex(x => (x.id || x.date || x.username || x.timestamp) === id);
      if (idx >= 0) {
        list[idx] = item;
      } else {
        list.push(item);
      }
      localStorage.setItem(key, JSON.stringify(list));
    }

    // 2. Salvar assincronamente no Supabase
    if (!isSupabaseConfigured() || !isSupportedTable) return;

    if (!isOnline) {
      addToSyncQueue('put', storeName, item);
      return;
    }

    try {
      const mappedItem = mapToSupabase(storeName, item);
      const { error } = await supabase
        .from(table)
        .upsert(mappedItem);

      if (error) {
        console.error(`Erro ao salvar no Supabase (${table}):`, error.message);
        updateStatus(false, `${table}: ${error.message}`);
        addToSyncQueue('put', storeName, item);
      } else {
        updateStatus(true);
      }
    } catch (err) {
      console.error(`Exceção ao salvar no Supabase (${table}):`, err);
      updateStatus(false, `${table}: ${err instanceof Error ? err.message : String(err)}`);
      addToSyncQueue('put', storeName, item);
    }
  },

  async putAll(storeName: string, items: any[]): Promise<void> {
    const key = getLocalStorageKey(storeName);
    const table = getTableName(storeName);
    const isSupportedTable = ['products', 'suppliers', 'sales', 'customers', 'usuarios', 'cash_sessions', 'activity_logs'].includes(table);

    // 1. Sincronizar localmente primeiro
    if (key === KEY_POUPANCA) {
      if (items.length > 0) {
        const val = typeof items[0] === 'object' && items[0] !== null && 'value' in items[0] ? items[0].value : items[0];
        localStorage.setItem(key, String(val));
      }
    } else {
      localStorage.setItem(key, JSON.stringify(items));
    }

    // 2. Salvar assincronamente no Supabase
    if (!isSupabaseConfigured() || !isSupportedTable) return;

    if (!isOnline) {
      addToSyncQueue('putAll', storeName, items);
      return;
    }

    try {
      const mappedItems = items.map(item => mapToSupabase(storeName, item));
      const chunkSize = 100;
      for (let i = 0; i < mappedItems.length; i += chunkSize) {
        const chunk = mappedItems.slice(i, i + chunkSize);
        const { error } = await supabase.from(table).upsert(chunk);
        if (error) {
          console.error(`Erro ao salvar lote no Supabase (${table}):`, error.message);
          updateStatus(false, `${table}: ${error.message}`);
          addToSyncQueue('putAll', storeName, items);
          return;
        }
      }
      updateStatus(true);
    } catch (err) {
      console.error(`Exceção ao salvar lote no Supabase (${table}):`, err);
      updateStatus(false, `${table}: ${err instanceof Error ? err.message : String(err)}`);
      addToSyncQueue('putAll', storeName, items);
    }
  },

  async deleteItem(storeName: string, id: string): Promise<void> {
    const key = getLocalStorageKey(storeName);
    const table = getTableName(storeName);
    const isSupportedTable = ['products', 'suppliers', 'sales', 'customers', 'usuarios', 'cash_sessions', 'activity_logs'].includes(table);

    // 1. Sincronizar localmente primeiro
    const raw = localStorage.getItem(key);
    if (raw) {
      try {
        let list = JSON.parse(raw);
        if (Array.isArray(list)) {
          const filtered = list.filter(x => (x.id || x.date || x.username || x.timestamp) !== id);
          localStorage.setItem(key, JSON.stringify(filtered));
        }
      } catch {}
    }

    // 2. Excluir assincronamente no Supabase
    if (!isSupabaseConfigured() || !isSupportedTable) return;

    if (!isOnline) {
      addToSyncQueue('delete', storeName, id);
      return;
    }

    try {
      const { error } = await supabase
        .from(table)
        .delete()
        .eq('id', id);

      if (error) {
        console.error(`Erro ao excluir item no Supabase (${table}, ${id}):`, error.message);
        updateStatus(false, `${table}: ${error.message}`);
        addToSyncQueue('delete', storeName, id);
      } else {
        updateStatus(true);
      }
    } catch (err) {
      console.error(`Exceção ao excluir item no Supabase (${table}, ${id}):`, err);
      updateStatus(false, `${table}: ${err instanceof Error ? err.message : String(err)}`);
      addToSyncQueue('delete', storeName, id);
    }
  },

  async clearStore(storeName: string): Promise<void> {
    const key = getLocalStorageKey(storeName);
    localStorage.removeItem(key);

    const table = getTableName(storeName);
    const isSupportedTable = ['products', 'suppliers', 'sales', 'customers', 'usuarios', 'cash_sessions', 'activity_logs'].includes(table);

    if (!isSupabaseConfigured() || !isSupportedTable) return;

    if (!isOnline) {
      addToSyncQueue('clear', storeName, null);
      return;
    }

    try {
      const { error } = await supabase
        .from(table)
        .delete()
        .neq('id', '0');

      if (error) {
        console.error(`Erro ao limpar store no Supabase (${table}):`, error.message);
        updateStatus(false, `${table}: ${error.message}`);
        addToSyncQueue('clear', storeName, null);
      } else {
        updateStatus(true);
      }
    } catch (err) {
      console.error(`Exceção ao limpar store no Supabase (${table}):`, err);
      updateStatus(false, `${table}: ${err instanceof Error ? err.message : String(err)}`);
      addToSyncQueue('clear', storeName, null);
    }
  },

  async getUsuarios(): Promise<User[]> {
    return this.getAll('usuarios');
  },

  async saveUsuario(user: User): Promise<void> {
    await this.put('usuarios', user);
  },

  async deleteUsuario(id: string): Promise<void> {
    await this.deleteItem('usuarios', id);
  },

  async saveActivityLog(log: ActivityLog): Promise<void> {
    await this.put('activity_logs', log);
  },


  // --- DOMAIN-SPECIFIC COMPATIBILITY SYNCHRONOUS LAYER (RETAINED) ---
  getProducts(): Product[] {
    const data = localStorage.getItem(KEY_PRODUCTS);
    if (!data) {
      localStorage.setItem(KEY_PRODUCTS, JSON.stringify(INITIAL_PRODUCTS));
      this.putAll('products', INITIAL_PRODUCTS);
      return INITIAL_PRODUCTS;
    }
    try {
      const parsed: Product[] = JSON.parse(data);
      if (parsed.length < 146) {
        localStorage.setItem(KEY_PRODUCTS, JSON.stringify(INITIAL_PRODUCTS));
        this.putAll('products', INITIAL_PRODUCTS);
        return INITIAL_PRODUCTS;
      }
      const uniqueMap = new Map<string, Product>();
      parsed.forEach(p => {
        if (p && p.id) {
          uniqueMap.set(p.id, p);
        }
      });
      const uniqueList = Array.from(uniqueMap.values()).map((p, idx) => {
        if (p.supplierName === 'Pendente') {
          // Keep it as Pendente
        } else if (!p.supplierName || p.supplierName === 'Fornecedor Sede') {
          p.supplierName = OFFICIAL_SUP_NAMES[idx % OFFICIAL_SUP_NAMES.length];
        }
        return p;
      });
      if (uniqueList.length !== parsed.length) {
        localStorage.setItem(KEY_PRODUCTS, JSON.stringify(uniqueList));
        this.putAll('products', uniqueList);
      }
      return uniqueList;
    } catch (e) {
      return JSON.parse(data);
    }
  },

  saveProduct(product: Product): void {
    const list = this.getProducts();
    const normalizedProduct = {
      ...product,
      code: normalizarCodigo(product.code)
    };
    const index = list.findIndex(p => p.id === normalizedProduct.id);
    if (index >= 0) {
      list[index] = normalizedProduct;
    } else {
      list.push(normalizedProduct);
    }
    localStorage.setItem(KEY_PRODUCTS, JSON.stringify(list));
    this.put('products', normalizedProduct);
  },

  saveProducts(products: Product[]): void {
    const uniqueMap = new Map<string, Product>();
    products.forEach(p => {
      if (p && p.id) {
        uniqueMap.set(p.id, p);
      }
    });
    const uniqueList = Array.from(uniqueMap.values());
    const normalizedList = uniqueList.map(p => ({
      ...p,
      code: normalizarCodigo(p.code)
    }));
    localStorage.setItem(KEY_PRODUCTS, JSON.stringify(normalizedList));
    this.putAll('products', normalizedList);
  },

  deleteProduct(id: string): void {
    const list = this.getProducts();
    const filtered = list.filter(p => p.id !== id);
    localStorage.setItem(KEY_PRODUCTS, JSON.stringify(filtered));
    this.deleteItem('products', id);
  },

  getCustomers(): Customer[] {
    const data = localStorage.getItem(KEY_CUSTOMERS);
    if (!data) {
      localStorage.setItem(KEY_CUSTOMERS, JSON.stringify(INITIAL_CUSTOMERS));
      this.putAll('customers', INITIAL_CUSTOMERS);
      return INITIAL_CUSTOMERS;
    }
    try {
      const parsed: Customer[] = JSON.parse(data);
      const uniqueMap = new Map<string, Customer>();
      parsed.forEach(c => {
        if (c && c.id) {
          uniqueMap.set(c.id, c);
        }
      });
      const uniqueList = Array.from(uniqueMap.values());
      if (uniqueList.length !== parsed.length) {
        localStorage.setItem(KEY_CUSTOMERS, JSON.stringify(uniqueList));
        this.putAll('customers', uniqueList);
      }
      return uniqueList;
    } catch {
      return JSON.parse(data);
    }
  },

  saveCustomer(customer: Customer): void {
    const list = this.getCustomers();
    const index = list.findIndex(c => c.id === customer.id);
    if (index >= 0) {
      list[index] = customer;
    } else {
      list.push(customer);
    }
    localStorage.setItem(KEY_CUSTOMERS, JSON.stringify(list));
    this.put('customers', customer);
  },

  deleteCustomer(id: string): void {
    const list = this.getCustomers();
    const filtered = list.filter(c => c.id !== id);
    localStorage.setItem(KEY_CUSTOMERS, JSON.stringify(filtered));
    this.deleteItem('customers', id);
  },

  getSales(): Sale[] {
    const data = localStorage.getItem(KEY_SALES);
    return data ? JSON.parse(data) : [];
  },

  saveSale(sale: Sale): void {
    const list = this.getSales();
    list.push(sale);
    localStorage.setItem(KEY_SALES, JSON.stringify(list));
    this.put('sales', sale);

    // Deduz do estoque
    const products = this.getProducts();
    sale.items.forEach(item => {
      const p = products.find(prod => prod.id === item.id);
      if (p) {
        p.stock = Math.max(0, p.stock - item.quantity);
        this.saveProduct(p);
      }
    });

    // Atualiza saldo fiado do cliente se aplicável
    if (sale.paymentMethod === 'Fiado' && sale.customerId) {
      const customers = this.getCustomers();
      const customer = customers.find(c => c.id === sale.customerId);
      if (customer) {
        if (!customer.balanceHistory) customer.balanceHistory = [];
        customer.balanceHistory.push({
          date: sale.date,
          type: 'CREDITO',
          amount: sale.total,
          description: `Venda Nº ${sale.saleNumber}`
        });
        this.saveCustomer(customer);
      }
    }
  },

  getSessions(): CashSession[] {
    const data = localStorage.getItem(KEY_SESSIONS);
    return data ? JSON.parse(data) : [];
  },

  saveSession(session: CashSession): void {
    const list = this.getSessions();
    const index = list.findIndex(s => s.id === session.id);
    if (index >= 0) {
      list[index] = session;
    } else {
      list.push(session);
    }
    localStorage.setItem(KEY_SESSIONS, JSON.stringify(list));
    this.put('sessions', session);
  },

  getCurrentSession(): CashSession | null {
    const list = this.getSessions();
    const openSession = list.find(s => s.status === 'Aberto');
    return openSession || null;
  },

  getQuotations(): Quotation[] {
    const data = localStorage.getItem(KEY_QUOTATIONS);
    if (!data) {
      const initial: Quotation[] = [
        {
          id: 'q_seed1',
          date: new Date(Date.now() - 3600000 * 24).toISOString(),
          customerName: 'Teófilo Gildo Augusto',
          items: [
            { id: '4', productName: 'ALICATE DE SOLDA', quantity: 2, price: 550, total: 1100 },
            { id: '12', productName: 'COLA DE CHAPA P/ROLO', quantity: 3, price: 190, total: 570 }
          ],
          total: 1670,
          observation: 'Preço cotado com desconto de produtor.',
          status: 'Pendente'
        },
        {
          id: 'q_seed2',
          date: new Date(Date.now() - 3600000 * 48).toISOString(),
          customerName: 'Construções Ribáuè, Lda',
          items: [
            { id: '20', productName: 'TUBO IPS DE 1/2', quantity: 10, price: 290, total: 2900 },
            { id: '11', productName: 'CHAPA DE ZINCO (SIMPLES)', quantity: 4, price: 680, total: 2720 }
          ],
          total: 5620,
          observation: 'Acordo comercial de fornecimento médio.',
          status: 'Pendente'
        }
      ];
      localStorage.setItem(KEY_QUOTATIONS, JSON.stringify(initial));
      this.putAll('quotations', initial);
      return initial;
    }
    return JSON.parse(data);
  },

  saveQuotation(quotation: Quotation): void {
    const list = this.getQuotations();
    const index = list.findIndex(q => q.id === quotation.id);
    if (index >= 0) {
      list[index] = quotation;
    } else {
      list.push(quotation);
    }
    localStorage.setItem(KEY_QUOTATIONS, JSON.stringify(list));
    this.put('quotations', quotation);
  },

  deleteQuotation(id: string): void {
    const list = this.getQuotations();
    const filtered = list.filter(q => q.id !== id);
    localStorage.setItem(KEY_QUOTATIONS, JSON.stringify(filtered));
    this.deleteItem('quotations', id);
  },

  getPurchaseBudgets(): PurchaseBudget[] {
    const data = localStorage.getItem(KEY_BUDGETS);
    return data ? JSON.parse(data) : [];
  },

  savePurchaseBudget(budget: PurchaseBudget): void {
    const list = this.getPurchaseBudgets();
    const index = list.findIndex(b => b.id === budget.id);
    if (index >= 0) {
      list[index] = budget;
    } else {
      list.push(budget);
    }
    localStorage.setItem(KEY_BUDGETS, JSON.stringify(list));
    this.put('budgets', budget);
  },

  deletePurchaseBudget(id: string): void {
    const list = this.getPurchaseBudgets();
    const filtered = list.filter(b => b.id !== id);
    localStorage.setItem(KEY_BUDGETS, JSON.stringify(filtered));
    this.deleteItem('budgets', id);
  },

  getLoans(): Loan[] {
    const data = localStorage.getItem(KEY_LOANS);
    return data ? JSON.parse(data) : [];
  },

  saveLoan(loan: Loan): void {
    const list = this.getLoans();
    const index = list.findIndex(l => l.id === loan.id);
    if (index >= 0) {
      list[index] = loan;
    } else {
      list.push(loan);
    }
    localStorage.setItem(KEY_LOANS, JSON.stringify(list));
    this.put('loans', loan);
  },

  getUsers(): User[] {
    const data = localStorage.getItem(KEY_USERS);
    let list: User[];
    if (!data) {
      list = [...INITIAL_USERS];
    } else {
      list = JSON.parse(data);
    }

    let changed = false;
    list = list.map(u => {
      if (!u.password) {
        changed = true;
        if (u.id === 'u1') return { ...u, password: '1234' };
        if (u.id === 'u2') return { ...u, password: '2222' };
        if (u.id === 'u3') return { ...u, password: '3333' };
        return { ...u, password: '1111' };
      }
      return u;
    });

    if (!data || changed) {
      localStorage.setItem(KEY_USERS, JSON.stringify(list));
      this.putAll('users', list);
    }
    return list;
  },

  saveUser(user: User): void {
    const list = this.getUsers();
    const index = list.findIndex(u => u.id === user.id);
    if (index >= 0) {
      list[index] = user;
    } else {
      list.push(user);
    }
    localStorage.setItem(KEY_USERS, JSON.stringify(list));
    this.put('users', user);
  },

  deleteUser(id: string): void {
    const list = this.getUsers();
    const filtered = list.filter(u => u.id !== id);
    localStorage.setItem(KEY_USERS, JSON.stringify(filtered));
    this.deleteItem('users', id);
  },

  getDailyReports(): DailySummary[] {
    const data = localStorage.getItem(KEY_DAILY_REPORTS);
    if (!data) {
      localStorage.setItem(KEY_DAILY_REPORTS, JSON.stringify(INITIAL_DAILY_REPORTS));
      this.putAll('daily_reports', INITIAL_DAILY_REPORTS);
      return INITIAL_DAILY_REPORTS;
    }
    return JSON.parse(data);
  },

  saveDailyReport(report: DailySummary): void {
    const list = this.getDailyReports();
    const index = list.findIndex(r => r.date === report.date);
    if (index >= 0) {
      list[index] = report;
    } else {
      list.push(report);
    }
    localStorage.setItem(KEY_DAILY_REPORTS, JSON.stringify(list));
    this.put('daily_reports', report);
  },

  saveDailyReports(list: DailySummary[]): void {
    localStorage.setItem(KEY_DAILY_REPORTS, JSON.stringify(list));
    this.putAll('daily_reports', list);
  },

  getActivityLogs(): ActivityLog[] {
    const data = localStorage.getItem(KEY_LOGS);
    return data ? JSON.parse(data) : [];
  },

  getExpenses(): Expense[] {
    const data = localStorage.getItem(KEY_EXPENSES);
    return data ? JSON.parse(data) : [];
  },

  saveExpense(expense: Expense): void {
    const list = this.getExpenses();
    const index = list.findIndex(e => e.id === expense.id);
    if (index >= 0) {
      list[index] = expense;
    } else {
      list.push(expense);
    }
    localStorage.setItem(KEY_EXPENSES, JSON.stringify(list));
    this.put('expenses', expense);
  },

  deleteExpense(id: string): void {
    const list = this.getExpenses();
    const filtered = list.filter(e => e.id !== id);
    localStorage.setItem(KEY_EXPENSES, JSON.stringify(filtered));
    this.deleteItem('expenses', id);
  },

  getInternalUses(): InternalUse[] {
    const data = localStorage.getItem(KEY_INTERNAL_USE);
    return data ? JSON.parse(data) : [];
  },

  saveInternalUse(item: InternalUse): void {
    const list = this.getInternalUses();
    const index = list.findIndex(i => i.id === item.id);
    if (index >= 0) {
      list[index] = item;
    } else {
      list.push(item);
    }
    localStorage.setItem(KEY_INTERNAL_USE, JSON.stringify(list));
    this.put('internal_use', item);
  },

  deleteInternalUse(id: string): void {
    const list = this.getInternalUses();
    const filtered = list.filter(i => i.id !== id);
    localStorage.setItem(KEY_INTERNAL_USE, JSON.stringify(filtered));
    this.deleteItem('internal_use', id);
  },

  getPoupancaBalance(): number {
    const val = localStorage.getItem(KEY_POUPANCA);
    return val ? Number(val) : 25000;
  },

  savePoupancaBalance(balance: number): void {
    localStorage.setItem(KEY_POUPANCA, String(balance));
    this.put('poupanca', { id: 'balance', value: balance });
  },

  getCategories(): string[] {
    const data = localStorage.getItem('dunor_categories_hq_v2');
    if (!data) {
      localStorage.setItem('dunor_categories_hq_v2', JSON.stringify(INITIAL_CATEGORIES));
      this.putAll('categories', INITIAL_CATEGORIES);
      return INITIAL_CATEGORIES;
    }
    try {
      return JSON.parse(data);
    } catch {
      return INITIAL_CATEGORIES;
    }
  },

  saveCategory(cat: string): string[] {
    const list = this.getCategories();
    const cleanCat = cat.trim().toUpperCase();
    if (cleanCat && !list.includes(cleanCat)) {
      list.push(cleanCat);
      localStorage.setItem('dunor_categories_hq_v2', JSON.stringify(list));
      this.putAll('categories', list);
    }
    return list;
  },

  deleteCategory(cat: string): string[] {
    const list = this.getCategories();
    const cleanCat = cat.trim().toUpperCase();
    const updated = list.filter(c => c !== cleanCat);
    localStorage.setItem('dunor_categories_hq_v2', JSON.stringify(updated));
    this.putAll('categories', updated);
    return updated;
  },

  logActivity(type: string, description: string): void {
    const list = this.getActivityLogs();
    const newLog: ActivityLog = {
      id: Math.random().toString(36).substr(2, 9),
      timestamp: new Date().toISOString(),
      type,
      description
    };
    list.unshift(newLog);
    if (list.length > 200) list.pop();
    localStorage.setItem(KEY_LOGS, JSON.stringify(list));
    this.put('logs', newLog);
  },

  getFornecedores(): Supplier[] {
    const data = localStorage.getItem('dunor_fornecedores');
    if (!data) {
      localStorage.setItem('dunor_fornecedores', JSON.stringify(FORNECEDORES_OFICIAIS));
      this.putAll('fornecedores', FORNECEDORES_OFICIAIS);
      return FORNECEDORES_OFICIAIS;
    }
    return JSON.parse(data);
  },

  saveFornecedor(supplier: Supplier): void {
    const list = this.getFornecedores();
    const index = list.findIndex(f => f.id === supplier.id);
    if (index >= 0) {
      list[index] = supplier;
    } else {
      list.push(supplier);
    }
    localStorage.setItem('dunor_fornecedores', JSON.stringify(list));
    this.put('fornecedores', supplier);
  },

  deleteFornecedor(id: string): void {
    const list = this.getFornecedores();
    const filtered = list.filter(f => f.id !== id);
    localStorage.setItem('dunor_fornecedores', JSON.stringify(filtered));
    this.deleteItem('fornecedores', id);
  },

  parseImportText(text: string, existingProducts: Product[], categories: string[]): any[] {
    if (!text || !text.trim()) return [];

    const lines = text.split('\n').map(line => line.trim()).filter(line => line.length > 0);
    if (lines.length === 0) return [];

    const synonyms: Record<string, string[]> = {
      code: ['codigo', 'sku', 'id', 'ref', 'referencia', 'code', 'codigo sku'],
      name: ['produto', 'nome', 'comercial', 'nome comercial', 'descricao', 'descriçao', 'name', 'product', 'designaçao', 'designacao', 'artigo'],
      category: ['categoria', 'category', 'grupo', 'seccao', 'subcategoria', 'classe'],
      unit: ['unidade', 'unidade de medida', 'un', 'unidade fiel', 'unit', 'medida', 'u.m.', 'um'],
      stockAdded: ['qtd comprada', 'quantidade comprada', 'quantidade', 'qtd', 'adicionado', 'recebida', 'stock adicionado', 'stock_added', 'quantidade recebida', 'stock added', 'comprada', 'adicionada', 'qtd. comprada', 'quant', 'quantity', 'entrada', 'entradas', 'estoque adicionado', 'estoque comprado', 'recolocado'],
      purchasePrice: ['preco de custo', 'preco custo', 'custo', 'preco de compra', 'preco compra', 'compra', 'purchase price', 'cost price', 'cost', 'compra', 'p. custo', 'pc', 'p.compra', 'preco custo (mt)', 'preço de custo (mt)'],
      sellingPrice: ['preco de venda', 'preco venda', 'venda', 'selling price', 'price', 'preço', 'preco', 'p.venda', 'pv', 'preco venda (mt)', 'preço de venda (mt)'],
      supplierName: ['fornecedor', 'fornecedores', 'fornecedor habitual', 'fornecedor oficial', 'supplier', 'supplier name', 'forn', 'fornecedor_habitual', 'fornecedor oficial (nampula)']
    };

    const clean = (str: string): string => {
      return str
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9 ]/g, '')
        .trim();
    };

    const firstLine = lines[0];
    const separator = firstLine.indexOf('\t') >= 0 
      ? '\t' 
      : firstLine.indexOf(';') >= 0 
        ? ';' 
        : ',';

    const firstLineParts = firstLine.split(separator).map(p => p.trim());
    
    let matchesCount = 0;
    const headerIndices: Record<string, number> = {};

    firstLineParts.forEach((part, index) => {
      const cleanedPart = clean(part);
      if (!cleanedPart) return;

      for (const [key, synonymsList] of Object.entries(synonyms)) {
        if (synonymsList.some(syn => clean(syn) === cleanedPart)) {
          headerIndices[key] = index;
          matchesCount++;
          break;
        }
      }
    });

    let hasHeader = matchesCount >= 2;
    let dataLines = hasHeader ? lines.slice(1) : lines;

    const numericCodes = existingProducts
      .map(p => p.code)
      .filter(c => /^\d+$/.test(c))
      .map(Number);
    let nextSeqNum = numericCodes.length > 0 ? Math.max(...numericCodes) : 0;
    const usedCodesInBatch = new Set<string>();

    const records: any[] = [];

    dataLines.forEach(line => {
      const parts = line.split(separator).map(p => p.trim());
      if (parts.length < 2) return;

      let codeRaw = '';
      let nameRaw = '';
      let categoryRaw = '';
      let unitRaw = '';
      let stockAddedRaw = '';
      let purchasePriceRaw = '';
      let sellingPriceRaw = '';
      let supplierNameRaw = '';

      if (hasHeader) {
        codeRaw = headerIndices['code'] !== undefined ? parts[headerIndices['code']] : '';
        nameRaw = headerIndices['name'] !== undefined ? parts[headerIndices['name']] : '';
        categoryRaw = headerIndices['category'] !== undefined ? parts[headerIndices['category']] : '';
        unitRaw = headerIndices['unit'] !== undefined ? parts[headerIndices['unit']] : '';
        stockAddedRaw = headerIndices['stockAdded'] !== undefined ? parts[headerIndices['stockAdded']] : '';
        purchasePriceRaw = headerIndices['purchasePrice'] !== undefined ? parts[headerIndices['purchasePrice']] : '';
        sellingPriceRaw = headerIndices['sellingPrice'] !== undefined ? parts[headerIndices['sellingPrice']] : '';
        supplierNameRaw = headerIndices['supplierName'] !== undefined ? parts[headerIndices['supplierName']] : '';
      } else {
        codeRaw = parts[0] || '';
        nameRaw = parts[1] || '';
        categoryRaw = parts[2] || '';
        unitRaw = parts[3] || '';
        stockAddedRaw = parts[4] || '';
        purchasePriceRaw = parts[5] || '';
        sellingPriceRaw = parts[6] || '';
        supplierNameRaw = parts[7] || '';
      }

      const name = nameRaw ? nameRaw.trim() : '';
      if (!name || name.toLowerCase() === 'nome' || name.toLowerCase() === 'produto' || name.toLowerCase() === 'nome comercial') {
        return;
      }

      let code = codeRaw ? codeRaw.trim() : '';
      if (!code || code === '000000' || code === '-') {
        let candidateCode = '';
        do {
          nextSeqNum++;
          candidateCode = String(nextSeqNum).padStart(6, '0');
        } while (
          existingProducts.some(p => p.code === candidateCode) ||
          usedCodesInBatch.has(candidateCode)
        );
        usedCodesInBatch.add(candidateCode);
        code = candidateCode;
      } else {
        code = normalizarCodigo(code);
      }

      const category = categoryRaw ? categoryRaw.trim() : (categories[0] || 'Geral');
      const unit = unitRaw ? unitRaw.trim() : 'Peça';
      
      const cleanNumberString = (s: string) => {
        if (!s) return '0';
        let cleanStr = s.replace(/[^\d.,-]/g, '');
        if (cleanStr.includes(',') && cleanStr.includes('.')) {
          cleanStr = cleanStr.replace(/,/g, '');
        } else if (cleanStr.includes(',')) {
          cleanStr = cleanStr.replace(/,/g, '.');
        }
        return cleanStr || '0';
      };

      const stockAdded = Number(cleanNumberString(stockAddedRaw)) || 0;
      const purchasePrice = Number(cleanNumberString(purchasePriceRaw)) || 0;
      const sellingPrice = Number(cleanNumberString(sellingPriceRaw)) || 0;
      const supplierName = supplierNameRaw ? supplierNameRaw.trim() : '';

      records.push({
        code,
        name,
        category,
        unit,
        stockAdded,
        purchasePrice,
        sellingPrice,
        supplierName
      });
    });

    return records;
  },

  resetAllData(): void {
    localStorage.clear();
    localStorage.setItem(KEY_PRODUCTS, JSON.stringify(INITIAL_PRODUCTS));
    localStorage.setItem(KEY_CUSTOMERS, JSON.stringify(INITIAL_CUSTOMERS));
    localStorage.setItem(KEY_USERS, JSON.stringify(INITIAL_USERS));
    localStorage.setItem(KEY_DAILY_REPORTS, JSON.stringify(INITIAL_DAILY_REPORTS));
    localStorage.setItem('dunor_categories_hq_v2', JSON.stringify(INITIAL_CATEGORIES));
    this.logActivity('SISTEMA', 'Reset de banco de dados efetuado com sucesso.');

    // Clear all stores in Supabase
    const stores = [
      'products', 'customers', 'sales', 'sessions', 'quotations', 'budgets',
      'loans', 'users', 'daily_reports', 'logs', 'expenses', 'internal_use',
      'poupanca', 'fornecedores', 'categories'
    ];
    stores.forEach(store => this.clearStore(store));
  }
};

if (typeof window !== 'undefined') {
  setInterval(async () => {
    if (isSupabaseConfigured()) {
      try {
        const { error } = await supabase.from('usuarios').select('id').limit(1);
        if (!error) {
          updateStatus(true);
        } else {
          updateStatus(false, `Check de Conexão: ${error.message}`);
        }
      } catch (err) {
        updateStatus(false, err instanceof Error ? err.message : String(err));
      }
    }
  }, 15000); // Check every 15 seconds
}

