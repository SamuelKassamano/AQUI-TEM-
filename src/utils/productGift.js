// ==============================================================================
// AQUI TEM ANGOLA — REGRA AUTOMÁTICA DE BRINDE PARA PRODUTOS ACIMA DE 45.000 KZ
// Todo o produto com preço efectivo > 45.000 Kz exibe ao lado da imagem
// uma janela pequena com um produto real de brinde e a etiqueta "BRINDE".
// ==============================================================================

export const GIFT_MIN_PRICE_KZ = 45000;

export const OVER_45K_GIFT_POOL = [
  {
    key: 'necklace-neo',
    name: 'Oraimo Necklace Neo (Fones Bluetooth)',
    shortName: 'Necklace Neo',
    image: '/products/oraimo/oeb-310.png'
  },
  {
    key: 'coolsnap-lite',
    name: 'Oraimo CoolSnap Lite (Cooler Telemóvel)',
    shortName: 'CoolSnap Lite',
    image: '/products/oraimo/og-pc200n.png'
  },
  {
    key: 'fruitcraft-lite',
    name: 'Oraimo FruitCraft Lite (Kit Fruta 3 em 1)',
    shortName: 'FruitCraft 3-em-1',
    image: '/products/oraimo/ohkc-010.png'
  },
  {
    key: 'aromago',
    name: 'Oraimo AromaGo (Difusor Recarregável)',
    shortName: 'AromaGo',
    image: '/products/oraimo/aromago.png'
  },
  {
    key: 'smartlamp-flex',
    name: 'Oraimo SmartLamp Flex (Candeeiro LED)',
    shortName: 'SmartLamp LED',
    image: '/products/oraimo/smartlamp-flex.png'
  }
];

/**
 * Retorna o produto de brinde correspondente para qualquer produto com preço > 45.000 Kz.
 * Retorna null se o preço efectivo for <= 45.000 Kz.
 */
export function getFreeGiftForProduct(product, effectivePrice) {
  if (!product) return null;
  const priceNum = Number(
    effectivePrice ??
      (Number(product.sale_price) > 0 ? product.sale_price : product.price)
  );
  if (!Number.isFinite(priceNum) || priceNum <= GIFT_MIN_PRICE_KZ) {
    return null;
  }

  const nameLower = String(product.name || '').toLowerCase();
  const catLower = String(product.category || '').toLowerCase();

  // Emparelhamento inteligente por categoria/tipo para brindes super atraentes
  if (
    catLower.includes('eletro') ||
    nameLower.includes('juicer') ||
    nameLower.includes('easyjuice') ||
    nameLower.includes('nutrifry') ||
    nameLower.includes('air fryer') ||
    nameLower.includes('flexicooker') ||
    nameLower.includes('fogão')
  ) {
    return OVER_45K_GIFT_POOL.find(g => g.key === 'fruitcraft-lite');
  }

  if (
    catLower.includes('áudio') ||
    catLower.includes('audio') ||
    nameLower.includes('openarc') ||
    nameLower.includes('fone') ||
    nameLower.includes('headphone') ||
    nameLower.includes('coluna')
  ) {
    return OVER_45K_GIFT_POOL.find(g => g.key === 'necklace-neo');
  }

  if (
    catLower.includes('segurança') ||
    nameLower.includes('câmara') ||
    nameLower.includes('camera') ||
    nameLower.includes('visionride') ||
    nameLower.includes('car')
  ) {
    return OVER_45K_GIFT_POOL.find(g => g.key === 'aromago');
  }

  if (
    nameLower.includes('maxdrill') ||
    nameLower.includes('berbequim') ||
    nameLower.includes('furadeira')
  ) {
    return OVER_45K_GIFT_POOL.find(g => g.key === 'smartlamp-flex');
  }

  if (
    nameLower.includes('projetor') ||
    nameLower.includes('tv') ||
    catLower.includes('tech')
  ) {
    return OVER_45K_GIFT_POOL.find(g => g.key === 'coolsnap-lite');
  }

  // Fallback determinístico pelo ID/nome
  const seedStr = String(product.id || product.slug || product.name || 'oraimo');
  let hash = 0;
  for (let i = 0; i < seedStr.length; i++) {
    hash = (hash * 31 + seedStr.charCodeAt(i)) >>> 0;
  }
  return OVER_45K_GIFT_POOL[hash % OVER_45K_GIFT_POOL.length];
}
