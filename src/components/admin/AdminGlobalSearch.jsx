import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Search,
  X,
  Users,
  Package,
  FileText,
  Award,
  BarChart3,
  ArrowRight,
  LayoutDashboard,
  Mail,
  MessageCircle,
  Settings,
  ShieldCheck,
  Sparkles
} from 'lucide-react';

const MODULE_SHORTCUTS = [
  { id: 'visao-geral', title: '01 — Visão Geral (Dashboard Executivo)', subtitle: 'Indicadores, evolução de vendas, alertas e atividades', icon: LayoutDashboard },
  { id: 'crm', title: '02 — CRM, Leads e Encomendas', subtitle: 'Novos contactos, pipeline comercial e entregas', icon: Users },
  { id: 'clientes-convertidos', title: '02 — Clientes Convertidos | Pós-Venda', subtitle: 'Carteira de entregas confirmadas, LTV e pós-venda', icon: Award },
  { id: 'products', title: '03 — Gestão de Produtos & Preços', subtitle: 'Catálogo, categorias, preços e ativação', icon: Package },
  { id: 'products-stock', title: '03 — Alertas de Stock & Disponibilidade', subtitle: 'Produtos com stock baixo ou esgotado', icon: Package },
  { id: 'comprovativos', title: '04 — Gestão Financeira & Comprovativos', subtitle: 'Validação de pagamentos, pendentes, aprovados e rejeitados', icon: FileText },
  { id: 'emails', title: '05 — Central de Comunicação: E-mail (Brevo)', subtitle: 'Modelos transacionais, entregas e logs de e-mail', icon: Mail },
  { id: 'whatsapp', title: '05 — Central de Comunicação: WhatsApp', subtitle: 'Notificações WhatsApp, estados de entrega e eventos', icon: MessageCircle },
  { id: 'analytics', title: '06 — Relatórios e Inteligência', subtitle: 'Relatórios de vendas, conversão, clientes e exportação', icon: BarChart3 },
  { id: 'automations', title: '07 — Integrações e Automações', subtitle: 'Webhooks, APIs externas, diagnósticos e logs', icon: Settings },
  { id: 'security', title: '08 — Administração e Segurança', subtitle: 'Utilizadores, RBAC, auditoria, Supabase e backups', icon: ShieldCheck }
];

function formatKz(val) {
  return `${Math.round(Number(val) || 0).toLocaleString('pt-AO')} Kz`;
}

