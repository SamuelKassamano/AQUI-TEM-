import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ShoppingBag,
  ArrowLeft,
  CheckCircle,
  Clock,
  ShieldCheck,
  CreditCard,
  Building,
  Copy,
  Check,
  Upload,
  FileText,
  AlertCircle,
  Truck,
  MapPin,
  ExternalLink,
  ChevronRight,
  Info,
  X
} from 'lucide-react';

import Layout from '../components/Layout';
import { useStore } from '../context/StoreContext';
import { useLanguage } from '../context/LanguageContext';
import { ANGOLA_PROVINCES, getDeliveryFeeForLocation, calculateEstimatedDeliveryDate } from '../utils/angolaLocations';
import { createAndSaveOrder, getSavedCustomerProfile, attachPaymentReceipt } from '../utils/customerOrders';
import { uploadReceiptDocument } from '../lib/supabase';

export default function CheckoutPage() {
  const { lang, t } = useLanguage();
  const navigate = useNavigate();
  const {
    cart,
    clearCart,
    subtotal,
    coupon,
    setCoupon,
    appliedCouponCode,
    appliedDiscount,
    discountAmount,
    handleApplyCoupon,
    removeCoupon,
    setIsPrizeWheelOpen,
    eligibleFreeGifts,
    selectedFreeGift,
    setSelectedFreeGiftId,
    freeGiftMinQty,
    finalTotal,
    getEffectivePrice,
    formatPriceKz,
    directCheckoutItem,
    setDirectCheckoutItem,
    showToast
  } = useStore();

  const savedProfile = getSavedCustomerProfile() || {};

  // Form State
  const [formData, setFormData] = useState({
    name: savedProfile.name || '',
    phone: savedProfile.phone || '',
    email: savedProfile.email || '',
    province: savedProfile.province || 'Luanda',
    municipality: savedProfile.municipality || 'Luanda',
    address: savedProfile.address || '',
    notes: '',
    whatsappConsent: false // Consentimento voluntário desmarcado por defeito
  });

  const [paymentMethod, setPaymentMethod] = useState('Transferência Bancária');
  const [copiedKey, setCopiedKey] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createdOrder, setCreatedOrder] = useState(null);

  // Upload de Comprovativo State
  const [receiptFile, setReceiptFile] = useState(null);
  const [uploadingReceipt, setUploadingReceipt] = useState(false);
  const [receiptUploaded, setReceiptUploaded] = useState(false);
  const [receiptError, setReceiptError] = useState('');

  // Artigos a encomendar (item direto ou carrinho completo)
  const itemsToCheckout = directCheckoutItem ? [directCheckoutItem] : cart;
  const isSingle = Boolean(directCheckoutItem) && itemsToCheckout.length === 1;
  const totalCheckoutQty = itemsToCheckout.reduce((sum, item) => sum + (Number(item.quantity) || 1), 0);
  const checkoutFreeGiftUnlocked = totalCheckoutQty >= freeGiftMinQty && Boolean(selectedFreeGift);

  // Cálculo da Taxa de Entrega (Regra Estrita: Mínimo obrigatório de 3.000 Kz)
  const deliveryFee = Math.max(getDeliveryFeeForLocation(formData.province, formData.municipality), 3000);
  const rawItemsSubtotal = isSingle
    ? getEffectivePrice(itemsToCheckout[0]) * (Number(itemsToCheckout[0].quantity) || 1)
    : subtotal;
  const checkoutDiscountAmount = Math.round(rawItemsSubtotal * appliedDiscount);
  const itemsSubtotal = Math.max(0, rawItemsSubtotal - checkoutDiscountAmount);
  const grandTotal = itemsSubtotal + deliveryFee;

  // Previsão de Entrega (3 DIAS ÚTEIS)
  const deliveryEstimate = calculateEstimatedDeliveryDate(new Date(), 3);

  // Lista de Municípios da Província selecionada
  const selectedProvinceData = ANGOLA_PROVINCES.find(
    p => p.name.toLowerCase() === formData.province.toLowerCase()
  ) || ANGOLA_PROVINCES[0];

  useEffect(() => {
    document.title = 'Finalizar Encomenda | AQUI TEM Angola';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  // Se trocar de província, redefine o município padrão
  const handleProvinceChange = (newProv) => {
    const provObj = ANGOLA_PROVINCES.find(p => p.name === newProv) || ANGOLA_PROVINCES[0];
    setFormData(prev => ({
      ...prev,
      province: newProv,
      municipality: provObj.municipalities[0] || 'Centro'
    }));
  };

  // Função para copiar dados bancários
  const handleCopy = (text, key) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setCopiedKey(key);
      showToast('Copiado para a área de transferência!');
      setTimeout(() => setCopiedKey(''), 3000);
    }
  };

  // Submissão da Encomenda no Sistema
  const handleCreateOrder = async (e) => {
    e.preventDefault();

    if (!formData.name.trim() || !formData.phone.trim() || !formData.address.trim()) {
      showToast('Por favor, preencha todos os campos obrigatórios.');
      return;
    }

    if (!formData.email.trim() || !formData.email.includes('@')) {
      showToast('Insira um e-mail válido para receber a confirmação e faturas.');
      return;
    }

    if (itemsToCheckout.length === 0) {
      showToast('O seu carrinho está vazio.');
      return;
    }

    setIsSubmitting(true);
    try {
      const finalItemsPayload = checkoutFreeGiftUnlocked && selectedFreeGift
        ? [
            ...itemsToCheckout,
            {
              ...selectedFreeGift,
              id: `gift-${selectedFreeGift.id}`,
              name: `🎁 [BRINDE GRÁTIS NATAL] ${selectedFreeGift.name}`,
              price: 0,
              sale_price: 0,
              quantity: 1,
              isFreeGift: true
            }
          ]
        : itemsToCheckout;

      const promoNotes = [];
      if (appliedCouponCode && checkoutDiscountAmount > 0) {
        promoNotes.push(`Cupão de Natal: ${appliedCouponCode} (-${Math.round(appliedDiscount * 100)}% / -${checkoutDiscountAmount.toLocaleString('pt-AO')} Kz)`);
      }
      if (checkoutFreeGiftUnlocked && selectedFreeGift) {
        promoNotes.push(`Brinde Grátis Campanha 3+1 Natal: ${selectedFreeGift.name} (0 Kz)`);
      }
      const combinedNotes = [formData.notes.trim(), ...promoNotes].filter(Boolean).join(' | ');

      const order = await createAndSaveOrder({
        customer: {
          name: formData.name.trim(),
          phone: formData.phone.trim(),
          email: formData.email.trim(),
          province: formData.province,
          municipality: formData.municipality,
          address: formData.address.trim(),
          city: `${formData.province} — ${formData.municipality}`,
          whatsappConsent: Boolean(formData.whatsappConsent)
        },
        items: finalItemsPayload,
        subtotal: itemsSubtotal,
        deliveryZone: {
          name: `${formData.province} (${formData.municipality})`,
          shortName: formData.province,
          fee: deliveryFee
        },
        paymentMethod,
        notes: combinedNotes,
        receiptFile: null
      });

      setCreatedOrder(order);
      if (order?.receiptAttached) {
        setReceiptUploaded(true);
      }
      if (clearCart && !directCheckoutItem) {
        clearCart();
      }
      setDirectCheckoutItem(null);
      showToast(`Encomenda #${order.id} criada com sucesso!`);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      showToast(`Erro ao criar encomenda: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Upload do Comprovativo Bancário (Imagem / PDF) — Fase Final
  const handleUploadReceipt = async (explicitFile = null) => {
    const fileToUpload = explicitFile && explicitFile.target ? explicitFile.target.files?.[0] : (explicitFile || receiptFile);
    if (!fileToUpload || !createdOrder) return;

    setUploadingReceipt(true);
    setReceiptError('');

    try {
      const productSummary = Array.isArray(createdOrder.items) && createdOrder.items.length > 0
        ? createdOrder.items.map(i => `${i.quantity || 1}x ${i.name}`).join(', ')
        : 'Encomenda AQUI TEM';

      const uploadRes = await uploadReceiptDocument(
        fileToUpload,
        createdOrder.id,
        createdOrder.receiptToken,
        {
          customerName: createdOrder.customer?.name || formData.name.trim(),
          customerPhone: createdOrder.customer?.phone || formData.phone.trim(),
          customerEmail: createdOrder.customer?.email || formData.email.trim(),
          customerCity: createdOrder.customer?.city || `${formData.province} — ${formData.municipality}`,
          customerAddress: createdOrder.customer?.address || formData.address.trim(),
          productName: productSummary,
          totalValue: Number(createdOrder.total || grandTotal)
        }
      );

      const updated = attachPaymentReceipt(createdOrder.id, {
        fileName: uploadRes.fileName,
        storagePath: uploadRes.storagePath,
        url: uploadRes.url,
        source: 'checkout-portal'
      });

      if (updated) {
        setCreatedOrder(updated);
        setReceiptUploaded(true);
        showToast('Comprovativo submetido com sucesso! Em validação pela tesouraria.');
      }
    } catch (err) {
      setReceiptError(err.message || 'Falha no envio do comprovativo. Tente novamente ou envie um PDF/Foto até 10 MB.');
    } finally {
      setUploadingReceipt(false);
    }
  };

  return (
    <Layout>
      <div style={{ background: 'var(--bg-main)', minHeight: '85vh', padding: '24px 16px 64px' }}>
        <div style={{ maxWidth: '1080px', margin: '0 auto' }}>

          {/* Breadcrumb */}
          <nav style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '20px' }}>
            <Link to="/" style={{ color: 'var(--primary-orange)', textDecoration: 'none', fontWeight: 700 }}>Início</Link>
            <ChevronRight size={14} />
            <span style={{ color: 'var(--text-main)', fontWeight: 600 }}>Finalizar Compra</span>
          </nav>

          {/* Título Principal */}
          <div style={{ marginBottom: '28px' }}>
            <h1 style={{ fontSize: '1.85rem', fontWeight: 900, margin: '0 0 6px 0', color: 'var(--text-main)' }}>
              Finalização da Encomenda
            </h1>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.92rem', margin: 0 }}>
              Complete os seus dados de entrega e confirme o pagamento oficial com selo de garantia AQUI TEM Angola.
            </p>
          </div>

          {/* ============================================================== */}
          {/* TELA DE SUCESSO / ENVIO DE COMPROVATIVO APÓS CRIAÇÃO DO PEDIDO */}
          {/* ============================================================== */}
          {createdOrder ? (
            <div
              style={{
                background: 'var(--bg-card)',
                borderRadius: '18px',
                border: '1px solid var(--border-light)',
                padding: '32px 24px',
                boxShadow: 'var(--shadow-md)',
                maxWidth: '780px',
                margin: '0 auto'
              }}
            >
              <div style={{ textAlign: 'center', marginBottom: '24px' }}>
                <div
                  style={{
                    width: '64px',
                    height: '64px',
                    borderRadius: '50%',
                    background: '#10B981',
                    color: '#FFF',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    margin: '0 auto 16px'
                  }}
                >
                  <CheckCircle size={36} />
                </div>
                <h2 style={{ fontSize: '1.5rem', fontWeight: 800, margin: '0 0 6px 0', color: 'var(--text-main)' }}>
                  Encomenda #{createdOrder.id} Registada!
                </h2>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.92rem', margin: 0 }}>
                  Enviámos um e-mail de confirmação com os detalhes da encomenda para <strong>{formData.email}</strong>.
                </p>
              </div>

              {/* Card de Estado do Pedido */}
              <div
                style={{
                  background: 'rgba(255, 101, 0, 0.05)',
                  border: '1px solid rgba(255, 101, 0, 0.2)',
                  borderRadius: '12px',
                  padding: '16px 20px',
                  marginBottom: '24px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '12px'
                }}
              >
                <div>
                  <div style={{ fontSize: '0.78rem', textTransform: 'uppercase', fontWeight: 800, color: 'var(--primary-orange)' }}>
                    ESTADO ATUAL
                  </div>
                  <div style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-main)', marginTop: '2px' }}>
                    {createdOrder.statusLabel || createdOrder.status}
                  </div>
                </div>

                <div>
                  <div style={{ fontSize: '0.78rem', textTransform: 'uppercase', fontWeight: 800, color: '#10B981' }}>
                    PREVISÃO DE ENTREGA (3 DIAS ÚTEIS)
                  </div>
                  <div style={{ fontSize: '0.95rem', fontWeight: 700, color: '#10B981', marginTop: '2px' }}>
                    {deliveryEstimate.formattedDate}
                  </div>
                </div>

                <div>
                  <div style={{ fontSize: '0.78rem', textTransform: 'uppercase', fontWeight: 800, color: 'var(--text-muted)' }}>
                    TOTAL A PAGAR
                  </div>
                  <div style={{ fontSize: '1.25rem', fontWeight: 900, color: 'var(--primary-orange)', marginTop: '2px' }}>
                    {Number(createdOrder.total || grandTotal).toLocaleString('pt-AO')} Kz
                  </div>
                </div>
              </div>

              {/* Secção de Pagamento & Envio do Comprovativo — Fase Final Organizada */}
              <div
                style={{
                  background: 'var(--bg-main)',
                  borderRadius: '14px',
                  border: '1px solid var(--border-light)',
                  padding: '20px',
                  marginBottom: '22px'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', marginBottom: '12px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <CreditCard size={18} color="var(--primary-orange)" />
                    <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-main)' }}>
                      Coordenadas Bancárias Oficiais
                    </h3>
                  </div>
                  <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#10B981', background: 'rgba(16, 185, 129, 0.1)', padding: '3px 9px', borderRadius: '999px' }}>
                    ✓ Conta Oficial Verificada
                  </span>
                </div>

                {/* Barra Elegante e Organizada numa só linha (responsiva em mobile) */}
                <div className="checkout-bank-strip">
                  <div className="checkout-bank-cell">
                    <span className="checkout-bank-label">Express / PayPay</span>
                    <div className="checkout-bank-val-row">
                      <span className="checkout-bank-value accent">931396515</span>
                      <button
                        type="button"
                        onClick={() => handleCopy('931396515', 'mcx')}
                        className="checkout-copy-mini"
                        title="Copiar número Express/PayPay"
                      >
                        {copiedKey === 'mcx' ? <Check size={12} color="#10B981" /> : <Copy size={12} />}
                        <span>{copiedKey === 'mcx' ? 'Copiado' : 'Copiar'}</span>
                      </button>
                    </div>
                  </div>

                  <div className="checkout-bank-cell wide">
                    <span className="checkout-bank-label">Banco BFA (IBAN)</span>
                    <div className="checkout-bank-val-row">
                      <span className="checkout-bank-value mono">AO06.0006.0000.9803.5265.3011.9</span>
                      <button
                        type="button"
                        onClick={() => handleCopy('AO06000600009803526530119', 'bfa')}
                        className="checkout-copy-mini"
                        title="Copiar IBAN BFA"
                      >
                        {copiedKey === 'bfa' ? <Check size={12} color="#10B981" /> : <Copy size={12} />}
                        <span>{copiedKey === 'bfa' ? 'Copiado' : 'Copiar'}</span>
                      </button>
                    </div>
                  </div>

                  <div className="checkout-bank-cell">
                    <span className="checkout-bank-label">Titular da Conta</span>
                    <div className="checkout-bank-val-row">
                      <span className="checkout-bank-value holder">SAMUEL JOÃO AGOSTINHO KASSAMANO</span>
                      <button
                        type="button"
                        onClick={() => handleCopy('SAMUEL JOÃO AGOSTINHO KASSAMANO', 'titular')}
                        className="checkout-copy-mini"
                        title="Copiar nome do titular"
                      >
                        {copiedKey === 'titular' ? <Check size={12} color="#10B981" /> : <Copy size={12} />}
                        <span>{copiedKey === 'titular' ? 'Copiado' : 'Copiar'}</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* ÁREA EXCLUSIVA DE ENVIO DO COMPROVATIVO (PDF OU FOTO) */}
                <div
                  style={{
                    borderTop: '1px dashed var(--border-light)',
                    paddingTop: '18px',
                    marginTop: '18px'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                    <Upload size={18} color="var(--primary-orange)" />
                    <h4 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 800, color: 'var(--text-main)' }}>
                      Enviar Comprovativo de Pagamento (PDF ou Foto)
                    </h4>
                  </div>

                  {receiptUploaded ? (
                    <div
                      style={{
                        background: '#ECFDF5',
                        border: '1px solid #10B981',
                        borderRadius: '10px',
                        padding: '14px 16px',
                        color: '#065F46',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '12px'
                      }}
                    >
                      <CheckCircle size={22} style={{ flexShrink: 0 }} />
                      <div>
                        <strong>Comprovativo recebido com sucesso!</strong>
                        <div style={{ fontSize: '0.82rem', marginTop: '2px' }}>
                          O seu recibo já está disponível no painel da tesouraria. Assim que for aprovado, receberá confirmação automática por e-mail{formData.whatsappConsent ? ' e WhatsApp' : ''}.
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="checkout-upload-zone">
                      <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: '0 0 12px 0', lineHeight: 1.45 }}>
                        Após efectuar a transferência ou Express, carregue aqui o <strong>recibo em PDF</strong> ou fotografia do comprovativo (máx. 10 MB):
                      </p>

                      <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
                        <label htmlFor="receipt-file-input" className="checkout-file-picker-btn">
                          <FileText size={16} />
                          <span>{receiptFile ? 'Trocar Ficheiro' : 'Escolher PDF ou Foto'}</span>
                        </label>
                        <input
                          type="file"
                          id="receipt-file-input"
                          accept="application/pdf,.pdf,image/jpeg,image/png,image/webp,image/*"
                          onChange={e => {
                            const f = e.target.files?.[0];
                            if (f) {
                              setReceiptFile(f);
                              setReceiptError('');
                              handleUploadReceipt(f);
                            }
                          }}
                          style={{ display: 'none' }}
                        />

                        <button
                          type="button"
                          onClick={() => handleUploadReceipt()}
                          disabled={!receiptFile || uploadingReceipt}
                          className="nav-btn nav-btn-orange"
                          style={{
                            padding: '10px 18px',
                            fontWeight: 800,
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            opacity: (!receiptFile || uploadingReceipt) ? 0.6 : 1
                          }}
                        >
                          <Upload size={16} />
                          <span>{uploadingReceipt ? 'A Enviar Recibo...' : 'ENVIAR COMPROVATIVO'}</span>
                        </button>
                      </div>

                      {receiptFile && (
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-main)', marginTop: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <FileText size={14} color="var(--primary-orange)" />
                          <span>Ficheiro: <strong>{receiptFile.name}</strong> ({(receiptFile.size / 1024).toFixed(1)} KB)</span>
                        </div>
                      )}

                      {receiptError && (
                        <div style={{ color: '#DC2626', fontSize: '0.82rem', marginTop: '10px', background: 'rgba(220,38,38,0.08)', padding: '8px 12px', borderRadius: '8px', fontWeight: 600 }}>
                          ⚠️ {receiptError}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Botões Finais de Navegação */}
              <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap' }}>
                <Link
                  to={`/cliente?tracking=${createdOrder.id}`}
                  className="nav-btn nav-btn-orange"
                  style={{ textDecoration: 'none', padding: '12px 24px', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '8px' }}
                >
                  <span>Acompanhar na Área do Cliente</span>
                  <ExternalLink size={16} />
                </Link>

                <Link
                  to="/"
                  className="nav-btn"
                  style={{ textDecoration: 'none', padding: '12px 20px', fontWeight: 700 }}
                >
                  Voltar à Loja
                </Link>
              </div>
            </div>
          ) : (
            /* ============================================================== */
            /* FORMULÁRIO COMPLETO DE CHECKOUT (PASSO A PASSO)                 */
            /* ============================================================== */
            <form onSubmit={handleCreateOrder}>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))',
                  gap: '20px'
                }}
              >
                {/* COLUNA ESQUERDA: DADOS DO CLIENTE & ENTREGA */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', minWidth: 0 }}>
                  <div
                    style={{
                      background: 'var(--bg-card)',
                      borderRadius: '16px',
                      border: '1px solid var(--border-light)',
                      padding: '24px',
                      boxShadow: 'var(--shadow-sm)'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '18px', borderBottom: '1px solid var(--border-light)', paddingBottom: '12px' }}>
                      <MapPin size={20} color="var(--primary-orange)" />
                      <h2 style={{ fontSize: '1.2rem', fontWeight: 800, margin: 0, color: 'var(--text-main)' }}>
                        1. Dados do Cliente & Entrega em Angola
                      </h2>
                    </div>

                    <div style={{ display: 'grid', gap: '14px' }}>
                      {/* Nome Completo */}
                      <div>
                        <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 700, marginBottom: '6px', color: 'var(--text-main)' }}>
                          Nome Completo *
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="Ex: Manuel António Domingos"
                          className="form-input"
                          value={formData.name}
                          onChange={e => setFormData({ ...formData, name: e.target.value })}
                        />
                      </div>

                      {/* Telefone & E-mail */}
                      <div className="checkout-two-col">
                        <div>
                          <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: '6px', color: 'var(--text-main)' }}>
                            Telemóvel / WhatsApp *
                          </label>
                          <input
                            type="tel"
                            required
                            placeholder="+244 923 000 000"
                            className="form-input"
                            value={formData.phone}
                            onChange={e => setFormData({ ...formData, phone: e.target.value })}
                          />
                        </div>

                        <div>
                          <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: '6px', color: 'var(--text-main)' }}>
                            E-mail (Rastreio & Fatura) *
                          </label>
                          <input
                            type="email"
                            required
                            placeholder="seuemail@gmail.com"
                            className="form-input"
                            value={formData.email}
                            onChange={e => setFormData({ ...formData, email: e.target.value })}
                          />
                        </div>
                      </div>

                      {/* Consentimento Automático para Notificações WhatsApp */}
                      <label
                        htmlFor="whatsappConsent"
                        className={`checkout-whatsapp-consent ${formData.whatsappConsent ? 'active' : ''}`}
                      >
                        <input
                          type="checkbox"
                          id="whatsappConsent"
                          checked={formData.whatsappConsent}
                          onChange={e => setFormData({ ...formData, whatsappConsent: e.target.checked })}
                        />
                        <div style={{ flex: 1 }}>
                          <div style={{ fontSize: '0.83rem', fontWeight: 800, color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                            <span>📲 Receber actualizações automáticas pelo WhatsApp</span>
                            <span style={{ fontSize: '0.68rem', fontWeight: 800, padding: '2px 7px', borderRadius: '999px', background: 'rgba(16, 185, 129, 0.14)', color: '#059669' }}>
                              Automático
                            </span>
                          </div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '3px', lineHeight: 1.4 }}>
                            Avisamos automaticamente no WhatsApp ({formData.phone ? formData.phone : 'número indicado acima'}) quando o comprovativo for aprovado, o pedido entrar em preparação, sair para despacho ou for entregue. Pode cancelar a qualquer momento respondendo <strong>PARAR</strong>.
                          </div>
                        </div>
                      </label>

                      {/* Província & Município */}
                      <div className="checkout-two-col">
                        <div>
                          <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 700, marginBottom: '6px', color: 'var(--text-main)' }}>
                            Província *
                          </label>
                          <select
                            className="form-input"
                            value={formData.province}
                            onChange={e => handleProvinceChange(e.target.value)}
                          >
                            {ANGOLA_PROVINCES.map(prov => (
                              <option key={prov.name} value={prov.name}>
                                {prov.name}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 700, marginBottom: '6px', color: 'var(--text-main)' }}>
                            Município *
                          </label>
                          <select
                            className="form-input"
                            value={formData.municipality}
                            onChange={e => setFormData({ ...formData, municipality: e.target.value })}
                          >
                            {selectedProvinceData.municipalities.map(muni => (
                              <option key={muni} value={muni}>
                                {muni}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {/* Endereço Completo */}
                      <div>
                        <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 700, marginBottom: '6px', color: 'var(--text-main)' }}>
                          Endereço Completo de Entrega *
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="Bairro, Rua, Número da Residência / Ponto de Referência"
                          className="form-input"
                          value={formData.address}
                          onChange={e => setFormData({ ...formData, address: e.target.value })}
                        />
                      </div>

                      {/* Notas Adicionais */}
                      <div>
                        <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 700, marginBottom: '6px', color: 'var(--text-muted)' }}>
                          Observações para a Entrega (Opcional)
                        </label>
                        <textarea
                          rows={2}
                          placeholder="Ex: Entregar após as 14h00 / Prédio ao lado da farmácia"
                          className="form-input"
                          style={{ resize: 'vertical' }}
                          value={formData.notes}
                          onChange={e => setFormData({ ...formData, notes: e.target.value })}
                        />
                      </div>
                    </div>
                  </div>

                  {/* 2. SELEÇÃO DO MÉTODO DE PAGAMENTO — Profissional e Limpo (Comprovativo apenas na fase final) */}
                  <div
                    style={{
                      background: 'var(--bg-card)',
                      borderRadius: '16px',
                      border: '1px solid var(--border-light)',
                      padding: '22px',
                      boxShadow: 'var(--shadow-sm)'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', marginBottom: '16px', borderBottom: '1px solid var(--border-light)', paddingBottom: '12px', flexWrap: 'wrap' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <CreditCard size={20} color="var(--primary-orange)" />
                        <h2 style={{ fontSize: '1.15rem', fontWeight: 800, margin: 0, color: 'var(--text-main)' }}>
                          2. Método de Pagamento
                        </h2>
                      </div>
                      <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                        Selecione como prefere pagar
                      </span>
                    </div>

                    <div className="checkout-payment-grid">
                      {/* Opção 1: Transferência Bancária BFA */}
                      <label
                        className={`checkout-payment-card ${paymentMethod === 'Transferência Bancária' ? 'selected' : ''}`}
                      >
                        <div className="checkout-payment-card-top">
                          <input
                            type="radio"
                            name="paymentMethod"
                            value="Transferência Bancária"
                            checked={paymentMethod === 'Transferência Bancária'}
                            onChange={() => setPaymentMethod('Transferência Bancária')}
                          />
                          <Building size={18} color="var(--primary-orange)" />
                          <span className="checkout-payment-title">Transferência Bancária (BFA)</span>
                        </div>
                        <p className="checkout-payment-desc">
                          Transferência por IBAN oficial Banco BFA com validação prioritária pela tesouraria.
                        </p>
                      </label>

                      {/* Opção 2: Multicaixa Express / PayPay */}
                      <label
                        className={`checkout-payment-card ${paymentMethod === 'Multicaixa Express' ? 'selected' : ''}`}
                      >
                        <div className="checkout-payment-card-top">
                          <input
                            type="radio"
                            name="paymentMethod"
                            value="Multicaixa Express"
                            checked={paymentMethod === 'Multicaixa Express'}
                            onChange={() => setPaymentMethod('Multicaixa Express')}
                          />
                          <CreditCard size={18} color="#1E5C9E" />
                          <span className="checkout-payment-title">Multicaixa Express / PayPay</span>
                        </div>
                        <p className="checkout-payment-desc">
                          Pagamento imediato pela app Multicaixa Express ou PayPay (número oficial 931396515).
                        </p>
                      </label>
                    </div>

                    <div className="checkout-payment-next-note">
                      <ShieldCheck size={16} color="#10B981" style={{ flexShrink: 0 }} />
                      <span>
                        Ao clicar em <strong>Confirmar e Gerar Encomenda</strong>, serão apresentadas as <strong>coordenadas bancárias oficiais</strong> e a área para <strong>enviar o seu comprovativo em PDF ou foto</strong>.
                      </span>
                    </div>
                  </div>
                </div>

                {/* COLUNA DIREITA: RESUMO DA ENCOMENDA & FINALIZAÇÃO */}
                <div>
                  <div
                    style={{
                      background: 'var(--bg-card)',
                      borderRadius: '16px',
                      border: '1px solid var(--border-light)',
                      padding: '24px',
                      boxShadow: 'var(--shadow-sm)',
                      position: 'sticky',
                      top: '24px'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '18px', borderBottom: '1px solid var(--border-light)', paddingBottom: '12px' }}>
                      <ShoppingBag size={20} color="var(--primary-orange)" />
                      <h2 style={{ fontSize: '1.2rem', fontWeight: 800, margin: 0, color: 'var(--text-main)' }}>
                        Resumo da Encomenda ({itemsToCheckout.length} {itemsToCheckout.length === 1 ? 'artigo' : 'artigos'})
                      </h2>
                    </div>

                    {/* Lista de Artigos */}
                    <div style={{ display: 'grid', gap: '14px', marginBottom: '18px', maxHeight: '280px', overflowY: 'auto' }}>
                      {itemsToCheckout.map(item => {
                        const effectivePrice = getEffectivePrice(item);
                        const qty = Number(item.quantity) || 1;
                        return (
                          <div
                            key={item.id}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '12px',
                              paddingBottom: '12px',
                              borderBottom: '1px solid var(--border-light)'
                            }}
                          >
                            <img
                              src={item.image_url || item.image || '/logo.jpg'}
                              alt={item.name}
                              style={{
                                width: '52px',
                                height: '52px',
                                borderRadius: '10px',
                                objectFit: 'cover',
                                background: '#FFFFFF',
                                border: '1px solid var(--border-light)',
                                flexShrink: 0
                              }}
                              onError={(e) => { e.currentTarget.src = '/product_boompop.jpg'; }}
                            />
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--text-main)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                {item.name}
                              </div>
                              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                                {item.description || item.category || 'Selado na caixa'}
                              </div>
                              <div style={{ fontSize: '0.82rem', marginTop: '2px', color: 'var(--text-muted)' }}>
                                {qty}x {Number(effectivePrice).toLocaleString('pt-AO')} Kz
                              </div>
                            </div>
                            <div style={{ fontWeight: 800, fontSize: '0.92rem', color: 'var(--text-main)' }}>
                              {(effectivePrice * qty).toLocaleString('pt-AO')} Kz
                            </div>
                          </div>
                        );
                      })}

                      {/* Brinde Grátis Desbloqueado no Checkout */}
                      {checkoutFreeGiftUnlocked && selectedFreeGift && (
                        <div className="checkout-free-gift-row">
                          <img
                            src={selectedFreeGift.image_url || selectedFreeGift.image || '/logo.jpg'}
                            alt={selectedFreeGift.name}
                            onError={(e) => { e.currentTarget.src = '/logo.jpg'; }}
                          />
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div className="checkout-gift-pill">🎁 BRINDE GRÁTIS DE NATAL (3+1)</div>
                            <div style={{ fontWeight: 800, fontSize: '0.84rem', color: 'var(--text-main)' }}>
                              {selectedFreeGift.name}
                            </div>
                            {eligibleFreeGifts.length > 1 && (
                              <select
                                value={selectedFreeGift.id}
                                onChange={(e) => setSelectedFreeGiftId(e.target.value)}
                                className="cart-cg-gift-select"
                                style={{ marginTop: '4px' }}
                              >
                                {eligibleFreeGifts.map(g => (
                                  <option key={g.id} value={g.id}>
                                    Trocar brinde: {g.name.slice(0, 34)}
                                  </option>
                                ))}
                              </select>
                            )}
                          </div>
                          <div style={{ fontWeight: 900, fontSize: '0.88rem', color: '#16A34A', whiteSpace: 'nowrap' }}>
                            GRÁTIS
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Campo de Cupão de Natal no Checkout */}
                    <div style={{ marginBottom: '16px', padding: '12px', borderRadius: '12px', background: 'var(--bg-main)', border: '1px solid var(--border-light)' }}>
                      <div style={{ fontSize: '0.78rem', fontWeight: 800, color: 'var(--text-main)', marginBottom: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span>🎄 Cupão de Desconto de Natal</span>
                        {!appliedCouponCode && (
                          <button
                            type="button"
                            onClick={() => setIsPrizeWheelOpen(true)}
                            style={{ color: '#DC2626', fontSize: '0.74rem', fontWeight: 800, cursor: 'pointer', textDecoration: 'underline' }}
                          >
                            🎡 Girar Roda
                          </button>
                        )}
                      </div>

                      <div style={{ display: 'flex', gap: '8px' }}>
                        <input
                          type="text"
                          placeholder="Digite o código (ex: NATAL1)"
                          className="form-input"
                          value={coupon}
                          onChange={(e) => setCoupon(e.target.value.toUpperCase())}
                          style={{ flex: 1, padding: '8px 10px', fontSize: '0.84rem', textTransform: 'uppercase', fontWeight: 700 }}
                        />
                        <button
                          type="button"
                          onClick={handleApplyCoupon}
                          className="nav-btn nav-btn-orange"
                          style={{ padding: '8px 14px', fontSize: '0.82rem' }}
                        >
                          Aplicar
                        </button>
                      </div>

                      {appliedCouponCode && checkoutDiscountAmount > 0 && (
                        <div className="cart-coupon-active-pill" style={{ marginTop: '8px' }}>
                          <span>
                            ✅ <strong>{appliedCouponCode}</strong> aplicado (-{Math.round(appliedDiscount * 100)}% / -{checkoutDiscountAmount.toLocaleString('pt-AO')} Kz)
                          </span>
                          <button type="button" onClick={removeCoupon} title="Remover cupão">
                            <X size={14} />
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Detalhamento de Valores */}
                    <div style={{ display: 'grid', gap: '8px', fontSize: '0.88rem', color: 'var(--text-muted)', borderBottom: '1px solid var(--border-light)', paddingBottom: '14px', marginBottom: '14px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span>Subtotal dos Produtos:</span>
                        <strong style={{ color: 'var(--text-main)', fontSize: '0.92rem' }}>
                          {Number(rawItemsSubtotal).toLocaleString('pt-AO')} Kz
                        </strong>
                      </div>

                      {checkoutDiscountAmount > 0 && (
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#16A34A' }}>
                          <span>🎄 Desconto Cupão ({appliedCouponCode}):</span>
                          <strong>-{Number(checkoutDiscountAmount).toLocaleString('pt-AO')} Kz</strong>
                        </div>
                      )}

                      {checkoutFreeGiftUnlocked && selectedFreeGift && (
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#16A34A' }}>
                          <span>🎁 Presente Grátis (Campanha 3+1):</span>
                          <strong>0 Kz (GRÁTIS)</strong>
                        </div>
                      )}

                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span>Taxa de Transporte ({formData.province}):</span>
                        <strong style={{ color: 'var(--text-main)', fontSize: '0.92rem' }}>
                          {deliveryFee.toLocaleString('pt-AO')} Kz
                        </strong>
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.82rem', color: '#10B981' }}>
                        <span>Previsão de Entrega (3 Dias Úteis):</span>
                        <strong>{deliveryEstimate.formattedDate}</strong>
                      </div>
                    </div>

                    {/* Total Geral */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                      <span style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--text-main)' }}>TOTAL A PAGAR:</span>
                      <span style={{ fontSize: '1.45rem', fontWeight: 900, color: 'var(--primary-orange)' }}>
                        {Number(grandTotal).toLocaleString('pt-AO')} Kz
                      </span>
                    </div>

                    {/* Botão de Finalização */}
                    <button
                      type="submit"
                      disabled={isSubmitting || itemsToCheckout.length === 0}
                      className="nav-btn nav-btn-orange"
                      style={{
                        width: '100%',
                        padding: '14px 20px',
                        fontSize: '1rem',
                        fontWeight: 900,
                        justifyContent: 'center',
                        borderRadius: '12px',
                        boxShadow: '0 8px 20px rgba(255, 101, 0, 0.35)',
                        opacity: isSubmitting ? 0.7 : 1
                      }}
                    >
                      <CheckCircle size={20} />
                      <span>{isSubmitting ? 'A Registar Encomenda...' : 'CONFIRMAR E GERAR ENCOMENDA'}</span>
                    </button>

                    <div style={{ textAlign: 'center', marginTop: '12px' }}>
                      <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                        🔒 Dados protegidos. O pagamento só é confirmado após validação de comprovativo.
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </form>
          )}

        </div>
      </div>
    </Layout>
  );
}
