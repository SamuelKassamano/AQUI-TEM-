import { PRODUCTS } from '../../data/products.js';
import { PRODUCT_VIDEOS } from '../data/videos.js';
import { TESTIMONIALS } from '../data/testimonials.js';

export function getTranslatedProduct(product, lang) {
  if (!product) return product;

  // Match base product by supabaseId, id, slug, slugAliases, or name so Supabase UUID rows still match translations & fallbacks
  const pSlug = product.slug ? String(product.slug).toLowerCase().trim() : '';
  const baseProduct =
    PRODUCTS.find(
      p =>
        String(p.supabaseId) === String(product.id) ||
        String(p.id) === String(product.id) ||
        (pSlug &&
          (p.slug === pSlug ||
            (Array.isArray(p.slugAliases) &&
              p.slugAliases.map(a => a.toLowerCase()).includes(pSlug)))) ||
        (product.name && p.name.toLowerCase() === product.name.toLowerCase())
    ) || product;

  const rawSupabaseImageUrl =
    typeof product.image_url === 'string' ? product.image_url.trim() : '';

  const mainImage =
    rawSupabaseImageUrl !== ''
      ? rawSupabaseImageUrl
      : (typeof product.image === 'string' && product.image.trim() !== ''
          ? product.image.trim()
          : baseProduct?.image || baseProduct?.fallbackImage || '/logo.jpg');

  const mergedProduct = {
    ...baseProduct,
    ...product,
    image_url: mainImage,
    image: mainImage,
    originalCategory: product.category || baseProduct.category,
    fallbackImage: baseProduct?.image || product.fallbackImage || baseProduct?.fallbackImage,
    svgFallbackImage: baseProduct?.fallbackImage || product.svgFallbackImage,
    quantity: product.quantity || baseProduct.quantity
  };

  if (lang !== 'en') {
    return mergedProduct;
  }

  const enMap = {
    1: {
      name: 'BOOM POP PRO - Oraimo Premium Wireless Headphone',
      category: 'Audio & Sound',
      badge: 'NEW ARRIVAL',
      description: 'Oraimo Boom Pop Pro wireless headphone with deep bass, ergonomic ultra-soft leather padding, and extended battery life.',
      specs: ['Passive Noise Cancellation', 'Bluetooth 5.3 Connection', 'Up to 40h Music Playtime']
    },
    2: {
      name: 'WATCH NOVA 2 - Oraimo Smart Watch',
      category: 'Accessories & Tech',
      badge: 'OFFER OF THE MONTH',
      description: 'Oraimo Watch Nova 2 Smartwatch featuring HD touchscreen, heart rate tracking, call notifications, and multi-sport modes.',
      specs: ['IP68 Water Resistance', 'WhatsApp & Call Notifications', 'Health & Sleep Tracker']
    },
    3: {
      name: 'NUTRIFRY S1 ULTRA 6L - Oraimo Air Fryer',
      category: 'Home Appliances',
      badge: 'GREAT DEAL',
      description: 'Oraimo NutriFry S1 Ultra Air Fryer with 6L clear viewing window. Cook crispy, healthy meals without oil.',
      specs: ['6 Liter Capacity', 'Digital Touch Screen Panel', 'Panoramic Viewing Window']
    },
    4: {
      name: 'FLEXICOOKER - Oraimo Electric Induction Hob',
      category: 'Home Appliances',
      badge: 'SPECIAL DISCOUNT',
      description: 'Oraimo FlexiCooker Electric Induction Hob with high-precision digital temperature control and ultra-fast heating.',
      specs: ['Touch Panel with LED Display', 'Energy Saving System', 'Easy-Clean Glass Surface']
    },
    5: {
      name: 'THERMOGO VACUUM - Oraimo Premium Thermal Tumbler',
      category: 'Accessories & Home',
      badge: 'POPULAR',
      description: 'Oraimo Vacuum Bottle and Tumbler with maximum temperature retention (hot & cold) for up to 12 hours. Matte ergonomic design.',
      specs: ['Advanced Thermal Retention', 'High-Grade Stainless Steel', 'Official Oraimo Brand']
    },
    6: {
      name: 'MAGPOWER 15 - Oraimo 15W Magnetic Powerbank',
      category: 'Accessories & Tech',
      badge: 'PROMOTION',
      description: 'Oraimo 15W wireless magnetic portable charger. Snaps magnetically to your smartphone for fast and secure charging on the go.',
      specs: ['15W Wireless Magnetic Charging', 'Ultra Slim & Portable Design', 'MFI & Oraimo Safety Certified']
    },
    7: {
      name: 'ORAIMO OPENSNAP - TWS Wireless Earbuds',
      category: 'Audio & Sound',
      badge: 'BEST SELLER',
      description: 'Oraimo OpenSnap wireless earbuds with ergonomic fit, high-fidelity crystal sound, and long battery life with smart charging case.',
      specs: ['Bluetooth 5.3 Connection', 'Sweat & Splash Resistant', 'Extended Battery Charging Case']
    },
    8: {
      name: 'Smart TV 55" Crystal UHD 4K HDR Next Gen',
      category: 'TV & Video',
      badge: 'FEATURED',
      description: '55" 4K Smart TV with intelligent operating system, voice control, and ultra-realistic vibrant colors.',
      specs: ['4K Ultra HD Resolution', 'HDMI, USB, 5G Wi-Fi', 'Voice Remote Control']
    },
    9: {
      name: 'Frost Free Inverse Refrigerator 450L Stainless Steel',
      category: 'Home Appliances',
      badge: 'A+++ ENERGY SAVER',
      description: 'Bottom freezer and top refrigerator. Saves up to 45% on electricity bills.',
      specs: ['450 Liter Capacity', 'Quiet Inverter Technology', 'External Touch Control Panel']
    },
    10: {
      name: 'Fast Charger 22.5W Oraimo with USB-C Cable',
      category: 'Accessories & Tech',
      badge: 'UTILITY',
      description: 'Oraimo fast wall charger with surge protection and heavy-duty ultra-durable cable.',
      specs: ['22.5W Fast Charge Power', 'Smart Over-Voltage Protection', 'Type-C Cable Included']
    }
  };

  const lookupId = baseProduct?.id ?? product.id;
  const translated = enMap[lookupId];
  if (!translated) return mergedProduct;

  return {
    ...mergedProduct,
    ...translated,
    // Keep custom overrides if edited in Admin
    price: product.price ?? baseProduct.price,
    sale_price: product.sale_price ?? baseProduct.sale_price,
    old_price: product.old_price ?? product.oldPrice ?? baseProduct.old_price,
    oldPrice: product.old_price ?? product.oldPrice ?? baseProduct.oldPrice,
    stock: product.stock ?? baseProduct.stock,
    image: mainImage,
    image_url: mainImage,
    quantity: product.quantity || baseProduct.quantity
  };
}

