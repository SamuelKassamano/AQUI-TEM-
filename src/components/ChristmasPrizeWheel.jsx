import React, { useState, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { X, Gift, Copy, Check, Sparkles, ShoppingBag } from 'lucide-react';
import { useStore } from '../context/StoreContext';

// 8 fatias da Roda de Premiação de Natal (cada fatia = 45°)
// Índice 0 é SEMPRE o cupão de menor desconto (5% OFF — NATAL5)
const WHEEL_SEGMENTS = [
  {
    id: 'natal5',
    label: '5% OFF',
    sub: 'CUPÃO NATAL5',
    color: '#DC2626',
    textColor: '#FFFFFF',
    isTarget: true
  },
  {
    id: 'free-product',
    label: 'PRODUTO',
    sub: 'GRÁTIS 🎁',
    color: '#F59E0B',
    textColor: '#1E1B18'
  },
  {
    id: 'natal10',
    label: '10% OFF',
    sub: 'CUPÃO NATAL',
    color: '#15803D',
    textColor: '#FFFFFF'
  },
  {
    id: 'free-shipping',
    label: 'ENTREGA',
    sub: 'GRÁTIS 🚚',
    color: '#991B1B',
    textColor: '#FEF08A'
  },
  {
    id: 'natal15',
    label: '15% OFF',
    sub: 'CUPÃO NATAL',
    color: '#FF6500',
    textColor: '#FFFFFF'
  },
  {
    id: 'special-offer',
    label: 'OFERTA',
    sub: 'ESPECIAL ⚡',
    color: '#166534',
    textColor: '#FEF08A'
  },
  {
    id: 'natal20',
    label: '20% OFF',
    sub: 'SUPER CUPÃO',
    color: '#D97706',
    textColor: '#FFFFFF'
  },
  {
    id: 'gift-box',
    label: 'BRINDE',
    sub: 'DE NATAL 🎄',
    color: '#B91C1C',
    textColor: '#FFFFFF'
  }
];

const WINNING_COUPON_CODE = 'NATAL5';
const SEGMENT_ANGLE = 360 / WHEEL_SEGMENTS.length; // 45°

function polarToCartesian(cx, cy, r, angleDeg) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad)
  };
}

function createSlicePath(cx, cy, r, startAngle, endAngle) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return [
    `M ${cx} ${cy}`,
    `L ${start.x} ${start.y}`,
    `A ${r} ${r} 0 ${largeArc} 0 ${end.x} ${end.y}`,
    'Z'
  ].join(' ');
}

