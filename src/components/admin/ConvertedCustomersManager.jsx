import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Award,
  Search,
  Download,
  RefreshCw,
  Phone,
  Mail,
  MapPin,
  Calendar,
  Package,
  TrendingUp,
  TrendingDown,
  DollarSign,
  Users,
  ShoppingBag,
  Star,
  MessageCircle,
  AlertTriangle,
  Wrench,
  Sparkles,
  Clock,
  CheckCircle,
  X,
  Plus,
  Save,
  FileText,
  BarChart3,
  UserCheck,
  ChevronDown,
  ChevronUp,
  Trash2,
  Percent
} from 'lucide-react';
import {
  loadPostSaleRegistry,
  buildConvertedCustomersDataset,
  updateCustomerPostSaleProfile,
  addCustomerPostSaleEntry,
  updateCustomerPostSaleEntry,
  deleteCustomerPostSaleEntry,
  exportConvertedCustomersToCSV
} from '../../lib/postSaleService';

function formatKz(value) {
  const num = Number(value) || 0;
  return `${Math.round(num).toLocaleString('pt-AO')} Kz`;
}

function formatDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return String(iso);
  return d.toLocaleDateString('pt-AO', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function formatDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return String(iso);
  return d.toLocaleString('pt-AO', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function getWhatsAppLink(phone, customerName) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return null;
  const full = digits.startsWith('244') ? digits : `244${digits}`;
  const msg = encodeURIComponent(
    `Olá ${customerName || ''}! Aqui é a equipa de Pós-Venda da AQUI TEM Angola. Gostaríamos de saber como tem sido a sua experiência com a sua encomenda!`
  );
  return `https://wa.me/${full}?text=${msg}`;
}

export default function ConvertedCustomersManager({
  leads = [],
  session = null,
  refreshCRMData,
  showToast = () => {},
  initialSearch = '',
  initialPostSaleMode = false
}) {
  const currentYear = new Date().getFullYear();
  const adminAuthor =
    session?.user?.user_metadata?.full_name ||
    session?.user?.user_metadata?.name ||
    session?.user?.email ||
    'Administrador';

  const [registry, setRegistry] = useState({ version: 1, deliveredOrders: {}, customers: {}, updatedAt: null });
  const [loadingRegistry, setLoadingRegistry] = useState(true);
  const [selectedYear, setSelectedYear] = useState(currentYear);

  // Filtros e pesquisa
  const [searchQuery, setSearchQuery] = useState(initialSearch || '');
  const [postSaleFilter, setPostSaleFilter] = useState(initialPostSaleMode ? 'scheduled' : 'all');
  const [satisfactionFilter, setSatisfactionFilter] = useState('all');
  const [sortBy, setSortBy] = useState('total_desc');
  const [onlySelectedYearBuyers, setOnlySelectedYearBuyers] = useState(false);

  useEffect(() => {
    if (initialSearch) setSearchQuery(initialSearch);
  }, [initialSearch]);

  useEffect(() => {
    setPostSaleFilter(initialPostSaleMode ? 'scheduled' : 'all');
  }, [initialPostSaleMode]);

  // Ficha individual selecionada
  const [selectedCustomerKey, setSelectedCustomerKey] = useState(null);
  const [detailTab, setDetailTab] = useState('resumo'); // resumo | pos-venda | ocorrencias
  const [expandedOrderHistoryId, setExpandedOrderHistoryId] = useState(null);
  const [savingProfile, setSavingProfile] = useState(false);

  // Formulário de perfil pós-venda (satisfação, agenda, responsável, observações)
  const [profileForm, setProfileForm] = useState({
    salesRep: '',
    satisfactionScore: 0,
    satisfactionStatus: 'Aguardando Contacto',
    nextContactDate: '',
    nextContactNote: '',
    internalNotes: ''
  });

  // Formulários de novos registos pós-venda
  const [contactForm, setContactForm] = useState({
    channel: 'WhatsApp',
    outcome: 'Cliente Satisfeito',
    summary: ''
  });
  const [complaintForm, setComplaintForm] = useState({
    title: '',
    severity: 'Média',
    description: ''
  });
  const [assistanceForm, setAssistanceForm] = useState({
    type: 'Suporte Técnico',
    status: 'Concluída',
    description: ''
  });
  const [opportunityForm, setOpportunityForm] = useState({
    productInterest: '',
    estimatedValue: '',
    stage: 'Identificada',
    notes: ''
  });

  const loadData = useCallback(async () => {
    setLoadingRegistry(true);
    try {
      const reg = await loadPostSaleRegistry();
      setRegistry(reg);
    } catch (err) {
      console.warn('Erro ao carregar pós-venda:', err);
    } finally {
      setLoadingRegistry(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData, leads.length]);

  const dataset = useMemo(
    () => buildConvertedCustomersDataset(leads, registry, selectedYear),
    [leads, registry, selectedYear]
  );

  const selectedCustomer = useMemo(() => {
    if (!selectedCustomerKey) return null;
    return dataset.customers.find(c => c.customerKey === selectedCustomerKey) || null;
  }, [dataset.customers, selectedCustomerKey]);

  // Sincroniza formulário quando abrir a ficha de um cliente
  useEffect(() => {
    if (!selectedCustomer) return;
    const ps = selectedCustomer.postSale || {};
    setProfileForm({
      salesRep: ps.salesRep || selectedCustomer.salesRep || 'Equipa Comercial AQUI TEM',
      satisfactionScore: Number(ps.satisfactionScore) || 0,
      satisfactionStatus: ps.satisfactionStatus || 'Aguardando Contacto',
      nextContactDate: ps.nextContactDate ? String(ps.nextContactDate).slice(0, 16) : '',
      nextContactNote: ps.nextContactNote || '',
      internalNotes: ps.internalNotes || ''
    });
  }, [selectedCustomerKey, selectedCustomer?.postSale?.updatedAt]);

  // Filtragem e ordenação da lista
  const filteredCustomers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return dataset.customers
      .filter(c => {
        if (onlySelectedYearBuyers && c.ordersCountSelectedYear === 0) return false;

        if (postSaleFilter === 'scheduled' && !c.postSaleMetrics.hasNextContact) return false;
        if (postSaleFilter === 'overdue' && !c.postSaleMetrics.isFollowupOverdue) return false;
        if (postSaleFilter === 'complaints' && c.postSaleMetrics.openComplaints === 0) return false;
        if (postSaleFilter === 'opportunities' && c.postSaleMetrics.openOpportunities === 0) return false;
        if (postSaleFilter === 'no_contact' && c.postSaleMetrics.contactsCount > 0) return false;
        if (postSaleFilter === 'repeat' && c.ordersCount < 2) return false;

        if (satisfactionFilter !== 'all' && (c.postSale?.satisfactionStatus || 'Aguardando Contacto') !== satisfactionFilter) {
          return false;
        }

        if (!q) return true;
        const orderCodes = c.orders.map(o => o.orderCode).join(' ').toLowerCase();
        const products = c.orders.map(o => o.productName).join(' ').toLowerCase();
        return (
          (c.name || '').toLowerCase().includes(q) ||
          (c.phone || '').toLowerCase().includes(q) ||
          (c.email || '').toLowerCase().includes(q) ||
          (c.city || '').toLowerCase().includes(q) ||
          (c.salesRep || '').toLowerCase().includes(q) ||
          orderCodes.includes(q) ||
          products.includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === 'annual_desc') return b.totalSpentSelectedYear - a.totalSpentSelectedYear;
        if (sortBy === 'share_desc') return b.shareOfGlobalSalesPct - a.shareOfGlobalSalesPct;
        if (sortBy === 'orders_desc') return b.ordersCount - a.ordersCount;
        if (sortBy === 'recent_delivery') {
          return new Date(b.lastDeliveryDate || 0).getTime() - new Date(a.lastDeliveryDate || 0).getTime();
        }
        return b.totalSpentAllTime - a.totalSpentAllTime;
      });
  }, [dataset.customers, searchQuery, postSaleFilter, satisfactionFilter, sortBy, onlySelectedYearBuyers]);

  const handleSaveProfile = async (e) => {
    e?.preventDefault();
    if (!selectedCustomer) return;
    setSavingProfile(true);
    try {
      const { registry: updatedReg } = await updateCustomerPostSaleProfile(selectedCustomer.customerKey, {
        salesRep: profileForm.salesRep.trim() || 'Equipa Comercial AQUI TEM',
        satisfactionScore: Number(profileForm.satisfactionScore) || null,
        satisfactionStatus: profileForm.satisfactionStatus,
        nextContactDate: profileForm.nextContactDate ? new Date(profileForm.nextContactDate).toISOString() : '',
        nextContactNote: profileForm.nextContactNote.trim(),
        internalNotes: profileForm.internalNotes.trim()
      });
      setRegistry(updatedReg);
      showToast('Ficha pós-venda atualizada e guardada com sucesso!');
    } catch (err) {
      showToast(`Erro ao guardar ficha: ${err.message}`);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAddContact = async (e) => {
    e.preventDefault();
    if (!selectedCustomer || !contactForm.summary.trim()) {
      showToast('Escreva um resumo do contacto posterior.');
      return;
    }
    try {
      const { registry: updatedReg } = await addCustomerPostSaleEntry(selectedCustomer.customerKey, 'contacts', {
        channel: contactForm.channel,
        outcome: contactForm.outcome,
        summary: contactForm.summary.trim(),
        author: adminAuthor
      });
      setRegistry(updatedReg);
      setContactForm({ channel: 'WhatsApp', outcome: 'Cliente Satisfeito', summary: '' });
      showToast('Contacto pós-venda registado!');
    } catch (err) {
      showToast(`Erro ao registar contacto: ${err.message}`);
    }
  };

  const handleAddComplaint = async (e) => {
    e.preventDefault();
    if (!selectedCustomer || !complaintForm.title.trim()) {
      showToast('Informe o título da reclamação ou ocorrência.');
      return;
    }
    try {
      const { registry: updatedReg } = await addCustomerPostSaleEntry(selectedCustomer.customerKey, 'complaints', {
        title: complaintForm.title.trim(),
        severity: complaintForm.severity,
        description: complaintForm.description.trim(),
        status: 'Aberta',
        author: adminAuthor
      });
      setRegistry(updatedReg);
      setComplaintForm({ title: '', severity: 'Média', description: '' });
      showToast('Ocorrência/reclamação registada.');
    } catch (err) {
      showToast(`Erro ao registar ocorrência: ${err.message}`);
    }
  };

  const handleAddAssistance = async (e) => {
    e.preventDefault();
    if (!selectedCustomer || !assistanceForm.description.trim()) {
      showToast('Descreva o atendimento ou assistência prestada.');
      return;
    }
    try {
      const { registry: updatedReg } = await addCustomerPostSaleEntry(selectedCustomer.customerKey, 'assistance', {
        type: assistanceForm.type,
        status: assistanceForm.status,
        description: assistanceForm.description.trim(),
        technician: adminAuthor
      });
      setRegistry(updatedReg);
      setAssistanceForm({ type: 'Suporte Técnico', status: 'Concluída', description: '' });
      showToast('Registo de assistência adicionado!');
    } catch (err) {
      showToast(`Erro ao registar assistência: ${err.message}`);
    }
  };

  const handleAddOpportunity = async (e) => {
    e.preventDefault();
    if (!selectedCustomer || !opportunityForm.productInterest.trim()) {
      showToast('Informe o produto ou serviço de interesse.');
      return;
    }
    try {
      const { registry: updatedReg } = await addCustomerPostSaleEntry(selectedCustomer.customerKey, 'opportunities', {
        productInterest: opportunityForm.productInterest.trim(),
        estimatedValue: Number(opportunityForm.estimatedValue) || 0,
        stage: opportunityForm.stage,
        notes: opportunityForm.notes.trim(),
        author: adminAuthor
      });
      setRegistry(updatedReg);
      setOpportunityForm({ productInterest: '', estimatedValue: '', stage: 'Identificada', notes: '' });
      showToast('Nova oportunidade de venda registada!');
    } catch (err) {
      showToast(`Erro ao registar oportunidade: ${err.message}`);
    }
  };

  const handleUpdateEntryStatus = async (section, entryId, patch) => {
    if (!selectedCustomer) return;
    try {
      const { registry: updatedReg } = await updateCustomerPostSaleEntry(
        selectedCustomer.customerKey,
        section,
        entryId,
        patch
      );
      setRegistry(updatedReg);
      showToast('Estado atualizado!');
    } catch (err) {
      showToast(`Erro ao atualizar: ${err.message}`);
    }
  };

  const handleDeleteEntry = async (section, entryId) => {
    if (!selectedCustomer) return;
    if (!confirm('Deseja remover este registo de pós-venda?')) return;
    try {
      const { registry: updatedReg } = await deleteCustomerPostSaleEntry(
        selectedCustomer.customerKey,
        section,
        entryId
      );
      setRegistry(updatedReg);
      showToast('Registo removido.');
    } catch (err) {
      showToast(`Erro ao remover: ${err.message}`);
    }
  };

  const { summary } = dataset;
  const maxYearlyRevenue = Math.max(
    1,
    ...dataset.globalYearlyComparison.map(y => y.total)
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* CABEÇALHO DO MÓDULO */}
      <div
        style={{
          background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.1), rgba(30, 92, 158, 0.08))',
          border: '1px solid rgba(16, 185, 129, 0.28)',
          borderRadius: '18px',
          padding: '20px 22px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '14px'
        }}
      >
        <div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', background: 'rgba(16, 185, 129, 0.15)', color: '#059669', padding: '4px 10px', borderRadius: '999px', fontSize: '0.72rem', fontWeight: 800, letterSpacing: '0.4px', marginBottom: '8px' }}>
            <CheckCircle size={13} /> TRANSFERÊNCIA AUTOMÁTICA APÓS ENTREGA CONFIRMADA
          </div>
          <h2 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 900, color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Award size={24} color="#059669" />
            CLIENTES CONVERTIDOS | PÓS-VENDA
          </h2>
          <p style={{ margin: '6px 0 0', fontSize: '0.86rem', color: 'var(--text-muted)', maxWidth: '720px' }}>
            Carteira exclusiva de clientes com compras e entregas concluídas. Encomendas pendentes, recusadas, canceladas ou em trânsito permanecem em <strong>CRM &amp; Leads</strong> até a confirmação efetiva da entrega.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', background: 'var(--bg-card)', padding: '6px 12px', borderRadius: '10px', border: '1px solid var(--border-light)' }}>
            <Calendar size={15} color="#059669" />
            <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)' }}>Ano de Análise:</span>
            <select
              value={selectedYear}
              onChange={e => setSelectedYear(Number(e.target.value))}
              style={{
                border: 'none',
                background: 'transparent',
                color: 'var(--text-main)',
                fontWeight: 800,
                fontSize: '0.88rem',
                cursor: 'pointer',
                outline: 'none'
              }}
            >
              {dataset.availableYears.map(yr => (
                <option key={yr} value={yr}>{yr}</option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={async () => {
              if (refreshCRMData) await refreshCRMData();
              await loadData();
              showToast('Carteira de Clientes Convertidos atualizada!');
            }}
            className="nav-btn"
            style={{ padding: '8px 13px', fontSize: '0.82rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '6px' }}
          >
            <RefreshCw size={15} className={loadingRegistry ? 'spin' : ''} /> Atualizar
          </button>

          <button
            type="button"
            onClick={() => {
              if (filteredCustomers.length === 0) {
                showToast('Não há clientes convertidos para exportar com os filtros atuais.');
                return;
              }
              exportConvertedCustomersToCSV(filteredCustomers, selectedYear);
              showToast(`Exportados ${filteredCustomers.length} clientes para CSV.`);
            }}
            className="nav-btn nav-btn-orange"
            style={{ padding: '8px 14px', fontSize: '0.82rem', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: '6px' }}
          >
            <Download size={15} /> Exportar CSV
          </button>
        </div>
      </div>

      {/* CARTÕES DE INDICADORES FINANCEIROS E PÓS-VENDA */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(215px, 1fr))', gap: '14px' }}>
        <div style={{ background: 'var(--bg-card)', padding: '16px 18px', borderRadius: '14px', border: '1px solid var(--border-light)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
            <span style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Clientes Convertidos</span>
            <Users size={17} color="#059669" />
          </div>
          <div style={{ fontSize: '1.65rem', fontWeight: 900, color: 'var(--text-main)' }}>
            {summary.totalConvertedCustomers}
          </div>
          <div style={{ fontSize: '0.76rem', color: '#059669', fontWeight: 700, marginTop: '4px' }}>
            {summary.totalDeliveredOrders} entregas concluídas · {summary.repeatRatePct}% recompra
          </div>
        </div>

        <div style={{ background: 'var(--bg-card)', padding: '16px 18px', borderRadius: '14px', border: '1px solid var(--border-light)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
            <span style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Volume Total Entregue</span>
            <DollarSign size={17} color="#F37021" />
          </div>
          <div style={{ fontSize: '1.45rem', fontWeight: 900, color: '#F37021' }}>
            {formatKz(summary.totalRevenueAllTime)}
          </div>
          <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', fontWeight: 600, marginTop: '4px' }}>
            Valor médio/cliente (LTV): <strong>{formatKz(summary.avgCustomerLifetimeValue)}</strong>
          </div>
        </div>

        <div style={{ background: 'var(--bg-card)', padding: '16px 18px', borderRadius: '14px', border: '1px solid var(--border-light)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
            <span style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Acumulado Anual ({selectedYear})</span>
            <TrendingUp size={17} color="#1E5C9E" />
          </div>
          <div style={{ fontSize: '1.45rem', fontWeight: 900, color: '#1E5C9E' }}>
            {formatKz(summary.totalRevenueSelectedYear)}
          </div>
          <div style={{ fontSize: '0.76rem', marginTop: '4px', fontWeight: 700, color: summary.yoyGrowthPct !== null && summary.yoyGrowthPct < 0 ? '#DC2626' : '#059669' }}>
            {summary.yoyGrowthPct !== null
              ? `${summary.yoyGrowthPct >= 0 ? '▲' : '▼'} ${Math.abs(summary.yoyGrowthPct)}% vs ${dataset.previousYear} (${formatKz(summary.totalRevenuePreviousYear)})`
              : `${dataset.previousYear}: ${formatKz(summary.totalRevenuePreviousYear)}`}
          </div>
        </div>

        <div style={{ background: 'var(--bg-card)', padding: '16px 18px', borderRadius: '14px', border: '1px solid var(--border-light)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
            <span style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Ticket Médio &amp; Pós-Venda</span>
            <Star size={17} color="#F59E0B" />
          </div>
          <div style={{ fontSize: '1.45rem', fontWeight: 900, color: 'var(--text-main)' }}>
            {formatKz(summary.avgOrderTicket)}
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600, marginTop: '4px', display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <span>★ {summary.avgSatisfactionScore ? `${summary.avgSatisfactionScore}/5` : 'Sem aval.'}</span>
            <span>·</span>
            <span style={{ color: summary.openComplaintsCount > 0 ? '#DC2626' : 'inherit' }}>
              {summary.openComplaintsCount} ocorr.
            </span>
            <span>·</span>
            <span style={{ color: '#0284C7' }}>{summary.openOpportunitiesCount} oport.</span>
          </div>
        </div>
      </div>

      {/* COMPARATIVO ANUAL DE VENDAS CONCLUÍDAS */}
      {dataset.globalYearlyComparison.length > 0 && (
        <div
          style={{
            background: 'var(--bg-card)',
            borderRadius: '16px',
            border: '1px solid var(--border-light)',
            padding: '16px 20px'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '12px' }}>
            <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <BarChart3 size={17} color="#1E5C9E" /> Comparativo de Compras Concluídas Entre Anos
            </h3>
            <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
              Clique num ano para filtrar os indicadores anuais e a % de participação
            </span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '10px' }}>
            {dataset.globalYearlyComparison.map(yrItem => {
              const pctBar = Math.round((yrItem.total / maxYearlyRevenue) * 100);
              const isSelected = yrItem.year === selectedYear;
              return (
                <button
                  key={yrItem.year}
                  type="button"
                  onClick={() => setSelectedYear(yrItem.year)}
                  style={{
                    textAlign: 'left',
                    padding: '12px 14px',
                    borderRadius: '12px',
                    border: isSelected ? '2px solid #059669' : '1px solid var(--border-light)',
                    background: isSelected ? 'rgba(16, 185, 129, 0.06)' : 'var(--bg-main)',
                    cursor: 'pointer'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                    <strong style={{ fontSize: '0.96rem', color: isSelected ? '#059669' : 'var(--text-main)' }}>
                      Ano {yrItem.year}
                    </strong>
                    <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                      {yrItem.ordersCount} {yrItem.ordersCount === 1 ? 'compra' : 'compras'} · {yrItem.uniqueCustomers} {yrItem.uniqueCustomers === 1 ? 'cliente' : 'clientes'}
                    </span>
                  </div>
                  <div style={{ fontSize: '1.05rem', fontWeight: 900, color: 'var(--text-main)', marginBottom: '6px' }}>
                    {formatKz(yrItem.total)}
                  </div>
                  <div style={{ width: '100%', height: '6px', background: 'rgba(148, 163, 184, 0.2)', borderRadius: '999px', overflow: 'hidden' }}>
                    <div
                      style={{
                        width: `${Math.max(yrItem.total > 0 ? 8 : 0, pctBar)}%`,
                        height: '100%',
                        background: isSelected ? '#059669' : '#1E5C9E',
                        borderRadius: '999px',
                        transition: 'width 0.3s ease'
                      }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* BARRA DE PESQUISA & FILTROS */}
      <div
        style={{
          background: 'var(--bg-card)',
          borderRadius: '14px',
          border: '1px solid var(--border-light)',
          padding: '14px 16px',
          display: 'flex',
          flexWrap: 'wrap',
          gap: '10px',
          alignItems: 'center'
        }}
      >
        <div style={{ position: 'relative', flex: '1 1 250px' }}>
          <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          <input
            type="text"
            className="form-input"
            placeholder="Pesquisar cliente, telefone, e-mail, produto, nº encomenda ou vendedor..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            style={{ paddingLeft: '36px', margin: 0, width: '100%', fontSize: '0.85rem' }}
          />
        </div>

        <select
          className="form-input"
          value={postSaleFilter}
          onChange={e => setPostSaleFilter(e.target.value)}
          style={{ width: 'auto', minWidth: '175px', margin: 0, fontSize: '0.82rem' }}
        >
          <option value="all">Pós-Venda: Todos ({dataset.customers.length})</option>
          <option value="scheduled">Contactos Agendados ({summary.scheduledFollowupsCount})</option>
          <option value="overdue">Contactos Atrasados ({summary.overdueFollowupsCount})</option>
          <option value="complaints">Com Reclamações Abertas ({summary.openComplaintsCount})</option>
          <option value="opportunities">Com Oportunidades ({summary.openOpportunitiesCount})</option>
          <option value="no_contact">Sem Contacto Pós-Venda</option>
          <option value="repeat">Clientes Recorrentes (2+ compras)</option>
        </select>

        <select
          className="form-input"
          value={satisfactionFilter}
          onChange={e => setSatisfactionFilter(e.target.value)}
          style={{ width: 'auto', minWidth: '160px', margin: 0, fontSize: '0.82rem' }}
        >
          <option value="all">Satisfação: Todas</option>
          <option value="Muito Satisfeito">Muito Satisfeito</option>
          <option value="Satisfeito">Satisfeito</option>
          <option value="Neutro">Neutro</option>
          <option value="Insatisfeito">Insatisfeito</option>
          <option value="Aguardando Contacto">Aguardando Contacto</option>
        </select>

        <select
          className="form-input"
          value={sortBy}
          onChange={e => setSortBy(e.target.value)}
          style={{ width: 'auto', minWidth: '175px', margin: 0, fontSize: '0.82rem' }}
        >
          <option value="total_desc">Ordenar: Maior Valor Total</option>
          <option value="annual_desc">Maior Acumulado {selectedYear}</option>
          <option value="share_desc">Maior % Participação</option>
          <option value="orders_desc">Mais Compras Realizadas</option>
          <option value="recent_delivery">Entrega Mais Recente</option>
        </select>

        <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', fontWeight: 700, cursor: 'pointer', color: 'var(--text-main)' }}>
          <input
            type="checkbox"
            checked={onlySelectedYearBuyers}
            onChange={e => setOnlySelectedYearBuyers(e.target.checked)}
          />
          Apenas compras em {selectedYear}
        </label>
      </div>

      {/* LISTA DE CLIENTES CONVERTIDOS */}
      {filteredCustomers.length === 0 ? (
        <div
          style={{
            background: 'var(--bg-card)',
            borderRadius: '16px',
            border: '1px solid var(--border-light)',
            padding: '50px 24px',
            textAlign: 'center'
          }}
        >
          <Award size={46} color="#059669" style={{ marginBottom: '12px', opacity: 0.7 }} />
          <h3 style={{ margin: '0 0 8px', fontSize: '1.15rem', fontWeight: 800 }}>
            {dataset.customers.length === 0
              ? 'Ainda não existem entregas confirmadas na carteira de Pós-Venda'
              : 'Nenhum cliente corresponde aos filtros selecionados'}
          </h3>
          <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.88rem', maxWidth: '560px', marginInline: 'auto' }}>
            {dataset.customers.length === 0
              ? 'Assim que uma encomenda em "CRM & Leads" ou "Gestão de Comprovativos" tiver a entrega efetivamente confirmada (estado "Entregue"), o cliente será transferido automaticamente para esta página com todos os indicadores financeiros.'
              : 'Tente limpar a pesquisa ou selecionar outro filtro de período/satisfação.'}
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {filteredCustomers.map(customer => {
            const waLink = getWhatsAppLink(customer.phone, customer.name);
            const ps = customer.postSale;
            const metrics = customer.postSaleMetrics;
            const cmp = customer.yearComparison;

            return (
              <div
                key={customer.customerKey}
                style={{
                  background: 'var(--bg-card)',
                  borderRadius: '16px',
                  border: metrics.openComplaints > 0
                    ? '1px solid rgba(220, 38, 38, 0.35)'
                    : metrics.isFollowupOverdue
                      ? '1px solid rgba(217, 119, 6, 0.45)'
                      : '1px solid var(--border-light)',
                  padding: '16px 18px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px',
                  boxShadow: 'var(--shadow-sm)'
                }}
              >
                {/* Linha Superior: Identificação + Indicadores Financeiros */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '14px' }}>
                  {/* Identificação do Cliente */}
                  <div style={{ flex: '1 1 300px', minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCustomerKey(customer.customerKey);
                          setDetailTab('resumo');
                        }}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          padding: 0,
                          fontSize: '1.08rem',
                          fontWeight: 900,
                          color: 'var(--text-main)',
                          cursor: 'pointer',
                          textAlign: 'left'
                        }}
                      >
                        {customer.name}
                      </button>

                      <span style={{ background: 'rgba(16, 185, 129, 0.14)', color: '#059669', padding: '2px 8px', borderRadius: '999px', fontSize: '0.72rem', fontWeight: 800 }}>
                        ✓ {customer.ordersCount} {customer.ordersCount === 1 ? 'Compra Entregue' : 'Compras Entregues'}
                      </span>

                      <span style={{ background: 'rgba(30, 92, 158, 0.12)', color: '#1E5C9E', padding: '2px 8px', borderRadius: '999px', fontSize: '0.72rem', fontWeight: 800 }}>
                        {customer.shareOfGlobalSalesPct}% do Volume Total
                      </span>

                      {metrics.openComplaints > 0 && (
                        <span style={{ background: 'rgba(220, 38, 38, 0.14)', color: '#DC2626', padding: '2px 8px', borderRadius: '999px', fontSize: '0.72rem', fontWeight: 800 }}>
                          ⚠ {metrics.openComplaints} Reclamação Aberta
                        </span>
                      )}

                      {metrics.openOpportunities > 0 && (
                        <span style={{ background: 'rgba(2, 132, 199, 0.14)', color: '#0284C7', padding: '2px 8px', borderRadius: '999px', fontSize: '0.72rem', fontWeight: 800 }}>
                          ✨ {metrics.openOpportunities} Oportunidade
                        </span>
                      )}
                    </div>

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', marginTop: '6px', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      {customer.phone && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                          <Phone size={13} /> {customer.phone}
                        </span>
                      )}
                      {customer.email && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                          <Mail size={13} /> {customer.email}
                        </span>
                      )}
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <MapPin size={13} /> {customer.city}
                      </span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <UserCheck size={13} /> Resp.: <strong style={{ color: 'var(--text-main)' }}>{ps.salesRep || customer.salesRep}</strong>
                      </span>
                    </div>

                    <div style={{ marginTop: '8px', fontSize: '0.8rem', color: 'var(--text-main)', background: 'var(--bg-main)', padding: '8px 11px', borderRadius: '10px', border: '1px solid var(--border-light)' }}>
                      <div>
                        <strong>Última Encomenda:</strong> #{customer.latestOrder?.orderCode} — {customer.latestOrder?.productName}
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', marginTop: '4px', fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                        <span>Compra: <strong>{formatDate(customer.lastPurchaseDate)}</strong></span>
                        <span>Entrega Confirmada: <strong style={{ color: '#059669' }}>{formatDate(customer.lastDeliveryDate)}</strong></span>
                        {ps.nextContactDate && (
                          <span style={{ color: metrics.isFollowupOverdue ? '#DC2626' : '#0284C7', fontWeight: 700 }}>
                            <Clock size={12} style={{ verticalAlign: 'middle' }} /> Próx. Contacto: {formatDate(ps.nextContactDate)} {metrics.isFollowupOverdue ? '(Atrasado)' : ''}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Bloco de Indicadores Financeiros do Cliente */}
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(125px, 1fr))',
                      gap: '8px',
                      flex: '1 1 360px',
                      maxWidth: '520px'
                    }}
                  >
                    <div style={{ background: 'var(--bg-main)', padding: '10px', borderRadius: '10px', border: '1px solid var(--border-light)' }}>
                      <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>Total Global</div>
                      <div style={{ fontSize: '0.96rem', fontWeight: 900, color: '#F37021', marginTop: '2px' }}>{formatKz(customer.totalSpentAllTime)}</div>
                      <div style={{ fontSize: '0.69rem', color: 'var(--text-muted)' }}>Ticket médio: {formatKz(customer.averageTicket)}</div>
                    </div>

                    <div style={{ background: 'var(--bg-main)', padding: '10px', borderRadius: '10px', border: '1px solid var(--border-light)' }}>
                      <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>Acumulado {selectedYear}</div>
                      <div style={{ fontSize: '0.96rem', fontWeight: 900, color: '#1E5C9E', marginTop: '2px' }}>{formatKz(customer.totalSpentSelectedYear)}</div>
                      <div style={{ fontSize: '0.69rem', fontWeight: 700, color: cmp.trend === 'down' ? '#DC2626' : '#059669' }}>
                        {cmp.deltaPct !== null
                          ? `${cmp.deltaPct >= 0 ? '▲' : '▼'} ${Math.abs(cmp.deltaPct)}% vs ${cmp.previousYear}`
                          : cmp.trend === 'new'
                            ? `Novo em ${selectedYear}`
                            : `${cmp.previousYear}: ${formatKz(cmp.previousYearTotal)}`}
                      </div>
                    </div>

                    <div style={{ background: 'var(--bg-main)', padding: '10px', borderRadius: '10px', border: '1px solid var(--border-light)' }}>
                      <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>Participação ({selectedYear})</div>
                      <div style={{ fontSize: '0.96rem', fontWeight: 900, color: '#059669', marginTop: '2px' }}>{customer.shareOfAnnualSalesPct}%</div>
                      <div style={{ width: '100%', height: '5px', background: 'rgba(148, 163, 184, 0.25)', borderRadius: '999px', marginTop: '4px', overflow: 'hidden' }}>
                        <div style={{ width: `${Math.min(100, Math.max(customer.shareOfAnnualSalesPct > 0 ? 6 : 0, customer.shareOfAnnualSalesPct))}%`, height: '100%', background: '#059669' }} />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Rodapé de Ações Rápidas */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', paddingTop: '10px', borderTop: '1px solid var(--border-light)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', fontSize: '0.78rem' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontWeight: 700, color: 'var(--text-main)' }}>
                      <Star size={14} fill={ps.satisfactionScore ? '#F59E0B' : 'none'} color="#F59E0B" />
                      {ps.satisfactionScore ? `${ps.satisfactionScore}/5` : 'Sem nota'} ({ps.satisfactionStatus || 'Aguardando Contacto'})
                    </span>
                    <span style={{ color: 'var(--text-muted)' }}>·</span>
                    <span style={{ color: 'var(--text-muted)' }}>
                      {metrics.contactsCount} {metrics.contactsCount === 1 ? 'contacto' : 'contactos'} pós-venda · {metrics.assistanceCount} assist.
                    </span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    {waLink && (
                      <a
                        href={waLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          padding: '6px 12px',
                          borderRadius: '8px',
                          background: '#25D366',
                          color: '#FFF',
                          fontSize: '0.78rem',
                          fontWeight: 700,
                          textDecoration: 'none'
                        }}
                      >
                        <MessageCircle size={14} /> WhatsApp Pós-Venda
                      </a>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCustomerKey(customer.customerKey);
                        setDetailTab('pos-venda');
                      }}
                      className="nav-btn"
                      style={{ padding: '6px 12px', fontSize: '0.78rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                    >
                      <Clock size={14} /> Registar Pós-Venda
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCustomerKey(customer.customerKey);
                        setDetailTab('resumo');
                      }}
                      className="nav-btn nav-btn-orange"
                      style={{ padding: '6px 13px', fontSize: '0.78rem', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                    >
                      <FileText size={14} /> Abrir Ficha Completa
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODAL: FICHA INDIVIDUAL DO CLIENTE CONVERTIDO & PÓS-VENDA            */}
      {/* ==================================================================== */}
      {selectedCustomer && (
        <div
          className="modal-overlay"
          onClick={() => setSelectedCustomerKey(null)}
          style={{ zIndex: 9998 }}
        >
          <div
            className="modal-content"
            onClick={e => e.stopPropagation()}
            style={{
              maxWidth: '940px',
              width: '96%',
              maxHeight: '92vh',
              overflowY: 'auto',
              padding: '22px'
            }}
          >
            {/* Topo da Ficha */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', paddingBottom: '14px', borderBottom: '1px solid var(--border-light)' }}>
              <div>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: 'rgba(16, 185, 129, 0.14)', color: '#059669', padding: '3px 9px', borderRadius: '999px', fontSize: '0.72rem', fontWeight: 800, marginBottom: '6px' }}>
                  <Award size={13} /> CLIENTE CONVERTIDO · {selectedCustomer.ordersCount} {selectedCustomer.ordersCount === 1 ? 'COMPRA ENTREGUE' : 'COMPRAS ENTREGUES'}
                </div>
                <h2 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 900, color: 'var(--text-main)' }}>
                  {selectedCustomer.name}
                </h2>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', marginTop: '6px', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                  {selectedCustomer.phone && <span><Phone size={13} style={{ verticalAlign: 'middle' }} /> {selectedCustomer.phone}</span>}
                  {selectedCustomer.email && <span><Mail size={13} style={{ verticalAlign: 'middle' }} /> {selectedCustomer.email}</span>}
                  <span><MapPin size={13} style={{ verticalAlign: 'middle' }} /> {selectedCustomer.city} — {selectedCustomer.address}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedCustomerKey(null)}
                style={{ background: 'var(--bg-main)', border: '1px solid var(--border-light)', borderRadius: '10px', width: '36px', height: '36px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', flexShrink: 0 }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Navegação interna da Ficha */}
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '14px', marginBottom: '18px', borderBottom: '1px solid var(--border-light)', paddingBottom: '10px' }}>
              {[
                { id: 'resumo', label: 'Indicadores & Histórico de Compras', icon: <BarChart3 size={15} /> },
                { id: 'pos-venda', label: `Pós-Venda, Satisfação & Contactos (${selectedCustomer.postSaleMetrics.contactsCount})`, icon: <Clock size={15} /> },
                { id: 'ocorrencias', label: `Reclamações, Assistência & Oportunidades (${selectedCustomer.postSaleMetrics.totalComplaints + selectedCustomer.postSaleMetrics.assistanceCount + selectedCustomer.postSaleMetrics.totalOpportunities})`, icon: <Wrench size={15} /> }
              ].map(tab => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setDetailTab(tab.id)}
                  style={{
                    padding: '8px 14px',
                    borderRadius: '10px',
                    border: detailTab === tab.id ? '1px solid #059669' : '1px solid var(--border-light)',
                    background: detailTab === tab.id ? 'rgba(16, 185, 129, 0.12)' : 'var(--bg-main)',
                    color: detailTab === tab.id ? '#059669' : 'var(--text-main)',
                    fontWeight: detailTab === tab.id ? 800 : 600,
                    fontSize: '0.8rem',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                >
                  {tab.icon} {tab.label}
                </button>
              ))}
            </div>

            {/* ABA 1: INDICADORES DE VALOR + COMPARATIVO ANUAL + HISTÓRICO DE COMPRAS */}
            {detailTab === 'resumo' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
                {/* 6 Indicadores Financeiros do Cliente */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(165px, 1fr))', gap: '10px' }}>
                  <div style={{ background: 'var(--bg-main)', padding: '12px', borderRadius: '12px', border: '1px solid var(--border-light)' }}>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700 }}>VALOR TOTAL ACUMULADO</div>
                    <div style={{ fontSize: '1.15rem', fontWeight: 900, color: '#F37021', marginTop: '4px' }}>{formatKz(selectedCustomer.totalSpentAllTime)}</div>
                  </div>
                  <div style={{ background: 'var(--bg-main)', padding: '12px', borderRadius: '12px', border: '1px solid var(--border-light)' }}>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700 }}>ACUMULADO ANUAL ({selectedYear})</div>
                    <div style={{ fontSize: '1.15rem', fontWeight: 900, color: '#1E5C9E', marginTop: '4px' }}>{formatKz(selectedCustomer.totalSpentSelectedYear)}</div>
                  </div>
                  <div style={{ background: 'var(--bg-main)', padding: '12px', borderRadius: '12px', border: '1px solid var(--border-light)' }}>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700 }}>PARTICIPAÇÃO NO VOLUME ({selectedYear})</div>
                    <div style={{ fontSize: '1.15rem', fontWeight: 900, color: '#059669', marginTop: '4px' }}>
                      {selectedCustomer.shareOfAnnualSalesPct}%
                    </div>
                    <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Global: {selectedCustomer.shareOfGlobalSalesPct}%</div>
                  </div>
                  <div style={{ background: 'var(--bg-main)', padding: '12px', borderRadius: '12px', border: '1px solid var(--border-light)' }}>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700 }}>VALOR MÉDIO / COMPRA</div>
                    <div style={{ fontSize: '1.15rem', fontWeight: 900, color: 'var(--text-main)', marginTop: '4px' }}>{formatKz(selectedCustomer.averageTicket)}</div>
                    <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{selectedCustomer.ordersCount} compras concluídas</div>
                  </div>
                </div>

                {/* Comparativo de Compras do Cliente Entre Anos */}
                <div style={{ background: 'var(--bg-main)', padding: '14px 16px', borderRadius: '12px', border: '1px solid var(--border-light)' }}>
                  <h4 style={{ margin: '0 0 10px', fontSize: '0.88rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Percent size={15} color="#059669" /> Comparativo Anual do Cliente &amp; Participação nas Vendas
                  </h4>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {dataset.availableYears.map(yr => {
                      const row = selectedCustomer.yearlyBreakdown[yr] || { year: yr, total: 0, count: 0, avgTicket: 0, shareOfYearPct: 0 };
                      return (
                        <div key={yr} style={{ display: 'grid', gridTemplateColumns: '75px 1fr 110px 100px', gap: '10px', alignItems: 'center', fontSize: '0.82rem', background: 'var(--bg-card)', padding: '8px 12px', borderRadius: '10px', border: '1px solid var(--border-light)' }}>
                          <strong>{yr}</strong>
                          <div>
                            <div style={{ fontWeight: 800, color: row.total > 0 ? 'var(--text-main)' : 'var(--text-muted)' }}>{formatKz(row.total)}</div>
                            <div style={{ width: '100%', height: '5px', background: 'rgba(148, 163, 184, 0.2)', borderRadius: '999px', marginTop: '4px', overflow: 'hidden' }}>
                              <div style={{ width: `${Math.min(100, row.shareOfYearPct)}%`, height: '100%', background: '#059669' }} />
                            </div>
                          </div>
                          <span style={{ color: 'var(--text-muted)', textAlign: 'right' }}>{row.count} {row.count === 1 ? 'compra' : 'compras'}</span>
                          <strong style={{ color: '#059669', textAlign: 'right' }}>{row.shareOfYearPct}% vendas</strong>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Histórico Completo de Compras Entregues */}
                <div>
                  <h4 style={{ margin: '0 0 10px', fontSize: '0.92rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <ShoppingBag size={16} color="#F37021" /> Histórico Completo de Compras Concluídas ({selectedCustomer.orders.length})
                  </h4>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {selectedCustomer.orders.map(order => {
                      const isExpanded = expandedOrderHistoryId === order.leadId;
                      return (
                        <div key={order.leadId || order.orderCode} style={{ background: 'var(--bg-main)', padding: '12px 14px', borderRadius: '12px', border: '1px solid var(--border-light)' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '8px' }}>
                            <div>
                              <div style={{ fontWeight: 800, fontSize: '0.9rem', color: 'var(--text-main)' }}>
                                #{order.orderCode} — {order.productName}
                              </div>
                              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '4px', display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                                <span>Data da Compra: <strong>{formatDate(order.purchaseDate)}</strong></span>
                                <span>Data da Entrega: <strong style={{ color: '#059669' }}>{formatDate(order.deliveryDate)}</strong></span>
                                <span>Responsável: <strong>{order.salesRep}</strong></span>
                              </div>
                            </div>
                            <div style={{ textAlign: 'right' }}>
                              <div style={{ fontWeight: 900, fontSize: '0.98rem', color: '#F37021' }}>{formatKz(order.totalValue)}</div>
                              <span style={{ fontSize: '0.7rem', fontWeight: 800, color: '#059669' }}>✓ Entrega Confirmada</span>
                            </div>
                          </div>

                          {order.originalHistory?.length > 0 && (
                            <div style={{ marginTop: '8px' }}>
                              <button
                                type="button"
                                onClick={() => setExpandedOrderHistoryId(isExpanded ? null : order.leadId)}
                                style={{ background: 'transparent', border: 'none', color: '#1E5C9E', fontSize: '0.76rem', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px', padding: 0 }}
                              >
                                {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                                {isExpanded ? 'Ocultar histórico original do lead' : `Ver histórico original do lead e encomenda (${order.originalHistory.length} eventos)`}
                              </button>

                              {isExpanded && (
                                <div style={{ marginTop: '8px', paddingLeft: '10px', borderLeft: '2px solid rgba(30, 92, 158, 0.3)', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                  {order.originalHistory.map((h, i) => (
                                    <div key={i} style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                                      <strong style={{ color: 'var(--text-main)' }}>{h.action}</strong> · {formatDateTime(h.date)}
                                      {h.details && <div style={{ marginTop: '2px' }}>{h.details}</div>}
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* ABA 2: ACOMPANHAMENTO PÓS-VENDA, SATISFAÇÃO, AGENDAMENTO E CONTACTOS */}
            {detailTab === 'pos-venda' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
                <form onSubmit={handleSaveProfile} style={{ background: 'var(--bg-main)', padding: '16px', borderRadius: '14px', border: '1px solid var(--border-light)', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <h4 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 800 }}>
                    Satisfação, Responsável, Agendamento &amp; Observações Internas
                  </h4>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '12px' }}>
                    <div>
                      <label className="form-label" style={{ fontSize: '0.78rem' }}>Responsável pela Venda / Conta</label>
                      <input
                        type="text"
                        className="form-input"
                        value={profileForm.salesRep}
                        onChange={e => setProfileForm({ ...profileForm, salesRep: e.target.value })}
                        placeholder="Ex: Samuel Kassamano"
                      />
                    </div>

                    <div>
                      <label className="form-label" style={{ fontSize: '0.78rem' }}>Estado de Satisfação</label>
                      <select
                        className="form-input"
                        value={profileForm.satisfactionStatus}
                        onChange={e => setProfileForm({ ...profileForm, satisfactionStatus: e.target.value })}
                      >
                        <option value="Aguardando Contacto">Aguardando Contacto</option>
                        <option value="Muito Satisfeito">Muito Satisfeito</option>
                        <option value="Satisfeito">Satisfeito</option>
                        <option value="Neutro">Neutro</option>
                        <option value="Insatisfeito">Insatisfeito</option>
                      </select>
                    </div>

                    <div>
                      <label className="form-label" style={{ fontSize: '0.78rem' }}>Avaliação (1 a 5 estrelas)</label>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', paddingTop: '6px' }}>
                        {[1, 2, 3, 4, 5].map(n => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => setProfileForm({ ...profileForm, satisfactionScore: n })}
                            style={{ background: 'transparent', border: 'none', cursor: 'pointer', padding: '2px' }}
                            title={`${n} estrelas`}
                          >
                            <Star
                              size={22}
                              color="#F59E0B"
                              fill={n <= Number(profileForm.satisfactionScore) ? '#F59E0B' : 'none'}
                            />
                          </button>
                        ))}
                        {profileForm.satisfactionScore > 0 && (
                          <span style={{ fontSize: '0.82rem', fontWeight: 800, marginLeft: '4px' }}>
                            {profileForm.satisfactionScore}/5
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
                    <div>
                      <label className="form-label" style={{ fontSize: '0.78rem' }}>Agendar Próximo Contacto</label>
                      <input
                        type="datetime-local"
                        className="form-input"
                        value={profileForm.nextContactDate}
                        onChange={e => setProfileForm({ ...profileForm, nextContactDate: e.target.value })}
                      />
                    </div>

                    <div>
                      <label className="form-label" style={{ fontSize: '0.78rem' }}>Motivo / Lembrete do Próximo Contacto</label>
                      <input
                        type="text"
                        className="form-input"
                        value={profileForm.nextContactNote}
                        onChange={e => setProfileForm({ ...profileForm, nextContactNote: e.target.value })}
                        placeholder="Ex: Confirmar funcionamento e oferecer acessórios"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="form-label" style={{ fontSize: '0.78rem' }}>Observações Internas</label>
                    <textarea
                      rows={3}
                      className="form-input"
                      value={profileForm.internalNotes}
                      onChange={e => setProfileForm({ ...profileForm, internalNotes: e.target.value })}
                      placeholder="Preferências do cliente, horários ideais de contacto, perfil de compra..."
                    />
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <button
                      type="submit"
                      disabled={savingProfile}
                      className="nav-btn nav-btn-orange"
                      style={{ padding: '9px 18px', fontSize: '0.84rem', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                    >
                      <Save size={15} /> {savingProfile ? 'A Guardar...' : 'Guardar Ficha Pós-Venda'}
                    </button>
                  </div>
                </form>

                {/* Registo de Contactos Posteriores */}
                <div style={{ background: 'var(--bg-main)', padding: '16px', borderRadius: '14px', border: '1px solid var(--border-light)' }}>
                  <h4 style={{ margin: '0 0 10px', fontSize: '0.92rem', fontWeight: 800 }}>
                    Registar Contacto Posterior
                  </h4>
                  <form onSubmit={handleAddContact} style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '14px' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                      <select
                        className="form-input"
                        value={contactForm.channel}
                        onChange={e => setContactForm({ ...contactForm, channel: e.target.value })}
                      >
                        <option value="WhatsApp">Canal: WhatsApp</option>
                        <option value="Chamada Telefónica">Canal: Chamada Telefónica</option>
                        <option value="E-mail">Canal: E-mail</option>
                        <option value="Presencial">Canal: Presencial</option>
                      </select>
                      <select
                        className="form-input"
                        value={contactForm.outcome}
                        onChange={e => setContactForm({ ...contactForm, outcome: e.target.value })}
                      >
                        <option value="Cliente Satisfeito">Resultado: Cliente Satisfeito</option>
                        <option value="Pediu Suporte">Resultado: Pediu Suporte</option>
                        <option value="Interesse em Nova Compra">Resultado: Interesse em Nova Compra</option>
                        <option value="Sem Resposta">Resultado: Sem Resposta</option>
                        <option value="Reagendado">Resultado: Reagendado</option>
                      </select>
                    </div>
                    <textarea
                      rows={2}
                      className="form-input"
                      placeholder="Resumo do contacto posterior realizado..."
                      value={contactForm.summary}
                      onChange={e => setContactForm({ ...contactForm, summary: e.target.value })}
                    />
                    <div>
                      <button type="submit" className="nav-btn" style={{ padding: '7px 14px', fontSize: '0.8rem', fontWeight: 800, background: '#059669', color: '#FFF', border: 'none', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                        <Plus size={14} /> Adicionar Contacto
                      </button>
                    </div>
                  </form>

                  {selectedCustomer.postSale.contacts.length === 0 ? (
                    <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-muted)' }}>Nenhum contacto posterior registado ainda.</p>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {selectedCustomer.postSale.contacts.map(item => (
                        <div key={item.id} style={{ background: 'var(--bg-card)', padding: '10px 12px', borderRadius: '10px', border: '1px solid var(--border-light)', display: 'flex', justifyContent: 'space-between', gap: '10px' }}>
                          <div>
                            <div style={{ fontSize: '0.76rem', fontWeight: 800, color: '#059669' }}>
                              {item.channel} · {item.outcome} · <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>{formatDateTime(item.date)} ({item.author || 'Admin'})</span>
                            </div>
                            <div style={{ fontSize: '0.82rem', color: 'var(--text-main)', marginTop: '4px' }}>{item.summary}</div>
                          </div>
                          <button type="button" onClick={() => handleDeleteEntry('contacts', item.id)} style={{ background: 'transparent', border: 'none', color: '#DC2626', cursor: 'pointer', alignSelf: 'flex-start' }} title="Remover">
                            <Trash2 size={14} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ABA 3: RECLAMAÇÕES, ASSISTÊNCIA E NOVAS OPORTUNIDADES */}
            {detailTab === 'ocorrencias' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
                {/* 1. Reclamações / Ocorrências */}
                <div style={{ background: 'var(--bg-main)', padding: '16px', borderRadius: '14px', border: '1px solid var(--border-light)' }}>
                  <h4 style={{ margin: '0 0 10px', fontSize: '0.92rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '6px', color: '#DC2626' }}>
                    <AlertTriangle size={16} /> Reclamações ou Ocorrências ({selectedCustomer.postSale.complaints.length})
                  </h4>
                  <form onSubmit={handleAddComplaint} style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '12px' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '8px' }}>
                      <input
                        type="text"
                        className="form-input"
                        placeholder="Assunto da ocorrência/reclamação..."
                        value={complaintForm.title}
                        onChange={e => setComplaintForm({ ...complaintForm, title: e.target.value })}
                      />
                      <select
                        className="form-input"
                        value={complaintForm.severity}
                        onChange={e => setComplaintForm({ ...complaintForm, severity: e.target.value })}
                      >
                        <option value="Baixa">Gravidade: Baixa</option>
                        <option value="Média">Gravidade: Média</option>
                        <option value="Alta">Gravidade: Alta</option>
                      </select>
                    </div>
                    <textarea
                      rows={2}
                      className="form-input"
                      placeholder="Detalhes da reclamação e ação necessária..."
                      value={complaintForm.description}
                      onChange={e => setComplaintForm({ ...complaintForm, description: e.target.value })}
                    />
                    <div>
                      <button type="submit" className="nav-btn" style={{ padding: '6px 13px', fontSize: '0.78rem', fontWeight: 800, background: '#DC2626', color: '#FFF', border: 'none', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                        <Plus size={14} /> Registar Ocorrência
                      </button>
                    </div>
                  </form>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {selectedCustomer.postSale.complaints.map(c => (
                      <div key={c.id} style={{ background: 'var(--bg-card)', padding: '10px 12px', borderRadius: '10px', border: '1px solid var(--border-light)', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                        <div style={{ flex: 1 }}>
                          <div style={{ fontWeight: 800, fontSize: '0.84rem' }}>{c.title} <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>({c.severity} · {formatDate(c.date)})</span></div>
                          {c.description && <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '3px' }}>{c.description}</div>}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <select
                            className="form-input"
                            value={c.status || 'Aberta'}
                            onChange={e => handleUpdateEntryStatus('complaints', c.id, { status: e.target.value })}
                            style={{ padding: '4px 8px', fontSize: '0.76rem', width: 'auto', margin: 0 }}
                          >
                            <option value="Aberta">Aberta</option>
                            <option value="Em Resolução">Em Resolução</option>
                            <option value="Resolvida">Resolvida</option>
                          </select>
                          <button type="button" onClick={() => handleDeleteEntry('complaints', c.id)} style={{ background: 'transparent', border: 'none', color: '#DC2626', cursor: 'pointer' }}>
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 2. Histórico de Assistência */}
                <div style={{ background: 'var(--bg-main)', padding: '16px', borderRadius: '14px', border: '1px solid var(--border-light)' }}>
                  <h4 style={{ margin: '0 0 10px', fontSize: '0.92rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '6px', color: '#1E5C9E' }}>
                    <Wrench size={16} /> Histórico de Assistência &amp; Garantia ({selectedCustomer.postSale.assistance.length})
                  </h4>
                  <form onSubmit={handleAddAssistance} style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '12px' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                      <select
                        className="form-input"
                        value={assistanceForm.type}
                        onChange={e => setAssistanceForm({ ...assistanceForm, type: e.target.value })}
                      >
                        <option value="Suporte Técnico">Suporte Técnico</option>
                        <option value="Ativação de Garantia">Ativação de Garantia</option>
                        <option value="Troca / Substituição">Troca / Substituição</option>
                        <option value="Orientação de Utilização">Orientação de Utilização</option>
                      </select>
                      <select
                        className="form-input"
                        value={assistanceForm.status}
                        onChange={e => setAssistanceForm({ ...assistanceForm, status: e.target.value })}
                      >
                        <option value="Concluída">Estado: Concluída</option>
                        <option value="Em Andamento">Estado: Em Andamento</option>
                        <option value="Agendada">Estado: Agendada</option>
                      </select>
                    </div>
                    <textarea
                      rows={2}
                      className="form-input"
                      placeholder="Descreva a assistência técnica ou garantia prestada..."
                      value={assistanceForm.description}
                      onChange={e => setAssistanceForm({ ...assistanceForm, description: e.target.value })}
                    />
                    <div>
                      <button type="submit" className="nav-btn" style={{ padding: '6px 13px', fontSize: '0.78rem', fontWeight: 800, background: '#1E5C9E', color: '#FFF', border: 'none', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                        <Plus size={14} /> Registar Assistência
                      </button>
                    </div>
                  </form>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {selectedCustomer.postSale.assistance.map(a => (
                      <div key={a.id} style={{ background: 'var(--bg-card)', padding: '10px 12px', borderRadius: '10px', border: '1px solid var(--border-light)', display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                        <div>
                          <div style={{ fontWeight: 800, fontSize: '0.82rem', color: '#1E5C9E' }}>
                            {a.type} · {a.status} · <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>{formatDate(a.date)}</span>
                          </div>
                          <div style={{ fontSize: '0.8rem', color: 'var(--text-main)', marginTop: '3px' }}>{a.description}</div>
                        </div>
                        <button type="button" onClick={() => handleDeleteEntry('assistance', a.id)} style={{ background: 'transparent', border: 'none', color: '#DC2626', cursor: 'pointer', alignSelf: 'flex-start' }}>
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 3. Novas Oportunidades de Venda */}
                <div style={{ background: 'var(--bg-main)', padding: '16px', borderRadius: '14px', border: '1px solid var(--border-light)' }}>
                  <h4 style={{ margin: '0 0 10px', fontSize: '0.92rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '6px', color: '#0284C7' }}>
                    <Sparkles size={16} /> Novas Oportunidades de Venda ({selectedCustomer.postSale.opportunities.length})
                  </h4>
                  <form onSubmit={handleAddOpportunity} style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '12px' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: '8px' }}>
                      <input
                        type="text"
                        className="form-input"
                        placeholder="Produto ou serviço de interesse..."
                        value={opportunityForm.productInterest}
                        onChange={e => setOpportunityForm({ ...opportunityForm, productInterest: e.target.value })}
                      />
                      <input
                        type="number"
                        className="form-input"
                        placeholder="Valor estimado (Kz)"
                        value={opportunityForm.estimatedValue}
                        onChange={e => setOpportunityForm({ ...opportunityForm, estimatedValue: e.target.value })}
                      />
                      <select
                        className="form-input"
                        value={opportunityForm.stage}
                        onChange={e => setOpportunityForm({ ...opportunityForm, stage: e.target.value })}
                      >
                        <option value="Identificada">Identificada</option>
                        <option value="Em Negociação">Em Negociação</option>
                        <option value="Convertida">Convertida</option>
                        <option value="Perdida">Perdida</option>
                      </select>
                    </div>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="Notas da oportunidade (ex.: cliente pretende comprar no próximo mês)..."
                      value={opportunityForm.notes}
                      onChange={e => setOpportunityForm({ ...opportunityForm, notes: e.target.value })}
                    />
                    <div>
                      <button type="submit" className="nav-btn" style={{ padding: '6px 13px', fontSize: '0.78rem', fontWeight: 800, background: '#0284C7', color: '#FFF', border: 'none', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                        <Plus size={14} /> Registar Oportunidade
                      </button>
                    </div>
                  </form>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {selectedCustomer.postSale.opportunities.map(o => (
                      <div key={o.id} style={{ background: 'var(--bg-card)', padding: '10px 12px', borderRadius: '10px', border: '1px solid var(--border-light)', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                        <div style={{ flex: 1 }}>
                          <div style={{ fontWeight: 800, fontSize: '0.84rem' }}>
                            {o.productInterest}{' '}
                            {Number(o.estimatedValue) > 0 && (
                              <span style={{ color: '#059669' }}>· {formatKz(o.estimatedValue)}</span>
                            )}
                          </div>
                          {o.notes && <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '3px' }}>{o.notes}</div>}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <select
                            className="form-input"
                            value={o.stage || 'Identificada'}
                            onChange={e => handleUpdateEntryStatus('opportunities', o.id, { stage: e.target.value })}
                            style={{ padding: '4px 8px', fontSize: '0.76rem', width: 'auto', margin: 0 }}
                          >
                            <option value="Identificada">Identificada</option>
                            <option value="Em Negociação">Em Negociação</option>
                            <option value="Convertida">Convertida</option>
                            <option value="Perdida">Perdida</option>
                          </select>
                          <button type="button" onClick={() => handleDeleteEntry('opportunities', o.id)} style={{ background: 'transparent', border: 'none', color: '#DC2626', cursor: 'pointer' }}>
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