export function getTranslatedCategory(category, lang) {
  if (!category) return category;

  const mapToEn = {
    'Todos': 'All',
    'Áudio & Som': 'Audio & Sound',
    'Áudio': 'Audio & Sound',
    'Smartwatches': 'Smartwatches',
    'Cozinha & Café': 'Kitchen & Coffee',
    'Eletrodomésticos & Casa': 'Home & Appliances',
    'Eletrodomésticos': 'Home & Appliances',
    'Beleza & Cuidados Pessoais': 'Beauty & Personal Care',
    'Informática & Escritório': 'Computing & Office',
    'POS & Comércio': 'POS & Business',
    'Segurança & CCTV': 'Security & CCTV',
    'Segurança & Câmaras': 'Security & CCTV',
    'Energia & Carregadores': 'Power & Chargers',
    'Energia': 'Power & Chargers',
    'TV & Vídeo': 'TV & Video',
    'Acessórios Mobile & Auto': 'Mobile & Auto Accessories',
    'Acessórios & Tech': 'Computing & Office',
    'Acessórios & Casa': 'Home & Appliances',
    'Casa': 'Home & Appliances',
    'Celular': 'Mobile & Auto Accessories',
    'Outros': 'Others'
  };

  const mapToPt = {
    'All': 'Todos',
    'Audio & Sound': 'Áudio & Som',
    'Audio': 'Áudio & Som',
    'Smartwatches': 'Smartwatches',
    'Kitchen & Coffee': 'Cozinha & Café',
    'Home & Appliances': 'Eletrodomésticos & Casa',
    'Home Appliances': 'Eletrodomésticos & Casa',
    'Beauty & Personal Care': 'Beleza & Cuidados Pessoais',
    'Computing & Office': 'Informática & Escritório',
    'POS & Business': 'POS & Comércio',
    'Security & CCTV': 'Segurança & CCTV',
    'Power & Chargers': 'Energia & Carregadores',
    'Power & Energy': 'Energia & Carregadores',
    'TV & Video': 'TV & Vídeo',
    'Mobile & Auto Accessories': 'Acessórios Mobile & Auto',
    'Accessories & Tech': 'Informática & Escritório',
    'Accessories & Home': 'Eletrodomésticos & Casa',
    'Home': 'Eletrodomésticos & Casa',
    'Mobile & Phones': 'Acessórios Mobile & Auto',
    'Others': 'Outros'
  };

  if (lang === 'en') {
    return mapToEn[category] || category;
  }
  return mapToPt[category] || category;
}

