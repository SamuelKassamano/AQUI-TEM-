import React, { useState, useRef, useEffect } from 'react';
import {
  Sparkles,
  X,
  Send,
  ShieldCheck,
  History,
  ArrowRight,
  Lock,
  MessageSquare,
  AlertTriangle
} from 'lucide-react';
import {
  runAdmAiQuery,
  getAdmAiAuditLog,
  ADM_AI_SUGGESTED_PROMPTS
} from '../../lib/admAiService';

export default function AdmAiAssistant({
  isOpen,
  onClose,
  session,
  isAdminRole,
  leads = [],
  products = [],
  receiptLeads = [],
  convertedDataset = null,
  onNavigate
}) {
  const [input, setInput] = useState('');
  const [viewMode, setViewMode] = useState('chat'); // chat | audit
  const [auditLogs, setAuditLogs] = useState([]);
  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      role: 'assistant',
      timestamp: new Date().toISOString(),
      result: {
        title: 'ADM AI Assistant — Centro de Análise',
        text: 'Olá! Sou a assistente de inteligência administrativa em modo de consulta segura (Read-Only). Pergunte sobre leads, clientes convertidos, faturação, comprovativos por validar, encomendas pendentes ou alertas de stock.',
        metrics: [],
        rows: []
      }
    }
  ]);

  const scrollEndRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      setAuditLogs(getAdmAiAuditLog());
    }
  }, [isOpen]);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isOpen]);

  if (!isOpen) return null;

  const handleSend = (promptText = null) => {
    const query = String(promptText ?? input).trim();
    if (!query) return;

    const userMsg = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: query,
      timestamp: new Date().toISOString()
    };

    const aiResult = runAdmAiQuery(query, {
      session,
      isAdminRole,
      leads,
      products,
      receiptLeads,
      convertedDataset
    });

    const assistantMsg = {
      id: `a-${Date.now() + 1}`,
      role: 'assistant',
      result: aiResult,
      timestamp: new Date().toISOString()
    };

    setMessages(prev => [...prev, userMsg, assistantMsg]);
    setAuditLogs(getAdmAiAuditLog());
    setInput('');
  };

  const toneColors = {
    orange: { bg: 'rgba(243, 112, 33, 0.12)', text: '#EA580C' },
    green: { bg: 'rgba(16, 185, 129, 0.12)', text: '#059669' },
    blue: { bg: 'rgba(30, 92, 158, 0.12)', text: '#1E5C9E' },
    danger: { bg: 'rgba(220, 38, 38, 0.12)', text: '#DC2626' },
    warning: { bg: 'rgba(217, 119, 6, 0.12)', text: '#D97706' },
    neutral: { bg: 'rgba(100, 116, 139, 0.12)', text: '#475569' }
  };

  return (
    <div className="adm-ai-backdrop" onClick={onClose}>
      <aside className="adm-ai-drawer" onClick={e => e.stopPropagation()} aria-label="ADM AI Assistant">
        {/* Cabeçalho */}
        <div className="adm-ai-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div className="adm-ai-badge-icon">
              <Sparkles size={18} color="#FFF" />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 900, color: 'var(--text-main)' }}>
                ADM AI Assistant
              </h3>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.72rem', color: '#059669', fontWeight: 700 }}>
                <ShieldCheck size={12} /> Consulta Segura · Somente Leitura (RBAC)
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <button
              type="button"
              onClick={() => setViewMode(prev => (prev === 'chat' ? 'audit' : 'chat'))}
              className="adm-icon-btn"
              title={viewMode === 'chat' ? 'Ver Auditoria de Consultas IA' : 'Voltar à Conversa'}
            >
              {viewMode === 'chat' ? <History size={16} /> : <MessageSquare size={16} />}
            </button>
            <button type="button" onClick={onClose} className="adm-icon-btn" title="Fechar ADM AI">
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Faixa de Governança */}
        <div className="adm-ai-policy-bar">
          <Lock size={12} style={{ flexShrink: 0 }} />
          <span>
            Perfil autenticado: <strong>{session?.user?.email || 'Admin'}</strong> · Sem SQL direto · Todas as consultas são auditadas.
          </span>
        </div>

        {viewMode === 'audit' ? (
          <div className="adm-ai-body">
            <h4 style={{ margin: '0 0 10px', fontSize: '0.86rem', fontWeight: 800 }}>
              Registo de Auditoria das Consultas IA ({auditLogs.length})
            </h4>
            {auditLogs.length === 0 ? (
              <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                Ainda não foram efetuadas consultas nesta sessão.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {auditLogs.map(log => (
                  <div key={log.id} className="adm-ai-audit-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                      <span>{log.adminEmail}</span>
                      <span>{new Date(log.timestamp).toLocaleString('pt-AO')}</span>
                    </div>
                    <div style={{ fontWeight: 700, fontSize: '0.8rem', marginTop: '4px', color: 'var(--text-main)' }}>
                      “{log.prompt}”
                    </div>
                    <div style={{ fontSize: '0.73rem', marginTop: '4px', color: log.blocked ? '#DC2626' : '#059669', fontWeight: 700 }}>
                      {log.blocked ? '⛔ Bloqueada (Read-Only)' : `✓ ${log.summary}`}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <>
            {/* Área de Mensagens */}
            <div className="adm-ai-body">
              {messages.map(msg =>
                msg.role === 'user' ? (
                  <div key={msg.id} className="adm-ai-msg-user">
                    {msg.text}
                  </div>
                ) : (
                  <div key={msg.id} className={`adm-ai-msg-bot ${msg.result?.blocked ? 'blocked' : ''}`}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 800, fontSize: '0.85rem', marginBottom: '6px', color: msg.result?.blocked ? '#DC2626' : 'var(--text-main)' }}>
                      {msg.result?.blocked ? <AlertTriangle size={15} /> : <Sparkles size={15} color="#F37021" />}
                      <span>{msg.result?.title}</span>
                    </div>

                    <p style={{ margin: 0, fontSize: '0.82rem', lineHeight: 1.5, color: 'var(--text-main)' }}>
                      {msg.result?.text}
                    </p>

                    {msg.result?.metrics?.length > 0 && (
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '6px', marginTop: '10px' }}>
                        {msg.result.metrics.map((m, idx) => {
                          const c = toneColors[m.tone] || toneColors.neutral;
                          return (
                            <div key={idx} style={{ background: c.bg, padding: '7px 9px', borderRadius: '9px' }}>
                              <div style={{ fontSize: '0.67rem', fontWeight: 700, color: c.text, opacity: 0.9 }}>{m.label}</div>
                              <div style={{ fontSize: '0.86rem', fontWeight: 900, color: c.text }}>{m.value}</div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {msg.result?.rows?.length > 0 && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '10px' }}>
                        {msg.result.rows.map((row, rIdx) => (
                          <button
                            key={rIdx}
                            type="button"
                            onClick={() => {
                              if (row.action?.tab && onNavigate) {
                                onNavigate(row.action.tab, row.action.search || '');
                                onClose();
                              }
                            }}
                            className="adm-ai-row-btn"
                          >
                            <div style={{ minWidth: 0, textAlign: 'left' }}>
                              <div style={{ fontSize: '0.78rem', fontWeight: 800, color: 'var(--text-main)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                {row.title}
                              </div>
                              <div style={{ fontSize: '0.71rem', color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                {row.subtitle}
                              </div>
                            </div>
                            <span className="adm-ai-row-badge">{row.badge}</span>
                          </button>
                        ))}
                      </div>
                    )}

                    {msg.result?.quickNav && onNavigate && (
                      <button
                        type="button"
                        onClick={() => {
                          onNavigate(msg.result.quickNav.tab);
                          onClose();
                        }}
                        className="adm-ai-nav-link"
                      >
                        <span>{msg.result.quickNav.label}</span>
                        <ArrowRight size={13} />
                      </button>
                    )}
                  </div>
                )
              )}
              <div ref={scrollEndRef} />
            </div>

            {/* Sugestões Rápidas */}
            <div className="adm-ai-suggestions">
              {ADM_AI_SUGGESTED_PROMPTS.slice(0, 5).map(prompt => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => handleSend(prompt)}
                  className="adm-ai-chip"
                >
                  {prompt}
                </button>
              ))}
            </div>

            {/* Formulário de Pergunta */}
            <form
              className="adm-ai-input-bar"
              onSubmit={e => {
                e.preventDefault();
                handleSend();
              }}
            >
              <input
                type="text"
                value={input}
                onChange={e => setInput(e.target.value)}
                placeholder="Pergunte sobre leads, clientes, vendas, stock..."
                className="adm-ai-input"
              />
              <button type="submit" className="adm-ai-send-btn" disabled={!input.trim()}>
                <Send size={15} />
              </button>
            </form>
          </>
        )}
      </aside>
    </div>
  );
}
