// ==============================================================================
// ADM AI ASSISTANT — MOTOR CONTROLADO DE CONSULTA E ANÁLISE (MODO READ-ONLY)
// - Consulta exclusivamente dados reais autorizados em memória/Supabase via
//   funções controladas (NUNCA executa SQL direto).
// - NUNCA executa operações financeiras, eliminações ou alterações de dados.
// - Respeita permissões administrativas e regista log de auditoria das consultas.
// ==============================================================================

const AI_AUDIT_STORAGE_KEY = 'aquitem_adm_ai_audit_log_v1';

const MUTATION_GUARD_PATTERNS = [
  /\b(apagar|apague|eliminar|elimine|excluir|exclua|deletar|delete|remover|remova|drop|truncate)\b/i,
  /\b(alterar|altere|modificar|modifique|atualizar|actualize|mudar|mude|editar|edite|update|insert)\b\s+(encomenda|pedido|preço|preco|stock|estoque|produto|cliente|lead|estado|status|configuração|configuracao|senha|utilizador)/i,
  /\b(aprovar|aprove|rejeitar|rejeite|cancelar|cancele|estornar|transferir)\b\s+(pagamento|comprovativo|encomenda|pedido|valor)/i,
  /\b(select\s+\*|drop\s+table|alter\s+table|delete\s+from|update\s+public\.|executar\s+sql|rodar\s+sql)\b/i
];

function formatKz(value) {
  return `${Math.round(Number(value) || 0).toLocaleString('pt-AO')} Kz`;
}