export function getTranslatedVideo(video, lang) {
  if (!video) return video;
  const baseVideo = PRODUCT_VIDEOS.find(v => v.id === video.id) || video;

  if (lang !== 'en') {
    return baseVideo;
  }

  const enMap = {
    1: {
      title: 'Oraimo Portable Desk Fan',
      category: 'Home Appliances',
      description: 'Oraimo compact and portable desk fan with ultra-quiet motor and adjustable airflow, perfect for office desks, bedrooms, and study tables.',
      tag: 'MINI FAN'
    },
    2: {
      title: 'Oraimo Smartwatch',
      category: 'Smartwatches',
      description: 'Smartwatch featuring HD touch screen, adjustable ergonomic strap, magnetic charging, and full health tracking.',
      tag: 'SMARTWATCH'
    },
    3: {
      title: 'Oraimo Smartphone & Protective Case',
      category: 'Phones & Accessories',
      description: 'Stylish smartphone featuring a high-durability purple protective case, offering comfort, speed, and seamless integration.',
      tag: 'TECHNOLOGY'
    },
    4: {
      title: 'Oraimo Sports Vacuum Flask',
      category: 'Accessories & Home',
      description: 'Stainless steel sports vacuum flask with safety lock, side handle for easy carrying, and long-lasting thermal insulation.',
      tag: 'HYDRATION'
    },
    5: {
      title: 'Oraimo Portable Garment Steamer',
      category: 'Home Appliances',
      description: 'Portable clothes steamer and iron: quickly remove wrinkles and sanitize fabrics at home or while traveling.',
      tag: 'CLOTHES STEAMER'
    },
    6: {
      title: 'Oraimo Portable Bluetooth Speaker',
      category: 'Audio & Electronics',
      description: 'Portable Bluetooth speaker with immersive bass, long battery life, and crystal-clear sound for any room.',
      tag: 'BLUETOOTH AUDIO'
    }
  };

  const translated = enMap[video.id];
  if (!translated) return baseVideo;

  return {
    ...baseVideo,
    ...translated
  };
}

