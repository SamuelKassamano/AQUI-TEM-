import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Gift, Plus, CheckCircle, Sparkles, ShoppingBag, ArrowRight } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useLanguage } from '../context/LanguageContext';
import { getTranslatedProduct } from '../utils/productTranslations';
import { createSlug } from '../utils/slug';

// Produtos selecionados para a vitrine "Especial de Natal — Compre 3+ Leve 1 Grátis"
const CURATED_CAMPAIGN_PATTERNS = [
  'spacebuds neo',
  'toast 10',
  'smartclipper',
  'watch 4 plus',
  'soundflow',
  'openair',
  'aromaglow',
  'smartkettle'
];

export default function ChristmasGiftCampaign({ compact = false }) {
  const { lang } = useLanguage();
  const {
    activeProducts,
    addToCart,
    getEffectivePrice,
    formatPriceKz,
    cartTotalQuantity,
    isFreeGiftUnlocked,
    remainingForFreeGift,
    eligibleFreeGifts,
    selectedFreeGift,
    setSelectedFreeGiftId,
    freeGiftMinQty,
    setIsCartOpen,
    setIsPrizeWheelOpen
  } = useStore();

  // Selecionar 8 produtos reais em estoque com boa variedade (estilo vitrine Oraimo)
  const campaignProducts = useMemo(() => {
    const inStock = activeProducts.filter(p => Number(p.stock) > 0);
    const picked = [];

    for (const pattern of CURATED_CAMPAIGN_PATTERNS) {
      const match = inStock.find(
        p =>
          (p.name || '').toLowerCase().includes(pattern) &&
          !picked.some(item => String(item.id) === String(p.id))
      );
      if (match) picked.push(match);
    }

    // Completar até 8 produtos se algum estiver esgotado/desactivado no admin
    if (picked.length < 8) {
      for (const p of inStock) {
        if (!picked.some(item => String(item.id) === String(p.id))) {
          picked.push(p);
        }
        if (picked.length >= 8) break;
      }
    }

    return picked.slice(0, compact ? 4 : 8).map(p => getTranslatedProduct(p, lang));
  }, [activeProducts, compact, lang]);

  const progressPercent = Math.min(100, Math.round((cartTotalQuantity / freeGiftMinQty) * 100));

  if (campaignProducts.length === 0) return null;

  return (
    <section className="christmas-gift-campaign-section" id="campanha-natal">
      <div className="christmas-gift-campaign-card">
        {/* Partículas decorativas */}
        <span className="cg-sparkle s1" aria-hidden="true">✦</span>
        <span className="cg-sparkle s2" aria-hidden="true">❄</span>
        <span className="cg-sparkle s3" aria-hidden="true">★</span>
        <span className="cg-sparkle s4" aria-hidden="true">✦</span>

        {/* Selo Canto Superior Direito estilo flyer promocional */}
        <div className="cg-corner-seal" aria-hidden="true">
          <span>NATAL</span>
          <strong>2026</strong>
          <small>AQUI TEM</small>
        </div>

        {/* Cabeçalho da Campanha */}
        <div className="cg-header">
          <div className="cg-date-pill">
            🎄 ESPECIAL DE NATAL AQUI TEM • ESTOQUE LIMITADO
          </div>

          <h2 className="cg-main-title">
            Compre <span>3+ Produtos</span> e Ganhe{' '}
            <span className="cg-gold-highlight">1 Presente Grátis!</span>
          </h2>

          <p className="cg-subtitle">
            Nenhum código necessário. Auto-aplicado no carrinho e no checkout assim que atingir <strong>{freeGiftMinQty} ou mais produtos</strong>!
          </p>
        </div>

        {/* Barra de Progresso ao Vivo para Desbloquear o Brinde */}
        <div className={`cg-progress-box ${isFreeGiftUnlocked ? 'unlocked' : ''}`}>
          <div className="cg-progress-top">
            <div className="cg-progress-status">
              {isFreeGiftUnlocked ? (
                <>
                  <CheckCircle size={18} color="#4ADE80" />
                  <span>
                    🎉 <strong>PARABÉNS!</strong> Presente Grátis desbloqueado ({cartTotalQuantity} produtos no carrinho)!
                  </span>
                </>
              ) : (
                <>
                  <Gift size={18} color="#FDE047" />
                  <span>
                    Adicione mais <strong>{remainingForFreeGift} {remainingForFreeGift === 1 ? 'produto' : 'produtos'}</strong> ao carrinho para ganhar <strong>1 Presente Grátis</strong>!
                  </span>
                </>
              )}
            </div>

            <div className="cg-progress-count">
              {Math.min(cartTotalQuantity, freeGiftMinQty)} / {freeGiftMinQty}
            </div>
          </div>

          <div className="cg-progress-track">
            <div
              className="cg-progress-fill"
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          {isFreeGiftUnlocked && selectedFreeGift && (
            <div className="cg-unlocked-preview">
              <span>🎁 Brinde incluído no seu carrinho: <strong>{selectedFreeGift.name}</strong> (0 Kz)</span>
              <button
                type="button"
                className="cg-view-cart-btn"
                onClick={() => setIsCartOpen(true)}
              >
                <ShoppingBag size={14} /> Ver no Carrinho
              </button>
            </div>
          )}
        </div>

        {/* Grade de Produtos Selecionados com Caixa de Presente Grátis (estilo Oraimo) */}
        <div className="cg-products-grid">
          {campaignProducts.map((product, idx) => {
            const price = getEffectivePrice(product);
            const slug = product.slug || createSlug(product.name);
            const pairedGift = eligibleFreeGifts[idx % Math.max(1, eligibleFreeGifts.length)] || selectedFreeGift;

            return (
              <div key={product.id} className="cg-offer-card">
                <div className="cg-offer-visuals">
                  {/* Produto Principal */}
                  <Link
                    to={`/produto/${slug}`}
                    className="cg-main-prod-img-wrap"
                    title={product.name}
                  >
                    <img
                      src={product.image_url || product.image || '/logo.jpg'}
                      alt={product.name}
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = product.fallbackImage || '/logo.jpg';
                      }}
                    />
                  </Link>

                  {/* Símbolo + */}
                  <span className="cg-plus-badge" aria-hidden="true">+</span>

                  {/* Caixa Dourada de Presente Grátis (estilo imagem de referência) */}
                  <div
                    className="cg-free-gift-box"
                    title={pairedGift ? `Brinde elegível: ${pairedGift.name}` : 'Presente Grátis de Natal'}
                  >
                    <div className="cg-gift-bow" aria-hidden="true">🎀</div>
                    {pairedGift ? (
                      <img
                        src={pairedGift.image_url || pairedGift.image || '/logo.jpg'}
                        alt={pairedGift.name}
                        className="cg-gift-mini-img"
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = '/logo.jpg';
                        }}
                      />
                    ) : (
                      <Gift size={26} color="#D97706" />
                    )}
                    <span className="cg-free-tag">GRÁTIS</span>
                  </div>
                </div>

                <Link to={`/produto/${slug}`} className="cg-offer-name">
                  {product.name}
                </Link>

                <div className="cg-offer-price-row">
                  <span className="cg-offer-price">
                    {formatPriceKz(price, lang)}
                  </span>
                  <span className="cg-offer-rule-chip">3+1 🎁</span>
                </div>

                <button
                  type="button"
                  className="cg-offer-add-btn"
                  onClick={() => addToCart(product)}
                >
                  <Plus size={15} /> Adicionar ao Carrinho
                </button>
              </div>
            );
          })}
        </div>

        {/* Selector do Presente Grátis de Natal */}
        {eligibleFreeGifts.length > 0 && (
          <div className="cg-gift-selector-panel">
            <div className="cg-gift-selector-header">
              <div>
                <div className="cg-gift-selector-title">
                  🎁 Escolha o seu Presente Grátis (Válido para compras de 3+ produtos)
                </div>
                <div className="cg-gift-selector-sub">
                  Clique no brinde que prefere receber gratuitamente junto com a sua encomenda de Natal:
                </div>
              </div>
            </div>

            <div className="cg-gift-options-grid">
              {eligibleFreeGifts.map((gift) => {
                const isSelected = selectedFreeGift && String(selectedFreeGift.id) === String(gift.id);
                return (
                  <button
                    key={gift.id}
                    type="button"
                    className={`cg-gift-option-card ${isSelected ? 'selected' : ''}`}
                    onClick={() => setSelectedFreeGiftId(gift.id)}
                  >
                    <img
                      src={gift.image_url || gift.image || '/logo.jpg'}
                      alt={gift.name}
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = '/logo.jpg';
                      }}
                    />
                    <div className="cg-gift-option-info">
                      <span className="cg-gift-option-name">{gift.name}</span>
                      <span className="cg-gift-option-price">
                        <s>{formatPriceKz(getEffectivePrice(gift), lang)}</s> <strong>GRÁTIS</strong>
                      </span>
                    </div>
                    {isSelected && <span className="cg-gift-selected-check">✓</span>}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Rodapé da Campanha com CTA da Roda da Sorte */}
        <div className="cg-footer-row">
          <span className="cg-footer-note">
            * Estoque limitado de brindes natalícios, disponível por ordem de chegada.
          </span>

          <div className="cg-footer-actions">
            <button
              type="button"
              className="cg-wheel-trigger-btn"
              onClick={() => setIsPrizeWheelOpen(true)}
            >
              <Sparkles size={15} /> 🎡 Girar Roda de Natal (Ganhe Cupão)
            </button>
            <a href="#catalogo" className="cg-catalog-btn">
              Ver Todos os Produtos <ArrowRight size={15} />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
