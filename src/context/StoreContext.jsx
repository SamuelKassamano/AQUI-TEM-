import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { PRODUCTS } from '../../data/products';
import { createSlug } from '../utils/slug';
import { getTranslatedProduct } from '../utils/productTranslations';
import {
  supabase,
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY,
  isSupabaseConfigured,
  requireAdminSession,
  normalizeProduct,
  toSupabaseProductPayload,
  saveLocalSeoMetadata,
  getEffectivePrice,
  getPreviousPrice,
  formatPriceKz
} from '../lib/supabase';
import { useLanguage } from './LanguageContext';

const StoreContext = createContext();

const CART_STORAGE_KEY = 'aquitem_cart_v1';
const WISHLIST_STORAGE_KEY = 'aquitem_wishlist_v1';
const THEME_STORAGE_KEY = 'aquitem_theme_v1';
const DELETED_PRODUCTS_KEY = 'aquitem_deleted_product_ids_v1';
const INACTIVE_PRODUCTS_KEY = 'aquitem_inactive_product_ids_v1';
const LIVE_PRODUCTS_CACHE_KEY = 'aquitem_live_products_cache_v2';
const REMOTE_INACTIVE_CACHE_KEY = 'aquitem_remote_inactive_cache_v1';
const COUPON_STORAGE_KEY = 'aquitem_christmas_coupon_v1';
const FREE_GIFT_STORAGE_KEY = 'aquitem_christmas_gift_v1';

const LIGHT_PRODUCT_COLUMNS =
  'id,created_at,name,slug,description,price,sale_price,category,brand,stock,sku,active,old_price,rating,reviews_count,badge,specs,seo_title,seo_description,updated_at';

export const CHRISTMAS_FREE_GIFT_MIN_QTY = 3;

export const VALID_COUPONS = {
  NATAL1: {
    code: 'NATAL1',
    discount: 0.01,
    label: '1% OFF — Roda de Natal',
    description: 'Cupão Especial da Roda de Natal AQUI TEM (1% de desconto)'
  },
  NATAL5: {
    code: 'NATAL5',
    discount: 0.01,
    label: '1% OFF — Roda de Natal',
    description: 'Cupão Especial da Roda de Natal AQUI TEM (1% de desconto)'
  },
  NATAL10: {
    code: 'NATAL10',
    discount: 0.1,
    label: '10% OFF — Especial de Natal',
    description: 'Cupão de Natal AQUI TEM (10% de desconto)'
  },
  NATAL15: {
    code: 'NATAL15',
    discount: 0.15,
    label: '15% OFF — Especial de Natal',
    description: 'Cupão de Natal AQUI TEM (15% de desconto)'
  },
  NATAL20: {
    code: 'NATAL20',
    discount: 0.2,
    label: '20% OFF — Especial de Natal',
    description: 'Cupão de Natal AQUI TEM (20% de desconto)'
  },
  AQUITEM10: {
    code: 'AQUITEM10',
    discount: 0.1,
    label: '10% OFF — AQUI TEM',
    description: 'Cupão promocional AQUI TEM (10% de desconto)'
  }
};

// IDs / padrões preferenciais para os brindes grátis da campanha Compre 3+ Leve 1 Grátis
const PREFERRED_GIFT_KEYWORDS = [
  'firefly',
  'duraline',
  'magcable',
  'macaron',
  'película',
  'pelicula',
  'capa protetora',
  'smart plug',
  'necklace',
  'rato sem fios'
];

export function getDeletedProductIdentifiers() {
  try {
    const raw = localStorage.getItem(DELETED_PRODUCTS_KEY);
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) return new Set(arr.map(s => String(s).toLowerCase().trim()));
    }
  } catch (e) {
    // ignore
  }
  return new Set();
}

export function saveDeletedProductIdentifier(val) {
  if (!val) return;
  try {
    const set = getDeletedProductIdentifiers();
    set.add(String(val).toLowerCase().trim());
    localStorage.setItem(DELETED_PRODUCTS_KEY, JSON.stringify(Array.from(set)));
  } catch (e) {
    // ignore
  }
}

export function unmarkDeletedProductIdentifier(val) {
  if (!val) return;
  try {
    const set = getDeletedProductIdentifiers();
    set.delete(String(val).toLowerCase().trim());
    localStorage.setItem(DELETED_PRODUCTS_KEY, JSON.stringify(Array.from(set)));
  } catch (e) {
    // ignore
  }
}

export function getInactiveProductIdentifiers() {
  try {
    const raw = localStorage.getItem(INACTIVE_PRODUCTS_KEY);
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) return new Set(arr.map(s => String(s).toLowerCase().trim()));
    }
  } catch (e) {
    // ignore
  }
  return new Set();
}

export function setProductInactiveIdentifiers(keys = [], isInactive = true) {
  try {
    const set = getInactiveProductIdentifiers();
    for (const k of keys) {
      if (!k) continue;
      const clean = String(k).toLowerCase().trim();
      if (!clean) continue;
      if (isInactive) set.add(clean);
      else set.delete(clean);
    }
    localStorage.setItem(INACTIVE_PRODUCTS_KEY, JSON.stringify(Array.from(set)));
  } catch (e) {
    // ignore
  }
}