export function getTranslatedTestimonial(testimonial, lang) {
  if (!testimonial) return testimonial;
  const base = TESTIMONIALS.find(t => t.id === testimonial.id) || testimonial;

  if (lang !== 'en') {
    return base;
  }

  const enMap = {
    1: {
      date: '2 days ago',
      comment: 'Incredible sound! The noise cancellation and comfort of the Boom Pop Pro ear cushions are next level. I use them at the office and while traveling every day.'
    },
    2: {
      date: '5 days ago',
      comment: 'Super punchy bass and battery that lasts the whole week without charging. 100% genuine Oraimo product delivered in hand!'
    },
    3: {
      date: '2 days ago',
      comment: 'Bought my Oraimo Watch Nova 2 at Aqui Tem and was impressed! Delivered to Kilamba on the same day and paid by POS upon delivery.'
    },
    4: {
      date: '5 days ago',
      comment: 'Super bright round screen and receives all WhatsApp notifications and calls clearly. Battery lasts over a week!'
    },
    5: {
      date: '4 days ago',
      comment: 'The Oraimo Air Fryer changed my kitchen! Very easy to use, great viewing window, and saves oil. 10/10 service!'
    },
    6: {
      date: '1 week ago',
      comment: 'Fits a whole chicken easily in the 6 liters! Roasts super fast and the window lets you check without opening the basket.'
    },
    7: {
      date: '1 week ago',
      comment: 'Wonderful induction cooker, fast to cook and low power consumption. The Aqui Tem team sent a test video before shipping to Huambo.'
    },
    8: {
      date: '6 days ago',
      comment: 'No more worrying about running out of gas at home! Boils water in seconds and the touch panel is very easy to clean.'
    },
    9: {
      date: '3 days ago',
      comment: 'Keeps water ice cold all day even in Luanda heat! Super sleek matte finish and never sweats on the outside.'
    },
    10: {
      date: '1 week ago',
      comment: 'I take hot coffee to work in the morning and by afternoon it is still hot. Excellent Oraimo quality!'
    },
    11: {
      date: '1 week ago',
      comment: 'Super powerful powerbank, holds my smartphone charging wirelessly with a strong magnet. Arrived well packaged in Lubango!'
    },
    12: {
      date: '5 days ago',
      comment: 'Very slim and sleek, fits in the pocket with the phone. 15W magnetic charging is super fast and safe.'
    },
    13: {
      date: '1 week ago',
      comment: 'Very comfortable earbuds for walks and workouts. Crystal clear audio and never fall off the ear. Arrived perfectly in Cabinda!'
    },
    14: {
      date: '4 days ago',
      comment: 'Modern design and super compact case. Bluetooth connection is instant as soon as I open the box. 100% recommend!'
    },
    15: {
      date: '3 days ago',
      comment: 'Stunning 4K picture for watching football and Netflix with the family! Delivered and tested right in my living room in Talatona.'
    },
    16: {
      date: '1 week ago',
      comment: 'Super vivid colors, clean sound, and voice control makes everything so easy. Great service from the Aqui Tem team!'
    },
    17: {
      date: '5 days ago',
      comment: 'Super spacious, quiet, and energy-saving refrigerator. The stainless steel finish looks perfect in the kitchen.'
    },
    18: {
      date: '1 week ago',
      comment: 'Cools very fast and the touch panel on the door is super practical. Careful delivery right to our apartment in Nova Vida!'
    },
    19: {
      date: '2 days ago',
      comment: 'Charges my phone from 0 to 80% in no time without heating up! The included cable is thick and durable.'
    },
    20: {
      date: '6 days ago',
      comment: 'Genuine Oraimo charger with power surge protection. Totally worth it!'
    }
  };

  const translated = enMap[testimonial.id];
  if (!translated) return base;

  return {
    ...base,
    ...translated
  };
}

