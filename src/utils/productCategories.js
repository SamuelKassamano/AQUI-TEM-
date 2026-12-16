// ==============================================================================
// AQUI TEM ANGOLA — TAXONOMIA PROFISSIONAL DE CATEGORIAS ESPECÍFICAS
// Cada produto é organizado automaticamente na sua categoria exacta.
// ==============================================================================

export const STORE_CATEGORIES = [
  'Todos',
  'Áudio & Som',
  'Smartwatches',
  'Cozinha & Café',
  'Eletrodomésticos & Casa',
  'Beleza & Cuidados Pessoais',
  'Informática & Escritório',
  'POS & Comércio',
  'Segurança & CCTV',
  'Energia & Carregadores',
  'TV & Vídeo',
  'Acessórios Mobile & Auto'
];

export const CATEGORY_ICONS = {
  'Todos': '✨',
  'Áudio & Som': '🎧',
  'Smartwatches': '⌚',
  'Cozinha & Café': '☕',
  'Eletrodomésticos & Casa': '🏠',
  'Beleza & Cuidados Pessoais': '💇',
  'Informática & Escritório': '💻',
  'POS & Comércio': '🧾',
  'Segurança & CCTV': '📹',
  'Energia & Carregadores': '⚡',
  'TV & Vídeo': '📺',
  'Acessórios Mobile & Auto': '📱'
};

/**
 * Classifica qualquer produto (vindo do Supabase ou do catálogo local)
 * na sua categoria específica exacta, garantindo organização profissional.
 */
export function resolveProductCategory(product) {
  if (!product) return 'Acessórios Mobile & Auto';
  const name = String(product.name || '').toLowerCase();
  const slug = String(product.slug || '').toLowerCase();
  const text = `${name} ${slug}`;

  // 1. POS & Comércio
  if (
    /\bpos\b|terminal\s+pos|barcode|c[óo]digo\s+de\s+barras|impressora\s+t[ée]rmica|tal[õo]es|win80t1|contadora\s+de\s+notas|glory\s+ev/i.test(text)
  ) {
    return 'POS & Comércio';
  }

  // 2. Segurança & CCTV (exclui webcams de computador)
  if (
    !/(webcam|web\s+camera|xpresscam|dahua\s+z2)/i.test(text) &&
    /(dvr|nvr|cctv|vigi|rg59|\bahd\b|c[âa]mara|c[âa]mera|camera|visionride|fechadura|campainha|sensor\s+de\s+portas|door\s+and\s+window|rastreador|\bgps\b)/i.test(text)
  ) {
    return 'Segurança & CCTV';
  }

  // 3. Beleza & Cuidados Pessoais
  if (
    /(secador\s+de\s+cabelo|studio\s+glow|alize|swiftdry|barbeador|ultrashave|cortar\s+cabelo|smartclipper|aparador|manicure|pedicure|secador\s+de\s+unhas|beurer|calos|pied-care|smartdent|escova\s+el[ée]trica)/i.test(text)
  ) {
    return 'Beleza & Cuidados Pessoais';
  }

  // 4. Cozinha & Café
  if (
    /(m[áa]quina\s+de\s+caf[ée]|cafeteira|dolce\s+gusto|krups|fritadeira|air\s*fryer|nutrifry|micro[\s-]?ondas|cave\s+de\s+vinho|fog[ãa]o|indu[çc][ãa]o|flexicooker|espremedor|juicer|easyjuice|liquidificador|fruitcraft|utens[íi]lios\s+para\s+fruta|copo\s+t[ée]rmico|thermogo|garrafa\s+t[ée]rmica|quicksip|geladeira|chaleira|jarro\s+el[ée]trico)/i.test(text)
  ) {
    return 'Cozinha & Café';
  }

  // 5. Smartwatches & Pulseiras Inteligentes
  if (
    /(smartwatch|watch\s|smart\s+band|pulseira\s+inteligente|rel[óo]gio\s+inteligente|redmi\s+watch)/i.test(text)
  ) {
    return 'Smartwatches';
  }

  // 6. Áudio & Som (exclui webcams com microfone integrado)
  if (
    !/(webcam|web\s+camera|xpresscam)/i.test(text) &&
    /(fone|auscultador|auricular|headphone|earbud|\btws\b|\bbuds\b|openloop|openarc|opensnap|boompop|boom\s+pop|necklace|coluna|speaker|spacebox|soundflow|microfone|blackwire|aiwa\s+ebtw)/i.test(text)
  ) {
    return 'Áudio & Som';
  }

  // 7. TV & Vídeo
  if (
    /(smart\s+tv|suporte\s+de\s+parede\s+tv|suporte\s+de\s+tv|suporte\s+tv|metronic\s+451063|napofix|projetor|projector|ring\s+light)/i.test(text)
  ) {
    return 'TV & Vídeo';
  }

  // 8. Informática & Escritório
  if (
    /(rato|mouse|teclado|keyboard|typeease|webcam|web\s+camera|xpresscam|dahua\s+z2|hub\s+usb|caneta|tilt\s+pen|mochila|suporte\s+de\s+alum[íi]nio|notebook|\bssd\b|plastificar|fellowes|destruidora|shredder|roteador|router|falcon\s+ac)/i.test(text)
  ) {
    return 'Informática & Escritório';
  }

  // 9. Energia & Carregadores
  if (
    /(power\s*bank|magpower|bateria\s+externa|carregador|cabo\s+usb|cabo\s+extensor|cabo\s+oraimo|duraline|magcable|extens[ãa]o\s+el[ée]trica|bloco\s+de\s+tomadas|bloco\s+enrolador|enrolador|tomada\s+inteligente|smart\s+plug|transformador)/i.test(text)
  ) {
    return 'Energia & Carregadores';
  }

  // 10. Eletrodomésticos & Casa
  if (
    /(lavar\s+lou[çc]a|lavar\s+loi[çc]a|quadwash|ventoinha|greco\s+16|ferro\s+de\s+engomar|vaporizador|tira\s+borbotos|difusor|aromaglow|aromago|candeeiro|smartlamp|luz\s+noturna|night\s+light|lanterna)/i.test(text)
  ) {
    return 'Eletrodomésticos & Casa';
  }

  // 11. Acessórios Mobile & Auto (coolers, capas, películas, leitor iPad, bomba de pneus, berbequim, etc.)
  if (
    /(cooler|coolsnap|capa\s|pel[íi]cula|leitor\s+de\s+mem[óo]ria|suporte\s+de\s+mesa|bomba\s+de\s+ar|pneus|berbequim|maxdrill|furadeira|celular|telem[óo]vel|ipad|iphone)/i.test(text)
  ) {
    return 'Acessórios Mobile & Auto';
  }

  // Se o produto já tiver uma das categorias oficiais, preserva-a
  if (product.category && STORE_CATEGORIES.includes(product.category)) {
    return product.category;
  }

  return 'Acessórios Mobile & Auto';
}