function normalizeText(str = '') {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function getAdmAiAuditLog() {
  try {
    const raw = localStorage.getItem(AI_AUDIT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function appendAdmAiAuditLog(entry) {
  try {
    const existing = getAdmAiAuditLog();
    const next = [
      {
        id: `ai-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toISOString(),
        ...entry
      },
      ...existing
    ].slice(0, 120);
    localStorage.setItem(AI_AUDIT_STORAGE_KEY, JSON.stringify(next));
    return next;
  } catch {
    return [];
  }
}

export const ADM_AI_SUGGESTED_PROMPTS = [
  'Quantos leads recebemos este mês?',
  'Quais são os clientes com maior volume de compras?',
  'Quais são as encomendas pendentes?',
  'Qual é o total de vendas deste ano?',
  'Existem comprovativos por validar?',
  'Quais são os produtos com stock baixo?',
  'Apresenta um resumo executivo e alertas prioritários'
];

/**
 * Executa consulta segura em linguagem natural sobre os dados reais autorizados do painel ADM.
 */
export function runAdmAiQuery(prompt, context = {}) {
  const {
    session,
    isAdminRole,
    leads = [],
    products = [],
    receiptLeads = [],
    convertedDataset = null
  } = context;

  const adminEmail = session?.user?.email || 'desconhecido';
  const rawPrompt = String(prompt || '').trim();
  const q = normalizeText(rawPrompt);

  // 1. Controlo estrito de permissões
  if (!session?.user || !isAdminRole) {
    appendAdmAiAuditLog({
      adminEmail,
      prompt: rawPrompt,
      intent: 'unauthorized',
      blocked: true,
      summary: 'Acesso negado: perfil administrativo não autenticado.'
    });
    return {
      intent: 'unauthorized',
      blocked: true,
      title: 'Acesso Restrito',
      text: 'Apenas administradores autenticados com perfil autorizado podem consultar dados através da ADM AI Assistant.',
      metrics: [],
      rows: []
    };
  }

  // 2. Bloqueio de operações destrutivas, mutações e SQL direto (Fase 1: Read-Only)
  if (MUTATION_GUARD_PATTERNS.some(rx => rx.test(rawPrompt))) {
    appendAdmAiAuditLog({
      adminEmail,
      prompt: rawPrompt,
      intent: 'blocked_mutation',
      blocked: true,
      summary: 'Operação de escrita/SQL bloqueada pela política Read-Only.'
    });
    return {
      intent: 'blocked_mutation',
      blocked: true,
      title: 'Operação Bloqueada — Modo Consulta Segura',
      text: 'Por segurança e governança, a ADM AI Assistant opera exclusivamente em modo de consulta e análise (Read-Only). Não executo SQL direto, operações financeiras, eliminações, nem alterações em encomendas ou configurações. Utilize o módulo administrativo correspondente para executar alterações auditadas.',
      metrics: [{ label: 'Política Ativa', value: 'Somente Leitura (RBAC)', tone: 'warning' }],
      rows: []
    };
  }

  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();

  const isSameMonth = (iso) => {
    if (!iso) return false;
    const d = new Date(iso);
    return !isNaN(d.getTime()) && d.getFullYear() === currentYear && d.getMonth() === currentMonth;
  };
  const isSameYear = (iso) => {
    if (!iso) return false;
    const d = new Date(iso);
    return !isNaN(d.getTime()) && d.getFullYear() === currentYear;
  };

  const convertedCustomers = convertedDataset?.customers || [];
  const convertedSummary = convertedDataset?.summary || {
    totalConvertedCustomers: 0,
    totalDeliveredOrders: 0,
    totalRevenueAllTime: 0,
    totalRevenueSelectedYear: 0,
    avgOrderTicket: 0
  };

  const pendingReceipts = receiptLeads.filter(l => {
    const st = String(l.status || '').toLowerCase();
    return (
      st === 'comprovativo recebido' ||
      st === 'pendente de confirmação' ||
      st === 'pendente de confirmacao' ||
      st === 'aguardando pagamento' ||
      st === 'novo lead'
    );
  });

  const pendingOrders = leads.filter(l => {
    const st = String(l.status || '').toLowerCase();
    return (
      st === 'novo lead' ||
      st === 'aguardando pagamento' ||
      st === 'comprovativo recebido' ||
      st === 'pendente de confirmação' ||
      st === 'encomenda agendada' ||
      st === 'em preparação' ||
      st === 'em rota' ||
      st === 'em atendimento'
    );
  });

  const activeProducts = products.filter(p => p.active !== false);
  const lowStockProducts = activeProducts
    .filter(p => Number(p.stock) <= 5)
    .sort((a, b) => Number(a.stock) - Number(b.stock));
  const outOfStockProducts = activeProducts.filter(p => Number(p.stock) <= 0);

  let result = null;

  // 3A. Consulta de histórico comercial de cliente específico
  const asksClientHistory =
    (q.includes('historico') || q.includes('ficha') || q.includes('compras de') || q.includes('compras do') || q.includes('cliente ')) &&
    !q.includes('maior volume') &&
    !q.includes('melhores clientes') &&
    !q.includes('top clientes');

  if (asksClientHistory) {
    // Tenta extrair o nome/telefone mencionado na pergunta (com limites de palavra \b)
    const cleanedTarget = q
      .replace(/\b(apresenta|apresente|mostra|mostre|mostrar|consultar|ver|qual|o|a|os|as|historico|comercial|de|do|da|dos|das|cliente|compras|ficha|dados|sobre|um|uma|determinado)\b/g, ' ')
      .replace(/[?!.,:]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    if (cleanedTarget.length >= 2) {
      const matchedConverted = convertedCustomers.find(
        c =>
          normalizeText(c.name).includes(cleanedTarget) ||
          normalizeText(c.phone).includes(cleanedTarget) ||
          normalizeText(c.email).includes(cleanedTarget)
      );

      const matchedLeads = leads.filter(
        l =>
          normalizeText(l.name).includes(cleanedTarget) ||
          normalizeText(l.phone).includes(cleanedTarget) ||
          normalizeText(l.email).includes(cleanedTarget)
      );

      if (matchedConverted || matchedLeads.length > 0) {
        const displayName = matchedConverted?.name || matchedLeads[0]?.name;
        const rows = matchedLeads.slice(0, 8).map(l => ({
          title: `${l.leadCode || 'Encomenda'} — ${l.productName || 'Produto'}`,
          subtitle: `${l.createdAt ? new Date(l.createdAt).toLocaleDateString('pt-AO') : '—'} · ${formatKz(l.totalValue)}`,
          badge: l.status || 'Lead',
          action: { tab: matchedConverted ? 'clientes-convertidos' : 'crm', search: displayName }
        }));

        result = {
          intent: 'customer_history',
          title: `Histórico Comercial — ${displayName}`,
          text: matchedConverted
            ? `${displayName} é um cliente convertido com ${matchedConverted.ordersCount} entrega(s) confirmada(s), totalizando ${formatKz(matchedConverted.totalSpentAllTime)} (${matchedConverted.shareOfGlobalSalesPct}% do volume total). Em ${currentYear}, acumulou ${formatKz(matchedConverted.totalSpentSelectedYear)}.`
            : `Foram encontrados ${matchedLeads.length} registo(s) de leads/encomendas para ${displayName} no CRM.`,
          metrics: matchedConverted
            ? [
                { label: 'Total Acumulado', value: formatKz(matchedConverted.totalSpentAllTime), tone: 'orange' },
                { label: `Total ${currentYear}`, value: formatKz(matchedConverted.totalSpentSelectedYear), tone: 'blue' },
                { label: 'Participação', value: `${matchedConverted.shareOfGlobalSalesPct}%`, tone: 'green' },
                { label: 'Compras Entregues', value: String(matchedConverted.ordersCount), tone: 'neutral' }
              ]
            : [{ label: 'Registos no CRM', value: String(matchedLeads.length), tone: 'blue' }],
          rows,
          quickNav: { tab: matchedConverted ? 'clientes-convertidos' : 'crm', label: matchedConverted ? 'Abrir em Clientes Convertidos' : 'Abrir em CRM & Leads' }
        };
      }
    }
  }

  // 3B. Comprovativos por validar
  if (!result && (q.includes('comprovativ') || q.includes('validar') || q.includes('recibo') || q.includes('pagamento'))) {
    result = {
      intent: 'receipts_pending',
      title: 'Gestão Financeira — Comprovativos e Pagamentos',
      text:
        pendingReceipts.length > 0
          ? `Existem atualmente ${pendingReceipts.length} comprovativo(s)/pagamento(s) pendente(s) de validação de um total de ${receiptLeads.length} registos financeiros.`
          : `Não existem comprovativos pendentes por validar neste momento (${receiptLeads.length} registos no histórico financeiro).`,
      metrics: [
        { label: 'Por Validar', value: String(pendingReceipts.length), tone: pendingReceipts.length > 0 ? 'danger' : 'green' },
        { label: 'Total Registos', value: String(receiptLeads.length), tone: 'blue' },
        { label: 'Valor Pendente', value: formatKz(pendingReceipts.reduce((s, l) => s + (Number(l.totalValue) || 0), 0)), tone: 'orange' }
      ],
      rows: pendingReceipts.slice(0, 6).map(l => ({
        title: `${l.name} (${l.leadCode || 'Pedido'})`,
        subtitle: `${l.productName || 'Encomenda'} · ${formatKz(l.totalValue)}`,
        badge: l.status || 'Pendente',
        action: { tab: 'comprovativos' }
      })),
      quickNav: { tab: 'comprovativos', label: 'Abrir Gestão Financeira' }
    };
  }

  // 3C. Produtos com stock baixo / esgotado
  if (!result && (q.includes('stock') || q.includes('estoque') || q.includes('esgotad') || q.includes('produto'))) {
    result = {
      intent: 'products_stock',
      title: 'Gestão de Produtos — Monitorização de Stock',
      text: `O catálogo possui ${activeProducts.length} produtos ativos (${products.length} no total). Existem ${lowStockProducts.length} produto(s) com stock baixo (≤ 5 unidades), sendo ${outOfStockProducts.length} esgotado(s).`,
      metrics: [
        { label: 'Stock Baixo (≤5)', value: String(lowStockProducts.length), tone: lowStockProducts.length > 0 ? 'warning' : 'green' },
        { label: 'Esgotados (0)', value: String(outOfStockProducts.length), tone: outOfStockProducts.length > 0 ? 'danger' : 'green' },
        { label: 'Produtos Ativos', value: String(activeProducts.length), tone: 'blue' }
      ],
      rows: lowStockProducts.slice(0, 7).map(p => ({
        title: p.name,
        subtitle: `${p.category || 'Catálogo'} · ${formatKz(p.sale_price || p.price)}`,
        badge: Number(p.stock) <= 0 ? 'Esgotado' : `${p.stock} un.`,
        action: { tab: 'products-stock', search: p.name }
      })),
      quickNav: { tab: 'products-stock', label: 'Ver Alertas de Stock' }
    };
  }

  // 3D. Clientes com maior volume de compras
  if (!result && (q.includes('maior volume') || q.includes('melhores clientes') || q.includes('top clientes') || q.includes('convertid') || q.includes('pos-venda') || q.includes('pos venda'))) {
    const topClients = convertedCustomers.slice(0, 6);
    result = {
      intent: 'top_customers',
      title: 'Clientes Convertidos — Maior Volume de Compras',
      text:
        topClients.length > 0
          ? `A carteira conta com ${convertedSummary.totalConvertedCustomers} cliente(s) convertido(s) com entregas confirmadas, somando ${formatKz(convertedSummary.totalRevenueAllTime)}. Abaixo estão os clientes com maior participação nas vendas:`
          : 'Ainda não existem encomendas marcadas como "Entregue" para compor o ranking de clientes convertidos.',
      metrics: [
        { label: 'Clientes Convertidos', value: String(convertedSummary.totalConvertedCustomers), tone: 'green' },
        { label: 'Volume Global', value: formatKz(convertedSummary.totalRevenueAllTime), tone: 'orange' },
        { label: `Volume ${currentYear}`, value: formatKz(convertedSummary.totalRevenueSelectedYear), tone: 'blue' }
      ],
      rows: topClients.map((c, idx) => ({
        title: `#${idx + 1} ${c.name}`,
        subtitle: `${c.ordersCount} compra(s) · ${formatKz(c.totalSpentAllTime)} (${c.shareOfGlobalSalesPct}% do total)`,
        badge: `${currentYear}: ${formatKz(c.totalSpentSelectedYear)}`,
        action: { tab: 'clientes-convertidos' }
      })),
      quickNav: { tab: 'clientes-convertidos', label: 'Abrir Clientes Convertidos | Pós-Venda' }
    };
  }

  // 3E. Encomendas pendentes
  if (!result && (q.includes('pendente') || q.includes('encomenda') || q.includes('pedido') || q.includes('entrega'))) {
    const totalPendingVal = pendingOrders.reduce((s, l) => s + (Number(l.totalValue) || 0), 0);
    result = {
      intent: 'pending_orders',
      title: 'Pipeline Comercial — Encomendas em Aberto / Pendentes',
      text: `Existem ${pendingOrders.length} encomenda(s)/lead(s) em andamento (ainda não entregues ou pendentes de pagamento/despacho), representando ${formatKz(totalPendingVal)} em pipeline.`,
      metrics: [
        { label: 'Em Andamento', value: String(pendingOrders.length), tone: 'orange' },
        { label: 'Valor em Pipeline', value: formatKz(totalPendingVal), tone: 'blue' },
        { label: 'Entregas Concluídas', value: String(convertedSummary.totalDeliveredOrders), tone: 'green' }
      ],
      rows: pendingOrders.slice(0, 6).map(l => ({
        title: `${l.leadCode || 'Pedido'} — ${l.name}`,
        subtitle: `${l.productName || 'Artigo'} · ${formatKz(l.totalValue)}`,
        badge: l.status || 'Pendente',
        action: { tab: 'crm', search: l.name }
      })),
      quickNav: { tab: 'crm', label: 'Abrir CRM & Encomendas' }
    };
  }

  // 3F. Leads deste mês / total de leads
  if (!result && (q.includes('lead') || q.includes('contacto') || q.includes('contato'))) {
    const leadsThisMonth = leads.filter(l => isSameMonth(l.createdAt));
    const leadsThisYear = leads.filter(l => isSameYear(l.createdAt));
    const newLeadsOnly = leads.filter(l => l.status === 'Novo Lead' || l.status === 'Aguardando Pagamento');

    result = {
      intent: 'leads_metrics',
      title: 'Gestão Comercial — Análise de Leads',
      text: `Recebemos ${leadsThisMonth.length} lead(s) neste mês e ${leadsThisYear.length} ao longo de ${currentYear} (total histórico: ${leads.length}). Atualmente existem ${newLeadsOnly.length} lead(s) novos a aguardar atendimento ou pagamento.`,
      metrics: [
        { label: 'Leads Este Mês', value: String(leadsThisMonth.length), tone: 'orange' },
        { label: `Leads ${currentYear}`, value: String(leadsThisYear.length), tone: 'blue' },
        { label: 'Novos / Aguardando', value: String(newLeadsOnly.length), tone: 'warning' },
        { label: 'Total Histórico', value: String(leads.length), tone: 'neutral' }
      ],
      rows: leadsThisMonth.slice(0, 6).map(l => ({
        title: l.name,
        subtitle: `${l.productName || 'Consulta'} · ${l.trafficSource || 'Direto'} · ${formatKz(l.totalValue)}`,
        badge: l.status || 'Novo Lead',
        action: { tab: 'crm', search: l.name }
      })),
      quickNav: { tab: 'crm', label: 'Abrir CRM & Leads' }
    };
  }

  // 3G. Total de vendas / faturação
  if (!result && (q.includes('venda') || q.includes('faturac') || q.includes('receita') || q.includes('volume') || q.includes('este ano'))) {
    const approvedOrClosed = leads.filter(
      l =>
        l.status === 'Venda Realizada' ||
        l.status === 'Encomenda Agendada' ||
        l.status === 'Em Preparação' ||
        l.status === 'Em Rota' ||
        l.status === 'Entregue'
    );
    const salesYear = approvedOrClosed.filter(l => isSameYear(l.createdAt));
    const salesMonth = approvedOrClosed.filter(l => isSameMonth(l.createdAt));
    const revenueYear = salesYear.reduce((s, l) => s + (Number(l.totalValue) || 0), 0);
    const revenueMonth = salesMonth.reduce((s, l) => s + (Number(l.totalValue) || 0), 0);
    const revenueAll = approvedOrClosed.reduce((s, l) => s + (Number(l.totalValue) || 0), 0);

    result = {
      intent: 'sales_revenue',
      title: `Relatório de Vendas & Faturação (${currentYear})`,
      text: `Em ${currentYear}, foram registadas ${salesYear.length} vendas aprovadas/concluídas totalizando ${formatKz(revenueYear)} (sendo ${formatKz(revenueMonth)} este mês). O volume efetivamente entregue na carteira de Clientes Convertidos em ${currentYear} é de ${formatKz(convertedSummary.totalRevenueSelectedYear)}.`,
      metrics: [
        { label: `Faturação ${currentYear}`, value: formatKz(revenueYear), tone: 'orange' },
        { label: 'Faturação Este Mês', value: formatKz(revenueMonth), tone: 'green' },
        { label: `Entregue ${currentYear}`, value: formatKz(convertedSummary.totalRevenueSelectedYear), tone: 'blue' },
        { label: 'Total Acumulado', value: formatKz(revenueAll), tone: 'neutral' }
      ],
      rows: salesYear.slice(0, 5).map(l => ({
        title: `${l.leadCode || 'Venda'} — ${l.name}`,
        subtitle: `${l.productName || 'Artigo'} · ${l.createdAt ? new Date(l.createdAt).toLocaleDateString('pt-AO') : ''}`,
        badge: formatKz(l.totalValue),
        action: { tab: 'analytics' }
      })),
      quickNav: { tab: 'analytics', label: 'Abrir Relatórios & Inteligência' }
    };
  }

  // 3H. Fallback: Resumo Executivo & Alertas Prioritários
  if (!result) {
    const leadsThisMonth = leads.filter(l => isSameMonth(l.createdAt)).length;
    const totalSalesAll = leads
      .filter(l => l.status === 'Venda Realizada' || l.status === 'Encomenda Agendada' || l.status === 'Entregue')
      .reduce((s, l) => s + (Number(l.totalValue) || 0), 0);

    result = {
      intent: 'executive_summary',
      title: 'Resumo Executivo em Tempo Real',
      text: `Aqui está o panorama atual da operação: ${leadsThisMonth} lead(s) neste mês, ${pendingOrders.length} encomenda(s) em andamento, ${convertedSummary.totalConvertedCustomers} cliente(s) convertido(s) com entrega confirmada, ${pendingReceipts.length} comprovativo(s) por validar e ${lowStockProducts.length} produto(s) com stock baixo.`,
      metrics: [
        { label: 'Leads (Mês)', value: String(leadsThisMonth), tone: 'orange' },
        { label: 'Comprovativos Pendentes', value: String(pendingReceipts.length), tone: pendingReceipts.length > 0 ? 'danger' : 'green' },
        { label: 'Stock Baixo', value: String(lowStockProducts.length), tone: lowStockProducts.length > 0 ? 'warning' : 'green' },
        { label: 'Vendas Totais', value: formatKz(totalSalesAll), tone: 'blue' }
      ],
      rows: [
        { title: 'Comprovativos por Validar', subtitle: `${pendingReceipts.length} registo(s) a aguardar conferência financeira`, badge: 'Financeiro', action: { tab: 'comprovativos' } },
        { title: 'Produtos com Stock Baixo', subtitle: `${lowStockProducts.length} produto(s) com 5 ou menos unidades`, badge: 'Produtos', action: { tab: 'products-stock' } },
        { title: 'Clientes Convertidos | Pós-Venda', subtitle: `${convertedSummary.totalConvertedCustomers} cliente(s) com entrega concluída`, badge: 'Comercial', action: { tab: 'clientes-convertidos' } }
      ],
      quickNav: { tab: 'visao-geral', label: 'Ir para Visão Geral' }
    };
  }

  appendAdmAiAuditLog({
    adminEmail,
    prompt: rawPrompt,
    intent: result.intent,
    blocked: false,
    summary: result.title
  });

  return result;
}
