import React, { useState, useMemo } from 'react';
import {
  Users,
  ShoppingCart,
  CheckCircle,
  Coins,
  Package,
  AlertTriangle,
  Calendar,
  Eye,
  ChevronRight,
  BarChart3,
  PieChart,
  Activity,
  FileCheck,
  Clock
} from 'lucide-react';
import { isLeadDeliveryConfirmed } from '../../lib/postSaleService';

const MONTH_LABELS = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

function formatKz(val) {
  return `Kz ${Math.round(Number(val) || 0).toLocaleString('pt-AO')}`;
}

function formatShortKz(val) {
  const n = Number(val) || 0;
  if (n >= 1000000) return `${(n / 1000000).toFixed(1).replace('.0', '')}M`;
  if (n >= 1000) return `${Math.round(n / 1000)}k`;
  return String(Math.round(n));
}

function formatRelativeTime(iso) {
  if (!iso) return 'Recente';
  const ts = new Date(iso).getTime();
  if (isNaN(ts)) return 'Recente';
  const diffMin = Math.max(0, Math.floor((Date.now() - ts) / 60000));
  if (diffMin < 1) return 'Agora mesmo';
  if (diffMin < 60) return `Há ${diffMin} min`;
  const diffH = Math.floor(diffMin / 60);
  if (diffH < 24) return `Há ${diffH} ${diffH === 1 ? 'hora' : 'horas'}`;
  const diffD = Math.floor(diffH / 24);
  if (diffD < 30) return `Há ${diffD} ${diffD === 1 ? 'dia' : 'dias'}`;
  return new Date(iso).toLocaleDateString('pt-AO');
}

function getOrderStatusStyle(status = '') {
  const s = String(status).toLowerCase();
  if (s === 'entregue' || s === 'venda realizada') {
    return { bg: '#DCFCE7', color: '#15803D', label: status };
  }
  if (s === 'em rota' || s === 'em preparação') {
    return { bg: '#DBEAFE', color: '#1D4ED8', label: status };
  }
  if (s === 'encomenda agendada') {
    return { bg: '#EDE9FE', color: '#6D28D9', label: 'Aprovada' };
  }
  if (s === 'perdido' || s === 'cancelado' || s === 'recusado') {
    return { bg: '#FEE2E2', color: '#B91C1C', label: status };
  }
  return { bg: '#FEF3C7', color: '#B45309', label: status || 'Pendente' };
}

