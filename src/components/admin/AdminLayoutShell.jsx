import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Home,
  Users,
  Package,
  CreditCard,
  MessageSquare,
  BarChart3,
  Link2,
  ShieldCheck,
  Search,
  Sparkles,
  Bell,
  ChevronDown,
  ChevronRight,
  Menu,
  X,
  LogOut,
  ArrowLeft,
  Database,
  CheckCircle,
  AlertTriangle
} from 'lucide-react';

export const ADMIN_NAV_GROUPS = [
  {
    id: 'visao-geral',
    number: '01',
    label: 'Visão Geral',
    subtitle: 'Dashboard Executivo',
    icon: Home,
    directTab: 'visao-geral'
  },
  {
    id: 'comercial',
    number: '02',
    label: 'Gestão Comercial',
    subtitle: 'CRM · Leads · Clientes · Pós-venda',
    icon: Users,
    children: [
      { tab: 'crm', label: 'CRM e Leads', badgeKey: 'newLeads' },
      { tab: 'clientes-convertidos', label: 'Clientes Convertidos', badgeKey: 'converted' },
      { tab: 'pos-venda', label: 'Pós-venda', badgeKey: 'postSaleAlerts' }
    ]
  },
  {
    id: 'produtos',
    number: '03',
    label: 'Gestão de Produtos',
    subtitle: 'Catálogo · Preços · Stock',
    icon: Package,
    children: [
      { tab: 'products', label: 'Catálogo & Preços', badgeKey: 'products' },
      { tab: 'products-stock', label: 'Stock & Alertas', badgeKey: 'lowStock' }
    ]
  },
  {
    id: 'financeiro',
    number: '04',
    label: 'Gestão Financeira',
    subtitle: 'Comprovativos · Pagamentos',
    icon: CreditCard,
    children: [
      { tab: 'comprovativos', label: 'Comprovativos & Pagamentos', badgeKey: 'pendingReceipts' }
    ]
  },
  {
    id: 'comunicacao',
    number: '05',
    label: 'Comunicação',
    subtitle: 'E-mail · WhatsApp · Notificações',
    icon: MessageSquare,
    children: [
      { tab: 'emails', label: 'Gestão de E-mail (Brevo)' },
      { tab: 'whatsapp', label: 'WhatsApp Notificações' }
    ]
  },
  {
    id: 'relatorios',
    number: '06',
    label: 'Relatórios e Inteligência',
    subtitle: 'Vendas · Indicadores · Análises',
    icon: BarChart3,
    children: [
      { tab: 'analytics', label: 'Relatórios & Vendas' }
    ]
  },
  {
    id: 'integracoes',
    number: '07',
    label: 'Integrações e Automações',
    subtitle: 'APIs · Webhooks · Processos',
    icon: Link2,
    children: [
      { tab: 'automations', label: 'Webhooks, APIs & Logs' }
    ]
  },
  {
    id: 'seguranca',
    number: '08',
    label: 'Administração e Segurança',
    subtitle: 'Utilizadores · RBAC · Supabase',
    icon: ShieldCheck,
    children: [
      { tab: 'security', label: 'Segurança, RBAC & Supabase' }
    ]
  }
];

function getActiveGroupAndTitle(currentTab) {
  for (const g of ADMIN_NAV_GROUPS) {
    if (g.directTab === currentTab) {
      return { groupId: g.id, areaLabel: `${g.number} · ${g.label}`, pageLabel: g.label };
    }
    if (Array.isArray(g.children)) {
      const child = g.children.find(c => c.tab === currentTab);
      if (child) {
        return { groupId: g.id, areaLabel: `${g.number} · ${g.label}`, pageLabel: child.label };
      }
    }
  }
  return { groupId: 'visao-geral', areaLabel: '01 · Visão Geral', pageLabel: 'Visão Geral' };
}

