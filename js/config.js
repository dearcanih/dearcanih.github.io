/* Ajustes de la tienda. Lo único que normalmente se toca está aquí. */
window.DC = window.DC || {};

DC.CONFIG = {
  // Número de WhatsApp de la marca en formato internacional, sin "+" ni espacios.
  // Perú: 51 + 9 dígitos. Ejemplo: "51999888777"
  // Si queda vacío, WhatsApp abre sin destinatario para que el cliente elija el chat.
  whatsapp: "51904854033",

  currency: "S/.",
  shippingLima: 15,
  nameMax: 12,

  // Delivery gratis desde este subtotal (aplica a Lima y provincias).
  freeShippingFrom: 90,
  // Provincias con envío fijo: Lima (1501) y Callao (0701), código INEI.
  flatShippingProvinces: ["1501", "0701"],

  // Promo del banner: el segundo bowl con descuento.
  // pct: % de descuento. Se aplica a UN solo bowl: el de menor precio entre los del carrito
  // (así, si mezclan Splash y Petal, el descuento cae en el más barato). repeat: true lo aplicaría a cada par.
  promo2: { pct: 15, repeat: false },
  // Códigos promocionales del Delivery ("Usa un código promocional"). Formato: { "CODIGO": porcentaje }.
  // Ejemplo: { "BIENVENIDO10": 10 }. Se aplica sobre el subtotal ya con la promo del segundo bowl.
  promoCodes: {},
  // Banner azul oscuro de arriba. Si "promo" queda vacío, el banner no se muestra.
  promo: "Llévate el segundo bowl con 15% de descuento",

  // Mensaje del enlace "Contacto".
  contactText: "Hola Dearcanih, tengo una consulta",

  // Footer. Los enlaces vacíos no se muestran.
  slogan: "Para cada momento a su lado.",
  signature: "love dearcanih",
  // Redes. Si un enlace queda vacío, ese botón no se muestra.
  // PENDIENTE: confirmar que estos sean los usuarios correctos.
  social: { instagram: "https://www.instagram.com/dearcanih/", tiktok: "https://www.tiktok.com/@dearcanih" },
  libroReclamaciones: "",
};

/*
  Colores. "up" = zona superior, "lo" = zona inferior, "tx" = texto grabado.
  El interior del bowl (borde claro y sombra) es fijo para todos los colores.
*/
DC.COLORS = [
  { id: "azul",    label: "Azul",    up: "#1762FE", lo: "#0050F7", tx: "#003BB7", sw: "#0064FF" },
  { id: "beige",   label: "Beige",   up: "#FBD9CF", lo: "#F8CDC1", tx: "#F29A81", sw: "#FFD7CE" },
  { id: "naranja", label: "Naranja", up: "#FD8B3F", lo: "#F67C2B", tx: "#E55B00", sw: "#FF8321" },
  { id: "tan",     label: "Tan",     up: "#716443", lo: "#6A5A34", tx: "#4D3E1B", sw: "#74633E" },
  { id: "rosa",    label: "Rosa",    up: "#FE727F", lo: "#FB5665", tx: "#EA1C2E", sw: "#FF667C" },
  { id: "gris",    label: "Gris",    up: "#D8D8DA", lo: "#CCCCCE", tx: "#ACACB1", sw: "#D8D8DA" },
  { id: "negro",   label: "Negro",   up: "#2D2B24", lo: "#24221B", tx: "#000000", sw: "#2D2B23" },
];

/*
  Textos del inicio (diseño V.1).
*/
DC.HOME = {
  heroTitle: "Para cada momento a su lado.",
  heroCta: "Ver productos",
  marquee: ["Dog mom, full time", "My heart has paws", "Proud dog DAD", "Good boy’s bowl", "Dinner is served", "Proud dog mom"],
  productsTitle: "Nuestros productos",
  quote: ["Diseñamos cosas para mascotas. Igual que hacen otras marcas, pero de otra forma.", "Más icónico, más contemporáneo.", "Más dearcanih."],
  aboutText: "En Dearcanih, creemos que los pequeños momentos con tu engreído merecen cuidado. Por eso diseñamos productos para su día a día, pensados para verse bien, solo para él. Cada pieza nace para acompañar su rutina y volverse parte de esos rincones donde pasan su vida juntos.",
  galleryTitle: "Tu mascota + Dearcanih",
  galleryCta: "Visitanos",
  footerText: "¿Quieres algo especial para tu engreído? Escríbenos y lo personalizamos.",
};

/*
  Fotos. Para cambiar una foto, reemplaza el archivo con el mismo nombre en assets/fotos/.
  Si una foto no existe, la web muestra un fondo crema con el bowl dibujado en su lugar.
  Las que están vacías ("") simplemente no se muestran.
  Lista completa y medidas sugeridas en assets/fotos/LEEME.md
*/
DC.MEDIA = {
  hero: "assets/home/hero.webp?v=2",
  // card de cada producto: foto normal (sin fondo) y foto al pasar el mouse
  cards: {
    splash: { img: "assets/home/card-splash.webp", hover: ["assets/home/perro-come.webp"] },
    petal: { img: "assets/home/card-petal.webp", hover: ["assets/home/hover-petal-bg.webp", "assets/home/hover-petal.webp"] },
  },
  // video al lado de las cards (sin sonido al inicio; el usuario puede activarlo)
  productVideo: { src: "assets/home/video-producto.mp4?v=3", poster: "assets/home/video-producto.webp" },
  quoteDog: "assets/home/dalmata.svg",   // animación del dálmata (SVG animado exportado del Figma)
  about: "assets/home/nosotros.webp",
  gallery: ["assets/home/galeria-1.webp", "assets/home/galeria-2.webp", "assets/home/galeria-3.webp", "assets/home/galeria-4.webp"],
  marqueeDog: "assets/home/perrito-cola.webp",  // GIF del Figma (convertido a WebP animado)
  signature: "assets/home/firma.svg",
  thanksDog: "assets/gracias.svg?v=3",
};
