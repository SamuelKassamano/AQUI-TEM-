import React from 'react';
import { Link } from 'react-router-dom';
import { Star, Heart, Plus, Eye, ExternalLink, MessageCircle } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useStore } from '../context/StoreContext';
import { createSlug } from '../utils/slug';
import { trackProductView } from '../utils/pixelRetargeting';
import { getFreeGiftForProduct } from '../utils/productGift';


export default function ProductCard({ product, onQuickView }) {
  const { lang, t } = useLanguage();
  const {
    addToCart,
    toggleWishlist,
    isInWishlist,
    getEffectivePrice,
    getPreviousPrice,
    formatPriceKz
  } = useStore();

  const effectivePrice = getEffectivePrice(product);
  const previousPrice = getPreviousPrice(product);
  const isOutOfStock = Number(product.stock) <= 0;
  const isFav = isInWishlist(product.id);
  const productSlug = product.slug || createSlug(product.name);
  const freeGift = !isOutOfStock ? getFreeGiftForProduct(product, effectivePrice) : null;

  return (
    <div className="product-card christmas-product-card">
      <span className="christmas-card-snowflake" aria-hidden="true">❄</span>
      {(isOutOfStock || product.badge) && (
        <span
          className="product-badge christmas-product-badge"
          style={isOutOfStock ? { background: '#DC2626', color: '#FFFFFF' } : undefined}
        >
          {isOutOfStock ? (t('outOfStock') || 'Esgotado') : `🎁 ${product.badge}`}
        </span>
      )}

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          toggleWishlist(product.id);
        }}
        title={isFav ? (t('removeFavorite') || 'Remover dos favoritos') : (t('addFavorite') || 'Adicionar aos favoritos')}
        style={{
          position: 'absolute',
          top: '10px',
          right: '10px',
          zIndex: 6,
          width: '32px',
          height: '32px',
          borderRadius: '50%',
          background: 'rgba(255,255,255,0.9)',
          border: '1px solid var(--border-light)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: 'pointer'
        }}
      >
        <Heart size={15} color={isFav ? '#F37021' : '#64748B'} fill={isFav ? '#F37021' : 'none'} />
      </button>

      <Link
        to={`/produto/${productSlug}`}
        className={`product-img-wrapper${product.whiteBg ? ' white-bg' : ''}${product.orangeBg ? ' orange-bg' : ''}${freeGift ? ' has-gift-window' : ''}`}
        onClick={() => trackProductView(product.name, effectivePrice)}
        style={{ textDecoration: 'none' }}
      >
        <img
          key={product.image_url || product.image}
          src={product.image_url || product.image || '/logo.jpg'}
          alt={product.name}
          className={freeGift ? 'product-main-img-with-gift' : undefined}
          onError={(e) => {
            if (product.fallbackImage && e.currentTarget.src !== product.fallbackImage) {
              e.currentTarget.src = product.fallbackImage;
            } else if (product.svgFallbackImage) {
              e.currentTarget.onerror = null;
              e.currentTarget.src = product.svgFallbackImage;
            } else {
              e.currentTarget.onerror = null;
              e.currentTarget.src = '/logo.jpg';
            }
          }}
        />

        {freeGift && (
          <div className="product-gift-mini-window" title={`Brinde Grátis incluído: ${freeGift.name}`}>
            <span className="product-gift-plus-dot" aria-hidden="true">+</span>
            <img
              src={freeGift.image}
              alt={freeGift.name}
              className="product-gift-mini-img"
              onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = '/logo.jpg'; }}
            />
            <span className="product-gift-tag-pill">🎁 BRINDE</span>
          </div>
        )}
      </Link>

      <div className="product-body">
        <span className="product-category">{product.category}</span>
        <Link
          to={`/produto/${productSlug}`}
          onClick={() => trackProductView(product.name, effectivePrice)}
          style={{ textDecoration: 'none', color: 'inherit' }}
        >
          <h3 className="product-name" style={{ cursor: 'pointer' }}>
            {product.name}
          </h3>
        </Link>

        <div className="rating-row">
          <div className="stars">
            <Star size={14} fill="#FFB800" color="#FFB800" />
            <strong style={{ marginLeft: '4px' }}>{product.rating || 4.9}</strong>
          </div>
          <span>({product.reviews_count ?? product.reviewsCount ?? 20} {t('reviews') || 'avaliações'})</span>
        </div>

        <div className="product-price-box">
          {previousPrice && (
            <span className="old-price">{t('before') || 'Antes'}: {formatPriceKz(previousPrice, lang)}</span>
          )}
          <div className="current-price">{t('now') || 'Agora'}: {formatPriceKz(effectivePrice, lang)}</div>
          {effectivePrice > 0 && (
            <div className="pix-price">
              ⚡ {formatPriceKz(effectivePrice * 0.9, lang)} {t('cashDiscount') || 'a pronto pagamento'}
            </div>
          )}
        </div>

        <div className="product-actions">
          {isOutOfStock ? (
            <a
              href={`https://wa.me/244950752933?text=${encodeURIComponent(
                `Olá AQUI TEM! Gostaria de saber sobre a reposição/importação do produto "${product.name}".`
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-add-cart"
              style={{ background: '#25D366', textDecoration: 'none', fontSize: '0.78rem' }}
            >
              <MessageCircle size={16} /> {t('askRestockWhatsApp') || 'Pedir no WhatsApp'}
            </a>
          ) : (
            <button
              className="btn-add-cart"
              onClick={() => addToCart(product)}
            >
              <Plus size={18} /> {t('addToCart') || 'Adicionar'}
            </button>
          )}

          <Link
            to={`/produto/${productSlug}`}
            className="btn-view-details"
            title={t('openProductPage') || 'Ver página do produto'}
            onClick={() => trackProductView(product.name, effectivePrice)}
            style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', textDecoration: 'none' }}
          >
            <Eye size={18} />
          </Link>
        </div>
      </div>
    </div>
  );
}