export default function AdminOverviewDashboard({
  leads = [],
  products = [],
  receiptLeads = [],
  convertedDataset = null,
  onNavigate
}) {
  const [periodFilter, setPeriodFilter] = useState('month'); // month | quarter | year | all
  const [chartScale, setChartScale] = useState('monthly'); // monthly | quarterly | yearly

  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();
  const currentQuarter = Math.floor(currentMonth / 3);

  // Filtragem de leads/encomendas conforme período selecionado
  const periodRange = useMemo(() => {
    const inPeriod = (iso) => {
      if (periodFilter === 'all') return true;
      if (!iso) return false;
      const d = new Date(iso);
      if (isNaN(d.getTime())) return false;
      if (periodFilter === 'month') {
        return d.getFullYear() === currentYear && d.getMonth() === currentMonth;
      }
      if (periodFilter === 'quarter') {
        return d.getFullYear() === currentYear && Math.floor(d.getMonth() / 3) === currentQuarter;
      }
      if (periodFilter === 'year') {
        return d.getFullYear() === currentYear;
      }
      return true;
    };

    const inPreviousPeriod = (iso) => {
      if (periodFilter === 'all' || !iso) return false;
      const d = new Date(iso);
      if (isNaN(d.getTime())) return false;
      if (periodFilter === 'month') {
        const prevMonth = currentMonth === 0 ? 11 : currentMonth - 1;
        const prevYear = currentMonth === 0 ? currentYear - 1 : currentYear;
        return d.getFullYear() === prevYear && d.getMonth() === prevMonth;
      }
      if (periodFilter === 'quarter') {
        const prevQ = currentQuarter === 0 ? 3 : currentQuarter - 1;
        const prevY = currentQuarter === 0 ? currentYear - 1 : currentYear;
        return d.getFullYear() === prevY && Math.floor(d.getMonth() / 3) === prevQ;
      }
      if (periodFilter === 'year') {
        return d.getFullYear() === currentYear - 1;
      }
      return false;
    };

    const currentLeads = leads.filter(l => inPeriod(l.createdAt));
    const prevLeads = leads.filter(l => inPreviousPeriod(l.createdAt));

    const isRevenueOrder = (l) => {
      const st = String(l.status || '').toLowerCase();
      return (
        st === 'venda realizada' ||
        st === 'encomenda agendada' ||
        st === 'em preparação' ||
        st === 'em rota' ||
        st === 'entregue' ||
        isLeadDeliveryConfirmed(l)
      );
    };

    const currentSales = currentLeads.filter(isRevenueOrder);
    const prevSales = prevLeads.filter(isRevenueOrder);

    const currentRevenue = currentSales.reduce((s, l) => s + (Number(l.totalValue) || 0), 0);
    const prevRevenue = prevSales.reduce((s, l) => s + (Number(l.totalValue) || 0), 0);

    const pctDiff = (curr, prev) => {
      if (periodFilter === 'all') return null;
      if (prev <= 0) return curr > 0 ? 100 : 0;
      return Math.round(((curr - prev) / prev) * 100);
    };

    return {
      leadsCount: currentLeads.length,
      leadsDelta: pctDiff(currentLeads.length, prevLeads.length),
      ordersCount: currentSales.length,
      ordersDelta: pctDiff(currentSales.length, prevSales.length),
      revenue: currentRevenue,
      revenueDelta: pctDiff(currentRevenue, prevRevenue),
      currentLeads
    };
  }, [leads, periodFilter, currentYear, currentMonth, currentQuarter]);

  // Stock baixo e indicadores operacionais
  const activeProducts = useMemo(() => products.filter(p => p.active !== false), [products]);
  const lowStockProducts = useMemo(
    () => activeProducts.filter(p => Number(p.stock) <= 5),
    [activeProducts]
  );

  const pendingReceiptsCount = useMemo(() => {
    return receiptLeads.filter(l => {
      const st = String(l.status || '').toLowerCase();
      return (
        st === 'comprovativo recebido' ||
        st === 'pendente de confirmação' ||
        st === 'pendente de confirmacao' ||
        st === 'aguardando pagamento' ||
        st === 'novo lead'
      );
    }).length;
  }, [receiptLeads]);

  const activePipelineCount = useMemo(() => {
    return leads.filter(l => {
      const st = String(l.status || '').toLowerCase();
      return st === 'encomenda agendada' || st === 'em preparação' || st === 'em rota';
    }).length;
  }, [leads]);

  const unfollowedLeadsCount = useMemo(() => {
    const newLeads = leads.filter(l => l.status === 'Novo Lead').length;
    const overduePostSale = convertedDataset?.summary?.overdueFollowupsCount || 0;
    return newLeads + overduePostSale;
  }, [leads, convertedDataset]);

  // Série do Gráfico de Evolução de Vendas (Mensal / Trimestral / Anual)
  const chartData = useMemo(() => {
    const validSales = leads.filter(l => {
      const st = String(l.status || '').toLowerCase();
      return (
        st === 'venda realizada' ||
        st === 'encomenda agendada' ||
        st === 'em preparação' ||
        st === 'em rota' ||
        st === 'entregue' ||
        isLeadDeliveryConfirmed(l)
      );
    });

    if (chartScale === 'monthly') {
      const totals = Array(12).fill(0);
      for (const l of validSales) {
        const d = new Date(l.createdAt || Date.now());
        if (!isNaN(d.getTime()) && d.getFullYear() === currentYear) {
          totals[d.getMonth()] += Number(l.totalValue) || 0;
        }
      }
      return MONTH_LABELS.map((label, idx) => ({ label, value: totals[idx] }));
    }

    if (chartScale === 'quarterly') {
      const qTotals = [0, 0, 0, 0];
      for (const l of validSales) {
        const d = new Date(l.createdAt || Date.now());
        if (!isNaN(d.getTime()) && d.getFullYear() === currentYear) {
          qTotals[Math.floor(d.getMonth() / 3)] += Number(l.totalValue) || 0;
        }
      }
      return ['T1', 'T2', 'T3', 'T4'].map((label, idx) => ({ label, value: qTotals[idx] }));
    }

    // Anual
    const years = [currentYear - 3, currentYear - 2, currentYear - 1, currentYear];
    const map = Object.fromEntries(years.map(y => [y, 0]));
    for (const l of validSales) {
      const d = new Date(l.createdAt || Date.now());
      if (!isNaN(d.getTime()) && map[d.getFullYear()] !== undefined) {
        map[d.getFullYear()] += Number(l.totalValue) || 0;
      }
    }
    return years.map(y => ({ label: String(y), value: map[y] }));
  }, [leads, chartScale, currentYear]);

  // Geometria do gráfico SVG
  const svgChart = useMemo(() => {
    const width = 560;
    const height = 200;
    const padLeft = 52;
    const padRight = 18;
    const padTop = 18;
    const padBottom = 28;
    const innerW = width - padLeft - padRight;
    const innerH = height - padTop - padBottom;

    const rawMax = Math.max(...chartData.map(d => d.value), 100000);
    const maxVal = Math.ceil(rawMax / 50000) * 50000;
    const stepX = chartData.length > 1 ? innerW / (chartData.length - 1) : innerW;

    const points = chartData.map((d, idx) => {
      const x = padLeft + idx * stepX;
      const y = padTop + innerH - (d.value / maxVal) * innerH;
      return { ...d, x, y };
    });

    const linePath = points
      .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
      .join(' ');

    const areaPath =
      points.length > 0
        ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(padTop + innerH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padTop + innerH).toFixed(1)} Z`
        : '';

    const yTicks = [0, 0.25, 0.5, 0.75, 1].map(ratio => ({
      y: padTop + innerH - ratio * innerH,
      label: formatShortKz(maxVal * ratio)
    }));

    return { width, height, points, linePath, areaPath, yTicks };
  }, [chartData]);

  // Fonte dos Leads (Donut Chart)
  const leadSources = useMemo(() => {
    const baseList = periodRange.currentLeads.length > 0 ? periodRange.currentLeads : leads;
    const buckets = {
      site: { label: 'Site / Formulário', count: 0, color: '#F37021' },
      whatsapp: { label: 'WhatsApp', count: 0, color: '#F59E0B' },
      email: { label: 'E-mail / Campanhas', count: 0, color: '#94A3B8' },
      outros: { label: 'Outros', count: 0, color: '#FDBA74' }
    };

    for (const l of baseList) {
      const src = `${l.trafficSource || ''} ${l.notes || ''}`.toLowerCase();
      if (src.includes('whatsapp') || src.includes('wa.me')) buckets.whatsapp.count += 1;
      else if (src.includes('mail') || src.includes('brevo') || src.includes('newsletter')) buckets.email.count += 1;
      else if (src.includes('direto') || src.includes('site') || src.includes('checkout') || src.includes('google') || src.includes('organic')) buckets.site.count += 1;
      else buckets.outros.count += 1;
    }

    const total = baseList.length;
    const list = Object.values(buckets).map(b => ({
      ...b,
      pct: total > 0 ? Math.round((b.count / total) * 100) : 0
    }));

    // Segmentos do Donut (circunferência r=46 => C ≈ 289)
    const radius = 46;
    const circumference = 2 * Math.PI * radius;
    let offset = 0;
    const segments = list.map(item => {
      const length = total > 0 ? (item.count / total) * circumference : 0;
      const seg = { ...item, dashArray: `${length} ${circumference}`, dashOffset: -offset };
      offset += length;
      return seg;
    });

    return { total, list, segments, circumference, radius };
  }, [periodRange.currentLeads, leads]);

  // Encomendas Recentes (Top 5)
  const recentOrders = useMemo(() => leads.slice(0, 5), [leads]);

  // Atividades Recentes (alimentadas pelo histórico real de leads & entregas)
  const recentActivities = useMemo(() => {
    const events = [];
    for (const l of leads.slice(0, 12)) {
      if (Array.isArray(l.history) && l.history.length > 0) {
        const latest = l.history[0];
        const act = String(latest.action || '');
        const lower = act.toLowerCase();
        let dotColor = '#F37021';
        if (lower.includes('entregue')) dotColor = '#16A34A';
        else if (lower.includes('aprov') || lower.includes('agendad')) dotColor = '#0EA5E9';
        else if (lower.includes('rejeit') || lower.includes('perdid')) dotColor = '#DC2626';

        events.push({
          id: `${l.id}-h0`,
          title: `${act} — ${l.name}`,
          time: formatRelativeTime(latest.date || l.createdAt),
          ts: new Date(latest.date || l.createdAt || 0).getTime(),
          dotColor,
          tab: lower.includes('entregue') ? 'clientes-convertidos' : 'crm'
        });
      } else {
        events.push({
          id: `${l.id}-new`,
          title: `Novo lead: ${l.name} (${l.leadCode || 'Site'})`,
          time: formatRelativeTime(l.createdAt),
          ts: new Date(l.createdAt || 0).getTime(),
          dotColor: '#F37021',
          tab: 'crm'
        });
      }
    }
    return events.sort((a, b) => b.ts - a.ts).slice(0, 5);
  }, [leads]);

  const convertedCount = convertedDataset?.summary?.totalConvertedCustomers || 0;
  const repeatRate = convertedDataset?.summary?.repeatRatePct || 0;
  const periodLabel =
    periodFilter === 'month'
      ? 'vs. mês anterior'
      : periodFilter === 'quarter'
        ? 'vs. trimestre anterior'
        : periodFilter === 'year'
          ? 'vs. ano anterior'
          : 'acumulado total';

  return (
    <div className="adm-overview-wrap">
      {/* Cabeçalho da Visão Geral */}
      <div className="adm-overview-top">
        <div>
          <h2 className="adm-overview-title">Visão Geral</h2>
          <p className="adm-overview-subtitle">Resumo do seu negócio em tempo real.</p>
        </div>

        <div className="adm-period-select-box">
          <Calendar size={15} color="#64748B" />
          <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 600 }}>Período:</span>
          <select
            value={periodFilter}
            onChange={e => setPeriodFilter(e.target.value)}
            className="adm-period-select"
          >
            <option value="month">Este mês</option>
            <option value="quarter">Este trimestre</option>
            <option value="year">Este ano ({currentYear})</option>
            <option value="all">Todo o período</option>
          </select>
        </div>
      </div>

      {/* 5 Cartões KPI */}
      <div className="adm-kpi-grid-5">
        <button type="button" className="adm-kpi-card orange" onClick={() => onNavigate('crm')}>
          <div className="adm-kpi-icon orange"><Users size={18} /></div>
          <div className="adm-kpi-content">
            <span className="adm-kpi-label">Novos Leads</span>
            <strong className="adm-kpi-value">{periodRange.leadsCount}</strong>
            <span className="adm-kpi-trend positive">
              {periodRange.leadsDelta !== null
                ? `${periodRange.leadsDelta >= 0 ? '↑' : '↓'} ${Math.abs(periodRange.leadsDelta)}% ${periodLabel}`
                : `${leads.length} no histórico`}
            </span>
          </div>
        </button>

        <button type="button" className="adm-kpi-card amber" onClick={() => onNavigate('crm')}>
          <div className="adm-kpi-icon amber"><ShoppingCart size={18} /></div>
          <div className="adm-kpi-content">
            <span className="adm-kpi-label">Encomendas</span>
            <strong className="adm-kpi-value">{periodRange.ordersCount}</strong>
            <span className="adm-kpi-trend positive">
              {periodRange.ordersDelta !== null
                ? `${periodRange.ordersDelta >= 0 ? '↑' : '↓'} ${Math.abs(periodRange.ordersDelta)}% ${periodLabel}`
                : `${activePipelineCount} em andamento`}
            </span>
          </div>
        </button>

        <button type="button" className="adm-kpi-card green" onClick={() => onNavigate('clientes-convertidos')}>
          <div className="adm-kpi-icon green"><CheckCircle size={18} /></div>
          <div className="adm-kpi-content">
            <span className="adm-kpi-label">Clientes Convertidos</span>
            <strong className="adm-kpi-value">{convertedCount}</strong>
            <span className="adm-kpi-trend positive">
              ✓ {repeatRate}% taxa de recompra
            </span>
          </div>
        </button>

        <button type="button" className="adm-kpi-card gold" onClick={() => onNavigate('analytics')}>
          <div className="adm-kpi-icon gold"><Coins size={18} /></div>
          <div className="adm-kpi-content">
            <span className="adm-kpi-label">Vendas (Faturação)</span>
            <strong className="adm-kpi-value compact">{formatKz(periodRange.revenue)}</strong>
            <span className="adm-kpi-trend positive">
              {periodRange.revenueDelta !== null
                ? `${periodRange.revenueDelta >= 0 ? '↑' : '↓'} ${Math.abs(periodRange.revenueDelta)}% ${periodLabel}`
                : 'Faturação aprovada'}
            </span>
          </div>
        </button>

        <button type="button" className="adm-kpi-card danger" onClick={() => onNavigate('products-stock')}>
          <div className="adm-kpi-icon danger"><Package size={18} /></div>
          <div className="adm-kpi-content">
            <span className="adm-kpi-label">Produtos (Stock Baixo)</span>
            <strong className="adm-kpi-value">{lowStockProducts.length}</strong>
            <span className={`adm-kpi-trend ${lowStockProducts.length > 0 ? 'danger' : 'positive'}`}>
              {lowStockProducts.length > 0 ? '⚠ Requer atenção' : '✓ Stock saudável'}
            </span>
          </div>
        </button>
      </div>

      {/* Linha Intermédia: Evolução de Vendas + Fonte dos Leads */}
      <div className="adm-charts-grid">
        {/* Evolução de Vendas */}
        <div className="adm-panel-card">
          <div className="adm-panel-card-header">
            <h3 className="adm-panel-card-title">
              <BarChart3 size={18} color="#F37021" /> Evolução de Vendas
            </h3>
            <div className="adm-segmented">
              {[
                { id: 'monthly', label: 'Mensal' },
                { id: 'quarterly', label: 'Trimestral' },
                { id: 'yearly', label: 'Anual' }
              ].map(tab => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setChartScale(tab.id)}
                  className={`adm-seg-btn ${chartScale === tab.id ? 'active' : ''}`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="adm-svg-chart-wrap">
            <svg viewBox={`0 0 ${svgChart.width} ${svgChart.height}`} className="adm-svg-chart" role="img" aria-label="Evolução de Vendas">
              <defs>
                <linearGradient id="admSalesAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#F37021" stopOpacity="0.32" />
                  <stop offset="100%" stopColor="#F37021" stopOpacity="0.02" />
                </linearGradient>
              </defs>

              {svgChart.yTicks.map((t, i) => (
                <g key={i}>
                  <line
                    x1="52"
                    x2={svgChart.width - 18}
                    y1={t.y}
                    y2={t.y}
                    stroke="rgba(148, 163, 184, 0.2)"
                    strokeDasharray="3 3"
                  />
                  <text x="44" y={t.y + 4} textAnchor="end" fontSize="10" fill="#64748B" fontWeight="600">
                    {t.label}
                  </text>
                </g>
              ))}

              {svgChart.areaPath && <path d={svgChart.areaPath} fill="url(#admSalesAreaGrad)" />}
              {svgChart.linePath && (
                <path
                  d={svgChart.linePath}
                  fill="none"
                  stroke="#F37021"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {svgChart.points.map((pt, i) => (
                <g key={i}>
                  <circle cx={pt.x} cy={pt.y} r="4.2" fill="#FFF" stroke="#F37021" strokeWidth="2.4">
                    <title>{`${pt.label}: ${formatKz(pt.value)}`}</title>
                  </circle>
                  <text x={pt.x} y={svgChart.height - 8} textAnchor="middle" fontSize="10.5" fill="#64748B" fontWeight="600">
                    {pt.label}
                  </text>
                </g>
              ))}
            </svg>
          </div>
        </div>

        {/* Fonte dos Leads */}
        <div className="adm-panel-card">
          <div className="adm-panel-card-header">
            <h3 className="adm-panel-card-title">
              <PieChart size={18} color="#F37021" /> Fonte dos Leads
            </h3>
          </div>

          <div className="adm-donut-layout">
            <div className="adm-donut-svg-box">
              <svg viewBox="0 0 120 120" width="142" height="142">
                <circle cx="60" cy="60" r={leadSources.radius} fill="none" stroke="rgba(148,163,184,0.18)" strokeWidth="18" />
                {leadSources.segments.map((seg, i) => (
                  <circle
                    key={i}
                    cx="60"
                    cy="60"
                    r={leadSources.radius}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth="18"
                    strokeDasharray={seg.dashArray}
                    strokeDashoffset={seg.dashOffset}
                    transform="rotate(-90 60 60)"
                  />
                ))}
              </svg>
              <div className="adm-donut-center">
                <strong>{leadSources.total}</strong>
                <span>Leads</span>
              </div>
            </div>

            <div className="adm-donut-legend">
              {leadSources.list.map(item => (
                <div key={item.label} className="adm-donut-legend-row">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                    <span className="adm-legend-dot" style={{ background: item.color }} />
                    <span className="adm-legend-name">{item.label}</span>
                  </div>
                  <strong className="adm-legend-pct">{item.pct}%</strong>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Linha Inferior: Encomendas Recentes + Alertas e Pendências + Atividades Recentes */}
      <div className="adm-bottom-grid">
        {/* Encomendas Recentes */}
        <div className="adm-panel-card">
          <div className="adm-panel-card-header">
            <h3 className="adm-panel-card-title">
              <ShoppingCart size={17} color="#F37021" /> Encomendas Recentes
            </h3>
            <button type="button" className="adm-link-btn" onClick={() => onNavigate('crm')}>
              Ver todas →
            </button>
          </div>

          {recentOrders.length === 0 ? (
            <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', margin: '12px 0' }}>
              Ainda não existem encomendas registadas.
            </p>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table className="adm-mini-table">
                <thead>
                  <tr>
                    <th>N.º Encomenda</th>
                    <th>Cliente</th>
                    <th>Valor</th>
                    <th>Estado</th>
                    <th style={{ width: '34px' }} />
                  </tr>
                </thead>
                <tbody>
                  {recentOrders.map(ord => {
                    const delivered = isLeadDeliveryConfirmed(ord);
                    const st = getOrderStatusStyle(delivered ? 'Entregue' : ord.status);
                    return (
                      <tr key={ord.id}>
                        <td style={{ fontWeight: 800, fontFamily: 'monospace', fontSize: '0.78rem' }}>
                          #{ord.leadCode || String(ord.id).slice(0, 6)}
                        </td>
                        <td style={{ fontWeight: 600 }}>{ord.name}</td>
                        <td style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>{formatKz(ord.totalValue)}</td>
                        <td>
                          <span className="adm-status-pill" style={{ background: st.bg, color: st.color }}>
                            {st.label}
                          </span>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="adm-eye-btn"
                            title="Abrir encomenda"
                            onClick={() => onNavigate(delivered ? 'clientes-convertidos' : 'crm', ord.leadCode || ord.name)}
                          >
                            <Eye size={14} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Alertas e Pendências */}
        <div className="adm-panel-card">
          <div className="adm-panel-card-header">
            <h3 className="adm-panel-card-title">
              <AlertTriangle size={17} color="#D97706" /> Alertas e Pendências
            </h3>
          </div>

          <div className="adm-alerts-stack">
            <button type="button" className="adm-alert-row rose" onClick={() => onNavigate('comprovativos')}>
              <FileCheck size={15} />
              <span><strong>{pendingReceiptsCount}</strong> comprovativos por validar</span>
              <ChevronRight size={15} className="adm-alert-arrow" />
            </button>

            <button type="button" className="adm-alert-row amber" onClick={() => onNavigate('products-stock')}>
              <Package size={15} />
              <span><strong>{lowStockProducts.length}</strong> produtos com stock baixo</span>
              <ChevronRight size={15} className="adm-alert-arrow" />
            </button>

            <button type="button" className="adm-alert-row yellow" onClick={() => onNavigate('crm')}>
              <Clock size={15} />
              <span><strong>{activePipelineCount}</strong> encomendas em preparação / rota</span>
              <ChevronRight size={15} className="adm-alert-arrow" />
            </button>

            <button type="button" className="adm-alert-row blue" onClick={() => onNavigate('clientes-convertidos')}>
              <Users size={15} />
              <span><strong>{unfollowedLeadsCount}</strong> leads / pós-venda pendentes</span>
              <ChevronRight size={15} className="adm-alert-arrow" />
            </button>
          </div>
        </div>

        {/* Atividades Recentes */}
        <div className="adm-panel-card">
          <div className="adm-panel-card-header">
            <h3 className="adm-panel-card-title">
              <Activity size={17} color="#F37021" /> Atividades Recentes
            </h3>
          </div>

          {recentActivities.length === 0 ? (
            <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', margin: '12px 0' }}>
              Sem atividades recentes registadas.
            </p>
          ) : (
            <div className="adm-activity-list">
              {recentActivities.map(act => (
                <button
                  key={act.id}
                  type="button"
                  className="adm-activity-item"
                  onClick={() => onNavigate(act.tab)}
                >
                  <span className="adm-activity-dot" style={{ background: act.dotColor }} />
                  <div style={{ minWidth: 0, textAlign: 'left' }}>
                    <div className="adm-activity-title">{act.title}</div>
                    <div className="adm-activity-time">{act.time}</div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