export default function AdminLayoutShell({
  currentTab,
  onSelectTab,
  session,
  supabaseConnected,
  supabaseProjectId,
  badges = {},
  notifications = [],
  onOpenSearch,
  onOpenAi,
  onLogout,
  contextualActions = null,
  children
}) {
  const activeMeta = getActiveGroupAndTitle(currentTab);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState({
    comercial: true,
    comunicacao: true,
    produtos: false,
    financeiro: false,
    relatorios: false,
    integracoes: false,
    seguranca: false
  });
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  // Expande automaticamente o grupo ativo quando mudar de página
  useEffect(() => {
    if (activeMeta.groupId && activeMeta.groupId !== 'visao-geral') {
      setExpandedGroups(prev => ({ ...prev, [activeMeta.groupId]: true }));
    }
  }, [activeMeta.groupId]);

  const toggleGroup = (groupId) => {
    setExpandedGroups(prev => ({ ...prev, [groupId]: !prev[groupId] }));
  };

  const handleNavClick = (tab) => {
    onSelectTab(tab);
    setMobileMenuOpen(false);
  };

  const adminEmail = session?.user?.email || 'Administrador';
  const adminInitials = adminEmail
    .split('@')[0]
    .replace(/[^a-zA-Z0-9]/g, ' ')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(w => w[0]?.toUpperCase() || '')
    .join('') || 'AD';

  const totalNotifCount = notifications.reduce((sum, n) => sum + (Number(n.count) || 0), 0);

  return (
    <div className={`adm-shell ${sidebarCollapsed ? 'collapsed' : ''}`}>
      {/* Overlay Mobile */}
      {mobileMenuOpen && (
        <div className="adm-sidebar-backdrop" onClick={() => setMobileMenuOpen(false)} />
      )}

      {/* BARRA LATERAL FIXA (SEM NENHUMA LOGOMARCA) */}
      <aside className={`adm-sidebar ${mobileMenuOpen ? 'open' : ''}`} aria-label="Navegação Administrativa">
        <div className="adm-sidebar-brand-minimal">
          <div>
            <div className="adm-sidebar-title">Centro de Gestão</div>
            <div className="adm-sidebar-sub">Painel Administrativo</div>
          </div>
          <button
            type="button"
            className="adm-mobile-close-btn"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Fechar menu"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="adm-sidebar-nav">
          {ADMIN_NAV_GROUPS.map(group => {
            const Icon = group.icon;
            const isDirect = Boolean(group.directTab);
            const isDirectActive = isDirect && currentTab === group.directTab;
            const hasActiveChild = !isDirect && group.children?.some(c => c.tab === currentTab);
            const isExpanded = Boolean(expandedGroups[group.id]);

            if (isDirect) {
              return (
                <button
                  key={group.id}
                  type="button"
                  onClick={() => handleNavClick(group.directTab)}
                  className={`adm-nav-item direct ${isDirectActive ? 'active' : ''}`}
                  title={group.label}
                >
                  <Icon size={17} style={{ flexShrink: 0 }} />
                  <span className="adm-nav-label">{group.label}</span>
                </button>
              );
            }

            return (
              <div key={group.id} className={`adm-nav-group ${hasActiveChild ? 'has-active' : ''}`}>
                <button
                  type="button"
                  onClick={() => {
                    if (group.children?.length === 1 && sidebarCollapsed) {
                      handleNavClick(group.children[0].tab);
                    } else if (group.children?.length === 1) {
                      toggleGroup(group.id);
                      handleNavClick(group.children[0].tab);
                    } else {
                      toggleGroup(group.id);
                    }
                  }}
                  className={`adm-nav-item ${hasActiveChild ? 'group-active' : ''}`}
                  title={`${group.number} — ${group.label}`}
                >
                  <Icon size={17} style={{ flexShrink: 0 }} />
                  <span className="adm-nav-label">{group.label}</span>
                  <span className="adm-nav-chevron">
                    {isExpanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                  </span>
                </button>

                {isExpanded && !sidebarCollapsed && (
                  <div className="adm-nav-submenu">
                    {group.children.map(child => {
                      const isActive = currentTab === child.tab;
                      const badgeVal = child.badgeKey ? Number(badges[child.badgeKey] || 0) : 0;
                      return (
                        <button
                          key={child.tab}
                          type="button"
                          onClick={() => handleNavClick(child.tab)}
                          className={`adm-sub-item ${isActive ? 'active' : ''}`}
                        >
                          <span className="adm-sub-dot" />
                          <span style={{ flex: 1, textAlign: 'left', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {child.label}
                          </span>
                          {badgeVal > 0 && (
                            <span className={`adm-sub-badge ${child.badgeKey === 'lowStock' || child.badgeKey === 'pendingReceipts' ? 'alert' : ''}`}>
                              {badgeVal}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* Cartão Inferior ADM IA */}
        {!sidebarCollapsed && (
          <div className="adm-sidebar-ai-card">
            <div style={{ display: 'flex', alignItems: 'center', gap: '9px', marginBottom: '6px' }}>
              <div className="adm-sidebar-ai-icon">
                <Sparkles size={16} color="#F37021" />
              </div>
              <strong style={{ fontSize: '0.84rem', color: 'var(--text-main)' }}>ADM AI Assistant</strong>
            </div>
            <p style={{ margin: '0 0 10px', fontSize: '0.73rem', color: 'var(--text-muted)', lineHeight: 1.4 }}>
              Pergunte, pesquise e obtenha análises seguras em tempo real.
            </p>
            <button type="button" onClick={onOpenAi} className="adm-sidebar-ai-btn">
              <MessageSquare size={14} /> Iniciar conversa
            </button>
          </div>
        )}
      </aside>

      {/* ÁREA PRINCIPAL (CABEÇALHO + CONTEÚDO) */}
      <div className="adm-main-area">
        <header className="adm-topbar">
          <div className="adm-topbar-left">
            <button
              type="button"
              className="adm-icon-btn adm-mobile-menu-trigger"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Abrir menu"
            >
              <Menu size={17} />
            </button>
            <button
              type="button"
              className="adm-icon-btn adm-desktop-collapse-trigger"
              onClick={() => setSidebarCollapsed(prev => !prev)}
              title={sidebarCollapsed ? 'Expandir barra lateral' : 'Recolher barra lateral'}
            >
              <Menu size={16} />
            </button>

            <div className="adm-topbar-heading">
              <div className="adm-topbar-title">
                <span className="adm-title-desktop">Painel Administrativo</span>
                <span className="adm-title-mobile">Painel ADM</span>
                <span
                  className="adm-status-dot-inline"
                  style={{ background: supabaseConnected ? '#16A34A' : '#D97706' }}
                  title={supabaseConnected ? 'Supabase Online' : 'A sincronizar...'}
                />
              </div>
              <div className="adm-topbar-crumb">
                <span>{activeMeta.areaLabel}</span>
              </div>
            </div>
          </div>

          {/* Barra de Pesquisa Global (Ctrl + K) */}
          <button
            type="button"
            onClick={onOpenSearch}
            className="adm-global-search-trigger"
            title="Abrir Pesquisa Global (Ctrl + K)"
          >
            <Search size={14} color="#F37021" style={{ flexShrink: 0 }} />
            <span className="adm-global-search-placeholder">
              Pesquisar clientes, leads, encomendas, produtos...
            </span>
            <kbd className="adm-kbd">Ctrl+K</kbd>
          </button>

          {/* Ações à Direita: ADM IA + Notificações + Perfil */}
          <div className="adm-topbar-right">
            <button type="button" onClick={onOpenAi} className="adm-ai-header-btn" title="Abrir ADM AI Assistant">
              <Sparkles size={13} style={{ flexShrink: 0 }} />
              <span className="adm-ai-label-desktop">ADM IA</span>
              <span className="adm-ai-label-mobile">IA</span>
            </button>

            {/* Notificações */}
            <div style={{ position: 'relative' }}>
              <button
                type="button"
                onClick={() => {
                  setNotifOpen(prev => !prev);
                  setProfileOpen(false);
                }}
                className="adm-icon-btn"
                title="Notificações e Alertas"
                style={{ position: 'relative' }}
              >
                <Bell size={16} />
                {totalNotifCount > 0 && (
                  <span className="adm-bell-badge">{totalNotifCount > 99 ? '99+' : totalNotifCount}</span>
                )}
              </button>

              {notifOpen && (
                <div className="adm-popover" onClick={e => e.stopPropagation()}>
                  <div className="adm-popover-header">
                    <strong>Alertas Operacionais</strong>
                    <button type="button" onClick={() => setNotifOpen(false)} style={{ background: 'transparent', border: 'none', cursor: 'pointer' }}>
                      <X size={14} />
                    </button>
                  </div>
                  {notifications.length === 0 ? (
                    <div style={{ padding: '16px', textAlign: 'center', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      <CheckCircle size={20} color="#16A34A" style={{ marginBottom: '6px' }} />
                      <div>Tudo em dia! Nenhum alerta pendente.</div>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', padding: '6px' }}>
                      {notifications.map(n => (
                        <button
                          key={n.id}
                          type="button"
                          className="adm-popover-item"
                          onClick={() => {
                            handleNavClick(n.tab);
                            setNotifOpen(false);
                          }}
                        >
                          <AlertTriangle size={14} color={n.color || '#F37021'} style={{ flexShrink: 0 }} />
                          <div style={{ flex: 1, textAlign: 'left' }}>
                            <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-main)' }}>{n.title}</div>
                            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{n.subtitle}</div>
                          </div>
                          <span className="adm-sub-badge alert">{n.count}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Identificação do Administrador */}
            <div style={{ position: 'relative' }}>
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(prev => !prev);
                  setNotifOpen(false);
                }}
                className="adm-profile-trigger"
              >
                <span className="adm-avatar-circle">{adminInitials}</span>
                <span className="adm-profile-name">Administrador</span>
                <ChevronDown size={14} color="var(--text-muted)" />
              </button>

              {profileOpen && (
                <div className="adm-popover" style={{ width: '250px' }} onClick={e => e.stopPropagation()}>
                  <div style={{ padding: '12px 14px', borderBottom: '1px solid var(--border-light)' }}>
                    <div style={{ fontSize: '0.84rem', fontWeight: 800, color: 'var(--text-main)' }}>Administrador</div>
                    <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', wordBreak: 'break-all' }}>{adminEmail}</div>
                    <div style={{ fontSize: '0.7rem', color: '#059669', fontWeight: 700, marginTop: '4px' }}>
                      ✓ RBAC Autenticado · {supabaseProjectId}
                    </div>
                  </div>
                  <div style={{ padding: '6px', display: 'flex', flexDirection: 'column', gap: '2px' }}>
                    <button
                      type="button"
                      className="adm-popover-item"
                      onClick={() => {
                        handleNavClick('security');
                        setProfileOpen(false);
                      }}
                    >
                      <ShieldCheck size={15} color="#1E5C9E" />
                      <span>Segurança &amp; Permissões</span>
                    </button>
                    <Link
                      to="/"
                      className="adm-popover-item"
                      style={{ textDecoration: 'none' }}
                      onClick={() => setProfileOpen(false)}
                    >
                      <ArrowLeft size={15} color="#F37021" />
                      <span>Ver Loja Pública</span>
                    </Link>
                    <button
                      type="button"
                      className="adm-popover-item"
                      style={{ color: '#DC2626' }}
                      onClick={() => {
                        setProfileOpen(false);
                        onLogout();
                      }}
                    >
                      <LogOut size={15} />
                      <span>Terminar Sessão</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Faixa de Ações Contextuais do Módulo Ativo */}
        {contextualActions && (
          <div className="adm-context-bar">
            <div style={{ fontSize: '0.82rem', fontWeight: 800, color: 'var(--text-main)' }}>
              {activeMeta.areaLabel} <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>› {activeMeta.pageLabel}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              {contextualActions}
            </div>
          </div>
        )}

        {/* Conteúdo da Página */}
        <main className="adm-content-body">{children}</main>
      </div>
    </div>
  );
}