export default function ChristmasPrizeWheel() {
  const location = useLocation();
  const {
    isPrizeWheelOpen,
    setIsPrizeWheelOpen,
    applyCouponCode,
    appliedCouponCode,
    setIsCartOpen,
    cart,
    showToast
  } = useStore();

  const [rotation, setRotation] = useState(0);
  const [isSpinning, setIsSpinning] = useState(false);
  const [hasWon, setHasWon] = useState(() => {
    try {
      return localStorage.getItem('aquitem_natal_wheel_won_v1') === 'true';
    } catch {
      return false;
    }
  });
  const [copied, setCopied] = useState(false);
  const spinTimeoutRef = useRef(null);

  // Não mostrar no painel administrativo / CRM
  if (
    location.pathname.startsWith('/admin') ||
    location.pathname.startsWith('/crm')
  ) {
    return null;
  }

  const handleSpin = () => {
    if (isSpinning) return;

    setIsSpinning(true);
    setHasWon(false);

    // Fatia 0 ("5% OFF — NATAL5") ocupa 0°..45° a partir do topo (centro em 22.5°).
    // Para o ponteiro fixo no topo (0°) parar SEMPRE dentro da fatia 0,
    // precisamos que (rotation % 360) termine em 360 - (22.5 + jitter) = 337.5 - jitter.
    const jitter = (Math.random() - 0.5) * 18; // variação natural dentro de ±9° do centro da fatia 0
    const desiredMod = (360 - (SEGMENT_ANGLE / 2 + jitter) + 360) % 360;
    const currentMod = ((rotation % 360) + 360) % 360;
    const deltaToTarget = (desiredMod - currentMod + 360) % 360;
    const extraFullTurns = 6 * 360; // 6 voltas completas para suspense natalício

    const nextRotation = rotation + extraFullTurns + deltaToTarget;
    setRotation(nextRotation);

    if (spinTimeoutRef.current) clearTimeout(spinTimeoutRef.current);
    spinTimeoutRef.current = setTimeout(() => {
      setIsSpinning(false);
      setHasWon(true);
      try {
        localStorage.setItem('aquitem_natal_wheel_won_v1', 'true');
      } catch {
        // ignore
      }
      // Aplica automaticamente o cupão NATAL5 para o cliente já poder usar na compra!
      applyCouponCode(WINNING_COUPON_CODE, { silent: true });
      showToast('🎉 Parabéns! Ganhou 5% OFF com o cupão NATAL5 (já pronto a usar)!');
    }, 5200);
  };

  const handleCopyCoupon = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(WINNING_COUPON_CODE);
      setCopied(true);
      showToast(`Cupão ${WINNING_COUPON_CODE} copiado! Use no carrinho ou checkout.`);
      setTimeout(() => setCopied(false), 2600);
    }
  };

  const handleApplyAndShop = () => {
    applyCouponCode(WINNING_COUPON_CODE);
    setIsPrizeWheelOpen(false);
    if (cart.length > 0) {
      setIsCartOpen(true);
    } else {
      const catEl = document.getElementById('catalogo');
      if (catEl) {
        catEl.scrollIntoView({ behavior: 'smooth' });
      }
    }
  };

  return (
    <>
      {/* Botão Flutuante da Roda de Natal (Canto Inferior Esquerdo) */}
      <button
        type="button"
        className="christmas-wheel-fab"
        onClick={() => setIsPrizeWheelOpen(true)}
        aria-label="Abrir Roda da Sorte de Natal"
        title="Gire a Roda de Natal e ganhe prémios!"
      >
        <span className="christmas-wheel-fab-icon" aria-hidden="true">🎡</span>
        <span className="christmas-wheel-fab-text">
          <strong>Roda de Natal</strong>
          <small>{appliedCouponCode === WINNING_COUPON_CODE ? 'NATAL5 Activo ✓' : 'Gire & Ganhe!'}</small>
        </span>
        <span className="christmas-wheel-fab-badge">🎁</span>
      </button>

      {/* Modal da Roda de Premiação de Natal */}
      {isPrizeWheelOpen && (
        <div
          className="modal-overlay christmas-wheel-overlay"
          onClick={() => !isSpinning && setIsPrizeWheelOpen(false)}
          style={{ zIndex: 2100 }}
        >
          <div
            className="christmas-wheel-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="christmas-wheel-close"
              onClick={() => !isSpinning && setIsPrizeWheelOpen(false)}
              aria-label="Fechar Roda de Natal"
              disabled={isSpinning}
            >
              <X size={20} />
            </button>

            <div className="christmas-wheel-header">
              <span className="christmas-wheel-pill">
                <Sparkles size={13} /> CAMPANHA ESPECIAL DE NATAL AQUI TEM
              </span>
              <h2 className="christmas-wheel-title">
                🎄 Roda da Sorte de Natal 🎁
              </h2>
              <p className="christmas-wheel-sub">
                Gire a roda e ganhe cupões de desconto utilizáveis imediatamente nas suas compras de Natal!
              </p>
            </div>

            {/* Roda SVG + Ponteiro */}
            <div className="christmas-wheel-stage">
              {/* Ponteiro Fixo no Topo */}
              <div className="christmas-wheel-pointer" aria-hidden="true">
                ▼
              </div>

              {/* Aro Dourado com Luzinhas */}
              <div className="christmas-wheel-rim">
                {Array.from({ length: 16 }).map((_, idx) => {
                  const angle = (idx * 360) / 16;
                  return (
                    <span
                      key={idx}
                      className="christmas-wheel-rim-dot"
                      style={{
                        transform: `rotate(${angle}deg) translateY(calc(-1 * var(--rim-radius, 146px)))`,
                        animationDelay: `${(idx % 2) * 0.4}s`
                      }}
                    />
                  );
                })}

                <div
                  className="christmas-wheel-spinner"
                  style={{
                    transform: `rotate(${rotation}deg)`,
                    transition: isSpinning
                      ? 'transform 5.2s cubic-bezier(0.12, 0.85, 0.18, 1)'
                      : 'none'
                  }}
                >
                  <svg viewBox="0 0 300 300" className="christmas-wheel-svg">
                    {WHEEL_SEGMENTS.map((seg, idx) => {
                      const startAngle = idx * SEGMENT_ANGLE;
                      const endAngle = startAngle + SEGMENT_ANGLE;
                      const midAngle = startAngle + SEGMENT_ANGLE / 2;
                      const pathD = createSlicePath(150, 150, 146, startAngle, endAngle);
                      const textPos = polarToCartesian(150, 150, 96, midAngle);

                      return (
                        <g key={seg.id}>
                          <path
                            d={pathD}
                            fill={seg.color}
                            stroke="#FDE047"
                            strokeWidth="2"
                          />
                          <g transform={`translate(${textPos.x}, ${textPos.y}) rotate(${midAngle})`}>
                            <text
                              x="0"
                              y="-4"
                              fill={seg.textColor}
                              fontSize="12.5"
                              fontWeight="900"
                              textAnchor="middle"
                              dominantBaseline="middle"
                              style={{ fontFamily: 'var(--font-heading), sans-serif' }}
                            >
                              {seg.label}
                            </text>
                            <text
                              x="0"
                              y="10"
                              fill={seg.textColor}
                              fontSize="7.4"
                              fontWeight="700"
                              textAnchor="middle"
                              dominantBaseline="middle"
                              opacity="0.92"
                              style={{ fontFamily: 'var(--font-body), sans-serif' }}
                            >
                              {seg.sub}
                            </text>
                          </g>
                        </g>
                      );
                    })}
                    <circle cx="150" cy="150" r="32" fill="#FEF08A" stroke="#B91C1C" strokeWidth="4" />
                  </svg>
                </div>

                {/* Botão Central GIRAR */}
                <button
                  type="button"
                  className={`christmas-wheel-center-btn ${isSpinning ? 'spinning' : ''}`}
                  onClick={handleSpin}
                  disabled={isSpinning}
                >
                  {isSpinning ? '...' : 'GIRAR'}
                </button>
              </div>
            </div>

            {/* Resultado / Acção */}
            {hasWon && !isSpinning ? (
              <div className="christmas-wheel-win-box">
                <div className="christmas-win-celebration">
                  🎉 PARABÉNS! VOCÊ GANHOU <strong>5% DE DESCONTO</strong>! 🎄
                </div>
                <p className="christmas-win-desc">
                  Use o seu cupão exclusivo de Natal em qualquer produto da loja — já foi activado para a sua compra!
                </p>

                <div className="christmas-win-coupon-row">
                  <div className="christmas-win-code">
                    <Gift size={18} color="#DC2626" />
                    <span>{WINNING_COUPON_CODE}</span>
                  </div>
                  <button
                    type="button"
                    className="christmas-win-copy-btn"
                    onClick={handleCopyCoupon}
                  >
                    {copied ? <Check size={15} /> : <Copy size={15} />}
                    {copied ? 'Copiado!' : 'Copiar'}
                  </button>
                </div>

                <div className="christmas-win-actions">
                  <button
                    type="button"
                    className="nav-btn nav-btn-christmas"
                    style={{ flex: 1, justifyContent: 'center', height: '42px', fontWeight: 800 }}
                    onClick={handleApplyAndShop}
                  >
                    <ShoppingBag size={16} />
                    {cart.length > 0 ? 'Usar Cupão no Carrinho' : 'Aplicar e Escolher Produtos'}
                  </button>
                  <button
                    type="button"
                    className="nav-btn"
                    style={{ height: '42px', fontWeight: 700 }}
                    onClick={handleSpin}
                  >
                    🔄 Girar Novamente
                  </button>
                </div>
              </div>
            ) : (
              <div className="christmas-wheel-cta-box">
                <button
                  type="button"
                  className="nav-btn nav-btn-christmas christmas-wheel-spin-btn"
                  onClick={handleSpin}
                  disabled={isSpinning}
                >
                  {isSpinning ? '🎄 A girar a Roda de Natal...' : '🎡 GIRAR A RODA AGORA!'}
                </button>
                <div className="christmas-wheel-hint">
                  ✨ Prémios instantâneos válidos para compras no carrinho e checkout da AQUI TEM Angola.
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
