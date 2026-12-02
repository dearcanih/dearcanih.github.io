/*
  Catálogo. Para sumar un producto nuevo (placa, correa, collar) se agrega un
  objeto aquí. Si hay más de una categoría, el catálogo muestra filtros solo.

  fields: qué campos personaliza el cliente: "name", "color", "size".
  textArc: curva del nombre grabado, en coordenadas del SVG del bowl.
*/
window.DC = window.DC || {};

DC.CATEGORIES = {
  bowls: "Bowls",
};

DC.PRODUCTS = [
  {
    id: "splash",
    category: "bowls",
    name: "Splash bowl",
    height: "8 cm",
    material: "Origen vegetal",
    includes: "Bowl de acero inoxidable",
    price: 55,
    // Por ahora solo sale el tamaño M de 875 ml. Para volver a vender 675 ml, agrégalo aquí y en guide.rows.
    sizes: ["875 ml"],
    fields: ["name", "color", "size"],
    colors: ["azul", "beige", "naranja", "tan", "rosa", "gris", "negro"],
    description: "Plato hecho con materiales resistentes de origen vegetal. Disponible en 3 tamaños y 7 colores. Incluye plato de acero inoxidable para fácil de retirar para su limpieza.",
    details: [["Alto", "8 cm"], ["Medidas", "19 x 19 cm"], ["Capacidad", "875 ml"], ["Material", "Origen vegetal"], ["Incluye", "Bowl de acero inoxidable"]],
    gallery: ["assets/splash/galeria-1.webp", "assets/splash/galeria-2.webp", "assets/splash/galeria-3.webp", "assets/splash/galeria-4.webp"],
    guide: {
      image: "assets/splash/medir.webp",
      pet: "mascota",
      height: "8 cm",
      steps: ["Ubica sus hombros: están en la parte más alta de su espalda, justo detrás del cuello.", "Mide hasta ahí: con tu perro parado en un piso plano, mide desde el piso hasta sus hombros."],
      rows: [["675 ml", "Perros de 10 hasta 25 kg", "20 cm a más"], ["875 ml", "Perros de 25 hasta 40 kg", "20 cm a más"]],
    },
    placeholder: "NOMBRE",
    cardColor: "azul",
    // cx/yc: centro del texto. R: radio del bowl a esa altura. ry: R por el seno
    // del ángulo de cámara. cap: alto de las mayúsculas. maxArc: largo máximo.
    textArc: { cx: 240, yc: 196, R: 205, ry: 72, cap: 44, maxArc: 415 },
  },
  {
    id: "petal",
    category: "bowls",
    name: "Petal bowl",
    height: "5.5 cm",
    material: "Origen vegetal",
    includes: "Bowl de acero inoxidable",
    price: 45,
    sizes: ["675 ml"],
    fields: ["color", "size"],
    // PENDIENTE: confirmar los 4 colores del Petal.
    colors: ["azul", "beige", "rosa", "gris"],
    description: "Plato con forma de flor, hecho con material resistente de origen vegetal. Incluye un bowl de acero inoxidable fácil de retirar para su limpieza.",
    details: [["Alto", "5.5 cm"], ["Medidas", "21 x 21 cm"], ["Capacidad", "675 ml"], ["Material", "Origen vegetal"], ["Incluye", "Bowl de acero inoxidable"]],
    gallery: ["assets/fotos/petal-gato-rosa.webp", "assets/fotos/petal-gato-negro.webp", "assets/fotos/petal-gato-azul.webp", "assets/fotos/card-petal.webp"],
    guide: {
      image: "assets/fotos/medir-gato.webp",
      pet: "mascota",
      height: "5.5 cm",
      // PENDIENTE: confirmar el rango de peso del Petal.
      rows: [["675 ml", "Perros de hasta 10 kg", "14 cm a más"]],
    },
    cardColor: "rosa",
  },
];

// Cuidados: igual para todos los bowls de material vegetal.
DC.CARE = [
  "Lava el bowl de acero con agua y jabón después de cada comida.",
  "Limpia la base con un paño húmedo y jabón neutro.",
  "No metas la base al lavavajillas ni al microondas: el calor la puede deformar.",
];
