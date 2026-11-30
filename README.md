# dear canih. | tienda de bowls personalizados

Sitio estático (HTML, CSS y JS sin dependencias ni build). Funciona abriendo `index.html` o publicado en GitHub Pages.

## Antes de publicar

1. El número de WhatsApp de la marca está en `js/config.js` (formato internacional, sin `+`). Cámbialo ahí si hace falta.

## Publicar en GitHub Pages

1. Crea un repositorio y sube todo el contenido de esta carpeta a la raíz.
2. En el repositorio: Settings, Pages, Source: `Deploy from a branch`, rama `main`, carpeta `/ (root)`.
3. En unos minutos queda en `https://TU-USUARIO.github.io/NOMBRE-DEL-REPO/`.

## Vista previa al compartir el link

Las etiquetas Open Graph están en `index.html` y la imagen es `assets/preview.png` (1200x1200). Las URLs son absolutas y asumen `https://dearcanih.github.io/`; si el repositorio se llama distinto, cambia esa base en `index.html`. WhatsApp y otras apps guardan la vista previa en caché: si cambias algo, tarda en actualizarse.

## Cómo funciona el envío

Una página estática no puede mandar una imagen por WhatsApp por sí sola. Al tocar "Enviar pedido por WhatsApp":

1. Se genera una imagen con todos los bowls configurados y el total.
2. Se abre una ventana con dos pasos: guardar la imagen y abrir WhatsApp con el resumen ya escrito.
3. El cliente adjunta la imagen en el chat.

## Cambiar datos

| Qué | Dónde |
| --- | --- |
| Número de WhatsApp, envío a Lima, límite del nombre, texto del banner negro (`promo`, vacío = sin banner) | `js/config.js` |
| Imagen de portada | `assets/portada.jpg` |
| Video del perrito (vertical para escritorio, horizontal para celular) | `assets/media/perrito-v.*` y `perrito-h.*` (mp4, webm y póster) |
| Colores (zona superior, inferior y texto) | `js/config.js`, lista `DC.COLORS` |
| Productos, precios, alturas, tamaños | `js/products.js` |
| Estilo, tipografías y colores de marca | `css/styles.css` (variables en `:root`) |

Para sumar un producto (placa, correa, collar) se agrega un objeto en `js/products.js`. Si hay más de una categoría en `DC.CATEGORIES`, el catálogo muestra filtros automáticamente.

## Nombre curvado

El nombre se proyecta sobre un cilindro para seguir la curva del bowl (`js/curve.js`). Los parámetros de cada producto están en `textArc` dentro de `js/products.js`. La fuente Cookies no trae Á É Í Ó Ú Ñ con forma, así que se arman con la letra base más el acento o la virgulilla de la propia fuente.

## Regenerar assets

`js/glyphs.js`, `js/bowls.js` y `js/logo.js` se generan con:

```
python3 tools/build_assets.py COOKIE1.TTF Splash-bowl.svg Petal-bowl.svg Dearcanih-logo.svg
```

Requiere Python 3 y `fonttools`. El archivo de la fuente Cookies no está en el repo: el sitio solo usa sus contornos ya convertidos.

## Tipografías

Poppins (SIL OFL), pesos 400, 500, 600 e itálicas 400 y 500, en `fonts/Poppins-*.woff2`. Licencia en `fonts/LICENSE-Poppins.txt`.

## Diseño V.1

- Inicio (#/): hero, banner azul con frases, "Nuestros productos", frase, Nosotros y galería "Tu mascota + Dearcanih". Textos en `DC.HOME` y fotos en `DC.MEDIA` (`js/config.js`).
- Producto (#/producto/splash, #/producto/petal): vista previa con nombre grabado, galería, color, tamaño con "Guía de tallas", "Añadir al carrito", "Comprar ahora" y acordeones. Datos en `js/products.js` (colores por producto, detalles, galería y tabla de la guía).
- Fotos: ver `assets/fotos/LEEME.md`. Si falta una foto, se muestra un fondo crema con el bowl dibujado.
- Skeletons: todas las fotos muestran un brillo crema mientras cargan; los botones de imagen del comprobante esperan a que la imagen esté lista.
- Micro interacciones: contador del carrito, botón "Añadido", panel lateral con entrada y salida, filas que se van al eliminar, acordeones, banner en movimiento, aparición al hacer scroll. Todo se apaga si el sistema tiene "reducir movimiento".

## Flujo de pedido
- Configurar → "Añadir al carrito" abre el panel "Tu carrito." → "Pedir ahora" (#/delivery) o "Ver carrito" (#/carrito).
- Delivery gratis desde S/ 90 (`freeShippingFrom`). Lima y Callao: S/ 15; otras provincias: se confirma por WhatsApp. Todo en `js/config.js`.
- "Realizar pedido" abre WhatsApp con el detalle y lleva a #/pedido-realizado (recibo en imagen, compartir/descargar). El carrito se vacía al realizar el pedido; el recibo queda guardado.
- Pie de página: Instagram, TikTok y Libro de Reclamaciones aparecen solo cuando pones sus URLs en `config.js` (`social`, `libroReclamaciones`).
- Provincias y distritos: `js/ubigeo.js` (generado con `tools/build_ubigeo.py`).
