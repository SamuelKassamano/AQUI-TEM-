// ==============================================================================
// AQUI TEM - SERVIÇO DE CLIENTES CONVERTIDOS & ACOMPANHAMENTO PÓS-VENDA
// Integra-se com public.crm_leads e persiste dados pós-venda no Supabase
// (public.crm_settings com RLS administrativo) sem duplicar clientes.
// ==============================================================================

import { supabase, isSupabaseConfigured, requireAdminSession } from './supabase.js';

const POST_SALE_SETTINGS_KEY = 'converted_customers_post_sale_v1';
const LOCAL_POST_SALE_BACKUP_KEY = 'aqui_tem_post_sale_registry_v1';

const EMPTY_REGISTRY = {
  version: 1,
  deliveredOrders: {},
  customers: {},
  updatedAt: null
};

const NON_DELIVERED_STATUSES = new Set([
  'novo lead',
  'em atendimento',
  'aguardando pagamento',
  'comprovativo recebido',
  'pendente de confirmação',
  'pendente de confirmacao',
  'encomenda agendada',
  'em preparação',
  'em preparacao',
  'em rota',
  'perdido',
  'cancelado',
  'recusado',
  'comprovativo rejeitado'
]);

/**
 * Normaliza telefone angolano para deduplicação consistente (últimos 9 dígitos).
 */
export function normalizePhoneKey(phone = '') {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length >= 9) return digits.slice(-9);
  return digits;
}

/**
 * Gera chave canónica única do cliente para evitar duplicação em múltiplas compras.
 */
