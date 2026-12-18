import React, { useEffect, useState, useMemo } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  Star,
  CheckCircle,
  MapPin,
  ThumbsUp,
  ShieldCheck,
  Award,
  Info,
  MessageCircle,
  ShoppingBag,
  Heart,
  Plus,
  Minus,
  ArrowLeft,
  Package,
  Sun,
  Moon
} from 'lucide-react';
import { createProductStructuredData, createBreadcrumbStructuredData } from '../seo/structuredData';
import { createSlug } from '../utils/slug';
import { getTranslatedProduct, getProductTestimonials, getTranslatedCategory } from '../utils/productTranslations';
import { getFreeGiftForProduct } from '../utils/productGift';
import { useStore } from '../context/StoreContext';
import { useLanguage } from '../context/LanguageContext';
import Layout from '../components/Layout';
import { trackProductView, trackWhatsAppLead } from '../utils/pixelRetargeting';


export default function ProductPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { lang, t } = useLanguage();
  const {
    activeProducts,
    loadingProducts,
    findProductBySlug,
    addToCart,
    cart,
    setIsCartOpen,
    setIsCheckoutOpen,
    setDirectCheckoutItem,
    wishlist,
    toggleWishlist,
    isInWishlist,
    setIsWishlistOpen,
    theme,
    toggleTheme,
    getEffectivePrice,
    getPreviousPrice,
    formatPriceKz
  } = useStore();

  const rawProduct = findProductBySlug(slug);
  const product = useMemo(
    () => (rawProduct ? getTranslatedProduct(rawProduct, lang) : null),
    [rawProduct, lang]
  );

  const [selectedGalleryImg, setSelectedGalleryImg] = useState(null);
  const [qty, setQty] = useState(1);
  const [showFullDesc, setShowFullDesc] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setSelectedGalleryImg(null);
    setQty(1);
    setShowFullDesc(false);
  }, [slug]);

  useEffect(() => {
    setSelectedGalleryImg(null);
  }, [product?.image_url]);

  useEffect(() => {
    if (!product) return;

    const effectivePrice = getEffectivePrice(product);
    const canonicalSlug = product.slug || createSlug(product.name);

    // SEO Title: Usado estritamente no <title> e tags sociais para o Google/mecanismos de busca
    const title =
      typeof product.seo_title === 'string' && product.seo_title.trim() !== ''
        ? product.seo_title.trim()
        : `${product.name} | AQUI TEM Angola`;

    // SEO Description: Usado estritamente no <meta name="description"> e OpenGraph (não exibido no corpo)
    const description =
      typeof product.seo_description === 'string' && product.seo_description.trim() !== ''
        ? product.seo_description.trim()
        : `${product.description?.slice(0, 140) || product.name} Compre na AQUI TEM (${formatPriceKz(effectivePrice, lang)}) com entrega em Luanda e províncias de Angola. WhatsApp: +244 950 752 933.`;

    const productUrl = `https://aqui-tem29.vercel.app/produto/${canonicalSlug}`;

    document.title = title;
    trackProductView(product.name, effectivePrice);

    let metaDescription = document.querySelector('meta[name="description"]');
    if (!metaDescription) {
      metaDescription = document.createElement('meta');
      metaDescription.setAttribute('name', 'description');
      document.head.appendChild(metaDescription);
    }
    metaDescription.setAttribute('content', description);

    let ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle) ogTitle.setAttribute('content', title);

    let ogDesc = document.querySelector('meta[property="og:description"]');
    if (ogDesc) ogDesc.setAttribute('content', description);

    let twitterTitle = document.querySelector('meta[name="twitter:title"]');
    if (twitterTitle) twitterTitle.setAttribute('content', title);

    let twitterDesc = document.querySelector('meta[name="twitter:description"]');
    if (twitterDesc) twitterDesc.setAttribute('content', description);

    let ogUrl = document.querySelector('meta[property="og:url"]');
    if (ogUrl) ogUrl.setAttribute('content', productUrl);

    let ogImage = document.querySelector('meta[property="og:image"]');
    if (ogImage && (product.image_url || product.image)) {
      ogImage.setAttribute('content', product.image_url || product.image);
    }

    let canonical = document.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.setAttribute('href', productUrl);

    return () => {
      if (canonical) {
        canonical.setAttribute('href', 'https://aqui-tem29.vercel.app/');
      }
    };
  }, [product, slug, lang, getEffectivePrice, formatPriceKz]);

  // Related products (same category first, then others — 3 visible side-by-side + horizontal swipe for more)
  const relatedProducts = useMemo(() => {
    if (!rawProduct) return [];
    const others = activeProducts.filter(p => String(p.id) !== String(rawProduct.id));
    const sameCat = others.filter(p => p.category === rawProduct.category);
    const diffCat = others.filter(p => p.category !== rawProduct.category);
    return [...sameCat, ...diffCat].slice(0, 9).map(p => getTranslatedProduct(p, lang));
  }, [activeProducts, rawProduct, lang]);

  if (!product && loadingProducts) {
    return (
      <Layout>
        <div className="container" style={{ padding: '40px 16px', maxWidth: '1040px' }} aria-busy="true">
          <div className="product-page-skeleton">
            <div className="product-skeleton-media" style={{ height: '320px', borderRadius: '18px' }} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', paddingTop: '8px' }}>
              <div className="product-skeleton-line" style={{ width: '35%', height: '14px' }} />
              <div className="product-skeleton-line" style={{ width: '88%', height: '28px' }} />
              <div className="product-skeleton-line" style={{ width: '46%', height: '30px' }} />
              <div className="product-skeleton-line" style={{ width: '100%', height: '64px' }} />
              <div className="product-skeleton-line" style={{ width: '72%', height: '44px', borderRadius: '12px' }} />
            </div>
          </div>
        </div>
      </Layout>
    );
  }

  if (!product) {
    return (
      <Layout>
        <div style={{ padding: '80px 20px', textAlign: 'center', maxWidth: '600px', margin: '0 auto' }}>
          <Package size={56} color="var(--primary-orange)" style={{ marginBottom: '16px' }} />
          <h1 style={{ fontSize: '1.6rem', fontWeight: 900, marginBottom: '8px' }}>
            {lang === 'en' ? 'Product Not Found' : 'Produto não encontrado'}
          </h1>
          <p style={{ color: 'var(--text-muted)', marginBottom: '24px' }}>
            {lang === 'en'
              ? 'The product you are looking for is not available right now.'
              : 'O produto que você procura não está disponível no momento.'}
          </p>
          <Link to="/produtos" className="nav-btn nav-btn-orange" style={{ textDecoration: 'none', display: 'inline-flex' }}>
            <ArrowLeft size={16} /> {lang === 'en' ? 'View All Products at AQUI TEM' : 'Ver Todos os Produtos na AQUI TEM'}
          </Link>
        </div>
      </Layout>
    );
  }

  const effectivePrice = getEffectivePrice(product);
  const previousPrice = getPreviousPrice(product);
  const isFav = isInWishlist(product.id);
  const freeGift = Number(product.stock) > 0 ? getFreeGiftForProduct(product, effectivePrice) : null;
  const productSchema = createProductStructuredData(product);
  const breadcrumbSchema = createBreadcrumbStructuredData(product);
  const productReviews = getProductTestimonials(product, lang);

  const mainImage = selectedGalleryImg || product.image_url || product.image;
  const galleryImages = useMemo(() => {
    const imgs = [product.image_url || product.image];
    if (Array.isArray(product.gallery)) {
      product.gallery.forEach(g => {
        if (g && !imgs.includes(g)) imgs.push(g);
      });
    }
    return imgs.filter(Boolean);
  }, [product]);

  return (
    <Layout>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(productSchema)
        }}
      />

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(breadcrumbSchema)
        }}
      />

      <div className="product-page-container" style={{ maxWidth: '1120px', margin: '0 auto', padding: '20px 14px 48px', width: '100%', boxSizing: 'border-box', overflowX: 'clip' }}>
        {/* Breadcrumb Trail */}
        <nav style={{ marginBottom: '18px', fontSize: '0.85rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <Link to="/" style={{ color: 'var(--primary-orange)', fontWeight: 700, textDecoration: 'none' }}>Início</Link>
          <span>/</span>
          <Link to="/produtos" style={{ color: 'var(--text-muted)', textDecoration: 'none' }}>Produtos</Link>
          <span>/</span>
          <Link to={`/produtos?cat=${encodeURIComponent(product.category)}`} style={{ color: 'var(--text-muted)', textDecoration: 'none' }}>
            {getTranslatedCategory(product.category, lang)}
          </Link>
          <span>/</span>
          <span style={{ color: 'var(--text-main)', fontWeight: 600 }}>{product.name}</span>
        </nav>

        <section
          className="christmas-product-showcase"
          style={{
            background: 'var(--bg-card)',
            borderRadius: '18px',
            boxShadow: 'var(--shadow-sm)',
            overflow: 'hidden'
          }}
        >
          {/* Faixa Especial de Natal no Topo do Produto */}
          <div className="christmas-product-ribbon">
            <span>🎄 <strong>Especial de Natal AQUI TEM</strong> — Produto 100% original e selado na caixa, ideal para oferecer!</span>
            <span className="christmas-ribbon-pill">🎁 Presente Garantido</span>
          </div>

          <div className="modal-grid">
            {/* Image & Gallery Column */}
            <div className="christmas-product-stage" style={{ display: 'flex', flexDirection: 'column', background: '#FFFFFF', padding: '16px', alignItems: 'center', justifyContent: 'center', position: 'relative' }}>
              <span className="christmas-stage-sparkle s1" aria-hidden="true">❄</span>
              <span className="christmas-stage-sparkle s2" aria-hidden="true">✦</span>
              <span className="christmas-stage-sparkle s3" aria-hidden="true">❅</span>

              <div className="modal-img-col" style={{ width: '100%', position: 'relative' }}>
                {(Number(product.stock) <= 0 || product.badge) ? (
                  <span
                    className="product-badge christmas-product-badge"
                    style={{
                      top: '12px',
                      left: '12px',
                      ...(Number(product.stock) <= 0 ? { background: '#DC2626', color: '#FFFFFF' } : {})
                    }}
                  >
                    {Number(product.stock) <= 0 ? t('outOfStock') : `🎁 ${product.badge}`}
                  </span>
                ) : (
                  <span className="product-badge christmas-product-badge" style={{ top: '12px', left: '12px' }}>
                    🎄 Ideal para Presente
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => toggleWishlist(product.id)}
                  title={isFav ? t('removeFavorite') : t('addFavorite')}
                  style={{
                    position: 'absolute',
                    top: '12px',
                    right: '12px',
                    width: '38px',
                    height: '38px',
                    borderRadius: '50%',
                    background: 'rgba(255,255,255,0.92)',
                    border: '1px solid var(--border-light)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    zIndex: 5
                  }}
                >
                  <Heart size={18} color={isFav ? '#F37021' : '#64748B'} fill={isFav ? '#F37021' : 'none'} />
                </button>

                <img
                  key={mainImage}
                  src={mainImage}
                  alt={product.name}
                  className={freeGift ? 'product-page-main-img-with-gift' : undefined}
                  onError={(e) => {
                    if (product.fallbackImage && e.currentTarget.src !== product.fallbackImage) {
                      e.currentTarget.src = product.fallbackImage;
                    } else if (product.svgFallbackImage) {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = product.svgFallbackImage;
                    } else {
                      e.currentTarget.onerror = null;
                    }
                  }}
                />

                {freeGift && (
                  <div className="product-page-gift-window" title={`Brinde Grátis incluído: ${freeGift.name}`}>
                    <span className="product-gift-plus-dot" aria-hidden="true">+</span>
                    <img
                      src={freeGift.image}
                      alt={freeGift.name}
                      className="product-page-gift-img"
                      onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = '/logo.jpg'; }}
                    />
                    <span className="product-gift-tag-pill">🎁 BRINDE</span>
                    <span className="product-page-gift-caption">{freeGift.shortName}</span>
                  </div>
                )}
              </div>

              {galleryImages.length > 1 && (
                <div style={{ display: 'flex', gap: '10px', marginTop: '12px', flexWrap: 'wrap', justifyContent: 'center' }}>
                  {galleryImages.map((imgUrl, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setSelectedGalleryImg(imgUrl)}
                      style={{
                        width: '60px',
                        height: '60px',
                        borderRadius: '10px',
                        border: mainImage === imgUrl ? '2px solid var(--primary-orange)' : '1px solid var(--border-light)',
                        padding: '4px',
                        background: '#FFF',
                        cursor: 'pointer'
                      }}
                    >
                      <img src={imgUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Product Purchase Details Column */}
            <div className="modal-details-col">
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: '4px' }}>
                <span className="product-category" style={{ marginBottom: 0 }}>
                  {getTranslatedCategory(product.category, lang)}
                </span>
                <span>·</span>
                <span>{t('brandLabel')}: <strong style={{ color: 'var(--text-main)' }}>{product.brand || 'Oraimo'}</strong></span>
                {product.sku && (
                  <>
                    <span>·</span>
                    <span>SKU: <strong style={{ color: 'var(--text-main)' }}>{product.sku}</strong></span>
                  </>
                )}
              </div>

              <h1 style={{ fontSize: '1.5rem', fontWeight: 800, lineHeight: 1.25, marginTop: '4px' }}>
                {product.name}
              </h1>

              <div className="rating-row" style={{ marginTop: '8px', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <div className="stars">
                  <Star size={15} fill="#FFB800" color="#FFB800" />
                  <strong style={{ marginLeft: '4px' }}>{product.rating}</strong>
                </div>
                <span>({product.reviews_count ?? product.reviewsCount} {t('reviews')})</span>
                <span>·</span>
                <span
                  style={{
                    fontWeight: 800,
                    fontSize: '0.82rem',
                    color: Number(product.stock) <= 0 ? '#DC2626' : '#16A34A'
                  }}
                >
                  {Number(product.stock) <= 0 ? t('outOfStock') : `${t('inStock')} (${product.stock})`}
                </span>
              </div>

              {/* Price Box — Especial de Natal */}
              <div className="christmas-price-box" style={{ padding: '14px', borderRadius: '12px', marginBottom: '16px' }}>
                <div className="christmas-price-tag">🎄 Oferta Especial de Natal</div>
                {previousPrice && (
                  <div className="old-price">
                    {t('before')}: {formatPriceKz(previousPrice, lang)}
                  </div>
                )}
                <div className="current-price" style={{ fontSize: '1.65rem', fontVariantNumeric: 'tabular-nums' }}>
                  {t('now')}: {formatPriceKz(effectivePrice, lang)}
                </div>
                {effectivePrice > 0 && (
                  <div className="pix-price">
                    ⚡ {formatPriceKz(effectivePrice * 0.9, lang)} {t('cashDiscount')}
                  </div>
                )}
                {freeGift && (
                  <div className="product-page-gift-price-banner">
                    🎁 <strong>BRINDE GRÁTIS INCLUÍDO:</strong> {freeGift.name}
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {Number(product.stock) <= 0 ? (
                  <a
                    href={`https://wa.me/244950752933?text=${encodeURIComponent(
                      `Olá AQUI TEM! O produto "${product.name}" aparece como esgotado no site. Gostaria de saber sobre reposição ou encomenda por importação.`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => trackWhatsAppLead(product.name, effectivePrice)}
                    className="btn-whatsapp"
                    style={{ width: '100%', textDecoration: 'none', justifyContent: 'center' }}
                  >
                    <MessageCircle size={18} /> {t('askRestockWhatsApp')}
                  </a>
                ) : (
                  <>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'var(--bg-main)', padding: '8px 14px', borderRadius: '10px', border: '1px solid var(--border-light)' }}>
                      <span style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                        {lang === 'en' ? 'Quantity:' : 'Quantidade:'}
                      </span>
                      <div className="qty-controls" style={{ marginTop: 0, background: 'var(--bg-card)', border: '1px solid var(--border-light)' }}>
                        <button
                          type="button"
                          className="qty-btn"
                          onClick={() => setQty(q => Math.max(1, q - 1))}
                          aria-label="Diminuir quantidade"
                        >
                          <Minus size={14} />
                        </button>
                        <span style={{ fontWeight: 700, fontSize: '0.9rem', minWidth: '24px', textAlign: 'center', fontVariantNumeric: 'tabular-nums' }}>
                          {qty}
                        </span>
                        <button
                          type="button"
                          className="qty-btn"
                          onClick={() => setQty(q => Math.min(Number(product.stock) || 99, q + 1))}
                          aria-label="Aumentar quantidade"
                        >
                          <Plus size={14} />
                        </button>
                      </div>
                    </div>

                    <div className="modal-actions-row" style={{ marginTop: '4px' }}>
                      <button
                        type="button"
                        className="btn-primary"
                        style={{ flex: 1, justifyContent: 'center' }}
                        onClick={() => {
                          setDirectCheckoutItem({ ...product, quantity: qty });
                          setIsCheckoutOpen(false);
                          navigate('/checkout');
                        }}
                      >
                        <ShoppingBag size={17} /> {t('buyNow')}
                      </button>

                      <button
                        type="button"
                        className="nav-btn"
                        style={{ flex: 1, justifyContent: 'center', padding: '12px 16px', fontWeight: 700, borderColor: 'var(--primary-orange)', color: 'var(--primary-orange)' }}
                        onClick={() => addToCart(product, qty)}
                      >
                        <Plus size={17} /> {t('addCart')}
                      </button>
                    </div>

                    <a
                      href={`https://wa.me/244950752933?text=${encodeURIComponent(
                        `Olá AQUI TEM!\n\nQuero fazer um pedido:\n\nProduto:\n${product.name}\n\nQuantidade:\n${qty}\n\nPreço:\n${formatPriceKz(effectivePrice * qty, lang)}`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => trackWhatsAppLead(product.name, effectivePrice)}
                      className="btn-whatsapp"
                      style={{ width: '100%', textDecoration: 'none', justifyContent: 'center' }}
                    >
                      <MessageCircle size={17} /> {t('quoteWhatsApp')}
                    </a>
                  </>
                )}

                {/* Garantia Natalícia de Presente e Entrega */}
                <div className="christmas-gift-assurance">
                  <div className="christmas-gift-assurance-title">🎁 Pronto para Oferecer neste Natal</div>
                  <div className="christmas-gift-assurance-items">
                    <span>✨ Caixa original lacrada</span>
                    <span>🚚 Entrega rápida Luanda & Províncias</span>
                    <span>🛡️ Garantia Oficial 7 dias</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Descrição Curta & Elegante (dentro do card do produto) */}
          <div className="modal-product-extra product-extra-compact">
            <div className="modal-desc-card product-desc-compact">
              <div className="product-compact-header">
                <div className="modal-section-subtitle" style={{ marginBottom: 0 }}>
                  <Info size={15} color="var(--primary-orange)" />
                  <span>{t('description')}</span>
                </div>
                {product.description && product.description.length > 140 && (
                  <button
                    type="button"
                    className="product-desc-toggle-btn"
                    onClick={() => setShowFullDesc(v => !v)}
                  >
                    {showFullDesc
                      ? (lang === 'en' ? 'Show less ▲' : 'Ver menos ▲')
                      : (lang === 'en' ? 'Read more ▼' : 'Ler mais ▼')}
                  </button>
                )}
              </div>

              <p className={`product-desc-body ${showFullDesc ? 'expanded' : 'clamped'}`}>
                {product.description}
              </p>

              {product.specs?.length > 0 && (
                <div className="product-specs-compact">
                  {(showFullDesc ? product.specs : product.specs.slice(0, 4)).map((spec, index) => (
                    <span key={index} className="product-spec-chip">
                      <CheckCircle size={11} color="#10B981" /> {spec}
                    </span>
                  ))}
                  {!showFullDesc && product.specs.length > 4 && (
                    <button
                      type="button"
                      className="product-spec-more-chip"
                      onClick={() => setShowFullDesc(true)}
                    >
                      +{product.specs.length - 4}
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* 1º — Produtos Relacionados (3 lado a lado na mesma linha + deslizar para ver mais) */}
        {relatedProducts.length > 0 && (
          <section className="related-products-section">
            <div className="related-section-bar">
              <h2 className="section-title christmas-section-title" style={{ fontSize: '1.15rem', margin: 0 }}>
                🎁 {t('relatedProducts')}
              </h2>
              {relatedProducts.length > 3 && (
                <span className="related-swipe-hint">
                  {lang === 'en' ? 'Swipe for more →' : 'Deslize para ver mais →'}
                </span>
              )}
            </div>

            <div className="related-products-slider">
              {relatedProducts.map(rel => {
                const relPrice = getEffectivePrice(rel);
                const relPrev = getPreviousPrice(rel);
                const relSlug = rel.slug || createSlug(rel.name);
                const relGift = Number(rel.stock) > 0 ? getFreeGiftForProduct(rel, relPrice) : null;

                return (
                  <div key={rel.id} className="related-slide-card">
                    <Link to={`/produto/${relSlug}`} className={`related-slide-img-wrap${relGift ? ' has-mini-gift' : ''}`}>
                      <img
                        key={rel.image_url || rel.image}
                        src={rel.image_url || rel.image}
                        alt={rel.name}
                        className={relGift ? 'related-main-img-with-gift' : undefined}
                        onError={(e) => {
                          if (rel.fallbackImage && e.currentTarget.src !== rel.fallbackImage) {
                            e.currentTarget.src = rel.fallbackImage;
                          } else if (rel.svgFallbackImage) {
                            e.currentTarget.onerror = null;
                            e.currentTarget.src = rel.svgFallbackImage;
                          } else {
                            e.currentTarget.onerror = null;
                          }
                        }}
                      />
                      {relGift && (
                        <div className="related-gift-mini-window" title={`Brinde: ${relGift.name}`}>
                          <img src={relGift.image} alt={relGift.name} />
                          <span>BRINDE</span>
                        </div>
                      )}
                    </Link>

                    <div className="related-slide-body">
                      <Link to={`/produto/${relSlug}`} className="related-slide-name">
                        {rel.name}
                      </Link>

                      <div className="related-slide-prices">
                        {relPrev && (
                          <span className="related-slide-old">{formatPriceKz(relPrev, lang)}</span>
                        )}
                        <div className="related-slide-current">{formatPriceKz(relPrice, lang)}</div>
                      </div>

                      <button
                        type="button"
                        className="related-slide-add-btn"
                        onClick={() => addToCart(rel)}
                      >
                        <Plus size={12} /> <span>{lang === 'en' ? 'Add' : 'Adicionar'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* 2º — Provas Sociais (abaixo dos Produtos Relacionados, 100% ajustadas à tela sem overflow) */}
        {productReviews.length > 0 && (
          <section className="product-social-proof-section">
            <div className="product-sp-compact">
              <div className="product-compact-header product-sp-compact-header">
                <div className="modal-section-subtitle" style={{ marginBottom: 0 }}>
                  <Award size={15} color="var(--primary-orange)" />
                  <span>{lang === 'en' ? 'Customer Reviews' : 'Provas Sociais'}</span>
                </div>
                <div className="product-sp-pills-row">
                  <span className="product-sp-mini-pill green">
                    👍 {productReviews[0]?.satisfactionRate || (product.rating ? Math.round((product.rating / 5) * 100) : 98)}% {lang === 'en' ? 'Approved' : 'Aprovação'}
                  </span>
                  <span className="product-sp-mini-pill">
                    ★ {product.rating || 4.9} ({product.reviews_count ?? product.reviewsCount ?? 32})
                  </span>
                </div>
              </div>

              <div className="product-reviews-compact-grid">
                {productReviews.map(review => (
                  <article key={review.id} className="compact-review-card">
                    <div className="compact-review-top">
                      <img
                        src={review.avatar}
                        alt={review.name}
                        referrerPolicy="no-referrer"
                        className="compact-review-avatar"
                      />
                      <div className="compact-review-identity">
                        <div className="compact-review-name">
                          <span className="compact-review-author">{review.name}</span>
                          {review.verified && (
                            <span className="compact-review-verified">
                              <CheckCircle size={10} /> {t('verified')}
                            </span>
                          )}
                        </div>
                        <div className="compact-review-meta">
                          <MapPin size={10} color="var(--primary-orange)" style={{ flexShrink: 0 }} />
                          <span>{review.location} • {review.date}</span>
                        </div>
                      </div>
                    </div>

                    <div className="compact-review-stars">
                      {[...Array(review.rating || 5)].map((_, idx) => (
                        <Star key={idx} size={11} fill="#FFB800" color="#FFB800" />
                      ))}
                    </div>

                    <p className="compact-review-comment">
                      "{review.comment}"
                    </p>

                    <div className="compact-review-footer">
                      <span><ThumbsUp size={10} color="var(--primary-orange)" /> {review.likes || 25}</span>
                      <span className="compact-review-secure"><ShieldCheck size={10} /> {t('securePurchase')}</span>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </section>
        )}
      </div>
    </Layout>
  );
}
