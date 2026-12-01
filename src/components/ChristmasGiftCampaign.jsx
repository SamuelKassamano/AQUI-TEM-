import React, { useMemo, useState, useRef, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Gift, Plus, CheckCircle, Sparkles, ShoppingBag, ArrowRight, ChevronDown, ChevronUp } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useLanguage } from '../context/LanguageContext';
import { getTranslatedProduct } from '../utils/productTranslations';
import { createSlug } from '../utils/slug';

// Produtos selecionados para a fileira automática e deslizável "Especial de Natal — Compre 3+ Leve 1 Grátis"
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

export default function ChristmasGiftCampaign() {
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

  const [showAllGifts, setShowAllGifts] = useState(false);

  // Refs para o carrossel contínuo interativo (roda sozinho, mas o cliente pode parar, clicar e deslizar/recuar)
  const viewportRef = useRef(null);
  const isPausedRef = useRef(false);
  const isDraggingRef = useRef(false);
  const dragStartXRef = useRef(0);
  const dragScrollLeftRef = useRef(0);
  const dragMovedRef = useRef(false);
  const resumeTimerRef = useRef(null);
  const scrollPosRef = useRef(0);

  // Selecionar 8 produtos reais em estoque para rodar na fileira automática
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

    if (picked.length < 8) {
      for (const p of inStock) {
        if (!picked.some(item => String(item.id) === String(p.id))) {
          picked.push(p);
        }
        if (picked.length >= 8) break;
      }
    }

    return picked.slice(0, 8).map(p => getTranslatedProduct(p, lang));
  }, [activeProducts, lang]);

  // Mostrar apenas 3 brindes inicialmente (os restantes ficam guardados em "Ver mais")
  const visibleGifts = useMemo(() => {
    if (showAllGifts) return eligibleFreeGifts;
    return eligibleFreeGifts.slice(0, 3);
  }, [eligibleFreeGifts, showAllGifts]);

  const hiddenGiftsCount = Math.max(0, eligibleFreeGifts.length - 3);
  const progressPercent = Math.min(100, Math.round((cartTotalQuantity / freeGiftMinQty) * 100));

  // Pausar suavemente quando o cliente interage e retomar automaticamente após parar de mexer
  const pauseAutoScroll = useCallback(() => {
    isPausedRef.current = true;
    if (resumeTimerRef.current) {
      clearTimeout(resumeTimerRef.current);
      resumeTimerRef.current = null;
    }
  }, []);

  const scheduleResumeAutoScroll = useCallback((delayMs = 1800) => {
    if (resumeTimerRef.current) clearTimeout(resumeTimerRef.current);
    resumeTimerRef.current = setTimeout(() => {
      if (viewportRef.current) {
        scrollPosRef.current = viewportRef.current.scrollLeft;
      }
      isPausedRef.current = false;
    }, delayMs);
  }, []);

  // Auto-scroll contínuo com requestAnimationFrame + loop infinito suave (permite recuar ou avançar livremente!)
  useEffect(() => {
    const el = viewportRef.current;
    if (!el || campaignProducts.length === 0) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    let rafId = null;
    let lastTime = performance.now();
    scrollPosRef.current = el.scrollLeft;

    const step = (now) => {
      const dt = Math.min(now - lastTime, 48);
      lastTime = now;

      if (!isPausedRef.current && !isDraggingRef.current && el.scrollWidth > el.clientWidth) {
        const halfWidth = el.scrollWidth / 2;
        const speedPxPerMs = 0.042; // ~42px/s — suave, legível e contínuo
        scrollPosRef.current += speedPxPerMs * dt;
        if (scrollPosRef.current >= halfWidth) {
          scrollPosRef.current -= halfWidth;
        }
        el.scrollLeft = scrollPosRef.current;
      }

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      if (resumeTimerRef.current) clearTimeout(resumeTimerRef.current);
    };
  }, [campaignProducts.length]);

  // Suporte para arrastar com o rato no desktop (além de deslizar com o dedo no telemóvel)
  const handleMouseDown = (e) => {
    const el = viewportRef.current;
    if (!el) return;
    pauseAutoScroll();
    isDraggingRef.current = true;
    dragMovedRef.current = false;
    dragStartXRef.current = e.pageX - el.offsetLeft;
    dragScrollLeftRef.current = el.scrollLeft;
  };

  const handleMouseMove = (e) => {
    if (!isDraggingRef.current || !viewportRef.current) return;
    const x = e.pageX - viewportRef.current.offsetLeft;
    const walk = (x - dragStartXRef.current) * 1.25;
    if (Math.abs(walk) > 6) {
      dragMovedRef.current = true;
    }
    viewportRef.current.scrollLeft = dragScrollLeftRef.current - walk;
    scrollPosRef.current = viewportRef.current.scrollLeft;
  };

  const handleMouseUpOrLeave = () => {
    if (isDraggingRef.current) {
      isDraggingRef.current = false;
      setTimeout(() => {
        dragMovedRef.current = false;
      }, 80);
    }
    scheduleResumeAutoScroll(1600);
  };

  const handleScrollSync = () => {
    const el = viewportRef.current;
    if (!el) return;
    const halfWidth = el.scrollWidth / 2;
    if (halfWidth > 0) {
      if (el.scrollLeft >= halfWidth) {
        el.scrollLeft -= halfWidth;
      } else if (el.scrollLeft <= 1 && isPausedRef.current) {
        // Permite recuar infinitamente para produtos que já passaram!
        el.scrollLeft = halfWidth - 2;
      }
    }
    scrollPosRef.current = el.scrollLeft;
  };

  if (campaignProducts.length === 0) return null;

  // Duplicar a lista para loop infinito suave ao deslizar para frente ou para trás
  const scrollingItems = [...campaignProducts, ...campaignProducts];

  return (
    <section className="christmas-gift-campaign-section" id="campanha-natal">
      <div className="christmas-gift-campaign-card">
        {/* Cabeçalho Fino e Ajustado */}
        <div className="cg-header-slim">
          <div className="cg-header-left">
            <span className="cg-date-pill">🎄 ESPECIAL DE NATAL AQUI TEM • ESTOQUE LIMITADO</span>
            <h2 className="cg-main-title">
              Compre <span>3+ Produtos</span> e Leve{' '}
              <span className="cg-gold-highlight">1 Presente Grátis!</span>
            </h2>
            <p className="cg-subtitle">
              Auto-aplicado no carrinho e checkout ao atingir <strong>{freeGiftMinQty}+ produtos</strong>. Deslize para ver ou recuar!
            </p>
          </div>

          <button
            type="button"
            className="cg-wheel-trigger-btn"
            onClick={() => setIsPrizeWheelOpen(true)}
          >
            <Sparkles size={14} /> 🎡 Girar Roda de Natal
          </button>
        </div>

        {/* Barra de Progresso Compacta */}
        <div className={`cg-progress-box ${isFreeGiftUnlocked ? 'unlocked' : ''}`}>
          <div className="cg-progress-top">
            <div className="cg-progress-status">
              {isFreeGiftUnlocked ? (
                <>
                  <CheckCircle size={15} color="#4ADE80" style={{ flexShrink: 0 }} />
                  <span>
                    🎉 <strong>Presente Grátis desbloqueado!</strong> ({cartTotalQuantity} artigos)
                  </span>
                </>
              ) : (
                <>
                  <Gift size={15} color="#FDE047" style={{ flexShrink: 0 }} />
                  <span>
                    Faltam <strong>{remainingForFreeGift} {remainingForFreeGift === 1 ? 'produto' : 'produtos'}</strong> para ganhar <strong>1 Presente Grátis</strong>!
                  </span>
                </>
              )}
            </div>
            <div className="cg-progress-count">
              {Math.min(cartTotalQuantity, freeGiftMinQty)}/{freeGiftMinQty}
            </div>
          </div>

          <div className="cg-progress-track">
            <div className="cg-progress-fill" style={{ width: `${progressPercent}%` }} />
          </div>

          {isFreeGiftUnlocked && selectedFreeGift && (
            <div className="cg-unlocked-preview">
              <span className="cg-unlocked-text">🎁 Brinde activo: <strong>{selectedFreeGift.name}</strong> (0 Kz)</span>
              <button
                type="button"
                className="cg-view-cart-btn"
                onClick={() => setIsCartOpen(true)}
              >
                <ShoppingBag size={12} /> Ver Carrinho
              </button>
            </div>
          )}
        </div>

        {/* Fileira Interativa: Roda Sozinha, Pausa ao Tocar/Passar e Permite Deslizar/Recuar Livremente */}
        <div
          ref={viewportRef}
          className="cg-marquee-viewport cg-interactive-scroll"
          aria-label="Produtos em destaque de Natal — deslize para ver ou recuar"
          onMouseEnter={pauseAutoScroll}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUpOrLeave}
          onMouseLeave={handleMouseUpOrLeave}
          onTouchStart={pauseAutoScroll}
          onTouchEnd={() => scheduleResumeAutoScroll(2200)}
          onWheel={() => {
            pauseAutoScroll();
            scheduleResumeAutoScroll(2000);
          }}
          onScroll={handleScrollSync}
        >
          <div className="cg-marquee-track cg-interactive-track">
            {scrollingItems.map((product, idx) => {
              const price = getEffectivePrice(product);
              const slug = product.slug || createSlug(product.name);
              const pairedGift =
                eligibleFreeGifts[idx % Math.max(1, eligibleFreeGifts.length)] || selectedFreeGift;

              return (
                <div key={`${product.id}-${idx}`} className="cg-offer-card cg-marquee-card">
                  <div className="cg-offer-visuals">
                    <Link
                      to={`/produto/${slug}`}
                      className="cg-main-prod-img-wrap"
                      title={product.name}
                      draggable={false}
                      onClick={(e) => {
                        if (dragMovedRef.current) e.preventDefault();
                      }}
                    >
                      <img
                        src={product.image_url || product.image || '/logo.jpg'}
                        alt={product.name}
                        loading="lazy"
                        draggable={false}
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = product.fallbackImage || '/logo.jpg';
                        }}
                      />
                    </Link>

                    <span className="cg-plus-badge" aria-hidden="true">+</span>

                    <div
                      className="cg-free-gift-box"
                      title={pairedGift ? `Brinde: ${pairedGift.name}` : 'Presente Grátis'}
                    >
                      <div className="cg-gift-bow" aria-hidden="true">🎀</div>
                      {pairedGift ? (
                        <img
                          src={pairedGift.image_url || pairedGift.image || '/logo.jpg'}
                          alt={pairedGift.name}
                          className="cg-gift-mini-img"
                          loading="lazy"
                          draggable={false}
                          onError={(e) => {
                            e.currentTarget.onerror = null;
                            e.currentTarget.src = '/logo.jpg';
                          }}
                        />
                      ) : (
                        <Gift size={20} color="#D97706" />
                      )}
                      <span className="cg-free-tag">GRÁTIS</span>
                    </div>
                  </div>

                  <Link
                    to={`/produto/${slug}`}
                    className="cg-offer-name"
                    draggable={false}
                    onClick={(e) => {
                      if (dragMovedRef.current) e.preventDefault();
                    }}
                  >
                    {product.name}
                  </Link>

                  <div className="cg-offer-price-row">
                    <span className="cg-offer-price">{formatPriceKz(price, lang)}</span>
                    <span className="cg-offer-rule-chip">3+1 🎁</span>
                  </div>

                  <button
                    type="button"
                    className="cg-offer-add-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      addToCart(product);
                    }}
                  >
                    <Plus size={13} /> Adicionar
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Selector Compacto de Brindes (3 visíveis + Ver mais produtos) */}
        {eligibleFreeGifts.length > 0 && (
          <div className="cg-gift-selector-panel">
            <div className="cg-gift-selector-top">
              <div className="cg-gift-selector-title">
                🎁 Escolha o seu Presente Grátis <small>(compras 3+)</small>
              </div>
              {hiddenGiftsCount > 0 && (
                <button
                  type="button"
                  className="cg-gift-toggle-btn"
                  onClick={() => setShowAllGifts(prev => !prev)}
                >
                  {showAllGifts ? (
                    <>Ver menos <ChevronUp size={13} /></>
                  ) : (
                    <>Ver mais produtos (+{hiddenGiftsCount}) <ChevronDown size={13} /></>
                  )}
                </button>
              )}
            </div>

            <div className="cg-gift-options-grid">
              {visibleGifts.map((gift) => {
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

        {/* Rodapé Fino */}
        <div className="cg-footer-row">
          <span className="cg-footer-note">
            * Estoque limitado • Toque e deslize para parar ou recuar nos produtos.
          </span>
          <a href="#catalogo" className="cg-catalog-btn">
            Ver Catálogo Completo <ArrowRight size={13} />
          </a>
        </div>
      </div>
    </section>
  );
}