export default function AdminGlobalSearch({
  isOpen,
  onClose,
  leads = [],
  products = [],
  receiptLeads = [],
  convertedCustomers = [],
  onSelectResult,
  onOpenAiWithQuery
}) {
  const [query, setQuery] = useState('');
  const inputRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 40);
    } else {
      setQuery('');
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const groupedResults = useMemo(() => {
    const q = query.trim().toLowerCase();

    const modules = MODULE_SHORTCUTS.filter(
      m => !q || m.title.toLowerCase().includes(q) || m.subtitle.toLowerCase().includes(q)
    ).slice(0, q ? 5 : 6);

    if (!q) {
      return {
        clientes: convertedCustomers.slice(0, 3),
        leads: leads.slice(0, 3),
        produtos: products.filter(p => p.active !== false).slice(0, 3),
        comprovativos: receiptLeads.slice(0, 2),
        modulos: modules
      };
    }

    const clientes = convertedCustomers
      .filter(c =>
        (c.name || '').toLowerCase().includes(q) ||
        (c.phone || '').toLowerCase().includes(q) ||
        (c.email || '').toLowerCase().includes(q) ||
        (c.productsSummary || '').toLowerCase().includes(q)
      )
      .slice(0, 5);

    const matchedLeads = leads
      .filter(l =>
        (l.name || '').toLowerCase().includes(q) ||
        (l.phone || '').toLowerCase().includes(q) ||
        (l.email || '').toLowerCase().includes(q) ||
        (l.leadCode || '').toLowerCase().includes(q) ||
        (l.productName || '').toLowerCase().includes(q) ||
        (l.status || '').toLowerCase().includes(q)
      )
      .slice(0, 6);

    const matchedProducts = products
      .filter(p =>
        (p.name || '').toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q) ||
        (p.sku || '').toLowerCase().includes(q) ||
        (p.brand || '').toLowerCase().includes(q)
      )
      .slice(0, 6);

    const matchedReceipts = receiptLeads
      .filter(r =>
        (r.name || '').toLowerCase().includes(q) ||
        (r.leadCode || '').toLowerCase().includes(q) ||
        (r.productName || '').toLowerCase().includes(q) ||
        (r.status || '').toLowerCase().includes(q)
      )
      .slice(0, 4);

    return {
      clientes,
      leads: matchedLeads,
      produtos: matchedProducts,
      comprovativos: matchedReceipts,
      modulos: modules
    };
  }, [query, leads, products, receiptLeads, convertedCustomers]);

  if (!isOpen) return null;

  const totalCount =
    groupedResults.clientes.length +
    groupedResults.leads.length +
    groupedResults.produtos.length +
    groupedResults.comprovativos.length +
    groupedResults.modulos.length;

  return (
    <div className="adm-search-backdrop" onClick={onClose}>
      <div className="adm-search-modal" onClick={e => e.stopPropagation()} role="dialog" aria-label="Pesquisa Global ADM">
        <div className="adm-search-input-row">
          <Search size={18} color="#F37021" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Pesquisar clientes, leads, encomendas, produtos, comprovativos ou relatórios..."
            className="adm-search-input"
          />
          {query && (
            <button type="button" onClick={() => setQuery('')} className="adm-icon-btn" title="Limpar">
              <X size={15} />
            </button>
          )}
          <kbd className="adm-kbd">ESC</kbd>
        </div>

        <div className="adm-search-results">
          {query.trim().length > 2 && onOpenAiWithQuery && (
            <button
              type="button"
              onClick={() => {
                const q = query.trim();
                onClose();
                onOpenAiWithQuery(q);
              }}
              className="adm-search-ai-banner"
            >
              <Sparkles size={16} color="#F37021" />
              <span>Perguntar à <strong>ADM AI Assistant</strong>: “{query.trim()}”</span>
              <ArrowRight size={14} style={{ marginLeft: 'auto' }} />
            </button>
          )}

          {totalCount === 0 ? (
            <div style={{ padding: '32px 16px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.86rem' }}>
              Nenhum registo encontrado para <strong>“{query}”</strong>.
            </div>
          ) : (
            <>
              {/* Clientes Convertidos */}
              {groupedResults.clientes.length > 0 && (
                <div className="adm-search-group">
                  <div className="adm-search-group-title">
                    <Award size={13} color="#059669" /> Clientes Convertidos ({groupedResults.clientes.length})
                  </div>
                  {groupedResults.clientes.map(c => (
                    <button
                      key={c.customerKey}
                      type="button"
                      className="adm-search-item"
                      onClick={() => {
                        onSelectResult({ tab: 'clientes-convertidos', search: c.name });
                        onClose();
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div className="adm-search-item-title">{c.name}</div>
                        <div className="adm-search-item-sub">
                          {c.phone || c.email} · {c.ordersCount} entrega(s) · {formatKz(c.totalSpentAllTime)}
                        </div>
                      </div>
                      <span className="adm-search-pill green">{c.shareOfGlobalSalesPct}% vendas</span>
                    </button>
                  ))}
                </div>
              )}

              {/* Leads & Encomendas */}
              {groupedResults.leads.length > 0 && (
                <div className="adm-search-group">
                  <div className="adm-search-group-title">
                    <Users size={13} color="#F37021" /> Leads &amp; Encomendas ({groupedResults.leads.length})
                  </div>
                  {groupedResults.leads.map(l => (
                    <button
                      key={l.id}
                      type="button"
                      className="adm-search-item"
                      onClick={() => {
                        onSelectResult({ tab: 'crm', search: l.leadCode || l.name });
                        onClose();
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div className="adm-search-item-title">
                          {l.leadCode || 'LEAD'} — {l.name}
                        </div>
                        <div className="adm-search-item-sub">
                          {l.productName || 'Consulta'} · {formatKz(l.totalValue)}
                        </div>
                      </div>
                      <span className="adm-search-pill orange">{l.status || 'Lead'}</span>
                    </button>
                  ))}
                </div>
              )}

              {/* Produtos */}
              {groupedResults.produtos.length > 0 && (
                <div className="adm-search-group">
                  <div className="adm-search-group-title">
                    <Package size={13} color="#1E5C9E" /> Produtos &amp; Stock ({groupedResults.produtos.length})
                  </div>
                  {groupedResults.produtos.map(p => (
                    <button
                      key={p.id}
                      type="button"
                      className="adm-search-item"
                      onClick={() => {
                        onSelectResult({ tab: 'products', search: p.name });
                        onClose();
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div className="adm-search-item-title">{p.name}</div>
                        <div className="adm-search-item-sub">
                          {p.category} · {formatKz(p.sale_price || p.price)} · Stock: {p.stock ?? 0}
                        </div>
                      </div>
                      <span className={`adm-search-pill ${Number(p.stock) <= 5 ? 'danger' : 'blue'}`}>
                        {p.active === false ? 'Inativo' : Number(p.stock) <= 0 ? 'Esgotado' : `${p.stock} un.`}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {/* Comprovativos & Pagamentos */}
              {groupedResults.comprovativos.length > 0 && (
                <div className="adm-search-group">
                  <div className="adm-search-group-title">
                    <FileText size={13} color="#0284C7" /> Comprovativos &amp; Pagamentos ({groupedResults.comprovativos.length})
                  </div>
                  {groupedResults.comprovativos.map(r => (
                    <button
                      key={`rec-${r.id}`}
                      type="button"
                      className="adm-search-item"
                      onClick={() => {
                        onSelectResult({ tab: 'comprovativos', search: r.leadCode || r.name });
                        onClose();
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div className="adm-search-item-title">{r.leadCode || 'REC'} — {r.name}</div>
                        <div className="adm-search-item-sub">{r.productName} · {formatKz(r.totalValue)}</div>
                      </div>
                      <span className="adm-search-pill blue">{r.status}</span>
                    </button>
                  ))}
                </div>
              )}

              {/* Relatórios & Módulos ADM */}
              {groupedResults.modulos.length > 0 && (
                <div className="adm-search-group">
                  <div className="adm-search-group-title">
                    <BarChart3 size={13} color="#64748B" /> Módulos &amp; Relatórios ADM
                  </div>
                  {groupedResults.modulos.map(m => {
                    const Icon = m.icon;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        className="adm-search-item"
                        onClick={() => {
                          onSelectResult({ tab: m.id });
                          onClose();
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                          <Icon size={16} color="#F37021" style={{ flexShrink: 0 }} />
                          <div style={{ minWidth: 0 }}>
                            <div className="adm-search-item-title">{m.title}</div>
                            <div className="adm-search-item-sub">{m.subtitle}</div>
                          </div>
                        </div>
                        <ArrowRight size={14} color="var(--text-muted)" />
                      </button>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