function loadCachedRemoteInactive() {
  try {
    const raw = localStorage.getItem(REMOTE_INACTIVE_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveCachedRemoteInactive(rows = []) {
  try {
    if (!Array.isArray(rows)) return;
    localStorage.setItem(REMOTE_INACTIVE_CACHE_KEY, JSON.stringify(rows));
  } catch {
    // ignore
  }
}

function loadCachedLiveProducts() {
  try {
    const raw = localStorage.getItem(LIVE_PRODUCTS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return null;

    const deleted = getDeletedProductIdentifiers();
    const localInactive = getInactiveProductIdentifiers();

    return parsed
      .filter(p => {
        if (!p) return false;
        const idStr = p.id ? String(p.id).toLowerCase().trim() : '';
        const sbIdStr = p.supabaseId ? String(p.supabaseId).toLowerCase().trim() : '';
        const slugStr = p.slug ? String(p.slug).toLowerCase().trim() : '';
        const nameStr = p.name ? String(p.name).toLowerCase().trim() : '';
        return !(
          deleted.has(idStr) ||
          deleted.has(sbIdStr) ||
          deleted.has(slugStr) ||
          deleted.has(nameStr)
        );
      })
      .map(p => {
        const idStr = p.id ? String(p.id).toLowerCase().trim() : '';
        const sbIdStr = p.supabaseId ? String(p.supabaseId).toLowerCase().trim() : '';
        const slugStr = p.slug ? String(p.slug).toLowerCase().trim() : '';
        if (localInactive.has(idStr) || localInactive.has(sbIdStr) || localInactive.has(slugStr)) {
          return { ...p, active: false };
        }
        return p;
      });
  } catch {
    return null;
  }
}

function saveCachedLiveProducts(list = []) {
  if (!Array.isArray(list) || list.length === 0) return;
  try {
    localStorage.setItem(LIVE_PRODUCTS_CACHE_KEY, JSON.stringify(list));
  } catch {
    // Se exceder a quota por causa de imagens base64 grandes, guarda versão leve sem data:image > 25KB
    try {
      const compact = list.map(item => {
        if (!item) return item;
        const imgUrl = typeof item.image_url === 'string' ? item.image_url : '';
        const img = typeof item.image === 'string' ? item.image : '';
        const hasHugeUrl = imgUrl.startsWith('data:image/') && imgUrl.length > 25000;
        const hasHugeImg = img.startsWith('data:image/') && img.length > 25000;
        if (!hasHugeUrl && !hasHugeImg) return item;
        return {
          ...item,
          image_url: hasHugeUrl ? '' : imgUrl,
          image: hasHugeImg ? '' : img,
          gallery: Array.isArray(item.gallery)
            ? item.gallery.filter(g => !(typeof g === 'string' && g.startsWith('data:image/') && g.length > 25000))
            : item.gallery
        };
      });
      localStorage.setItem(LIVE_PRODUCTS_CACHE_KEY, JSON.stringify(compact));
    } catch {
      // ignore storage failure
    }
  }
}

export function StoreProvider({ children }) {
  const { lang } = useLanguage();

  // Clear any legacy local product caches (preserve deleted product tracking)
  useEffect(() => {
    try {
      localStorage.removeItem('aquitem_admin_products_v1');
      localStorage.removeItem('aquitem_admin_products_v2');
      localStorage.removeItem('aquitem_admin_products_v3');
      localStorage.removeItem('aquitem_admin_products_v4');
    } catch (e) {
      // ignore
    }
  }, []);

  // Helper to merge catalog PRODUCTS with Supabase rows while ensuring deleted items NEVER resurrect
  // and inactive (`active === false`) items STAY inactive in both Admin and Storefront!
  const combineCatalogWithSupabase = useCallback((supabaseRows = [], remoteInactiveRows = [], options = {}) => {
    const { onlyNewAdditionsFallback = false } = options || {};
    const deleted = getDeletedProductIdentifiers();
    const localInactive = getInactiveProductIdentifiers();

    const remoteInactiveIds = new Set();
    const remoteInactiveSlugs = new Set();
    const remoteInactiveNames = new Set();
    for (const row of (remoteInactiveRows || [])) {
      if (row?.id) remoteInactiveIds.add(String(row.id).toLowerCase().trim());
      if (row?.slug) remoteInactiveSlugs.add(String(row.slug).toLowerCase().trim());
      if (row?.name) remoteInactiveNames.add(String(row.name).toLowerCase().trim());
    }

    const isDeleted = (p) => {
      if (!p) return true;
      const idStr = p.id ? String(p.id).toLowerCase().trim() : '';
      const supabaseIdStr = p.supabaseId ? String(p.supabaseId).toLowerCase().trim() : '';
      const slugStr = p.slug ? String(p.slug).toLowerCase().trim() : '';
      const nameStr = p.name ? String(p.name).toLowerCase().trim() : '';

      return (
        deleted.has(idStr) ||
        deleted.has(supabaseIdStr) ||
        deleted.has(slugStr) ||
        deleted.has(nameStr)
      );
    };

    const isMarkedInactive = (p) => {
      if (!p) return false;
      const idStr = p.id ? String(p.id).toLowerCase().trim() : '';
      const supabaseIdStr = p.supabaseId ? String(p.supabaseId).toLowerCase().trim() : '';
      const slugStr = p.slug ? String(p.slug).toLowerCase().trim() : '';
      const nameStr = p.name ? String(p.name).toLowerCase().trim() : '';
      return (
        remoteInactiveIds.has(idStr) ||
        remoteInactiveIds.has(supabaseIdStr) ||
        remoteInactiveSlugs.has(slugStr) ||
        remoteInactiveNames.has(nameStr) ||
        localInactive.has(idStr) ||
        localInactive.has(supabaseIdStr) ||
        localInactive.has(slugStr)
      );
    };

    // IMPORTANTE: NÃO filtrar p.active !== false aqui!
    // Manter linhas inativas do Supabase no mapa impede que o catálogo local as ressuscite
    // e permite ao Administrador ver e reativar produtos inativos no Painel Admin.
    // A vitrine pública já filtra por `activeProducts = products.filter(p => p.active !== false)`.
    const sbNormalized = (supabaseRows || [])
      .map((row, idx) => normalizeProduct(row, idx))
      .filter(p => Boolean(p) && !isDeleted(p));

    const catalogNormalized = PRODUCTS
      .map((p, idx) => normalizeProduct(p, idx))
      .filter(p => Boolean(p) && p.active !== false && !isDeleted(p));

    const map = new Map();

    // 1. Add ALL non-deleted Supabase database rows FIRST (incluindo os inativos!)
    for (const sbProd of sbNormalized) {
      map.set(String(sbProd.id), sbProd);
    }

    // 2. Add local catalog PRODUCTS ONLY IF not already present in Supabase (active OR inactive!)
    const hasDbRows = Array.isArray(supabaseRows) && supabaseRows.length > 0;
    const existingDbValues = Array.from(map.values());

    for (const catProd of catalogNormalized) {
      const catAliases = Array.isArray(catProd.slugAliases)
        ? catProd.slugAliases.map(a => String(a).toLowerCase().trim())
        : [];

      const alreadyInDb = existingDbValues.some(
        dbProd =>
          String(dbProd.id) === String(catProd.id) ||
          (dbProd.slug && catProd.slug && dbProd.slug.toLowerCase() === catProd.slug.toLowerCase()) ||
          (dbProd.slug && catAliases.includes(dbProd.slug.toLowerCase())) ||
          (dbProd.name && catProd.name && dbProd.name.toLowerCase().trim() === catProd.name.toLowerCase().trim())
      );

      if (!alreadyInDb && ((!hasDbRows && !onlyNewAdditionsFallback) || catProd.isNewAddition)) {
        const finalProd = isMarkedInactive(catProd)
          ? { ...catProd, active: false }
          : catProd;
        map.set(String(catProd.id || catProd.slug), finalProd);
      }
    }

    return Array.from(map.values());
  }, []);

  // Products state:
  // - Visita recorrente: carrega instantaneamente do último snapshot verificado do Supabase (0ms, sem flash de excluídos/inativos)
  // - Primeira visita (sem cache): inicia vazio com loadingProducts=true (skeleton), nunca exibindo produtos excluídos ou inativos
  const [products, setProducts] = useState(() => {
    if (!isSupabaseConfigured || !supabase) {
      return combineCatalogWithSupabase([], loadCachedRemoteInactive(), { onlyNewAdditionsFallback: true });
    }
    const cached = loadCachedLiveProducts();
    return Array.isArray(cached) && cached.length > 0 ? cached : [];
  });

  const [loadingProducts, setLoadingProducts] = useState(() => {
    if (!isSupabaseConfigured || !supabase) return false;
    const cached = loadCachedLiveProducts();
    return !(Array.isArray(cached) && cached.length > 0);
  });
  const [supabaseConnected, setSupabaseConnected] = useState(false);
  const hasProductsRef = useRef(products.length > 0);

  useEffect(() => {
    if (products.length > 0) {
      hasProductsRef.current = true;
    }
  }, [products.length]);

  // Cart state persisted in localStorage
  const [cart, setCart] = useState(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {
      // ignore
    }
    return [];
  });

  // Wishlist (Favoritos) state persisted in localStorage
  const [wishlist, setWishlist] = useState(() => {
    try {
      const saved = localStorage.getItem(WISHLIST_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {
      // ignore
    }
    return [];
  });

  // Theme state
  const [theme, setTheme] = useState(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'dark' || saved === 'light') return saved;
    } catch (e) {
      // ignore
    }
    return 'light';
  });

  // UI Drawers & Modals
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isWishlistOpen, setIsWishlistOpen] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [isPrizeWheelOpen, setIsPrizeWheelOpen] = useState(false);
  const [directCheckoutItem, setDirectCheckoutItem] = useState(null);
  const [toastMessage, setToastMessage] = useState(null);

  // Cupão persistente (Roda da Sorte de Natal + cupões da loja)
  const [coupon, setCoupon] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(COUPON_STORAGE_KEY) || 'null');
      if (saved?.code && VALID_COUPONS[saved.code]) return saved.code;
    } catch (e) { /* ignore */ }
    return '';
  });
  const [appliedCouponCode, setAppliedCouponCode] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(COUPON_STORAGE_KEY) || 'null');
      if (saved?.code && VALID_COUPONS[saved.code]) return saved.code;
    } catch (e) { /* ignore */ }
    return '';
  });
  const [appliedDiscount, setAppliedDiscount] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(COUPON_STORAGE_KEY) || 'null');
      if (saved?.code && VALID_COUPONS[saved.code]) return VALID_COUPONS[saved.code].discount;
    } catch (e) { /* ignore */ }
    return 0;
  });

  // Brinde Grátis selecionado na campanha de Natal (Compre 3+ Leve 1 Grátis)
  const [selectedFreeGiftId, setSelectedFreeGiftId] = useState(() => {
    try {
      return localStorage.getItem(FREE_GIFT_STORAGE_KEY) || '';
    } catch (e) {
      return '';
    }
  });

  // Sync theme attribute
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch (e) {
      // ignore
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme(prev => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  // Toast helper
  const showToast = useCallback((msg) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(prev => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  // Save cart to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch (e) {
      // ignore
    }
  }, [cart]);

  // Save wishlist to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(wishlist));
    } catch (e) {
      // ignore
    }
  }, [wishlist]);

  // Fetch products directly from Supabase `public.products` table
  const refreshProducts = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) {
      setSupabaseConnected(false);
      setLoadingProducts(false);
      return null;
    }

    const isColdStart = !hasProductsRef.current;
    if (isColdStart) {
      setLoadingProducts(true);
    }

    const syncCartWithProducts = (combinedList) => {
      setCart(prevCart =>
        prevCart.map(item => {
          const liveMatch = combinedList.find(
            p =>
              String(p.id) === String(item.id) ||
              (item.slug && p.slug === item.slug) ||
              (item.name && p.name === item.name)
          );
          if (!liveMatch) return item;
          return {
            ...item,
            image_url: liveMatch.image_url,
            image: liveMatch.image,
            price: getEffectivePrice(liveMatch),
            stock: liveMatch.stock
          };
        })
      );
    };

    try {
      const inactivePromise = fetch(`${SUPABASE_URL}/functions/v1/receipt-access`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: SUPABASE_PUBLISHABLE_KEY,
          Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`
        },
        body: JSON.stringify({ action: 'get-inactive-products' })
      })
        .then(r => (r.ok ? r.json() : null))
        .catch(() => null);

      const fullDbPromise = supabase
        .from('products')
        .select('*')
        .order('created_at', { ascending: true });

      // Em primeira visita sem cache, faz consulta leve (sem base64 pesados) em paralelo
      // para mostrar os produtos reais em ~0.6s em vez de esperar 5-6s pelos base64
      if (isColdStart) {
        const lightDbPromise = supabase
          .from('products')
          .select(LIGHT_PRODUCT_COLUMNS)
          .order('created_at', { ascending: true });

        const [lightResult, inactiveResult] = await Promise.all([lightDbPromise, inactivePromise]);
        const remoteInactiveRows = Array.isArray(inactiveResult?.inactive)
          ? inactiveResult.inactive
          : loadCachedRemoteInactive();

        if (Array.isArray(inactiveResult?.inactive)) {
          saveCachedRemoteInactive(inactiveResult.inactive);
        }

        if (!lightResult.error && Array.isArray(lightResult.data)) {
          const fastCombined = combineCatalogWithSupabase(lightResult.data, remoteInactiveRows);
          setSupabaseConnected(true);
          setProducts(fastCombined);
          hasProductsRef.current = true;
          setLoadingProducts(false);
        }

        // Conclui hidratação completa (incluindo image_url customizados em base64) e grava cache verificado
        const fullResult = await fullDbPromise;
        if (!fullResult.error && Array.isArray(fullResult.data)) {
          setSupabaseConnected(true);
          const fullCombined = combineCatalogWithSupabase(fullResult.data, remoteInactiveRows);
          setProducts(fullCombined);
          hasProductsRef.current = true;
          saveCachedLiveProducts(fullCombined);
          syncCartWithProducts(fullCombined);
          return fullCombined;
        }

        if (!hasProductsRef.current) {
          const fallback = combineCatalogWithSupabase([], remoteInactiveRows, { onlyNewAdditionsFallback: true });
          setProducts(fallback);
          hasProductsRef.current = fallback.length > 0;
        }
        return null;
      }

      // Visita com cache já exibido ou refresh do painel admin: consulta completa silenciosa
      const [dbResult, inactiveResult] = await Promise.all([fullDbPromise, inactivePromise]);
      const { data, error } = dbResult;
      const remoteInactiveRows = Array.isArray(inactiveResult?.inactive)
        ? inactiveResult.inactive
        : loadCachedRemoteInactive();

      if (Array.isArray(inactiveResult?.inactive)) {
        saveCachedRemoteInactive(inactiveResult.inactive);
      }

      if (!error && Array.isArray(data)) {
        setSupabaseConnected(true);
        const combined = combineCatalogWithSupabase(data, remoteInactiveRows);
        setProducts(combined);
        hasProductsRef.current = true;
        saveCachedLiveProducts(combined);
        syncCartWithProducts(combined);
        return combined;
      } else {
        setSupabaseConnected(false);
        if (!hasProductsRef.current) {
          const fallback = combineCatalogWithSupabase([], remoteInactiveRows, { onlyNewAdditionsFallback: true });
          setProducts(fallback);
          hasProductsRef.current = fallback.length > 0;
        }
        return null;
      }
    } catch (err) {
      setSupabaseConnected(false);
      if (!hasProductsRef.current) {
        const fallback = combineCatalogWithSupabase([], loadCachedRemoteInactive(), { onlyNewAdditionsFallback: true });
        setProducts(fallback);
        hasProductsRef.current = fallback.length > 0;
      }
      return null;
    } finally {
      setLoadingProducts(false);
    }
  }, [combineCatalogWithSupabase]);

  useEffect(() => {
    refreshProducts();

    const handleFocus = () => {
      refreshProducts();
    };
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [refreshProducts]);

  // Helper to check if a product was added or edited on October 28 or 29
  const isOct28Or29 = useCallback((p) => {
    if (!p) return false;
    if (p.isNewAddition) return true;

    const createdStr = String(p.created_at || p.createdAt || '').trim();
    const updatedStr = String(p.updated_at || p.updatedAt || '').trim();

    const checkStr = (str) => {
      if (!str) return false;
      const lower = str.toLowerCase();
      if (lower.includes('2026-10-28') || lower.includes('2026-10-29')) return true;
      if (lower.includes('10-28') || lower.includes('10-29')) return true;
      if (lower.includes('28/10') || lower.includes('29/10')) return true;

      try {
        const d = new Date(str);
        if (!isNaN(d.getTime())) {
          const month = d.getUTCMonth() + 1;
          const day = d.getUTCDate();
          const localMonth = d.getMonth() + 1;
          const localDay = d.getDate();

          if (
            (month === 10 && (day === 28 || day === 29)) ||
            (localMonth === 10 && (localDay === 28 || localDay === 29))
          ) {
            return true;
          }
        }
      } catch {
        // ignore
      }
      return false;
    };

    if (checkStr(createdStr) || checkStr(updatedStr)) {
      return true;
    }

    // Default to true for items without an explicit legacy date
    if (!createdStr && !updatedStr) {
      return true;
    }

    return false;
  }, []);

  // Public active products only (active = true)
  const activeProducts = useMemo(() => {
    return products.filter(p => p.active !== false);
  }, [products]);

// Find product by slug (apenas entre produtos ativos na loja pública)
const findProductBySlug = useCallback(
  (slugParam) => {
    if (!slugParam) return null;
    const cleanSlug = decodeURIComponent(slugParam).toLowerCase().trim();

    // 1. Exact match on slug or createSlug(name) or slugAliases
    const exact = activeProducts.find(p => {
      const pSlug = (p.slug || createSlug(p.name)).toLowerCase();
      const nameSlug = createSlug(p.name).toLowerCase();
      const aliases = Array.isArray(p.slugAliases)
        ? p.slugAliases.map(a => a.toLowerCase())
        : [];
      return (
        pSlug === cleanSlug ||
        nameSlug === cleanSlug ||
        aliases.includes(cleanSlug)
      );
    });
    if (exact) return exact;

    // 2. Prefix match (e.g. /produto/smart-tv-55 matches smart-tv-55-crystal-uhd-4k-hdr-nova-geracao)
    const prefixMatch = activeProducts.find(p => {
      const pSlug = (p.slug || createSlug(p.name)).toLowerCase();
      const nameSlug = createSlug(p.name).toLowerCase();
      return pSlug.startsWith(cleanSlug) || nameSlug.startsWith(cleanSlug);
    });
    return prefixMatch || null;
  },
  [activeProducts]
);

// Cart actions
const addToCart = useCallback(
  (product, quantity = 1) => {
    if (!product) return false;
    const normalized = normalizeProduct(product);

    if (Number(normalized.stock) <= 0) {
      showToast(
        lang === 'en'
          ? 'Product out of stock. Contact us on WhatsApp for restock/import.'
          : 'Produto esgotado no momento. Consulte reposição/importação no WhatsApp.'
      );
      return false;
    }

    const translatedProd = getTranslatedProduct(normalized, lang);
    const effectivePrice = getEffectivePrice(normalized);

    setCart(prevCart => {
      const existing = prevCart.find(item => String(item.id) === String(normalized.id));
      if (existing) {
        const nextQty = existing.quantity + quantity;
        return prevCart.map(item =>
          String(item.id) === String(normalized.id)
            ? { ...item, ...translatedProd, price: effectivePrice, quantity: nextQty }
            : item
        );
      }
      return [
        ...prevCart,
        {
          ...translatedProd,
          price: effectivePrice,
          quantity: Math.max(1, quantity)
        }
      ];
    });

    showToast(
      `"${translatedProd.name.slice(0, 26)}..." ${lang === 'en' ? 'added to cart!' : 'adicionado ao carrinho!'
      }`
    );
    return true;
  },
  [lang, showToast]
);

const updateQuantity = useCallback((id, delta) => {
  setCart(prevCart =>
    prevCart
      .map(item => {
        if (String(item.id) === String(id)) {
          const newQty = item.quantity + delta;
          return newQty > 0 ? { ...item, quantity: newQty } : null;
        }
        return item;
      })
      .filter(Boolean)
  );
}, []);

const removeFromCart = useCallback((id) => {
  setCart(prevCart => prevCart.filter(item => String(item.id) !== String(id)));
}, []);

const clearCart = useCallback(() => {
  setCart([]);
}, []);

// Wishlist actions
const toggleWishlist = useCallback(
  (productOrId) => {
    const targetId = typeof productOrId === 'object' ? productOrId?.id : productOrId;
    if (targetId === undefined || targetId === null) return;

    setWishlist(prev => {
      const exists = prev.some(id => String(id) === String(targetId));
      if (exists) {
        showToast(lang === 'en' ? 'Removed from favorites' : 'Removido dos favoritos');
        return prev.filter(id => String(id) !== String(targetId));
      } else {
        showToast(lang === 'en' ? 'Added to favorites ❤️' : 'Adicionado aos favoritos ❤️');
        return [...prev, targetId];
      }
    });
  },
  [lang, showToast]
);

const isInWishlist = useCallback(
  (productId) => {
    return wishlist.some(id => String(id) === String(productId));
  },
  [wishlist]
);

const wishlistProducts = useMemo(() => {
  return products.filter(p => wishlist.some(id => String(id) === String(p.id)));
}, [products, wishlist]);

// Coupon handlers (suporta cupões de Natal da Roda da Sorte e cupões clássicos)
const applyCouponCode = useCallback(
  (rawCode, { silent = false } = {}) => {
    const normalized = String(rawCode || '').trim().toUpperCase();
    const matched = VALID_COUPONS[normalized];
    if (matched) {
      setCoupon(matched.code);
      setAppliedCouponCode(matched.code);
      setAppliedDiscount(matched.discount);
      try {
        localStorage.setItem(COUPON_STORAGE_KEY, JSON.stringify({ code: matched.code, discount: matched.discount }));
      } catch (e) { /* ignore */ }
      if (!silent) {
        showToast(
          lang === 'en'
            ? `Coupon ${matched.code} applied! ${Math.round(matched.discount * 100)}% discount.`
            : `🎄 Cupão ${matched.code} aplicado! ${Math.round(matched.discount * 100)}% de desconto.`
        );
      }
      return { success: true, coupon: matched };
    }
    if (!silent) {
      showToast(
        lang === 'en'
          ? 'Invalid coupon. Spin the Christmas Wheel or try NATAL5 / AQUITEM10'
          : 'Cupão inválido. Gire a Roda de Natal ou tente NATAL5 / AQUITEM10'
      );
    }
    return { success: false };
  },
  [lang, showToast]
);

const removeCoupon = useCallback(() => {
  setCoupon('');
  setAppliedCouponCode('');
  setAppliedDiscount(0);
  try {
    localStorage.removeItem(COUPON_STORAGE_KEY);
  } catch (e) { /* ignore */ }
  showToast(lang === 'en' ? 'Coupon removed.' : 'Cupão removido.');
}, [lang, showToast]);

const handleApplyCoupon = useCallback(
  (e) => {
    if (e && e.preventDefault) e.preventDefault();
    return applyCouponCode(coupon);
  },
  [coupon, applyCouponCode]
);

// Campanha de Natal: Compre 3 ou mais produtos e leve 1 Presente Grátis
const eligibleFreeGifts = useMemo(() => {
  const inStock = activeProducts.filter(p => Number(p.stock) > 0);
  const preferred = [];
  for (const kw of PREFERRED_GIFT_KEYWORDS) {
    const found = inStock.find(
      p =>
        (p.name || '').toLowerCase().includes(kw) &&
        !preferred.some(item => String(item.id) === String(p.id))
    );
    if (found) preferred.push(found);
    if (preferred.length >= 6) break;
  }
  if (preferred.length < 4) {
    const cheapest = [...inStock]
      .sort((a, b) => getEffectivePrice(a) - getEffectivePrice(b))
      .filter(p => !preferred.some(item => String(item.id) === String(p.id)));
    preferred.push(...cheapest.slice(0, 6 - preferred.length));
  }
  return preferred.slice(0, 6);
}, [activeProducts]);

const selectedFreeGift = useMemo(() => {
  if (eligibleFreeGifts.length === 0) return null;
  if (selectedFreeGiftId) {
    const match = eligibleFreeGifts.find(g => String(g.id) === String(selectedFreeGiftId));
    if (match) return match;
  }
  return eligibleFreeGifts[0];
}, [eligibleFreeGifts, selectedFreeGiftId]);

const handleSelectFreeGift = useCallback((giftId) => {
  setSelectedFreeGiftId(String(giftId));
  try {
    localStorage.setItem(FREE_GIFT_STORAGE_KEY, String(giftId));
  } catch (e) { /* ignore */ }
  showToast('🎁 Presente Grátis de Natal selecionado!');
}, [showToast]);

const cartTotalQuantity = useMemo(() => {
  return cart.reduce((sum, item) => sum + (Number(item.quantity) || 1), 0);
}, [cart]);

const isFreeGiftUnlocked = cartTotalQuantity >= CHRISTMAS_FREE_GIFT_MIN_QTY;
const remainingForFreeGift = Math.max(0, CHRISTMAS_FREE_GIFT_MIN_QTY - cartTotalQuantity);

// Cart totals
const subtotal = useMemo(() => {
  return cart.reduce((sum, item) => {
    const itemPrice = getEffectivePrice(item);
    return sum + itemPrice * (Number(item.quantity) || 1);
  }, 0);
}, [cart]);

const discountAmount = Math.round(subtotal * appliedDiscount);
const shippingFee = subtotal > 150000 || subtotal === 0 ? 0 : 3000;
const finalTotal = Math.max(0, subtotal - discountAmount + shippingFee);

// Admin CRUD Operations (Strictly persisted in Supabase `public.products` and reloaded from Supabase)
const createProduct = useCallback(
  async (productData) => {
    await requireAdminSession();
    const payload = toSupabaseProductPayload(productData);

    let { data, error } = await supabase
      .from('products')
      .insert([payload])
      .select('*');

    if (error && (error.message?.includes('seo_title') || error.message?.includes('seo_description'))) {
      console.warn('Coluna seo_title/seo_description pendente de migração no Supabase. Salvando sem campos SEO adicionais.');
      const fallbackPayload = { ...payload };
      delete fallbackPayload.seo_title;
      delete fallbackPayload.seo_description;
      const retryResult = await supabase
        .from('products')
        .insert([fallbackPayload])
        .select('*');
      if (!retryResult.error) {
        data = retryResult.data;
        error = null;
      } else {
        error = retryResult.error;
      }
    }

    if (error) {
      throw error;
    }

    const insertedRow = Array.isArray(data) && data[0] ? data[0] : payload;
    if (payload.seo_title || payload.seo_description) {
      if (insertedRow.id) saveLocalSeoMetadata(insertedRow.id, payload.seo_title, payload.seo_description);
      if (insertedRow.slug) saveLocalSeoMetadata(insertedRow.slug, payload.seo_title, payload.seo_description);
    }
    const normalizedRow = normalizeProduct(insertedRow, products.length);

    if (normalizedRow.slug) unmarkDeletedProductIdentifier(normalizedRow.slug);
    if (normalizedRow.id) unmarkDeletedProductIdentifier(normalizedRow.id);
    if (normalizedRow.name) unmarkDeletedProductIdentifier(normalizedRow.name);

    // Immediately add to products state and sync cache
    setProducts(prev => {
      const filtered = prev.filter(p => p.slug !== normalizedRow.slug && String(p.id) !== String(normalizedRow.id));
      const next = [...filtered, normalizedRow];
      saveCachedLiveProducts(next);
      return next;
    });

    await refreshProducts();
    return normalizedRow;
  },
  [products.length, refreshProducts]
);

const updateProduct = useCallback(
  async (id, updates) => {
    await requireAdminSession();
    const existing = products.find(
      p =>
        String(p.id) === String(id) ||
        String(p.supabaseId) === String(id) ||
        (p.slug && p.slug === String(id))
    );

    const isUUID = (val) =>
      typeof val === 'string' &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val.trim());

    let targetId = null;
    if (isUUID(id)) {
      targetId = String(id).trim();
    } else if (existing?.supabaseId && isUUID(existing.supabaseId)) {
      targetId = String(existing.supabaseId).trim();
    } else if (existing?.id && isUUID(existing.id)) {
      targetId = String(existing.id).trim();
    }

    if (!targetId && isSupabaseConfigured && supabase) {
      const searchSlug = existing?.slug || (typeof id === 'string' && !id.startsWith('local-') ? id : '');
      if (searchSlug) {
        const { data: slugRows } = await supabase
          .from('products')
          .select('id')
          .eq('slug', searchSlug)
          .limit(1);
        if (Array.isArray(slugRows) && slugRows[0]?.id && isUUID(slugRows[0].id)) {
          targetId = slugRows[0].id;
        }
      }
    }

    if (!targetId && existing?.name && isSupabaseConfigured && supabase) {
      const { data: nameRows } = await supabase
        .from('products')
        .select('id')
        .eq('name', existing.name)
        .limit(1);
      if (Array.isArray(nameRows) && nameRows[0]?.id && isUUID(nameRows[0].id)) {
        targetId = nameRows[0].id;
      }
    }

    if (!targetId) {
      throw new Error('ID do produto não encontrado no Supabase para atualização.');
    }

    // Check if this is a targeted update (e.g. only toggling active, updating stock, or price)
    const updateKeys = Object.keys(updates);
    const isTargeted =
      updateKeys.length <= 4 &&
      !('description' in updates && 'specs' in updates && 'name' in updates);

    let payloadToSave;
    if (isTargeted) {
      payloadToSave = {};
      if ('active' in updates) payloadToSave.active = Boolean(updates.active);
      if ('stock' in updates) {
        const parsed = parseInt(updates.stock, 10);
        payloadToSave.stock = Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
      }
      if ('price' in updates) {
        const p = Number(updates.price);
        if (Number.isFinite(p) && p > 0) payloadToSave.price = p;
      }
      if ('sale_price' in updates) {
        const sp = Number(updates.sale_price);
        payloadToSave.sale_price = Number.isFinite(sp) && sp > 0 ? sp : null;
      }
      if ('old_price' in updates) {
        const op = Number(updates.old_price);
        payloadToSave.old_price = Number.isFinite(op) && op > 0 ? op : null;
      }
      if ('image_url' in updates) {
        payloadToSave.image_url = String(updates.image_url || '').trim();
      }
    } else {
      const merged = { ...(existing || {}), ...updates };
      if ('sale_price' in updates) merged.salePrice = updates.sale_price;
      if ('old_price' in updates) merged.oldPrice = updates.old_price;
      if ('reviews_count' in updates) merged.reviewsCount = updates.reviews_count;
      if ('image_url' in updates) merged.image = updates.image_url;
      payloadToSave = toSupabaseProductPayload(merged);
    }

    // Execute UPDATE in Supabase public.products
    let { data, error } = await supabase
      .from('products')
      .update(payloadToSave)
      .eq('id', targetId)
      .select('*');

    if (error && (error.message?.includes('seo_title') || error.message?.includes('seo_description'))) {
      console.warn('Coluna seo_title/seo_description pendente de migração no Supabase. Atualizando sem campos SEO adicionais.');
      const fallbackPayload = { ...payloadToSave };
      delete fallbackPayload.seo_title;
      delete fallbackPayload.seo_description;
      const retryResult = await supabase
        .from('products')
        .update(fallbackPayload)
        .eq('id', targetId)
        .select('*');
      if (!retryResult.error) {
        data = retryResult.data;
        error = null;
      } else {
        error = retryResult.error;
      }
    }

    // Se o produto era apenas do catálogo local (isNewAddition) e ainda não tinha linha em public.products,
    // o UPDATE devolve 0 linhas — fazemos UPSERT automático da linha completa para gravar o estado no Supabase!
    if (!error && (!Array.isArray(data) || data.length === 0) && existing) {
      const mergedForUpsert = { ...existing, ...updates, id: targetId };
      if ('active' in updates) mergedForUpsert.active = Boolean(updates.active);
      if ('sale_price' in updates) mergedForUpsert.salePrice = updates.sale_price;
      if ('old_price' in updates) mergedForUpsert.oldPrice = updates.old_price;
      const fullRow = {
        id: targetId,
        ...toSupabaseProductPayload(mergedForUpsert),
        ...payloadToSave
      };

      let upsertRes = await supabase
        .from('products')
        .upsert([fullRow], { onConflict: 'id' })
        .select('*');

      if (upsertRes.error && (upsertRes.error.message?.includes('seo_title') || upsertRes.error.message?.includes('seo_description'))) {
        const cleanRow = { ...fullRow };
        delete cleanRow.seo_title;
        delete cleanRow.seo_description;
        upsertRes = await supabase
          .from('products')
          .upsert([cleanRow], { onConflict: 'id' })
          .select('*');
      }

      // Se houve conflito por slug já existente noutra linha, atualiza directamente pelo slug
      if (upsertRes.error && existing.slug) {
        const bySlugRes = await supabase
          .from('products')
          .update(payloadToSave)
          .eq('slug', existing.slug)
          .select('*');
        if (!bySlugRes.error && Array.isArray(bySlugRes.data) && bySlugRes.data.length > 0) {
          data = bySlugRes.data;
          targetId = bySlugRes.data[0].id || targetId;
          error = null;
        } else {
          error = upsertRes.error;
        }
      } else if (!upsertRes.error) {
        data = upsertRes.data;
        error = null;
      } else {
        error = upsertRes.error;
      }
    }

    if (error) {
      throw error;
    }

    // Persiste também localmente o estado Ativo/Inativo para proteção imediata entre actualizações
    if ('active' in updates) {
      setProductInactiveIdentifiers(
        [id, targetId, existing?.id, existing?.supabaseId, existing?.slug],
        !Boolean(updates.active)
      );
    }

    if (payloadToSave?.seo_title || payloadToSave?.seo_description) {
      if (targetId) saveLocalSeoMetadata(targetId, payloadToSave.seo_title, payloadToSave.seo_description);
      if (existing?.slug) saveLocalSeoMetadata(existing.slug, payloadToSave.seo_title, payloadToSave.seo_description);
      if (id) saveLocalSeoMetadata(id, payloadToSave.seo_title, payloadToSave.seo_description);
    }

    // Update local React state immediately and sync cache so UI & reload update with zero latency
    setProducts(prev => {
      const next = prev.map(p => {
        if (String(p.id) === String(id) || String(p.id) === String(targetId)) {
          return normalizeProduct({ ...p, ...payloadToSave, id: targetId });
        }
        return p;
      });
      saveCachedLiveProducts(next);
      return next;
    });

    // Reload fresh data from Supabase
    const reloaded = await refreshProducts();
    const confirmed =
      (Array.isArray(reloaded)
        ? reloaded.find(p => String(p.id) === String(targetId))
        : null) ||
      (Array.isArray(data) && data[0]
        ? normalizeProduct(data[0])
        : normalizeProduct({ ...(existing || {}), ...payloadToSave, id: targetId }));

    return confirmed;
  },
  [products, refreshProducts]
);

const deleteProduct = useCallback(
  async (id) => {
    await requireAdminSession();

    const existing = products.find(
      p =>
        String(p.id) === String(id) ||
        String(p.supabaseId) === String(id) ||
        (p.slug && p.slug === String(id)) ||
        (p.name && p.name === String(id))
    );

    const isUUID = (val) =>
      typeof val === 'string' &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val.trim());

    let targetId = null;
    if (isUUID(id)) {
      targetId = String(id).trim();
    } else if (existing?.supabaseId && isUUID(existing.supabaseId)) {
      targetId = String(existing.supabaseId).trim();
    } else if (existing?.id && isUUID(existing.id)) {
      targetId = String(existing.id).trim();
    }

    if (!targetId && isSupabaseConfigured && supabase) {
      const searchSlug = existing?.slug || (typeof id === 'string' && !id.startsWith('local-') ? id : '');
      if (searchSlug) {
        const { data: slugRows } = await supabase
          .from('products')
          .select('id')
          .eq('slug', searchSlug)
          .limit(1);
        if (Array.isArray(slugRows) && slugRows[0]?.id && isUUID(slugRows[0].id)) {
          targetId = slugRows[0].id;
        }
      }
    }

    if (!targetId && existing?.name && isSupabaseConfigured && supabase) {
      const { data: nameRows } = await supabase
        .from('products')
        .select('id')
        .eq('name', existing.name)
        .limit(1);
      if (Array.isArray(nameRows) && nameRows[0]?.id && isUUID(nameRows[0].id)) {
        targetId = nameRows[0].id;
      }
    }

    const targetSlug = existing?.slug || (typeof id === 'string' && !id.startsWith('local-') ? id : '');
    const targetName = existing?.name || '';

    // 1. Marca imediatamente como excluído nos identificadores persistentes
    saveDeletedProductIdentifier(id);
    if (targetId) saveDeletedProductIdentifier(targetId);
    if (existing?.id) saveDeletedProductIdentifier(existing.id);
    if (targetSlug) saveDeletedProductIdentifier(targetSlug);
    if (targetName) saveDeletedProductIdentifier(targetName);

    // 2. Remove imediatamente do estado do React e actualiza cache local
    setProducts(prev => {
      const next = prev.filter(
        p =>
          String(p.id) !== String(id) &&
          (!targetId || String(p.id) !== String(targetId)) &&
          (!targetSlug || p.slug !== targetSlug) &&
          (!targetName || p.name.toLowerCase().trim() !== targetName.toLowerCase().trim())
      );
      saveCachedLiveProducts(next);
      return next;
    });

    // Limpa carrinho e favoritos
    setCart(prev =>
      prev.filter(
        item =>
          String(item.id) !== String(id) &&
          (!targetId || String(item.id) !== String(targetId))
      )
    );
    setWishlist(prev =>
      prev.filter(
        wId =>
          String(wId) !== String(id) &&
          (!targetId || String(wId) !== String(targetId))
      )
    );

    // 3. Executa a exclusão definitiva no Supabase (Soft Delete + Hard Delete)
    if (isSupabaseConfigured && supabase) {
      try {
        if (targetId) {
          await supabase.from('products').update({ active: false }).eq('id', targetId);
          await supabase.from('products').delete().eq('id', targetId);
        }
        if (targetSlug) {
          await supabase.from('products').update({ active: false }).eq('slug', targetSlug);
          await supabase.from('products').delete().eq('slug', targetSlug);
        }
        if (targetName) {
          await supabase.from('products').update({ active: false }).eq('name', targetName);
          await supabase.from('products').delete().eq('name', targetName);
        }
      } catch (dbErr) {
        console.error('Falha ao deletar produto no Supabase:', dbErr);
      }
    }

    await refreshProducts();
  },
  [products, refreshProducts]
);

const duplicateProduct = useCallback(
  async (product) => {
    await requireAdminSession();
    const baseName = `${product.name} (Cópia)`;
    const newSlug = `${product.slug || createSlug(product.name)}-copia-${Date.now().toString().slice(-4)}`;
    const newSku = `${product.sku || 'AT'}-COPY-${Date.now().toString().slice(-3)}`;

    return createProduct({
      ...product,
      id: undefined,
      name: baseName,
      slug: newSlug,
      sku: newSku,
      active: false
    });
  },
  [createProduct]
);

const toggleProductActive = useCallback(
  async (product) => {
    await requireAdminSession();
    const currentlyActive = product.active !== false;
    return updateProduct(product.id, { active: !currentlyActive });
  },
  [updateProduct]
);

const syncCatalogToSupabase = useCallback(async () => {
  await requireAdminSession();

  const { data: existingRows, error: fetchErr } = await supabase
    .from('products')
    .select('*');

  if (fetchErr) throw fetchErr;

  const existingList = Array.isArray(existingRows) ? existingRows : [];
  const results = [];

  // Sync current products without overwriting existing database stock/prices with static defaults
  for (const p of products) {
    // Check if product was explicitly deleted locally
    const deleted = getDeletedProductIdentifiers();
    if (
      deleted.has(String(p.id).toLowerCase()) ||
      deleted.has(String(p.slug).toLowerCase()) ||
      deleted.has(String(p.name).toLowerCase()) ||
      (p.supabaseId && deleted.has(String(p.supabaseId).toLowerCase()))
    ) {
      continue;
    }

    const payload = toSupabaseProductPayload(p);
    const pAliases = Array.isArray(p.slugAliases) ? p.slugAliases : [];
    const match = existingList.find(
      row =>
        String(row.id) === String(p.id) ||
        (row.slug && (row.slug === payload.slug || pAliases.includes(row.slug))) ||
        (row.name && createSlug(row.name) === payload.slug)
    );

    if (match && match.id) {
      // PRESERVE critical fields from database that user might have changed in Admin
      const patch = { ...payload };

      // If it's already in DB, don't force 'active: true' from static code if it was manually inactivated
      if (match.active === false && p.active === true) {
        patch.active = false;
      }

      // Don't overwrite stock if DB has different value (unless we want full override)
      // Here we keep DB value as it's more likely to be real-time
      if (match.stock !== undefined) {
        patch.stock = match.stock;
      }

      const { data: updated, error: updErr } = await supabase
        .from('products')
        .update(patch)
        .eq('id', match.id)
        .select('*');
      if (updErr) throw updErr;
      if (Array.isArray(updated) && updated[0]) results.push(updated[0]);
    } else {
      const { data: inserted, error: insErr } = await supabase
        .from('products')
        .insert([payload])
        .select('*');
      if (insErr) throw insErr;
      if (Array.isArray(inserted) && inserted[0]) results.push(inserted[0]);
    }
  }

  await refreshProducts();
  return results;
}, [products, refreshProducts]);

return (
  <StoreContext.Provider
    value={{
      products,
      activeProducts,
      loadingProducts,
      supabaseConnected,
      refreshProducts,
      findProductBySlug,
      cart,
      addToCart,
      updateQuantity,
      removeFromCart,
      clearCart,
      isCartOpen,
      setIsCartOpen,
      isWishlistOpen,
      setIsWishlistOpen,
      isCheckoutOpen,
      setIsCheckoutOpen,
      isPrizeWheelOpen,
      setIsPrizeWheelOpen,
      directCheckoutItem,
      setDirectCheckoutItem,
      wishlist,
      wishlistProducts,
      toggleWishlist,
      isInWishlist,
      coupon,
      setCoupon,
      appliedCouponCode,
      appliedDiscount,
      applyCouponCode,
      removeCoupon,
      handleApplyCoupon,
      cartTotalQuantity,
      isFreeGiftUnlocked,
      remainingForFreeGift,
      eligibleFreeGifts,
      selectedFreeGift,
      selectedFreeGiftId,
      setSelectedFreeGiftId: handleSelectFreeGift,
      freeGiftMinQty: CHRISTMAS_FREE_GIFT_MIN_QTY,
      subtotal,
      discountAmount,
      shippingFee,
      finalTotal,
      theme,
      toggleTheme,
      toastMessage,
      showToast,
      createProduct,
      updateProduct,
      deleteProduct,
      duplicateProduct,
      toggleProductActive,
      syncCatalogToSupabase,
      getEffectivePrice,
      getPreviousPrice,
      formatPriceKz
    }}
  >
    {children}
  </StoreContext.Provider>
);
}

export function useStore() {
  const context = useContext(StoreContext);
  if (!context) {
    throw new Error('useStore deve ser usado dentro de um StoreProvider');
  }
  return context;
}