export function getCustomerCanonicalKey(lead = {}) {
  const phoneKey = normalizePhoneKey(lead.phone);
  if (phoneKey) return `tel:${phoneKey}`;

  const email = String(lead.email || '').trim().toLowerCase();
  if (email && email.includes('@')) return `mail:${email}`;

  const name = String(lead.name || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
  return `name:${name || 'sem-nome'}`;
}

/**
 * Extrai e-mail do lead (campo direto ou notas).
 */
export function extractLeadEmail(lead = {}) {
  if (lead.email && String(lead.email).includes('@')) {
    return String(lead.email).trim();
  }
  const notes = String(lead.notes || '');
  const match =
    notes.match(/Email:\s*([^\s|]+@[^\s|]+)/i) ||
    notes.match(/([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/);
  return match && match[1] ? match[1].trim() : '';
}

/**
 * Extrai o último evento de mudança de estado no histórico da encomenda.
 */
function getLatestStatusHistoryEntry(history = []) {
  if (!Array.isArray(history) || history.length === 0) return null;

  const sorted = [...history].sort((a, b) => {
    const da = new Date(a?.date || 0).getTime();
    const db = new Date(b?.date || 0).getTime();
    return db - da;
  });

  for (const item of sorted) {
    const action = String(item?.action || '').trim();
    const lower = action.toLowerCase();
    if (
      lower.includes('estado alterado para') ||
      lower.includes('entrega confirmada') ||
      lower.includes('entregue') ||
      lower.includes('comprovativo rejeitado') ||
      lower.includes('cancelad') ||
      lower.includes('recusad') ||
      lower.includes('encomenda agendada') ||
      lower.includes('pagamento aprovado')
    ) {
      return item;
    }
  }
  return null;
}

/**
 * Determina estritamente se uma encomenda/lead concluiu todas as etapas
 * e teve a ENTREGA EFETIVAMENTE CONFIRMADA ("Entregue").
 * NUNCA transfere pendentes, recusadas, canceladas ou ainda não entregues.
 */
export function isLeadDeliveryConfirmed(lead, registry = EMPTY_REGISTRY) {
  if (!lead) return false;

  const rawStatus = String(lead.status || '').trim();
  const lowerStatus = rawStatus.toLowerCase();

  // Estados explicitamente não entregues / pendentes / cancelados / recusados
  if (NON_DELIVERED_STATUSES.has(lowerStatus)) {
    return false;
  }

  // Confirmação direta em memória
  if (lowerStatus === 'entregue' || lowerStatus === 'entrega confirmada' || lowerStatus === 'delivered') {
    return true;
  }

  // No Supabase public.crm_leads, o estado "Entregue" é mapeado para 'Venda Realizada'
  // devido à restrição CHECK da tabela, preservando o evento exato em `history`
  // e em `registry.deliveredOrders`.
  const latestStatusEvent = getLatestStatusHistoryEntry(lead.history);
  if (latestStatusEvent) {
    const act = String(latestStatusEvent.action || '').toLowerCase();
    const isDeliveredEvent =
      act.includes('estado alterado para entregue') ||
      act.includes('entrega confirmada') ||
      act.includes('encomenda entregue');

    if (isDeliveredEvent) return true;

    // Se o evento mais recente for outro estado (ex: Encomenda Agendada, Em Preparação, Em Rota, Rejeitado, Perdido)
    // então a entrega ainda NÃO foi confirmada!
    if (
      act.includes('estado alterado para') ||
      act.includes('rejeitado') ||
      act.includes('cancelad') ||
      act.includes('recusad') ||
      act.includes('encomenda agendada') ||
      act.includes('pagamento aprovado')
    ) {
      return false;
    }
  }

  // Fallback seguro: registo explícito de entrega confirmada no registry do pós-venda
  const deliveredMap = registry?.deliveredOrders || {};
  const byId = lead.id ? deliveredMap[String(lead.id)] : null;
  const byCode = lead.leadCode ? deliveredMap[String(lead.leadCode)] : null;
  const deliveryRecord = byId || byCode;

  if (deliveryRecord && deliveryRecord.confirmed === true && lowerStatus === 'venda realizada') {
    return true;
  }

  return false;
}

/**
 * Obtém a data real de confirmação da entrega.
 */
export function getLeadDeliveryDate(lead, registry = EMPTY_REGISTRY) {
  const deliveredMap = registry?.deliveredOrders || {};
  const rec = (lead?.id && deliveredMap[String(lead.id)]) || (lead?.leadCode && deliveredMap[String(lead.leadCode)]);
  if (rec?.deliveredAt) return rec.deliveredAt;

  if (Array.isArray(lead?.history)) {
    const deliveredEntry = lead.history.find(h => {
      const act = String(h?.action || '').toLowerCase();
      return (
        act.includes('estado alterado para entregue') ||
        act.includes('entrega confirmada') ||
        act.includes('encomenda entregue')
      );
    });
    if (deliveredEntry?.date) return deliveredEntry.date;
  }

  return lead?.updatedAt || lead?.updated_at || lead?.createdAt || new Date().toISOString();
}

/**
 * Obtém o responsável pela venda atribuído à encomenda ou ao cliente.
 */
export function getLeadSalesRep(lead, registry = EMPTY_REGISTRY, customerProfile = null) {
  const deliveredMap = registry?.deliveredOrders || {};
  const rec = (lead?.id && deliveredMap[String(lead.id)]) || (lead?.leadCode && deliveredMap[String(lead.leadCode)]);
  if (rec?.salesRep && String(rec.salesRep).trim()) return String(rec.salesRep).trim();
  if (customerProfile?.salesRep && String(customerProfile.salesRep).trim()) return String(customerProfile.salesRep).trim();

  const notes = String(lead?.notes || '');
  const repMatch = notes.match(/(?:Respons[áa]vel|Vendedor|Consultor):\s*([^|\n]+)/i);
  if (repMatch && repMatch[1]) return repMatch[1].trim();

  return 'Equipa Comercial AQUI TEM';
}

function createEmptyCustomerPostSaleProfile(customerKey) {
  return {
    customerKey,
    salesRep: 'Equipa Comercial AQUI TEM',
    satisfactionScore: null, // 1 a 5
    satisfactionStatus: 'Aguardando Contacto', // 'Aguardando Contacto' | 'Muito Satisfeito' | 'Satisfeito' | 'Neutro' | 'Insatisfeito'
    nextContactDate: '',
    nextContactNote: '',
    internalNotes: '',
    contacts: [],      // { id, date, channel, summary, outcome, author }
    complaints: [],    // { id, date, title, description, severity, status, resolution, author }
    assistance: [],    // { id, date, type, description, status, technician }
    opportunities: [], // { id, date, productInterest, estimatedValue, stage, notes, author }
    updatedAt: null
  };
}

function getLocalPostSaleBackup() {
  try {
    const raw = localStorage.getItem(LOCAL_POST_SALE_BACKUP_KEY);
    if (!raw) return { ...EMPTY_REGISTRY };
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return {
        version: 1,
        deliveredOrders: parsed.deliveredOrders || {},
        customers: parsed.customers || {},
        updatedAt: parsed.updatedAt || null
      };
    }
  } catch {
    // ignore
  }
  return { ...EMPTY_REGISTRY };
}

function saveLocalPostSaleBackup(registry) {
  try {
    localStorage.setItem(LOCAL_POST_SALE_BACKUP_KEY, JSON.stringify(registry));
  } catch {
    // ignore
  }
}

/**
 * Carrega o registo completo de Clientes Convertidos & Pós-Venda do Supabase (com fallback local).
 */
export async function loadPostSaleRegistry() {
  if (isSupabaseConfigured && supabase) {
    try {
      await requireAdminSession();
      const { data, error } = await supabase
        .from('crm_settings')
        .select('value, updated_at')
        .eq('key', POST_SALE_SETTINGS_KEY)
        .maybeSingle();

      if (!error && data?.value) {
        const parsed = JSON.parse(data.value);
        if (parsed && typeof parsed === 'object') {
          const merged = {
            version: 1,
            deliveredOrders: parsed.deliveredOrders || {},
            customers: parsed.customers || {},
            updatedAt: data.updated_at || parsed.updatedAt || null
          };
          saveLocalPostSaleBackup(merged);
          return merged;
        }
      }
    } catch (err) {
      console.warn('Aviso ao carregar registo pós-venda do Supabase:', err?.message || err);
    }
  }

  return getLocalPostSaleBackup();
}

/**
 * Persiste o registo de Clientes Convertidos & Pós-Venda no Supabase (`public.crm_settings`) e localmente.
 */
export async function savePostSaleRegistry(registry) {
  const payload = {
    version: 1,
    deliveredOrders: registry?.deliveredOrders || {},
    customers: registry?.customers || {},
    updatedAt: new Date().toISOString()
  };

  saveLocalPostSaleBackup(payload);

  if (isSupabaseConfigured && supabase) {
    try {
      await requireAdminSession();
      const { error } = await supabase
        .from('crm_settings')
        .upsert(
          {
            key: POST_SALE_SETTINGS_KEY,
            value: JSON.stringify(payload),
            updated_at: payload.updatedAt
          },
          { onConflict: 'key' }
        );
      if (error) {
        console.warn('Aviso ao gravar pós-venda no Supabase:', error.message);
      }
    } catch (err) {
      console.warn('Aviso ao persistir pós-venda no Supabase:', err?.message || err);
    }
  }

  return payload;
}

/**
 * Regista automaticamente a confirmação de entrega de uma encomenda,
 * transferindo-a para CLIENTES CONVERTIDOS | PÓS-VENDA sem duplicar clientes.
 */
export async function recordDeliveryConfirmation(lead, meta = {}) {
  if (!lead) return null;

  const registry = await loadPostSaleRegistry();
  const nowIso = meta.deliveredAt || new Date().toISOString();
  const customerKey = getCustomerCanonicalKey(lead);

  let salesRep = String(meta.salesRep || '').trim();
  if (!salesRep && isSupabaseConfigured && supabase) {
    try {
      const { data } = await supabase.auth.getSession();
      const userEmail = data?.session?.user?.email;
      const userName = data?.session?.user?.user_metadata?.full_name || data?.session?.user?.user_metadata?.name;
      if (userName || userEmail) {
        salesRep = userName || userEmail;
      }
    } catch {
      // ignore
    }
  }
  if (!salesRep) salesRep = 'Equipa Comercial AQUI TEM';

  const deliveryRecord = {
    confirmed: true,
    leadId: lead.id,
    leadCode: lead.leadCode || lead.lead_code || '',
    customerKey,
    deliveredAt: nowIso,
    salesRep,
    note: meta.note || 'Entrega confirmada — transferido automaticamente para Clientes Convertidos | Pós-Venda.'
  };

  const nextDelivered = { ...(registry.deliveredOrders || {}) };
  if (lead.id) nextDelivered[String(lead.id)] = deliveryRecord;
  if (lead.leadCode) nextDelivered[String(lead.leadCode)] = deliveryRecord;

  const nextCustomers = { ...(registry.customers || {}) };
  if (!nextCustomers[customerKey]) {
    nextCustomers[customerKey] = {
      ...createEmptyCustomerPostSaleProfile(customerKey),
      salesRep,
      updatedAt: nowIso
    };
  } else if (salesRep && (!nextCustomers[customerKey].salesRep || nextCustomers[customerKey].salesRep === 'Equipa Comercial AQUI TEM')) {
    nextCustomers[customerKey] = {
      ...nextCustomers[customerKey],
      salesRep,
      updatedAt: nowIso
    };
  }

  return savePostSaleRegistry({
    ...registry,
    deliveredOrders: nextDelivered,
    customers: nextCustomers
  });
}

/**
 * Se um administrador reverter uma encomenda de 'Entregue' para um estado não entregue/cancelado,
 * remove a marcação de entrega confirmada para respeitar a regra de integridade.
 */
export async function revokeDeliveryConfirmation(lead) {
  if (!lead) return null;
  const registry = await loadPostSaleRegistry();
  const nextDelivered = { ...(registry.deliveredOrders || {}) };
  let changed = false;

  if (lead.id && nextDelivered[String(lead.id)]) {
    delete nextDelivered[String(lead.id)];
    changed = true;
  }
  if (lead.leadCode && nextDelivered[String(lead.leadCode)]) {
    delete nextDelivered[String(lead.leadCode)];
    changed = true;
  }

  if (!changed) return registry;
  return savePostSaleRegistry({
    ...registry,
    deliveredOrders: nextDelivered
  });
}

/**
 * Atualiza campos gerais da ficha de pós-venda de um cliente (satisfação, responsável, agendamento, observações).
 */
export async function updateCustomerPostSaleProfile(customerKey, patch = {}) {
  const registry = await loadPostSaleRegistry();
  const current = registry.customers?.[customerKey] || createEmptyCustomerPostSaleProfile(customerKey);

  const updatedProfile = {
    ...current,
    ...patch,
    customerKey,
    updatedAt: new Date().toISOString()
  };

  const nextRegistry = await savePostSaleRegistry({
    ...registry,
    customers: {
      ...(registry.customers || {}),
      [customerKey]: updatedProfile
    }
  });

  return { registry: nextRegistry, profile: updatedProfile };
}

/**
 * Adiciona um registo de pós-venda (contacto, reclamação, assistência ou oportunidade).
 */
export async function addCustomerPostSaleEntry(customerKey, section, entry) {
  const validSections = new Set(['contacts', 'complaints', 'assistance', 'opportunities']);
  if (!validSections.has(section)) {
    throw new Error('Secção de pós-venda inválida.');
  }

  const registry = await loadPostSaleRegistry();
  const current = registry.customers?.[customerKey] || createEmptyCustomerPostSaleProfile(customerKey);

  const newItem = {
    id: `ps-${section}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    date: entry.date || new Date().toISOString(),
    ...entry
  };

  const updatedProfile = {
    ...current,
    [section]: [newItem, ...(Array.isArray(current[section]) ? current[section] : [])],
    updatedAt: new Date().toISOString()
  };

  const nextRegistry = await savePostSaleRegistry({
    ...registry,
    customers: {
      ...(registry.customers || {}),
      [customerKey]: updatedProfile
    }
  });

  return { registry: nextRegistry, profile: updatedProfile, entry: newItem };
}

/**
 * Atualiza um registo específico de pós-venda (ex.: marcar reclamação como Resolvida ou oportunidade como Convertida).
 */
export async function updateCustomerPostSaleEntry(customerKey, section, entryId, patch = {}) {
  const registry = await loadPostSaleRegistry();
  const current = registry.customers?.[customerKey];
  if (!current || !Array.isArray(current[section])) return { registry, profile: current };

  const updatedList = current[section].map(item =>
    item.id === entryId ? { ...item, ...patch, updatedAt: new Date().toISOString() } : item
  );

  const updatedProfile = {
    ...current,
    [section]: updatedList,
    updatedAt: new Date().toISOString()
  };

  const nextRegistry = await savePostSaleRegistry({
    ...registry,
    customers: {
      ...(registry.customers || {}),
      [customerKey]: updatedProfile
    }
  });

  return { registry: nextRegistry, profile: updatedProfile };
}

/**
 * Remove um registo específico de pós-venda.
 */
export async function deleteCustomerPostSaleEntry(customerKey, section, entryId) {
  const registry = await loadPostSaleRegistry();
  const current = registry.customers?.[customerKey];
  if (!current || !Array.isArray(current[section])) return { registry, profile: current };

  const updatedProfile = {
    ...current,
    [section]: current[section].filter(item => item.id !== entryId),
    updatedAt: new Date().toISOString()
  };

  const nextRegistry = await savePostSaleRegistry({
    ...registry,
    customers: {
      ...(registry.customers || {}),
      [customerKey]: updatedProfile
    }
  });

  return { registry: nextRegistry, profile: updatedProfile };
}

/**
 * Constrói o dataset consolidado de Clientes Convertidos (sem duplicados)
 * com todos os indicadores financeiros, participações (%) e comparativos anuais.
 */
export function buildConvertedCustomersDataset(leads = [], registry = EMPTY_REGISTRY, selectedYear = new Date().getFullYear()) {
  const currentYear = new Date().getFullYear();
  const targetYear = Number(selectedYear) || currentYear;
  const previousYear = targetYear - 1;

  // 1. Filtra ESTRITAMENTE leads/encomendas cuja entrega foi efetivamente confirmada
  const deliveredLeads = (Array.isArray(leads) ? leads : []).filter(lead =>
    isLeadDeliveryConfirmed(lead, registry)
  );

  // 2. Agrupa por cliente único (evitando duplicação mesmo em múltiplas compras)
  const customerMap = new Map();
  const emailToKeyIndex = new Map();
  const yearsSet = new Set([currentYear, previousYear, targetYear]);

  for (const lead of deliveredLeads) {
    const email = extractLeadEmail(lead);
    const emailLower = email.toLowerCase();
    let key = getCustomerCanonicalKey(lead);

    // Unificação secundária por e-mail caso uma compra anterior não tivesse telefone
    if (!customerMap.has(key) && emailLower && emailToKeyIndex.has(emailLower)) {
      key = emailToKeyIndex.get(emailLower);
    }

    if (emailLower && !emailToKeyIndex.has(emailLower)) {
      emailToKeyIndex.set(emailLower, key);
    }

    const purchaseDate = lead.createdAt || lead.created_at || new Date().toISOString();
    const deliveryDate = getLeadDeliveryDate(lead, registry);
    const orderYear = new Date(deliveryDate || purchaseDate).getFullYear() || currentYear;
    yearsSet.add(orderYear);

    const totalValue = Math.max(0, Number(lead.totalValue ?? lead.total_value ?? lead.productPrice ?? 0) || 0);
    const postSaleProfile = registry?.customers?.[key] || createEmptyCustomerPostSaleProfile(key);
    const salesRep = getLeadSalesRep(lead, registry, postSaleProfile);

    const orderEntry = {
      leadId: lead.id,
      orderCode: lead.leadCode || lead.lead_code || `AQT-${String(lead.id || '').slice(0, 6).toUpperCase()}`,
      productName: lead.productName || lead.product_name || 'Produto AQUI TEM',
      productPrice: Number(lead.productPrice ?? lead.product_price ?? totalValue) || totalValue,
      totalValue,
      purchaseDate,
      deliveryDate,
      year: orderYear,
      city: lead.city || 'Luanda',
      address: lead.address || 'Angola',
      salesRep,
      trafficSource: lead.trafficSource || 'Direto',
      notes: lead.notes || '',
      originalHistory: Array.isArray(lead.history) ? lead.history : [],
      receiptStoragePath: lead.receiptStoragePath || lead.receipt_storage_path || null
    };

    if (!customerMap.has(key)) {
      customerMap.set(key, {
        customerKey: key,
        name: lead.name || 'Cliente Sem Nome',
        phone: lead.phone || '',
        email: email || '',
        city: lead.city || 'Luanda',
        address: lead.address || 'Angola',
        salesRep: postSaleProfile.salesRep || salesRep,
        orders: [orderEntry],
        postSale: postSaleProfile
      });
    } else {
      const existing = customerMap.get(key);
      // Preenche dados mais completos se faltarem
      if (!existing.phone && lead.phone) existing.phone = lead.phone;
      if (!existing.email && email) existing.email = email;
      if ((!existing.city || existing.city === 'Luanda') && lead.city) existing.city = lead.city;
      if ((!existing.address || existing.address === 'Angola') && lead.address) existing.address = lead.address;
      // Evita duplicar a mesma encomenda caso haja ID repetido
      const alreadyHasOrder = existing.orders.some(
        o => String(o.leadId) === String(orderEntry.leadId) || (o.orderCode && o.orderCode === orderEntry.orderCode)
      );
      if (!alreadyHasOrder) {
        existing.orders.push(orderEntry);
      }
    }
  }

  // 3. Calcula totais globais e por ano (base para % de participação de cada cliente)
  const yearlyGlobalTotals = {};
  let globalTotalRevenue = 0;
  let globalTotalOrders = 0;

  for (const cust of customerMap.values()) {
    cust.orders.sort((a, b) => new Date(b.deliveryDate).getTime() - new Date(a.deliveryDate).getTime());

    for (const ord of cust.orders) {
      globalTotalRevenue += ord.totalValue;
      globalTotalOrders += 1;
      if (!yearlyGlobalTotals[ord.year]) {
        yearlyGlobalTotals[ord.year] = { year: ord.year, total: 0, count: 0, buyersSet: new Set() };
      }
      yearlyGlobalTotals[ord.year].total += ord.totalValue;
      yearlyGlobalTotals[ord.year].count += 1;
      yearlyGlobalTotals[ord.year].buyersSet.add(cust.customerKey);
    }
  }

  const selectedYearGlobalRevenue = yearlyGlobalTotals[targetYear]?.total || 0;
  const previousYearGlobalRevenue = yearlyGlobalTotals[previousYear]?.total || 0;

  // 4. Enriquece cada cliente com todos os indicadores financeiros e de pós-venda
  const now = new Date();
  const customers = Array.from(customerMap.values()).map(cust => {
    const ordersCount = cust.orders.length;
    const totalSpentAllTime = cust.orders.reduce((sum, o) => sum + o.totalValue, 0);
    const averageTicket = ordersCount > 0 ? Math.round(totalSpentAllTime / ordersCount) : 0;

    // Breakdown por ano
    const yearlyBreakdown = {};
    for (const ord of cust.orders) {
      if (!yearlyBreakdown[ord.year]) {
        yearlyBreakdown[ord.year] = { year: ord.year, total: 0, count: 0, avgTicket: 0, shareOfYearPct: 0 };
      }
      yearlyBreakdown[ord.year].total += ord.totalValue;
      yearlyBreakdown[ord.year].count += 1;
    }

    for (const yr of Object.keys(yearlyBreakdown)) {
      const entry = yearlyBreakdown[yr];
      const yrGlobal = yearlyGlobalTotals[yr]?.total || 0;
      entry.avgTicket = entry.count > 0 ? Math.round(entry.total / entry.count) : 0;
      entry.shareOfYearPct = yrGlobal > 0 ? Number(((entry.total / yrGlobal) * 100).toFixed(2)) : 0;
    }

    const totalSpentSelectedYear = yearlyBreakdown[targetYear]?.total || 0;
    const ordersCountSelectedYear = yearlyBreakdown[targetYear]?.count || 0;
    const totalSpentPreviousYear = yearlyBreakdown[previousYear]?.total || 0;

    const shareOfGlobalSalesPct =
      globalTotalRevenue > 0 ? Number(((totalSpentAllTime / globalTotalRevenue) * 100).toFixed(2)) : 0;
    const shareOfAnnualSalesPct =
      selectedYearGlobalRevenue > 0 ? Number(((totalSpentSelectedYear / selectedYearGlobalRevenue) * 100).toFixed(2)) : 0;

    let yoyDeltaPct = null;
    let yoyTrend = 'stable';
    if (totalSpentPreviousYear > 0) {
      yoyDeltaPct = Number((((totalSpentSelectedYear - totalSpentPreviousYear) / totalSpentPreviousYear) * 100).toFixed(1));
      yoyTrend = totalSpentSelectedYear > totalSpentPreviousYear ? 'up' : totalSpentSelectedYear < totalSpentPreviousYear ? 'down' : 'stable';
    } else if (totalSpentSelectedYear > 0) {
      yoyTrend = 'new';
    }

    const latestOrder = cust.orders[0];
    const oldestOrder = cust.orders[cust.orders.length - 1];

    const ps = cust.postSale || createEmptyCustomerPostSaleProfile(cust.customerKey);
    const contacts = Array.isArray(ps.contacts) ? ps.contacts : [];
    const complaints = Array.isArray(ps.complaints) ? ps.complaints : [];
    const assistance = Array.isArray(ps.assistance) ? ps.assistance : [];
    const opportunities = Array.isArray(ps.opportunities) ? ps.opportunities : [];

    const openComplaints = complaints.filter(c => c.status !== 'Resolvida').length;
    const openOpportunities = opportunities.filter(o => o.stage !== 'Perdida' && o.stage !== 'Convertida').length;
    const nextContactTs = ps.nextContactDate ? new Date(ps.nextContactDate).getTime() : null;
    const isFollowupOverdue = Boolean(nextContactTs && !isNaN(nextContactTs) && nextContactTs < now.getTime());

    return {
      ...cust,
      ordersCount,
      ordersCountSelectedYear,
      totalSpentAllTime,
      totalSpentSelectedYear,
      totalSpentPreviousYear,
      averageTicket,
      shareOfGlobalSalesPct,
      shareOfAnnualSalesPct,
      yearlyBreakdown,
      yearComparison: {
        selectedYear: targetYear,
        previousYear,
        currentYearTotal: totalSpentSelectedYear,
        previousYearTotal: totalSpentPreviousYear,
        deltaValue: totalSpentSelectedYear - totalSpentPreviousYear,
        deltaPct: yoyDeltaPct,
        trend: yoyTrend
      },
      latestOrder,
      firstPurchaseDate: oldestOrder?.purchaseDate || null,
      lastPurchaseDate: latestOrder?.purchaseDate || null,
      lastDeliveryDate: latestOrder?.deliveryDate || null,
      productsSummary: Array.from(new Set(cust.orders.map(o => o.productName))).join(', '),
      postSale: {
        ...createEmptyCustomerPostSaleProfile(cust.customerKey),
        ...ps,
        contacts,
        complaints,
        assistance,
        opportunities
      },
      postSaleMetrics: {
        contactsCount: contacts.length,
        openComplaints,
        totalComplaints: complaints.length,
        assistanceCount: assistance.length,
        openOpportunities,
        totalOpportunities: opportunities.length,
        hasNextContact: Boolean(ps.nextContactDate),
        isFollowupOverdue
      }
    };
  });

  // Ordena por maior valor total de compras (clientes mais valiosos primeiro)
  customers.sort((a, b) => b.totalSpentAllTime - a.totalSpentAllTime);

  // 5. Resumo global
  const repeatCustomersCount = customers.filter(c => c.ordersCount > 1).length;
  const ratedCustomers = customers.filter(c => Number(c.postSale?.satisfactionScore) > 0);
  const avgSatisfactionScore =
    ratedCustomers.length > 0
      ? Number(
          (
            ratedCustomers.reduce((s, c) => s + Number(c.postSale.satisfactionScore), 0) /
            ratedCustomers.length
          ).toFixed(1)
        )
      : null;

  const openComplaintsCount = customers.reduce((s, c) => s + c.postSaleMetrics.openComplaints, 0);
  const openOpportunitiesCount = customers.reduce((s, c) => s + c.postSaleMetrics.openOpportunities, 0);
  const scheduledFollowupsCount = customers.filter(c => c.postSaleMetrics.hasNextContact).length;
  const overdueFollowupsCount = customers.filter(c => c.postSaleMetrics.isFollowupOverdue).length;

  const availableYears = Array.from(yearsSet).sort((a, b) => b - a);
  const globalYearlyComparison = availableYears.map(yr => ({
    year: yr,
    total: yearlyGlobalTotals[yr]?.total || 0,
    ordersCount: yearlyGlobalTotals[yr]?.count || 0,
    uniqueCustomers: yearlyGlobalTotals[yr]?.buyersSet?.size || 0
  }));

  const yoyGrowthPct =
    previousYearGlobalRevenue > 0
      ? Number((((selectedYearGlobalRevenue - previousYearGlobalRevenue) / previousYearGlobalRevenue) * 100).toFixed(1))
      : null;

  return {
    selectedYear: targetYear,
    previousYear,
    availableYears,
    customers,
    summary: {
      totalConvertedCustomers: customers.length,
      totalDeliveredOrders: globalTotalOrders,
      totalRevenueAllTime: globalTotalRevenue,
      totalRevenueSelectedYear: selectedYearGlobalRevenue,
      totalRevenuePreviousYear: previousYearGlobalRevenue,
      yoyGrowthPct,
      avgCustomerLifetimeValue: customers.length > 0 ? Math.round(globalTotalRevenue / customers.length) : 0,
      avgOrderTicket: globalTotalOrders > 0 ? Math.round(globalTotalRevenue / globalTotalOrders) : 0,
      repeatCustomersCount,
      repeatRatePct: customers.length > 0 ? Number(((repeatCustomersCount / customers.length) * 100).toFixed(1)) : 0,
      avgSatisfactionScore,
      openComplaintsCount,
      openOpportunitiesCount,
      scheduledFollowupsCount,
      overdueFollowupsCount
    },
    globalYearlyComparison
  };
}

/**
 * Exporta a lista filtrada de Clientes Convertidos & Pós-Venda para CSV compatível com Excel (UTF-8 BOM).
 */
export function exportConvertedCustomersToCSV(customers = [], selectedYear = new Date().getFullYear()) {
  const escapeCsv = (val) => {
    const str = String(val ?? '').replace(/"/g, '""');
    return `"${str}"`;
  };

  const headers = [
    'Nome do Cliente',
    'Contacto Telefónico',
    'E-mail',
    'Cidade',
    'Responsável pela Venda',
    'Qtd. Compras',
    'Último Produto Adquirido',
    'Última Encomenda',
    'Data Última Compra',
    'Data Última Entrega',
    'Valor Total Acumulado (Kz)',
    `Total Acumulado ${selectedYear} (Kz)`,
    `Total ${selectedYear - 1} (Kz)`,
    'Ticket Médio (Kz)',
    'Participação Global (%)',
    `Participação ${selectedYear} (%)`,
    'Satisfação (1-5)',
    'Estado Pós-Venda',
    'Próximo Contacto Agendado',
    'Reclamações Abertas',
    'Oportunidades Abertas',
    'Observações Internas'
  ];

  const rows = customers.map(c => [
    c.name,
    c.phone,
    c.email || '—',
    c.city || 'Luanda',
    c.salesRep || 'Equipa Comercial AQUI TEM',
    c.ordersCount,
    c.latestOrder?.productName || '—',
    c.latestOrder?.orderCode || '—',
    c.lastPurchaseDate ? new Date(c.lastPurchaseDate).toLocaleDateString('pt-AO') : '—',
    c.lastDeliveryDate ? new Date(c.lastDeliveryDate).toLocaleDateString('pt-AO') : '—',
    c.totalSpentAllTime,
    c.totalSpentSelectedYear,
    c.totalSpentPreviousYear,
    c.averageTicket,
    `${c.shareOfGlobalSalesPct}%`,
    `${c.shareOfAnnualSalesPct}%`,
    c.postSale?.satisfactionScore || '—',
    c.postSale?.satisfactionStatus || 'Aguardando Contacto',
    c.postSale?.nextContactDate ? new Date(c.postSale.nextContactDate).toLocaleDateString('pt-AO') : '—',
    c.postSaleMetrics?.openComplaints || 0,
    c.postSaleMetrics?.openOpportunities || 0,
    c.postSale?.internalNotes || ''
  ]);

  const csvContent =
    '\uFEFF' +
    [headers.map(escapeCsv).join(';'), ...rows.map(r => r.map(escapeCsv).join(';'))].join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `clientes-convertidos-pos-venda-${selectedYear}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
