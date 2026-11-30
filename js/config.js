/* Ajustes de la tienda. Lo único que normalmente se toca está aquí. */
window.DC = window.DC || {};

DC.CONFIG = {
  // Número de WhatsApp de la marca en formato internacional, sin "+" ni espacios.
  // Perú: 51 + 9 dígitos. Ejemplo: "51999888777"
  // Si queda vacío, WhatsApp abre sin destinatario para que el cliente elija el chat.
  whatsapp: "51904854033",

  currency: "S/",
  shippingLima: 15,
  nameMax: 12,

  // Delivery gratis desde este subtotal (aplica a Lima y provincias).
  freeShippingFrom: 90,
  // Provincias con envío fijo: Lima (1501) y Callao (0701), código INEI.
  flatShippingProvinces: ["1501", "0701"],

  // Banner azul oscuro de arriba. Si "promo" queda vacío, el banner no se muestra.
  promo: "Delivery gratis en pedidos desde S/ 90",

  // Mensaje del enlace "Contacto".
  contactText: "Hola Dearcanih, tengo una consulta",

  // Footer. Los enlaces vacíos no se muestran.
  slogan: "Para cada momento a su lado.",
  signature: "love dearcanih",
  // Redes. Si un enlace queda vacío, ese botón no se muestra.
  social: { instagram: "", tiktok: "" },
  libroReclamaciones: "",
};

/*
  Colores. "up" = zona superior, "lo" = zona inferior, "tx" = texto grabado.
  El interior del bowl (borde claro y sombra) es fijo para todos los colores.
*/
DC.COLORS = [
  { id: "azul",    label: "Azul",    up: "#1762FE", lo: "#0050F7", tx: "#003BB7" },
  { id: "beige",   label: "Beige",   up: "#FBD9CF", lo: "#F8CDC1", tx: "#F29A81" },
  { id: "naranja", label: "Naranja", up: "#FD8B3F", lo: "#F67C2B", tx: "#E55B00" },
  { id: "tan",     label: "Tan",     up: "#716443", lo: "#6A5A34", tx: "#4D3E1B" },
  { id: "rosa",    label: "Rosa",    up: "#FE727F", lo: "#FB5665", tx: "#EA1C2E" },
  { id: "gris",    label: "Gris",    up: "#D8D8DA", lo: "#CCCCCE", tx: "#ACACB1" },
  { id: "negro",   label: "Negro",   up: "#2D2B24", lo: "#24221B", tx: "#000000" },
];

/*
  Textos del inicio (diseño V.1).
*/
DC.HOME = {
  heroTitle: "Para cada momento a su lado.",
  heroCta: "Ver productos",
  marquee: ["Dog mom, full time", "My heart has paws", "Proud dog DAD", "Good boy's bowl", "Dinner is served", "Proud dog mom"],
  quote: "Solo hay uno, porque solo hay una mascota como la tuya.",
  aboutTitle: "Nosotros",
  aboutText: [
    "Hacemos accesorios personalizados para mascotas en Lima, Perú.",
    "Cada pedido tiene una mascota real detrás: no hay modelo ni stock, lo hacemos para la tuya.",
  ],
  galleryTitle: "Tu mascota + Dearcanih",
  footerText: "¿Quieres algo especial para tu engreído? Escríbenos y lo personalizamos.",
};

/*
  Fotos. Para cambiar una foto, reemplaza el archivo con el mismo nombre en assets/fotos/.
  Si una foto no existe, la web muestra un fondo crema con el bowl dibujado en su lugar.
  Las que están vacías ("") simplemente no se muestran.
  Lista completa y medidas sugeridas en assets/fotos/LEEME.md
*/
DC.MEDIA = {
  hero: "assets/fotos/hero.webp",
  cards: { splash: "assets/fotos/card-splash.webp", petal: "assets/fotos/card-petal.webp" },
  lifestyle: "assets/media/perrito-v",   // video (sin extensión: usa .webm, .mp4 y .jpg)
  quoteDog: "",          // ej. "assets/fotos/dalmata.gif"
  about: "assets/fotos/nosotros.webp",
  gallery: ["assets/fotos/splash-humita.webp", "assets/fotos/petal-gato-rosa.webp", "assets/fotos/splash-pistacho.webp", "assets/fotos/petal-gato-negro.webp"],
  marqueeDog: "",        // ej. "assets/fotos/perrito-cola.gif"
  signature: "",         // ej. "assets/fotos/firma.svg"
  thanksDog: "assets/gracias.svg",
};