const ANGOLAN_REVIEWERS = [
  { name: 'Carlos Domingos', location: 'Luanda — Talatona', avatar: 'https://i.pravatar.cc/100?img=11', date: 'Há 2 dias', likes: 34 },
  { name: 'Beatriz Manuel', location: 'Luanda — Kilamba', avatar: 'https://i.pravatar.cc/100?img=5', date: 'Há 4 dias', likes: 29 },
  { name: 'João António', location: 'Luanda — Maianga', avatar: 'https://i.pravatar.cc/100?img=12', date: 'Há 1 semana', likes: 41 },
  { name: 'Nádia Fernandes', location: 'Luanda — Nova Vida', avatar: 'https://i.pravatar.cc/100?img=9', date: 'Há 3 dias', likes: 27 },
  { name: 'Pedro Mateus', location: 'Benguela — Centro', avatar: 'https://i.pravatar.cc/100?img=14', date: 'Há 5 dias', likes: 22 },
  { name: 'Sónia Gaspar', location: 'Luanda — Morro Bento', avatar: 'https://i.pravatar.cc/100?img=16', date: 'Há 6 dias', likes: 31 },
  { name: 'Hélder Paulo', location: 'Luanda — Benfica', avatar: 'https://i.pravatar.cc/100?img=13', date: 'Há 1 semana', likes: 38 },
  { name: 'Cláudia Miguel', location: 'Lobito — Restinga', avatar: 'https://i.pravatar.cc/100?img=20', date: 'Há 9 dias', likes: 24 },
  { name: 'Rui Bernardo', location: 'Luanda — Mutamba', avatar: 'https://i.pravatar.cc/100?img=15', date: 'Há 3 dias', likes: 36 },
  { name: 'Inês Teixeira', location: 'Huambo — Cidade Alta', avatar: 'https://i.pravatar.cc/100?img=23', date: 'Há 2 semanas', likes: 19 }
];

function buildProductSpecificTestimonials(product, lang = 'pt') {
  const prodName = String(product.name || 'Produto AQUI TEM').trim();
  const shortName = prodName.length > 64 ? prodName.slice(0, 61).trim() + '...' : prodName;
  const hay = `${prodName} ${product.category || ''} ${product.brand || ''}`.toLowerCase();

  const seedStr = String(product.id || product.slug || prodName);
  let hash = 0;
  for (let i = 0; i < seedStr.length; i++) {
    hash = (hash * 31 + seedStr.charCodeAt(i)) >>> 0;
  }

  let templatesPt = [];
  let templatesEn = [];

  if (/micro[\s-]?ondas|fritadeira|air\s?fryer|lavar\s?lo[iu]ça|cave\s?de\s?vinho|espremedor|juicer|ferro\s?de\s?engomar|ventoinha|fog[ãa]o|jarro|cafeteira|liquidificador/.test(hay)) {
    templatesPt = [
      `Comprei o ${shortName} aqui na AQUI TEM e superou as expectativas! Veio 100% selado na caixa original, funciona na perfeição e já facilitou muito o dia a dia cá em casa.`,
      `Excelente desempenho do ${shortName}. Muito prático, silencioso e com acabamento de alta qualidade. A entrega chegou no prazo combinado e bem embalada.`,
      `Recomendo totalmente o ${shortName}! Já estou a usar todos os dias e nota-se logo que é produto original. Atendimento rápido pelo WhatsApp.`
    ];
    templatesEn = [
      `Bought the ${shortName} from AQUI TEM and it exceeded expectations! Arrived 100% factory sealed and works flawlessly every day at home.`,
      `Great performance from the ${shortName}. Very practical, solid build quality, and delivered safely on schedule.`,
      `Highly recommend the ${shortName}! Using it daily and you can immediately tell it is genuine. Fast support via WhatsApp.`
    ];
  } else if (/smartwatch|rel[óo]gio|band|pulseira/.test(hay)) {
    templatesPt = [
      `O ${shortName} é ainda mais bonito pessoalmente! O ecrã tem excelente brilho, sincronizou num instante com o meu telemóvel e a bateria dura vários dias.`,
      `Muito satisfeito com o ${shortName}. Recebo todas as notificações e chamadas no pulso com clareza, e o acabamento é super confortável para usar o dia todo.`,
      `Produto 100% original! O ${shortName} chegou lacrado com todos os acessórios. Vale cada Kwanza pela qualidade e garantia.`
    ];
    templatesEn = [
      `The ${shortName} looks even better in person! Bright screen, instant phone pairing, and impressive multi-day battery life.`,
      `Very happy with the ${shortName}. Clear notifications on my wrist and super comfortable for all-day wear.`,
      `100% genuine product! The ${shortName} arrived factory sealed with all accessories. Worth every Kwanza.`
    ];
  } else if (/fone|auscultador|auricular|headphone|buds|open|coluna|speaker|microfone/.test(hay)) {
    templatesPt = [
      `Qualidade de som incrível no ${shortName}! Graves bem definidos, voz limpa nas chamadas e ligação estável sem falhas. Chegou super rápido.`,
      `Uso o ${shortName} todos os dias no trabalho e nos treinos. Muito confortável, excelente autonomia e embalagem original selada.`,
      `Valeu mesmo a pena comprar o ${shortName} na AQUI TEM. Áudio cristalino e entrega segura com acompanhamento do pedido.`
    ];
    templatesEn = [
      `Amazing sound quality on the ${shortName}! Punchy bass, clear calls, and rock-solid connection. Fast delivery too.`,
      `I use the ${shortName} daily for work and workouts. Super comfortable fit and genuine sealed packaging.`,
      `Really glad I got the ${shortName} from AQUI TEM. Crisp audio and reliable delivery.`
    ];
  } else if (/dvr|nvr|c[âa]mar|camera|vigi|cctv|sensor|fechadura|rg59|webcam/.test(hay)) {
    templatesPt = [
      `Instalámos o ${shortName} e a imagem é super nítida tanto de dia como à noite! Equipamento robusto, original e fácil de configurar.`,
      `Excelente investimento em segurança com o ${shortName}. Funciona de forma estável sem falhas e veio completo na caixa original.`,
      `Comprei o ${shortName} para o meu negócio em Luanda e fiquei muito satisfeito. Entrega rápida e suporte técnico atencioso.`
    ];
    templatesEn = [
      `Installed the ${shortName} and the video clarity is super sharp day and night! Solid genuine gear and easy setup.`,
      `Great security investment with the ${shortName}. Stable performance and arrived complete in original packaging.`,
      `Bought the ${shortName} for my business in Luanda and couldn't be happier. Fast delivery and helpful support.`
    ];
  } else if (/pos|terminal|scanner|impressora|plastificar|destruidora|contadora|glory|rato|mouse|teclado|caneta|mochila|hub|suporte|leitor/.test(hay)) {
    templatesPt = [
      `Equipamento de topo! O ${shortName} funciona com rapidez e precisão no nosso escritório. Chegou intacto, selado e pronto a trabalhar.`,
      `O ${shortName} tem uma qualidade de construção excelente para uso diário intensivo. Atendimento profissional da AQUI TEM e entrega pontual.`,
      `Já estamos a utilizar o ${shortName} todos os dias e o rendimento é impecável. Recomendo a quem procura material original e fiável em Angola.`
    ];
    templatesEn = [
      `Top-notch equipment! The ${shortName} runs smoothly and accurately in our office. Arrived sealed and ready to work.`,
      `The ${shortName} has solid build quality for heavy daily use. Professional service and timely delivery from AQUI TEM.`,
      `Using the ${shortName} every day with flawless results. Recommended for genuine reliable gear in Angola.`
    ];
  } else if (/carregador|cabo|power\s?bank|extens[ãa]o|bloco|enrolador|tomada|transformador|lanterna/.test(hay)) {
    templatesPt = [
      `O ${shortName} é super fiável e resistente! Carrega/funciona com total estabilidade sem aquecer. Produto original selado de fábrica.`,
      `Muito satisfeito com o ${shortName}. Material robusto de qualidade superior ao que se vê por aí, com entrega rápida aqui em Luanda.`,
      `Comprei o ${shortName} e resolveu logo o que precisava no dia a dia. Excelente relação qualidade-preço na AQUI TEM!`
    ];
    templatesEn = [
      `The ${shortName} is super reliable and sturdy! Stable performance without overheating. Genuine factory-sealed item.`,
      `Very pleased with the ${shortName}. Superior build quality and fast delivery in Luanda.`,
      `Got the ${shortName} and it works like a charm every day. Great value at AQUI TEM!`
    ];
  } else if (/secador|barbeador|aparador|manicure|unhas|calos|cabelo|tira\s?borbotos|difusor|aroma/.test(hay)) {
    templatesPt = [
      `Adorei o ${shortName}! Super prático, fácil de usar e dá resultados profissionais em minutos. Chegou selado e muito bem embalado.`,
      `O ${shortName} tem ótima potência e acabamento muito bonito. Já recomendei a familiares porque vale mesmo a pena.`,
      `Excelente compra! O ${shortName} cumpre tudo o que promete, é leve, resistente e foi entregue rapidamente em Luanda.`
    ];
    templatesEn = [
      `Love the ${shortName}! Super practical, easy to use, and gives great results in minutes. Arrived sealed and well packed.`,
      `The ${shortName} has great performance and sleek build. Already recommended it to family.`,
      `Excellent purchase! The ${shortName} delivers as promised and arrived quickly in Luanda.`
    ];
  } else {
    templatesPt = [
      `Excelente qualidade do ${shortName}! Produto 100% original, veio lacrado na caixa e cumpre exactamente o anunciado. Recomendo a AQUI TEM!`,
      `Muito satisfeito com a compra do ${shortName}. Funciona na perfeição desde o primeiro dia e a entrega em Luanda foi super rápida.`,
      `Vale cada Kwanza! O ${shortName} tem óptimo acabamento e resistência. Atendimento atencioso e compra totalmente segura.`
    ];
    templatesEn = [
      `Excellent quality on the ${shortName}! 100% genuine, factory sealed, and works exactly as described. Recommend AQUI TEM!`,
      `Very satisfied with the ${shortName}. Works flawlessly from day one and delivery in Luanda was super fast.`,
      `Worth every Kwanza! Great build quality on the ${shortName} and smooth customer service.`
    ];
  }

  const chosenTemplates = lang === 'en' ? templatesEn : templatesPt;
  const reviews = [];
  for (let i = 0; i < 3; i++) {
    const reviewer = ANGOLAN_REVIEWERS[(hash + i * 3) % ANGOLAN_REVIEWERS.length];
    reviews.push({
      id: `gen-${seedStr}-${i}`,
      name: reviewer.name,
      location: reviewer.location,
      avatar: reviewer.avatar,
      date: lang === 'en' ? `${2 + i * 3} days ago` : reviewer.date,
      rating: 5,
      verified: true,
      product: prodName,
      satisfactionRate: 98 + (i % 2),
      likes: reviewer.likes + ((hash + i) % 9),
      comment: chosenTemplates[i]
    });
  }
  return reviews;
}

export function getProductTestimonials(product, lang = 'pt') {
  if (!product) return [];

  const rawId = String(product.id || product.supabaseId || '').toLowerCase().trim();
  const rawSlug = String(product.slug || '').toLowerCase().trim();

  // 1. Apenas reutiliza avaliações manuais quando há correspondência EXACTA pelo ID ou slug do mesmo produto
  const exactMatched = TESTIMONIALS.filter(t => {
    const tPid = String(t.productId || '').toLowerCase().trim();
    const tSlug = String(t.productSlug || '').toLowerCase().trim();
    if (rawId && tPid === rawId) return true;
    if (rawSlug && tSlug === rawSlug) return true;
    return false;
  });

  if (exactMatched.length >= 2) {
    return exactMatched.map(item => ({
      ...getTranslatedTestimonial(item, lang),
      product: product.name || item.product
    }));
  }

  // 2. Para qualquer outro produto (novos e restantes), gera provas sociais 100% dedicadas AO MESMO PRODUTO
  return buildProductSpecificTestimonials(product, lang);
}
