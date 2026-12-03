/* dear canih. | tienda de bowls personalizados. Sin dependencias, sin build. Diseño V.1 */
(function () {
  "use strict";

  var CONFIG = DC.CONFIG, COLORS = DC.COLORS, PRODUCTS = DC.PRODUCTS, BOWLS = DC.BOWLS, LOGO = DC.LOGO;
  var HOME = DC.HOME, MEDIA = DC.MEDIA;
  var KEY_CART = "dc-order-v1";
  var KEY_LAST = "dc-last-order-v1";
  var KEY_DELIV = "dc-delivery-v1";
  var REDUCED = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var app = document.getElementById("app");
  var draft = null;       // configuración en curso
  var editingId = null;   // id del item que se edita
  var lastTrigger = null;
  var nameFocused = false;
  var lastAddedId = null;

  /* ---------- utilidades ---------- */
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function money(n) { return CONFIG.currency + " " + Number(n).toFixed(2); }
  function colorById(id) { return COLORS.filter(function (c) { return c.id === id; })[0]; }
  function productById(id) { return PRODUCTS.filter(function (p) { return p.id === id; })[0]; }
  function colorsOf(p) {
    var ids = p.colors || COLORS.map(function (c) { return c.id; });
    return ids.map(colorById).filter(Boolean);
  }
  function hasField(p, f) { return p.fields.indexOf(f) !== -1; }
  function uid() { return "i" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function storeGet(k, fallback) { try { var v = localStorage.getItem(k); return v === null ? fallback : v; } catch (e) { return fallback; } }
  function storeSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* sin almacenamiento, sigue en memoria */ } }
  function plural(n, one, many) { return n + " " + (n === 1 ? one : many); }

  /* ---------- estado ---------- */
  function validItem(it) {
    var p = it && productById(it.productId);
    return !!(p && colorsOf(p).some(function (c) { return c.id === it.color; }) && p.sizes.indexOf(it.size) !== -1);
  }
  function loadJSON(store, k, fallback) {
    try { var v = JSON.parse(store.getItem(k)); return v === null || v === undefined ? fallback : v; } catch (e) { return fallback; }
  }
  var cart = (function () {
    var v; try { v = loadJSON(localStorage, KEY_CART, []); } catch (e) { v = []; }
    if (!Array.isArray(v)) return [];
    return v.filter(validItem).map(function (it) {
      it.qty = Math.min(99, Math.max(1, parseInt(it.qty, 10) || 1));
      if (!hasField(productById(it.productId), "name")) delete it.name;   // p. ej. el Petal ya no lleva nombre
      return it;
    });
  })();
  var delivery = (function () {
    var d = {};
    try { d = loadJSON(sessionStorage, KEY_DELIV, {}) || {}; } catch (e) { d = {}; }
    return { nombres: d.nombres || "", apellidos: d.apellidos || "", provId: d.provId || "", distrito: d.distrito || "",
             direccion: d.direccion || "", celular: d.celular || "", code: d.code || "" };
  })();
  function persist() { storeSet(KEY_CART, JSON.stringify(cart)); }
  function persistDelivery() { try { sessionStorage.setItem(KEY_DELIV, JSON.stringify(delivery)); } catch (e) { /* sin almacenamiento */ } }

  function cartCount() { return cart.reduce(function (a, it) { return a + it.qty; }, 0); }
  function sameConfig(a, b) {
    return a.productId === b.productId && a.color === b.color && a.size === b.size && (a.name || "") === (b.name || "");
  }
  function mergeDuplicates() {
    var out = [];
    cart.forEach(function (it) {
      var hit = out.filter(function (o) { return sameConfig(o, it); })[0];
      if (hit) hit.qty = Math.min(99, hit.qty + it.qty); else out.push(it);
    });
    cart = out;
  }

  var UB = DC.UBIGEO;
  function provById(id) { return UB.provs.filter(function (p) { return p[0] === id; })[0]; }
  function provLabel(p) { return p[1] + (p[2] !== p[1] ? ", " + p[2] : ""); }

  /* promo: segundo bowl con descuento */
  function bowlUnits() { return cartCount(); }
  /* descuento por línea: el producto de menor precio (si empatan, el último agregado) */
  function lineDiscounts(items) {
    var P = CONFIG.promo2, res = items.map(function () { return 0; });
    if (!P || !P.pct) return res;
    var units = [];
    items.forEach(function (it, i) { var p = productById(it.productId); if (!p) return; for (var k = 0; k < it.qty; k++) units.push({ i: i, pr: p.price }); });
    if (units.length < 2) return res;
    units.sort(function (a, b) { return b.pr - a.pr || a.i - b.i; });
    var pick = P.repeat ? units.filter(function (u, j) { return j % 2 === 1; }) : [units[units.length - 1]];
    pick.forEach(function (u) { res[u.i] += u.pr * P.pct / 100; });
    return res.map(function (d) { return Math.round(d * 100) / 100; });
  }
  function promoDiscount() {
    return Math.round(lineDiscounts(cart).reduce(function (a, d) { return a + d; }, 0) * 100) / 100;
  }
  function discLabel(items) {
    var P = CONFIG.promo2 || { pct: 15 }, ld = lineDiscounts(items), names = [];
    ld.forEach(function (d, i) { if (d) { var p = productById(items[i].productId); if (p && names.indexOf(p.name) === -1) names.push(p.name); } });
    return "Descuento " + P.pct + "%" + (names.length ? " · " + names.join(", ") : "");
  }
  var discSeen = {};   // para animar la raya solo cuando el descuento aparece
  function linePriceHTML(it, gross, d, cls) {
    if (!d) { delete discSeen[it.id]; return '<p class="' + cls + '">' + money(gross) + "</p>"; }
    var key = d + "|" + gross, anim = discSeen[it.id] !== key ? " anim" : "";
    discSeen[it.id] = key;
    var note = it.qty > 1 ? '<span class="disc-note">' + CONFIG.promo2.pct + "% en 1 unidad</span>" : "";
    return '<p class="' + cls + ' has-disc' + anim + '"><s aria-label="Antes ' + money(gross) + '">' + money(gross) + "</s> <span>" + money(gross - d) + "</span>" + note + "</p>";
  }
  function codeValue(c) {
    if (!c) return 0;
    var codes = CONFIG.promoCodes || {}, key = String(c).trim().toUpperCase();
    for (var k in codes) { if (k.toUpperCase() === key) return Number(codes[k]) || 0; }
    return 0;
  }
  function totals() {
    var gross = cart.reduce(function (a, it) { return a + productById(it.productId).price * it.qty; }, 0);
    var disc = promoDiscount();
    var codePct = codeValue(delivery.code);
    var codeAmt = codePct ? Math.round((gross - disc) * codePct) / 100 : 0;
    var sub = Math.round((gross - disc - codeAmt) * 100) / 100;
    var free = cart.length > 0 && sub >= CONFIG.freeShippingFrom;
    var mode, ship = null;
    if (free) { mode = "free"; ship = 0; }
    else if (!delivery.provId) mode = "select";
    else if (CONFIG.flatShippingProvinces.indexOf(delivery.provId) !== -1) { mode = "flat"; ship = CONFIG.shippingLima; }
    else mode = "confirm";
    return { gross: gross, disc: disc, code: codePct ? { name: delivery.code, pct: codePct, amt: codeAmt } : null, sub: sub, ship: ship, mode: mode, total: ship === null ? null : sub + ship,
             missing: Math.max(0, CONFIG.freeShippingFrom - sub), free: free };
  }
  function shipText(t) {
    return { free: "Gratis", flat: money(t.ship || 0), select: "Elige tu provincia", confirm: "Por cotizar" }[t.mode];
  }
  function totalText(t) { return t.total === null ? money(t.sub) + " + envío" : money(t.total); }

  var MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  function fmtDate(ts) { var d = new Date(ts); return d.getDate() + " " + MONTHS[d.getMonth()] + ". " + d.getFullYear(); }
  function fmtTime(ts) {
    var d = new Date(ts), h = d.getHours(), m = d.getMinutes();
    return (h % 12 || 12) + ":" + (m < 10 ? "0" : "") + m + " " + (h < 12 ? "a.m." : "p.m.");
  }
  function titleCase(s) {
    return s.trim().toLowerCase().replace(/(^|\s)([a-záéíóúüñ])/g, function (m, a, b) { return a + b.toUpperCase(); });
  }

  /* ---------- íconos (trazo de 1.5px, puntas redondeadas) ---------- */
  function icon(paths, cls) {
    return '<svg class="ic' + (cls ? " " + cls : "") + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + paths + "</svg>";
  }
  var IC = {
    close: icon('<path d="M6 6l12 12M18 6L6 18"/>'),
    chevron: icon('<path d="M6 9l6 6 6-6"/>'),
    left: icon('<path d="M19 12H5M11 6l-6 6 6 6"/>'),
    right: icon('<path d="M5 12h14M13 6l6 6-6 6"/>'),
    plus: icon('<path d="M12 5v14M5 12h14"/>'),
    minus: icon('<path d="M5 12h14"/>'),
    check: icon('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
    edit: icon('<path d="M14.1 5.9l4 4M4 20l1-4.6L15.6 4.8a2 2 0 0 1 2.8 0l.8.8a2 2 0 0 1 0 2.8L8.6 19 4 20Z"/>'),
    trash: icon('<path d="M19.5 5.5l-.6 10c-.2 2.6-.3 3.9-.9 4.8a4 4 0 0 1-1.2 1.1c-1 .6-2.2.6-4.8.6s-3.9 0-4.8-.6a4 4 0 0 1-1.2-1.1c-.7-.9-.7-2.2-.9-4.8l-.6-10M3 5.5h18M16 5.5l-.7-1.4c-.5-1-.7-1.4-1.1-1.7l-.3-.2C13.6 2 13.1 2 12 2s-1.6 0-2 .2l-.3.2c-.4.3-.6.8-1 1.7L8 5.5M9.5 16.5v-6M14.5 16.5v-6"/>'),
    tag: icon('<path d="M2.6 13.1c-.8-.9-.8-2.3 0-3.3L9.7 2.7c.6-.6 1.4-.8 2.2-.8l6.5.4c1.8.1 3.2 1.5 3.3 3.3l.4 6.5c0 .8-.2 1.6-.8 2.2l-7.1 7.1c-.9.9-2.4.9-3.3 0l-8.3-8.3Z"/><circle cx="16.5" cy="7.5" r="1.5"/>'),
    cart: icon('<path d="M2.5 9.5h19l-1.3 7.8c-.4 2.7-.7 4-1.6 4.8-1 .8-2.3.8-5 .8h-3.2c-2.7 0-4 0-5-.8-.9-.8-1.2-2.1-1.6-4.8L2.5 9.5Z"/><path d="M12 13.5v4M16 13.5v4M8 13.5v4M18 9.5l-3-5M6 9.5l3-5"/>'),
    calendar: icon('<path d="M16 2v4M8 2v4M3 10h18"/><rect x="3" y="4" width="18" height="18" rx="4"/>'),
    clock: icon('<circle cx="12" cy="12" r="10"/><path d="M12 8v4l2 2"/>'),
    pin: icon('<path d="M12 2c4 0 7.5 3.4 7.5 7.6 0 4.2-3.5 7.2-6.7 9.2a1.6 1.6 0 0 1-1.6 0C8 16.8 4.5 13.8 4.5 9.6 4.5 5.4 8 2 12 2Z"/><circle cx="12" cy="9.5" r="3"/>'),
    external: icon('<path d="M14 3h7v7M21 3l-9 9M18 14v3c0 2.2 0 3.3-.7 4-.7.7-1.8.7-4 .7H7c-2.2 0-3.3 0-4-.7-.7-.7-.7-1.8-.7-4v-6c0-2.2 0-3.3.7-4 .7-.7 1.8-.7 4-.7h3"/>'),
    download: icon('<path d="M3 17c0 .9 0 1.4.1 1.8a3 3 0 0 0 2.1 2.1c.4.1.9.1 1.8.1h10c.9 0 1.4 0 1.8-.1a3 3 0 0 0 2.1-2.1c.1-.4.1-.9.1-1.8M16.5 11.5S13.2 16 12 16s-4.5-4.5-4.5-4.5M12 15V3"/>'),
    instagram: icon('<rect x="2.5" y="2.5" width="19" height="19" rx="5.5"/><circle cx="12" cy="12" r="4.2"/><path d="M17.5 6.5h.01"/>'),
    tiktok: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M16.6 2h-3.3v13.3a2.9 2.9 0 1 1-2.9-2.9c.3 0 .6 0 .9.1V9.1a6.2 6.2 0 1 0 5.3 6.2V8.6a7.6 7.6 0 0 0 4.4 1.4V6.7a4.4 4.4 0 0 1-4.4-4.7Z"/></svg>',
    whatsapp: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M14.25 16.5A6.76 6.76 0 0 1 7.5 9.75a2.25 2.25 0 0 1 1.81-2.2l1.07 2.15-.91 1.37a.75.75 0 0 0-.07.7 5.1 5.1 0 0 0 2.83 2.83.75.75 0 0 0 .7-.06l1.38-.92 2.15 1.08a2.25 2.25 0 0 1-2.2 1.8ZM12 2.25a9.75 9.75 0 0 0-8.61 14.33l-1.06 3.19a1.5 1.5 0 0 0 1.9 1.9l3.19-1.07A9.75 9.75 0 1 0 12 2.25Zm0 18a8.2 8.2 0 0 1-4.13-1.1.75.75 0 0 0-.61-.07l-3.51 1.17 1.17-3.5a.75.75 0 0 0-.06-.62A8.25 8.25 0 1 1 12 20.25Z"/></svg>',
  };
  // íconos exportados del UI kit de Figma (20 px)
  function fig(paths, cls) { return '<svg class="ic' + (cls ? " " + cls : "") + '" viewBox="0 0 20 20" aria-hidden="true">' + paths + "</svg>"; }
  IC.fClose = fig('<path fill="currentColor" d="M15.3 3.64a.75.75 0 0 1 1.06 1.06L11.06 10l5.3 5.3a.75.75 0 0 1-1.06 1.06L10 11.06l-5.3 5.3a.75.75 0 0 1-1.06-1.06L8.94 10l-5.3-5.3A.75.75 0 0 1 4.7 3.64L10 8.94l5.3-5.3Z"/>');
  IC.fEdit = fig('<path fill="currentColor" fill-rule="evenodd" d="M13.32 3.28a2.42 2.42 0 0 1 3.4 3.4l-1.17 1.17-6.87 6.86c-.83.84-1.35 1.37-2 1.72-.35.2-.88.37-1.4.52-.55.15-1.18.3-1.77.44a.75.75 0 0 1-.9-.9c.14-.6.29-1.23.44-1.77.13-.46.27-.92.44-1.27l.07-.14c.36-.65.88-1.16 1.73-2l6.86-6.86 1.17-1.17ZM5.77 12.96c-.49.5-.72.77-.9 1.08-.1.18-.23.55-.38 1.08l-.13.52.52-.13c.53-.15.9-.28 1.07-.38.42-.23.77-.57 1.66-1.47l6.34-6.33-1.28-1.28-6.9 6.91Zm9.88-8.61a.94.94 0 0 0-1.27 0l-.64.64 1.28 1.27.64-.64a.94.94 0 0 0 0-1.27Z"/><path fill="currentColor" d="M14.17 15.92a.75.75 0 0 1 0 1.5h-5a.75.75 0 0 1 0-1.5h5Z"/>');
  IC.fTrash = fig('<path fill="currentColor" d="M7.92 8.42c.41 0 .75.33.75.75v5a.75.75 0 0 1-1.5 0v-5c0-.42.33-.75.75-.75Zm4.16 0c.42 0 .75.33.75.75v5a.75.75 0 0 1-1.5 0v-5c0-.42.34-.75.75-.75Z"/><path fill="currentColor" fill-rule="evenodd" d="M10 .92c.43 0 .81 0 1.12.02.32.03.63.1.94.25l.26.16.21.16c.26.23.43.5.57.8l.2.47.22.56.33.9h3.65a.75.75 0 0 1 0 1.5h-.55l-.5 7.94c-.07 1.09-.12 1.98-.26 2.68-.14.72-.38 1.34-.9 1.83-.52.49-1.16.7-1.88.79-.71.09-1.6.09-2.7.09H9.29c-1.1 0-1.99 0-2.7-.1-.72-.09-1.36-.3-1.88-.78-.52-.5-.76-1.11-.9-1.83-.14-.7-.19-1.59-.26-2.68l-.5-7.94H2.5a.75.75 0 0 1 0-1.5h3.65l.33-.9c.15-.4.29-.75.42-1.03.14-.3.31-.57.57-.8.14-.1.28-.21.44-.3.3-.16.62-.22.94-.25.31-.02.69-.02 1.12-.02ZM5.04 13.6c.07 1.13.12 1.9.24 2.49.1.56.25.83.45 1.03.2.18.49.31 1.05.39.59.07 1.37.08 2.5.08h1.44c1.13 0 1.91-.01 2.5-.08.56-.08.85-.2 1.05-.4.2-.19.35-.46.46-1.02.11-.58.16-1.36.23-2.49l.5-7.85H4.54l.5 7.85ZM10 2.42c-.46 0-.76 0-.98.02-.2.02-.3.05-.37.08a1.3 1.3 0 0 0-.2.14 1.1 1.1 0 0 0-.2.31c-.1.21-.2.49-.37.92l-.14.37h4.51l-.14-.37-.2-.54-.17-.38a1.1 1.1 0 0 0-.2-.31 1.3 1.3 0 0 0-.2-.14c-.06-.03-.16-.06-.36-.08a12 12 0 0 0-.98-.02Z"/>');
  IC.fMinus = fig('<path fill="currentColor" d="M16.67 9.25a.75.75 0 0 1 0 1.5H3.33a.75.75 0 0 1 0-1.5h13.34Z"/>');
  IC.fPlus = fig('<path fill="currentColor" d="M10 2.58c.41 0 .75.34.75.75v5.92h5.92a.75.75 0 0 1 0 1.5h-5.92v5.92a.75.75 0 0 1-1.5 0v-5.92H3.33a.75.75 0 0 1 0-1.5h5.92V3.33c0-.41.34-.75.75-.75Z"/>');
  var ARROW_L = '<path fill="currentColor" d="M8.72 4.4a.75.75 0 0 1 .89 1.2l-.02.01-.05.04-.15.11-.56.43c-.46.36-1.08.85-1.69 1.38-.61.54-1.21 1.1-1.65 1.59l-.08.09h10.4a.75.75 0 0 1 0 1.5H5.43l.08.09c.44.5 1.04 1.05 1.65 1.59.61.53 1.23 1.02 1.69 1.38l.56.43.15.11.05.04.01.01a.75.75 0 0 1-.89 1.2l-.01-.01-.02-.01-.05-.04-.16-.12-.58-.44c-.47-.37-1.11-.88-1.75-1.44a17.7 17.7 0 0 1-1.79-1.73c-.25-.28-.48-.57-.65-.85-.14-.23-.28-.52-.31-.84L3.42 10l.01-.14c.03-.32.17-.61.31-.84.17-.28.4-.57.65-.85.5-.57 1.15-1.18 1.79-1.73.64-.56 1.28-1.07 1.75-1.44l.58-.44.16-.12.05-.04.02-.01Z"/>';
  IC.fLeft = fig(ARROW_L);
  IC.fRight = fig(ARROW_L, "flip");

  IC.ruler = '<svg class="ic" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.4167 12.25L22.75 14.5833M16.3333 16.3333L18.6667 18.6667M12.25 20.4167L14.5833 22.75"/><path d="M12.2913 5.4572C13.8835 3.86504 14.6796 3.06895 15.5677 2.7011C16.7517 2.21064 18.0822 2.21064 19.2664 2.7011C20.1544 3.06895 20.9505 3.86504 22.5426 5.4572C24.1348 7.04936 24.9309 7.84545 25.2987 8.73352C25.7892 9.91761 25.7892 11.2481 25.2987 12.4322C24.9309 13.3202 24.1348 14.1164 22.5426 15.7085L15.7085 22.5426C14.1164 24.1348 13.3202 24.9309 12.4322 25.2987C11.2481 25.7892 9.91761 25.7892 8.73352 25.2987C7.84545 24.9309 7.04936 24.1348 5.4572 22.5426C3.86504 20.9505 3.06895 20.1544 2.7011 19.2664C2.21064 18.0822 2.21064 16.7517 2.7011 15.5677C3.06895 14.6796 3.86504 13.8835 5.4572 12.2913L12.2913 5.4572Z"/></svg>';
  IC.basket = '<svg class="ic" viewBox="0 0 20 20" aria-hidden="true"><path fill="currentColor" d="M6.667 9.667c.414 0 .75.336.75.75v3.333a.75.75 0 0 1-1.5 0v-3.333c0-.414.336-.75.75-.75Zm3.333 0c.414 0 .75.336.75.75v3.333a.75.75 0 0 1-1.5 0v-3.333c0-.414.336-.75.75-.75Zm3.333 0c.414 0 .75.336.75.75v3.333a.75.75 0 0 1-1.5 0v-3.333c0-.414.336-.75.75-.75Z"/><path fill="currentColor" fill-rule="evenodd" d="M12.114 2.273a.75.75 0 0 1 1.03.258l2.28 3.803h3.326a.75.75 0 0 1 0 1.5h-.198l-.866 5.195c-.163.979-.296 1.781-.483 2.41-.193.648-.468 1.198-.97 1.624-.503.426-1.092.607-1.763.69-.65.082-1.464.081-2.456.081H7.985c-.992 0-1.806 0-2.456-.08-.67-.084-1.26-.265-1.763-.691-.502-.426-.777-.977-.97-1.625-.187-.628-.32-1.43-.483-2.409l-.866-5.195H1.25a.75.75 0 0 1 0-1.5h3.325l2.282-3.803a.75.75 0 1 1 1.287.772L6.325 6.334h7.35l-1.819-3.031a.75.75 0 0 1 .258-1.03ZM3.793 12.782c.17 1.016.286 1.71.44 2.228.148.497.307.742.503.908l.077.06c.19.135.451.23.902.287.536.067 1.24.068 2.27.068h4.029c1.03 0 1.734-.001 2.27-.068.515-.065.782-.18.979-.347.196-.167.354-.411.502-.908.155-.518.271-1.212.44-2.228l.826-4.948H2.969l.824 4.948Z"/></svg>';
  var DOT = '<span class="dot" aria-hidden="true"></span>';
  function heading(tag, text, cls) { return "<" + tag + ' class="ttl' + (cls ? " " + cls : "") + '">' + esc(text) + DOT + "</" + tag + ">"; }

  /* ---------- SVG del bowl ---------- */
  function bowlSVG(productId, colorId, name, opts) {
    opts = opts || {};
    var p = productById(productId), c = colorById(colorId), b = BOWLS[productId];
    var hasName = hasField(p, "name");
    var inner = b.inner;
    var tx = "";
    if (opts.standalone) {
      inner = inner.replace(/class="up"/g, 'fill="' + c.up + '"').replace(/class="lo"/g, 'fill="' + c.lo + '"');
      if (hasName && name) tx = '<path fill="' + c.tx + '" d="' + DC.namePath(name, p.textArc) + '"/>';
      var w = opts.width || b.w;
      return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + b.vb + '" width="' + w + '" height="' + Math.round(w * b.h / b.w) + '">' + inner + tx + "</svg>";
    }
    if (hasName) tx = '<path class="tx" d=""/>';
    return '<svg class="bowl" viewBox="' + b.vb + '" role="img" aria-label="' + esc(p.name) + '" style="--up:' + c.up + ";--lo:" + c.lo + ";--tx:" + c.tx + '">' + inner + tx + "</svg>";
  }
  function inlineStatic(productId, colorId, name) {
    return bowlSVG(productId, colorId, name, { standalone: true }).replace(/ width="\d+(\.\d+)?" height="\d+"/, "");
  }

  /* ---------- fotos con skeleton y reemplazo si falta el archivo ---------- */
  var PH_COLORS = ["azul", "naranja", "rosa", "beige", "tan", "gris"], phIdx = 0;
  window.DCimg = {
    ok: function (img) { img.parentNode.classList.add("ok"); },
    fail: function (img) {
      var box = img.parentNode;
      if (box.getAttribute("data-hide") === "1") { box.hidden = true; return; }
      var pid = box.getAttribute("data-pid") || "splash";
      box.classList.add("ok", "ph");
      box.innerHTML = '<div class="ph-art">' + inlineStatic(pid, PH_COLORS[phIdx++ % PH_COLORS.length], "") + "</div>";
    },
  };
  function media(src, alt, cls, opts) {
    opts = opts || {};
    return '<div class="media' + (cls ? " " + cls : "") + '"' + (opts.hide ? ' data-hide="1"' : "") + (opts.pid ? ' data-pid="' + opts.pid + '"' : "") + ">" +
      '<img src="' + esc(src) + '" alt="' + esc(alt || "") + '"' + (opts.eager ? ' fetchpriority="high"' : ' loading="lazy"') + ' decoding="async"' +
      ' onload="DCimg.ok(this)" onerror="DCimg.fail(this)"></div>';
  }
  function hydrateMedia(root) {
    // imágenes que ya estaban en caché antes de enganchar el onload
    (root || document).querySelectorAll(".media img").forEach(function (im) {
      if (im.complete) { if (im.naturalWidth) DCimg.ok(im); else DCimg.fail(im); }
    });
  }

  /* ---------- aparición al hacer scroll ---------- */
  var io = ("IntersectionObserver" in window && !REDUCED) ? new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
  }, { rootMargin: "0px 0px -8% 0px" }) : null;
  function reveal(root) {
    (root || document).querySelectorAll(".rv:not(.in)").forEach(function (el, i) {
      if (io) { el.style.setProperty("--d", (i % 4) * 70 + "ms"); io.observe(el); } else el.classList.add("in");
    });
  }

  /* ---------- cabecera ---------- */
  document.getElementById("logo").innerHTML = '<svg viewBox="' + LOGO.vb + '" aria-hidden="true">' + LOGO.inner + "</svg>";
  (function () {
    var pr = document.getElementById("promo");
    if (pr && CONFIG.promo) { pr.textContent = CONFIG.promo; pr.hidden = false; }
  })();
  var shownCount = null;
  function updateHeader() {
    var n = cartCount(), b = document.getElementById("cart-count");
    b.textContent = n > 99 ? "99+" : n;
    b.classList.toggle("zero", n === 0);
    document.getElementById("cartbtn").setAttribute("aria-label", "Ir al carrito, " + plural(n, "producto", "productos"));
    if (shownCount !== null && n !== shownCount && !REDUCED) {
      b.classList.remove("bump"); void b.offsetWidth; b.classList.add("bump");
    }
    shownCount = n;
  }
  function toast(msg) {
    var t = document.getElementById("toast");
    t.textContent = msg;
    t.classList.add("on");
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.classList.remove("on"); }, 2600);
  }
  function setMenu(open) {
    var nav = document.getElementById("nav"), btn = nav.querySelector(".nav-menu");
    nav.classList.toggle("open", open);
    btn.setAttribute("aria-expanded", open);
    btn.setAttribute("aria-label", open ? "Cerrar menú" : "Abrir menú");
  }
  function setNavH() { var n = document.getElementById("nav"); if (n) document.documentElement.style.setProperty("--navh", n.offsetHeight + "px"); }
  window.addEventListener("resize", setNavH); setTimeout(setNavH, 0);
  window.addEventListener("scroll", function () {
    document.getElementById("nav").classList.toggle("scrolled", window.scrollY > 40);
  }, { passive: true });

  /* ---------- inicio (diseño V.1, frame "Landing") ---------- */
  function priceTight(n) { return "S/" + Number(n).toFixed(2); }
  function marqueeHTML() {
    var gif = function () {
      return MEDIA.marqueeDog ? '<img class="mq-dog" src="' + esc(MEDIA.marqueeDog) + '" alt="" width="48" height="32">' : '<i class="mq-sep" aria-hidden="true"></i>';
    };
    var seq = HOME.marquee.map(function (t) { return "<span>" + esc(t) + "</span>" + gif(); }).join("");
    return '<section class="marquee" aria-label="Frases de dearcanih"><div class="mq-track"><div class="mq-seq">' + seq + '</div><div class="mq-seq" aria-hidden="true">' + seq + "</div></div></section>";
  }
  function productCard(p) {
    var cols = colorsOf(p), m = (MEDIA.cards && MEDIA.cards[p.id]) || {};
    var art = m.img
      ? '<div class="flo-x"><div class="flo-y"><div class="flo-r"><img src="' + esc(m.img) + '" alt="" loading="lazy" decoding="async" onload="this.closest(\'.pc-img\').classList.add(\'ok\')"></div></div></div>'
      : '<div class="ph-art">' + inlineStatic(p.id, p.cardColor, "") + "</div>";
    var hover = (m.hover || []).map(function (src, i) { return '<img class="h' + i + '" src="' + esc(src) + '" alt="" loading="lazy" decoding="async">'; }).join("");
    return '<a class="pcard rv" href="#/producto/' + p.id + '" aria-label="' + esc(p.name) + ", " + plural(cols.length, "color", "colores") + ", " + money(p.price) + '">' +
      '<div class="pc-def"><div class="pc-top"><span class="tag">' + esc(DC.CATEGORIES[p.category]) + "</span></div>" +
      '<div class="pc-img pc-' + p.id + '">' + art + "</div>" +
      '<div class="pc-info"><p class="pc-cols">' + plural(cols.length, "color", "colores") + '</p><div class="pc-row"><h3>' + esc(p.name) + "</h3><b>" + priceTight(p.price) + "</b></div></div></div>" +
      '<div class="pc-hov" aria-hidden="true">' + hover + '<span class="pc-btn">Personalizar' + IC.right + "</span></div></a>";
  }
  var IC_SOUND_OFF = icon('<path d="M11 5 6 9H3v6h3l5 4V5Z"/><path d="m22 9-6 6M16 9l6 6"/>');
  var IC_SOUND_ON = icon('<path d="M11 5 6 9H3v6h3l5 4V5Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>');
  function videoHTML() {
    var v = MEDIA.productVideo;
    if (!v) return "";
    return '<div class="media vbox"><video id="pvid" muted loop playsinline preload="metadata" poster="' + esc(v.poster) + '" aria-label="Un cocker descansando en el pasto">' +
      '<source src="' + esc(v.src) + '" type="video/mp4"></video>' +
      '<button type="button" class="vsound" data-act="toggle-sound" aria-pressed="false" aria-label="Activar sonido">' + IC_SOUND_OFF + "</button></div>";
  }
  function mountVideo() {
    var v = document.getElementById("pvid");
    if (!v) return;
    v.muted = true;
    var box = v.parentNode;
    var ok = function () { box.classList.add("ok"); };
    v.addEventListener("loadeddata", ok); v.addEventListener("canplay", ok);
    setTimeout(ok, 3000);
    var play = function () { var pr = v.play && v.play(); if (pr && pr.catch) pr.catch(function () {}); };
    // solo se reproduce cuando está a la vista (ahorra datos y batería)
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting) { if (!REDUCED || !v.muted) play(); } else v.pause(); });
      }, { threshold: 0.25 }).observe(v);
    } else if (!REDUCED) play();
  }
  function toggleSound(btn) {
    var v = document.getElementById("pvid"); if (!v) return;
    v.muted = !v.muted;
    if (!v.muted && v.paused) { var pr = v.play(); if (pr && pr.catch) pr.catch(function () {}); }
    btn.setAttribute("aria-pressed", String(!v.muted));
    btn.setAttribute("aria-label", v.muted ? "Activar sonido" : "Silenciar");
    btn.innerHTML = v.muted ? IC_SOUND_OFF : IC_SOUND_ON;
  }
  function socialLink() {
    return CONFIG.social.instagram || CONFIG.social.tiktok || waBase(CONFIG.contactText);
  }
  function viewHome() {
    var gallery = (MEDIA.gallery || []).map(function (src) { return '<div class="rv">' + media(src, "Mascota con su bowl dear canih.", "") + "</div>"; }).join("");
    app.innerHTML =
      '<section class="hero">' +
      '<div class="hero-img">' + media(MEDIA.hero, "Un cocker echado junto a su bowl dear canih. con su nombre grabado", "", { eager: true }) + "</div>" +
      '<div class="hero-txt"><div class="hero-stripes" aria-hidden="true">' + Array.apply(null, Array(17)).map(function (_, i) { return '<i style="animation-delay:' + i * 35 + 'ms"></i>'; }).join("") + "</div>" +
      '<div class="hero-in"><h1>' + esc(HOME.heroTitle) + "</h1>" +
      '<a class="btn primary lg hero-cta" href="#/" data-act="go-section" data-target="productos">' + esc(HOME.heroCta) + IC.right + "</a></div></div></section>" +
      marqueeHTML() +
      '<section class="home-products" id="productos" tabindex="-1"><h2 class="h-it rv">' + esc(HOME.productsTitle) + "</h2>" +
      '<div class="shelf">' + PRODUCTS.map(productCard).join("") +
      '<div class="shelf-photo rv">' + videoHTML() + "</div></div></section>" +
      '<section class="quote"><p class="rv">' + HOME.quote.map(esc).join("<br>") + "</p>" +
      (MEDIA.quoteDog ? '<img class="quote-dog" src="' + esc(MEDIA.quoteDog) + '" alt="" width="296" height="272" loading="lazy" decoding="async">' : "") + "</section>" +
      '<section class="about" id="nosotros" tabindex="-1"><div class="about-img rv">' + media(MEDIA.about, "Cachorro jugando panza arriba", "") + "</div>" +
      '<p class="about-txt rv">' + esc(HOME.aboutText) + "</p></section>" +
      (gallery ? '<section class="gal"><div class="gal-h"><h2 class="h-it rv">' + esc(HOME.galleryTitle) + "</h2>" +
        '<a class="btn outline lg" href="' + esc(socialLink()) + '" target="_blank" rel="noopener">' + esc(HOME.galleryCta) + IC.right + "</a></div>" +
        '<div class="gal-grid">' + gallery + "</div></section>" : "");
    mountVideo();
  }

  /* ---------- producto ---------- */
  function sanitizeName(raw) {
    // Mayúsculas y minúsculas, tildes y Ñ. Sin números ni símbolos.
    return raw.normalize("NFC").replace(/[^A-Za-zÁÉÍÓÚáéíóúÑñ ]/g, "").replace(/ {2,}/g, " ").replace(/^ /, "");
  }
  function accordion(id, title, body) {
    return '<div class="acc"><h3><button type="button" class="acc-h" data-act="acc" aria-expanded="false" aria-controls="' + id + '">' + esc(title) +
      '<span class="acc-ic" aria-hidden="true"></span></button></h3><div class="acc-b" id="' + id + '" role="region"><div class="acc-in">' + body + "</div></div></div>";
  }

  function viewProduct(pid, editId) {
    var p = productById(pid);
    if (!p) { viewNotFound("No encontramos ese producto."); return; }
    var item = editId ? cart.filter(function (i) { return i.id === editId; })[0] : null;
    var cols = colorsOf(p);
    var pref = p.startColor || p.cardColor;
    var startColor = cols.some(function (c) { return c.id === pref; }) ? pref : cols[0].id;
    draft = item
      ? { productId: item.productId, color: item.color, size: item.size, name: item.name || "" }
      : { productId: p.id, color: startColor, size: p.sizes[0], name: "" };
    editingId = item ? item.id : null;
    nameFocused = false;

    var form = "";
    if (hasField(p, "name")) {
      form += '<div class="fld"><label class="fld-l" for="name">Nombre</label>' +
        '<div class="fld-group"><input id="name" class="field" type="text" autocomplete="off" autocapitalize="words" spellcheck="false" ' +
        'aria-describedby="name-hint" placeholder="Nombre" value="' + esc(draft.name) + '">' +
        '<div class="fld-help"><p id="name-hint" aria-live="polite">' + NAME_HELP + '</p><p class="cnt" aria-hidden="true"><span id="cnt">' + draft.name.length + "</span>/" + CONFIG.nameMax + "</p></div></div></div>";
    }
    if (hasField(p, "color")) {
      form += '<fieldset class="sel"><legend class="sel-h"><span class="sel-t"><span class="sel-l">Color</span><span class="sel-v" id="color-label">' + esc(colorById(draft.color).label) + "</span></span></legend>" +
        '<div class="swatches" role="radiogroup" aria-label="Color">' +
        cols.map(function (c) {
          var on = c.id === draft.color;
          return '<button type="button" class="sw' + (on ? " on" : "") + '" role="radio" aria-checked="' + on + '" aria-label="' + esc(c.label) +
            '" data-act="color" data-color="' + c.id + '"><span style="background:' + (c.sw || c.up) + '"></span></button>';
        }).join("") + "</div></fieldset>";
    }
    if (hasField(p, "size")) {
      form += '<fieldset class="sel"><legend class="sel-h"><span class="sel-t"><span class="sel-l">Tamaño</span></span>' +
        (p.guide ? '<button type="button" class="btn ghost guide-btn" data-act="open-guide">' + IC.ruler + "Guía de tallas</button>" : "") + "</legend>" +
        '<div class="pills" role="radiogroup" aria-label="Tamaño">' +
        p.sizes.map(function (sz) {
          var on = sz === draft.size;
          return '<button type="button" class="pill' + (on ? " on" : "") + '" role="radio" aria-checked="' + on + '" data-act="size" data-size="' + esc(sz) + '">' + esc(sz) + "</button>";
        }).join("") + "</div></fieldset>";
    }
    var details = '<dl class="kv">' + (p.details || []).map(function (d) { return "<div><dt>" + esc(d[0]) + "</dt><dd>" + esc(d[1]) + "</dd></div>"; }).join("") + "</dl>";
    var care = '<ul class="bul">' + (DC.CARE || []).map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("") + "</ul>";
    var gal = (p.gallery || []).map(function (src) { return media(src, p.name + " en uso", "", { pid: p.id }); }).join("");

    app.innerHTML =
      '<div class="pdp">' +
      '<div class="pdp-media"><div class="stage stage-' + p.id + '" id="stage"><div class="bowl-box">' + bowlSVG(p.id, draft.color, "") + "</div>" +
      '<div class="legend"><span id="legend-l"></span><span id="legend-r"></span></div></div>' +
      (gal ? '<div class="pdp-gal' + (p.galleryLayout ? " " + p.galleryLayout : "") + '">' + gal + "</div>" : "") + "</div>" +
      '<div class="pdp-info"><div class="pdp-head"><span class="tag">' + esc(DC.CATEGORIES[p.category]) + "</span>" +
      '<h1 class="pdp-title">' + esc(p.name) + '<span class="pdp-dot" aria-hidden="true"></span></h1>' +
      '<p class="price">' + money(p.price) + "</p>" +
      '<p class="desc">' + esc(p.description || "") + "</p></div>" +
      '<hr class="pdp-hr">' +
      '<div class="pdp-form">' + form + "</div>" +
      '<div class="pdp-actions">' +
      '<button type="button" class="btn outline lg block" id="add" data-act="add">' + (editingId ? "Guardar cambios" + IC.check : "Añadir al carrito" + IC.basket) + "</button>" +
      (editingId ? '<a class="btn ghost lg block" href="' + esc(editFrom && editFrom.hash ? editFrom.hash : "#/carrito") + '">Cancelar</a>'
        : '<button type="button" class="btn primary lg block" data-act="buy">Comprar ahora' + IC.right + "</button>") +
      "</div>" +
      '<div class="accs">' + accordion("acc-det", "Detalles del producto", details) + accordion("acc-care", "Cuidados", care) + "</div>" +
      "</div></div>";
    paintPreview();
  }

  var NAME_HELP = "Letras, tildes y Ñ. Si lo dejas vacío, el bowl va sin nombre.";
  var NAME_ERR = "Solo letras, tildes y Ñ. Máximo " + CONFIG.nameMax + " caracteres.";
  function paintPreview() {
    var p = productById(draft.productId), c = colorById(draft.color);
    var svg = document.querySelector("#stage .bowl");
    if (!svg) return;
    svg.style.setProperty("--up", c.up);
    svg.style.setProperty("--lo", c.lo);
    svg.style.setProperty("--tx", c.tx);
    var tx = svg.querySelector(".tx");
    if (tx) {
      var name = draft.name.trim();
      var shown = name || (nameFocused ? "Nombre" : "");
      tx.setAttribute("d", shown ? DC.namePath(shown, p.textArc) : "");
      tx.classList.toggle("ghost", !name);
    }
    var left = hasField(p, "name") && draft.name.trim() ? draft.name.trim() : p.name;
    document.getElementById("legend-l").textContent = left;
    document.getElementById("legend-r").textContent = c.label + " · " + draft.size.replace(/\s+/g, "");
  }

  function onNameInput(input) {
    var raw = input.value;
    var caret = input.selectionStart == null ? raw.length : input.selectionStart;
    var cleaned = sanitizeName(raw);
    var caretClean = sanitizeName(raw.slice(0, caret)).length;
    var hint = document.getElementById("name-hint"), fld = input.closest(".fld");
    var bad = cleaned.length > CONFIG.nameMax || (sanitizeName(raw) !== raw && raw.length > 0);
    if (cleaned.length > CONFIG.nameMax) cleaned = cleaned.slice(0, CONFIG.nameMax);
    fld.classList.remove("bad");
    if (bad) { void fld.offsetWidth; fld.classList.add("bad"); hint.textContent = NAME_ERR; }
    else hint.textContent = NAME_HELP;
    clearTimeout(onNameInput._t);
    if (bad) onNameInput._t = setTimeout(function () { if (document.body.contains(fld)) { fld.classList.remove("bad"); hint.textContent = NAME_HELP; } }, 2600);
    if (cleaned !== raw) {
      input.value = cleaned;
      var pos = Math.min(caretClean, cleaned.length);
      try { input.setSelectionRange(pos, pos); } catch (e) { /* algunos teclados no lo permiten */ }
    }
    draft.name = cleaned;
    document.getElementById("cnt").textContent = cleaned.length;
    paintPreview();
  }

  function addToCart(then) {
    var p = productById(draft.productId);
    var entry = { id: editingId || uid(), productId: p.id, color: draft.color, size: draft.size, qty: 1 };
    if (hasField(p, "name")) entry.name = draft.name.trim(); // vacío = sin nombre
    if (editingId) {
      var old = cart.filter(function (i) { return i.id === editingId; })[0];
      entry.qty = old ? old.qty : 1;
      cart = cart.map(function (i) { return i.id === editingId ? entry : i; });
      mergeDuplicates(); persist(); updateHeader();
      toast("Cambios guardados");
      var from = editFrom; editFrom = null;
      if (from && from.drawer) reopenDrawer = true;
      location.hash = from && from.hash && from.hash.indexOf("editar=") === -1 ? from.hash : "#/carrito";
      return;
    }
    var hit = cart.filter(function (i) { return sameConfig(i, entry); })[0];
    if (hit) { hit.qty = Math.min(99, hit.qty + 1); lastAddedId = hit.id; } else { cart.push(entry); lastAddedId = entry.id; }
    persist(); updateHeader();
    if (then === "buy") { location.hash = "#/delivery"; return; }
    var btn = document.getElementById("add");
    if (btn && !REDUCED) {
      btn.classList.add("done"); btn.innerHTML = "Añadido" + IC.check;
      setTimeout(function () { if (document.body.contains(btn)) { btn.classList.remove("done"); btn.innerHTML = "Añadir al carrito" + IC.basket; } }, 1400);
    }
    setTimeout(function () { openDrawer("cart", btn); }, REDUCED ? 0 : 260);
  }

  /* ---------- carrito: filas, barra de progreso, panel lateral ---------- */
  var currentRoute = "";
  var editFrom = null;
  var drawerKind = null;

  function itemLines(it) {
    var p = productById(it.productId), c = colorById(it.color), lines = [];
    if (hasField(p, "name")) lines.push(["Nombre", it.name || "Sin nombre"]);
    lines.push(["Color", c.label]);
    lines.push(["Tamaño", it.size]);
    return lines;
  }
  function shortSize(s) { return s.replace(/\s+/g, ""); }
  function metaHTML(lines) {
    return lines.map(function (l) { return "<span>" + esc(l) + "</span>"; }).join('<i aria-hidden="true">/</i>');
  }

  function itemRow(it) {
    var p = productById(it.productId);
    var meta = itemLines(it).map(function (l) { return l[0] + ": " + (l[0] === "Tamaño" ? shortSize(l[1]) : l[1]); }).join("  /  ");
    var flash = it.id === lastAddedId ? " flash" : "";
    var href = "#/producto/" + p.id + "?editar=" + it.id;
    return '<article class="li' + flash + '" data-id="' + it.id + '">' +
      '<a class="li-img" href="' + href + '" data-act="edit" tabindex="-1" aria-hidden="true">' + inlineStatic(it.productId, it.color, it.name || "") + "</a>" +
      '<div class="li-body"><div class="li-top"><div class="li-np"><h3>' + esc(p.name) + "</h3>" +
      linePriceHTML(it, p.price * it.qty, lineDiscounts(cart)[cart.indexOf(it)] || 0, "li-price") + "</div>" +
      '<a class="btn ghost sm li-edit" data-act="edit" href="' + href + '" aria-label="Editar ' + esc(p.name) + '">Editar' + IC.fEdit + "</a></div>" +
      '<p class="li-meta">' + esc(meta) + "</p>" +
      '<div class="li-bottom"><div class="qty" role="group" aria-label="Cantidad de ' + esc(p.name) + '">' +
      '<button type="button" data-act="qty-minus" data-id="' + it.id + '" aria-label="Quitar uno"' + (it.qty <= 1 ? " disabled" : "") + ">" + IC.fMinus + "</button>" +
      '<span aria-live="polite">' + it.qty + "</span>" +
      '<button type="button" data-act="qty-plus" data-id="' + it.id + '" aria-label="Agregar uno"' + (it.qty >= 99 ? " disabled" : "") + ">" + IC.fPlus + "</button></div>" +
      '<button type="button" class="btn tertiary icon-only" data-act="remove" data-id="' + it.id + '" aria-label="Eliminar ' + esc(p.name) + '">' + IC.fTrash + "</button></div>" +
      "</div></article>";
  }

  function progressHTML() {
    var P = CONFIG.promo2 || { pct: 15 }, n = bowlUnits(), done = n >= 2;
    var pct = Math.min(100, n * 50);
    var msg = done
      ? "¡Listo! Tu producto de menor precio tiene <b>" + P.pct + "%</b> de descuento"
      : "Agrega otro producto y el de menor precio va con <b>" + P.pct + "%</b> de descuento";
    return '<div class="prog' + (done ? " full" : "") + '"><div class="prog-bar" role="progressbar" aria-valuemin="0" aria-valuemax="2" aria-valuenow="' + Math.min(n, 2) +
      '" aria-label="Productos para obtener el descuento"><i style="width:' + pct + '%"></i></div>' +
      '<p class="prog-t" aria-live="polite">' + msg + "</p></div>";
  }
  function discountRow(t) {
    if (!t.disc) return "";
    return '<div class="sum-disc"><span>' + esc(discLabel(cart)) + '</span><b>−' + money(t.disc) + "</b></div>";
  }

  function recHTML() {
    return '<section class="rec" aria-label="Recomendados"><div class="rec-h"><h3 class="rec-t">Dearcanih<span class="rec-dot" aria-hidden="true"></span> te recomienda</h3>' +
      '<div class="rec-nav"><button type="button" class="btn tertiary icon-only" data-act="rec-prev" aria-label="Anterior">' + IC.fLeft + "</button>" +
      '<button type="button" class="btn tertiary icon-only" data-act="rec-next" aria-label="Siguiente">' + IC.fRight + "</button></div></div>" +
      '<div class="rec-track" id="rec-track">' + PRODUCTS.map(function (p) {
        var m = (MEDIA.cards && MEDIA.cards[p.id]) || {};
        var art = m.img ? '<img src="' + esc(m.img) + '" alt="" loading="lazy" decoding="async">' : inlineStatic(p.id, p.cardColor, "");
        return '<a class="rec-card" href="#/producto/' + p.id + '" aria-label="Personalizar ' + esc(p.name) + ", " + money(p.price) + '">' +
          '<div class="rec-art rec-' + p.id + '">' + art + "</div>" +
          '<div class="rec-info"><h4>' + esc(p.name) + "</h4><p>" + priceTight(p.price) + "</p></div></a>";
      }).join("") + "</div></section>";
  }
  function updateRecNav() {
    var tr = document.getElementById("rec-track"), nav = document.querySelector(".rec-nav");
    if (!tr || !nav) return;
    var over = tr.scrollWidth > tr.clientWidth + 2;
    nav.hidden = !over;
    if (!over) return;
    nav.children[0].disabled = tr.scrollLeft < 4;
    nav.children[1].disabled = tr.scrollLeft + tr.clientWidth >= tr.scrollWidth - 4;
  }

  function emptyHTML(title, text) {
    return '<div class="empty"><div class="empty-art">' + inlineStatic("splash", "gris", "") + "</div><h3>" + esc(title) + "</h3><p>" + esc(text) + "</p>" +
      '<a class="btn primary" href="#/" data-act="go-section" data-target="productos">Ver productos' + IC.right + "</a></div>";
  }

  function cartDrawerHTML() {
    var head = '<header class="cd-h"><h2 class="cd-title" id="dr-t">Tu carrito<span class="cd-dot" aria-hidden="true"></span></h2>' +
      '<button type="button" class="btn tertiary icon-only" data-act="close-drawer" aria-label="Cerrar">' + IC.fClose + "</button></header>";
    if (!cart.length) return head + '<div class="dr-scroll">' + emptyHTML("Tu carrito está vacío", "Elige un bowl y personalízalo con el nombre de tu engreído.") + "</div>";
    var t = totals();
    return head + '<div class="dr-scroll cd-scroll"><div class="cd-content">' + progressHTML() + '<div class="li-list">' + cart.map(itemRow).join("") + "</div></div>" + recHTML() + "</div>" +
      '<footer class="cd-foot">' + discountRow(t) + '<div class="cd-sub"><span>Subtotal</span><b>' + money(t.sub) + "</b></div>" +
      '<p class="cd-help">El costo de envío se calcula al realizar el pedido</p>' +
      '<a class="btn primary lg block" href="#/delivery">Pedir ahora</a></footer>';
  }

  function guideDrawerHTML() {
    var p = productById(draft ? draft.productId : "splash") || PRODUCTS[0], g = p.guide;
    var steps = g.steps || ["Ubica sus hombros: están en la parte más alta de su espalda, justo detrás del cuello.", "Mide hasta ahí: con tu mascota de pie en un piso plano, mide desde el piso hasta sus hombros."];
    return '<header class="gd-h"><h2 id="dr-t">Guía de tallas</h2>' +
      '<button type="button" class="gd-x" data-act="close-drawer" aria-label="Cerrar">×</button></header>' +
      '<div class="dr-scroll gd-body">' +
      '<section class="gd-sec"><h3 class="gd-t"><span class="gd-n">1</span>Mide a tu ' + esc(g.pet || "mascota") + "</h3>" +
      '<div class="gd-ilus">' + media(g.image, "Cómo medir: desde el piso hasta los hombros, no hasta la cabeza", "", { hide: true }) + "</div>" +
      '<ul class="gd-steps">' + steps.map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("") + "</ul></section>" +
      '<hr class="gd-hr">' +
      '<section class="gd-sec gd-sec2"><div class="gd-t2"><span class="gd-n">2</span><div><h3>Tabla de medidas</h3><p>El plato mide ' + esc(g.height) + " de alto.</p></div></div>" +
      '<img class="gd-bowl" src="' + esc(g.drawing || "assets/medida-bowl.svg") + '" alt="" width="144" height="101">' +
      '<table class="gd-tbl"><thead><tr><th scope="col">Capacidad</th><th scope="col">Ideal para</th><th scope="col">Altura de hombros</th></tr></thead><tbody>' +
      g.rows.map(function (r) { return "<tr><td>" + esc(r[0]) + "</td><td>" + esc(r[1]) + "</td><td>" + esc(r[2]) + "</td></tr>"; }).join("") +
      "</tbody></table></section></div>" +
      '<footer class="gd-foot"><button type="button" class="btn primary lg block" data-act="close-drawer">Entendido</button></footer>';
  }
  function renderDrawer(animate) {
    var root = document.getElementById("drawer-root");
    if (!drawerKind) { root.innerHTML = ""; return; }
    var prev = root.querySelector(".dr-scroll"), top = prev ? prev.scrollTop : 0;
    root.innerHTML =
      '<div class="drawer-bg' + (animate ? " enter" : "") + '" data-act="close-drawer"></div>' +
      '<aside class="drawer ' + drawerKind + (animate ? " enter" : "") + '" role="dialog" aria-modal="true" aria-labelledby="dr-t">' +
      (drawerKind === "guide" ? guideDrawerHTML() : cartDrawerHTML()) + "</aside>";
    var sc = root.querySelector(".dr-scroll"); if (sc) sc.scrollTop = top;
    var tr = document.getElementById("rec-track"); if (tr) tr.addEventListener("scroll", updateRecNav, { passive: true });
    updateRecNav();
    hydrateMedia(root);
    if (lastAddedId && animate) { var f = root.querySelector(".li.flash"); if (f) f.scrollIntoView({ block: "nearest" }); }
  }
  function openDrawer(kind, trigger) {
    if (trigger) lastTrigger = trigger;
    drawerKind = kind || "cart";
    setMenu(false);
    document.documentElement.classList.add("lock");
    renderDrawer(true);
    var c = document.querySelector(".drawer [data-act=close-drawer].btn, .drawer .gd-x, .drawer .iconbtn"); if (c) c.focus({ preventScroll: true });
    setTimeout(function () { lastAddedId = null; }, 1600);
    if (drawerKind === "cart") setTimeout(checkPromo, REDUCED ? 0 : 380);
  }
  function closeDrawer(instant) {
    if (!drawerKind) return;
    drawerKind = null;
    document.documentElement.classList.remove("lock");
    var root = document.getElementById("drawer-root");
    var dr = root.querySelector(".drawer"), bg = root.querySelector(".drawer-bg");
    if (dr && !instant && !REDUCED) {
      dr.classList.add("leave"); bg.classList.add("leave");
      setTimeout(function () { if (!drawerKind) root.innerHTML = ""; }, 260);
    } else root.innerHTML = "";
    if (lastTrigger && document.body.contains(lastTrigger)) { try { lastTrigger.focus({ preventScroll: true }); } catch (e) { /* nada */ } }
  }

  function refreshViews() {
    persist(); updateHeader();
    if (drawerKind === "cart") renderDrawer();
    if (currentRoute === "carrito") viewCart();
    else if (currentRoute === "delivery") { if (!cart.length) location.hash = "#/carrito"; else paintDeliverySide(); }
    checkPromo();
  }

  /* ---------- serpentina al desbloquear la promo del segundo bowl ---------- */
  var promoOn = bowlUnits() >= 2;   // al cargar no se celebra
  function visibleProg() {
    var list = Array.prototype.slice.call(document.querySelectorAll(".drawer .prog, #app .prog"));
    for (var i = 0; i < list.length; i++) { var r = list[i].getBoundingClientRect(); if (r.width && r.bottom > 0 && r.top < innerHeight) return list[i]; }
    return null;
  }
  function checkPromo() {
    var now = bowlUnits() >= 2;
    if (now && !promoOn) {
      var target = visibleProg();
      if (!target) return;            // se celebra cuando el usuario vea la barra
      celebrate(target);
    }
    promoOn = now;
  }
  var CONFETTI = ["#1762FE", "#FF8321", "#FF667C", "#FFD7CE", "#11223E", "#74633E", "#0065FF"];
  function celebrate(target) {
    var bar = target.querySelector(".prog-bar");
    if (bar) { bar.classList.remove("win"); void bar.offsetWidth; bar.classList.add("win"); }
    if (REDUCED || !document.body.animate) return;
    var r = (bar || target).getBoundingClientRect();
    var layer = document.createElement("div");
    layer.className = "confetti"; layer.setAttribute("aria-hidden", "true");
    document.body.appendChild(layer);
    var ox = r.left + r.width / 2, oy = r.top + r.height / 2, longest = 0;
    for (var i = 0; i < 46; i++) {
      var streamer = i < 16, el;
      var color = CONFETTI[i % CONFETTI.length];
      if (streamer) {
        el = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        el.setAttribute("viewBox", "0 0 12 44"); el.setAttribute("width", "12"); el.setAttribute("height", "44");
        el.innerHTML = '<path d="M6 2c4 4-4 6 0 10s-4 6 0 10-4 6 0 10-4 6 0 10" fill="none" stroke="' + color + '" stroke-width="3" stroke-linecap="round"/>';
      } else {
        el = document.createElement("i");
        el.style.background = color;
        el.style.width = (5 + Math.random() * 5) + "px"; el.style.height = (8 + Math.random() * 6) + "px";
        if (Math.random() < .3) el.style.borderRadius = "50%";
      }
      el.style.left = ox + "px"; el.style.top = oy + "px";
      layer.appendChild(el);
      var ang = (-90 + (Math.random() * 150 - 75)) * Math.PI / 180;
      var power = 140 + Math.random() * 200;
      var dx = Math.cos(ang) * power, up = Math.sin(ang) * power;
      var fall = 260 + Math.random() * 260, rot = (Math.random() * 720 - 360) | 0, dur = 1500 + Math.random() * 1000;
      longest = Math.max(longest, dur);
      el.animate([
        { transform: "translate(-50%,-50%) translate(0,0) rotate(0deg) scale(.4)", opacity: 1 },
        { transform: "translate(-50%,-50%) translate(" + dx * .7 + "px," + up + "px) rotate(" + rot * .4 + "deg) scale(1)", opacity: 1, offset: .32 },
        { transform: "translate(-50%,-50%) translate(" + dx + "px," + (up + fall) + "px) rotate(" + rot + "deg) scale(.9)", opacity: 0 }
      ], { duration: dur, easing: "cubic-bezier(.2,.6,.35,1)", fill: "forwards" });
    }
    setTimeout(function () { layer.remove(); }, longest + 100);
  }

  /* ---------- página Tu carrito ---------- */
  function supMoney(n) { return '<span class="sup">S/</span>' + Number(n).toFixed(2); }
  function viewCart() {
    var n = cartCount();
    var head = '<div class="ct-head"><div class="ct-title"><h1 class="pdp-title">Tu carrito<span class="pdp-dot" aria-hidden="true"></span></h1>' +
      (n ? '<span class="ct-count">(' + plural(n, "producto", "productos") + ")</span>" : "") + "</div>";
    if (!cart.length) {
      app.innerHTML = '<section class="ct"><div class="ct-main">' + head + "</div>" +
        emptyHTML("Todavía no hay productos aquí", "Elige un bowl y personalízalo con el nombre de tu engreído.") + "</div></section>";
      return;
    }
    var t = totals();
    app.innerHTML =
      '<section class="ct"><div class="ct-main">' + head +
      '<p class="ct-lead">Los artículos en tu carrito no están reservados. Termina el proceso de compra ahora para hacerte con ellos.</p></div>' +
      '<div class="li-list">' + cart.map(itemRow).join("") + "</div>" +
      '<a class="btn ghost lg ct-add" href="#/" data-act="go-section" data-target="productos">' + IC.fPlus + "Agregar otro producto</a></div>" +
      '<aside class="ct-sum" aria-label="Resumen del pedido">' + progressHTML() +
      '<div class="ct-totals">' + discountRow(t) + '<div class="ct-sub"><span>Subtotal</span><b>' + supMoney(t.sub) + "</b></div>" +
      '<p class="ct-help">*El costo de envío se calcula al realizar el pedido</p></div>' +
      '<a class="btn primary lg block" href="#/delivery">Pedir ahora</a></aside></section>';
  }

  /* ---------- pantalla Delivery ---------- */
  var NAME_RE = /[^A-Za-zÁÉÍÓÚÜáéíóúüÑñ ]/g;
  function norm(s) { return String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim(); }
  // api.whatsapp.com y no wa.me: la redirección de wa.me rompe los emojis en WhatsApp de escritorio
  function waBase(text) { return "https://api.whatsapp.com/send?phone=" + (CONFIG.whatsapp || "") + "&text=" + encodeURIComponent(text); }

  function fieldHTML(id, label, input) {
    return '<div class="fg"><label for="' + id + '">' + label + "</label>" + input + '<p class="ferr" id="' + id + '-err" role="alert"></p></div>';
  }
  function comboField(id, label, placeholder, disabled) {
    return fieldHTML(id, label,
      '<div class="combo" data-combo="' + id + '"><input id="' + id + '" class="inp" type="text" role="combobox" aria-expanded="false" aria-controls="' + id + '-list" ' +
      'aria-autocomplete="list" autocomplete="off" spellcheck="false" placeholder="' + placeholder + '"' + (disabled ? " disabled" : "") + ">" +
      IC.chevron + '<ul id="' + id + '-list" class="combo-list" role="listbox" aria-label="' + label + '" hidden></ul></div>');
  }

  var REQ = "Este campo es obligatorio";
  var TAG_IC = '<svg class="ic" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.4 9.6c-.6-.6-.6-1.6 0-2.3L7.3 2.4c.4-.4 1-.6 1.6-.6l4.5.3c1.3.1 2.3 1.1 2.4 2.4l.3 4.5c0 .6-.2 1.2-.6 1.6l-4.9 4.9c-.6.6-1.6.6-2.3 0L2.4 9.6Z"/><path d="M12.4 6.6h.01M10 12.8l2.6-2.6M7.4 10.2l2.6-2.6"/></svg>';

  function viewDelivery() {
    if (!cart.length) { location.hash = "#/carrito"; return; }
    var t = totals();
    app.innerHTML =
      '<section class="deliv"><div class="deliv-main">' +
      '<div class="dv-head"><h1 class="pdp-title">Delivery<span class="pdp-dot" aria-hidden="true"></span></h1>' +
      '<p class="dv-lead">Al completar los datos nos contactaremos contigo para poder cotizar el delivery de forma personalizada.</p></div>' +
      '<form id="dform" novalidate autocomplete="on"><div class="fgrid">' +
      fieldHTML("f-nombres", "Nombres", '<input id="f-nombres" class="inp" type="text" autocomplete="given-name" placeholder="Ingresar" maxlength="50">') +
      fieldHTML("f-apellidos", "Apellidos", '<input id="f-apellidos" class="inp" type="text" autocomplete="family-name" placeholder="Ingresar" maxlength="50">') +
      comboField("f-prov", "Provincia", "Seleccionar", false) +
      comboField("f-dist", "Distrito", "Seleccionar", !delivery.provId) +
      "</div>" +
      fieldHTML("f-dir", "Dirección", '<input id="f-dir" class="inp" type="text" autocomplete="street-address" placeholder="Ingresar" maxlength="140">') +
      fieldHTML("f-cel", "Número de celular", '<div class="phone"><span aria-hidden="true">+51</span><input id="f-cel" class="inp" type="tel" inputmode="numeric" autocomplete="tel-national" placeholder="Ingresar" maxlength="9" aria-label="Número de celular, 9 dígitos"></div>') +
      '<button type="submit" class="btn primary lg block" id="place">Enviar mensaje a dearcanih.</button></form></div>' +
      '<aside class="deliv-side" aria-label="Resumen del pedido"><button type="button" class="sum-toggle" data-act="toggle-sum" aria-expanded="false">' +
      '<span>Resumen del pedido</span><b id="sum-mini">' + esc(totalText(t)) + "</b>" + IC.chevron + "</button>" +
      '<div class="sum-body"><div id="deliv-sum"></div>' +
      '<div class="dv-code" id="dv-code"></div>' +
      '<hr class="dv-hr"><div id="deliv-prog"></div><div class="li-list" id="deliv-items"></div></div></aside></section>';
    document.getElementById("f-nombres").value = delivery.nombres;
    document.getElementById("f-apellidos").value = delivery.apellidos;
    document.getElementById("f-dir").value = delivery.direccion;
    document.getElementById("f-cel").value = delivery.celular;
    var pr = delivery.provId && provById(delivery.provId);
    if (pr) document.getElementById("f-prov").value = provLabel(pr);
    document.getElementById("f-dist").value = delivery.distrito;
    paintCode(false);
    paintDeliverySide();
  }

  function paintCode(open, msg) {
    var box = document.getElementById("dv-code"); if (!box) return;
    var t = totals();
    if (t.code) {
      box.innerHTML = '<p class="dv-code-ok">' + TAG_IC + "Código <b>" + esc(t.code.name.toUpperCase()) + "</b> aplicado (" + t.code.pct + '%)</p><button type="button" class="btn ghost sm" data-act="code-remove">Quitar</button>';
    } else if (open) {
      box.innerHTML = '<form class="dv-code-form" id="codeform" novalidate><input id="f-code" class="inp" type="text" placeholder="Ingresa tu código" autocomplete="off" autocapitalize="characters" maxlength="30" aria-describedby="f-code-err">' +
        '<button type="submit" class="btn outline">Aplicar</button></form><p class="ferr" id="f-code-err" role="alert">' + (msg ? esc(msg) : "") + "</p>";
      var inp = document.getElementById("f-code"); if (inp) inp.focus();
    } else {
      box.innerHTML = '<button type="button" class="btn tertiary sm dv-code-btn" data-act="code-open">' + TAG_IC + "Usa un código promocional</button>";
    }
  }
  function applyCode() {
    var inp = document.getElementById("f-code"); if (!inp) return;
    var v = inp.value.trim();
    if (!v) { paintCode(true, "Ingresa un código"); return; }
    if (!codeValue(v)) { paintCode(true, "Este código no es válido"); var i2 = document.getElementById("f-code"); if (i2) { i2.value = v; i2.setAttribute("aria-invalid", "true"); } return; }
    delivery.code = v.toUpperCase(); persistDelivery();
    paintCode(false); paintDeliverySide(); toast("Código aplicado");
  }

  function paintDeliverySide() {
    var items = document.getElementById("deliv-items"), sum = document.getElementById("deliv-sum"), prog = document.getElementById("deliv-prog");
    if (!items || !sum) return;
    var t = totals(), n = cartCount();
    items.innerHTML = cart.map(itemRow).join("");
    prog.innerHTML = progressHTML();
    var row = function (a, b, cls) { return '<div class="dv-row' + (cls ? " " + cls : "") + '"><span>' + a + "</span><span>" + b + "</span></div>"; };
    sum.innerHTML =
      row(n + " " + (n === 1 ? "Producto" : "Productos"), money(t.gross)) +
      (t.disc ? row(esc(discLabel(cart)), "−" + money(t.disc), "disc") : "") +
      (t.code ? row("Código " + esc(t.code.name.toUpperCase()), "−" + money(t.code.amt), "disc") : "") +
      row("Envío", esc(shipText(t) === "Elige tu provincia" ? "Por cotizar" : shipText(t))) +
      ((t.disc || t.code || t.ship) ? row("Total", esc(totalText(t)), "tot") : "");
    var mini = document.getElementById("sum-mini"); if (mini) mini.textContent = totalText(t);
  }

  /* ---------- listas buscables (provincia y distrito) ---------- */
  var combo = { id: null, items: [], active: -1 };
  function comboOptions(id) {
    if (id === "f-prov") return UB.provs.map(function (p) { return { value: p[0], label: p[1], sub: p[2] !== p[1] ? p[2] : "", key: norm(p[1] + " " + p[2]), text: provLabel(p) }; });
    var list = UB.dists[delivery.provId] || [];
    return list.map(function (n) { return { value: n, label: n, sub: "", key: norm(n), text: n }; });
  }
  function comboRender(id, q) {
    var input = document.getElementById(id), ul = document.getElementById(id + "-list");
    var nq = norm(q || ""), all = comboOptions(id);
    var items = nq ? all.filter(function (o) { return o.key.indexOf(nq) !== -1; }).sort(function (a, b) {
      return (norm(a.label).indexOf(nq) === 0 ? 0 : 1) - (norm(b.label).indexOf(nq) === 0 ? 0 : 1);
    }) : all;
    combo = { id: id, items: items, active: items.length ? 0 : -1 };
    ul.innerHTML = items.length ? items.map(function (o, i) {
      return '<li role="option" id="' + id + "-o" + i + '" data-i="' + i + '" aria-selected="false"' + (i === 0 ? ' class="act"' : "") + ">" + esc(o.label) + (o.sub ? "<small>" + esc(o.sub) + "</small>" : "") + "</li>";
    }).join("") : '<li class="none" role="presentation">Sin resultados</li>';
    ul.hidden = false; input.setAttribute("aria-expanded", "true");
    input.closest(".combo").classList.add("open");
    if (items.length) input.setAttribute("aria-activedescendant", id + "-o0"); else input.removeAttribute("aria-activedescendant");
  }
  function comboClose() {
    if (!combo.id) return;
    var input = document.getElementById(combo.id), ul = document.getElementById(combo.id + "-list");
    if (ul) ul.hidden = true;
    if (input) { input.setAttribute("aria-expanded", "false"); input.removeAttribute("aria-activedescendant"); input.closest(".combo").classList.remove("open"); }
    combo = { id: null, items: [], active: -1 };
  }
  function comboMove(d) {
    if (!combo.items.length) return;
    var lis = document.querySelectorAll("#" + combo.id + "-list li[role=option]");
    combo.active = (combo.active + d + combo.items.length) % combo.items.length;
    lis.forEach(function (li, i) { li.classList.toggle("act", i === combo.active); });
    var cur = lis[combo.active];
    document.getElementById(combo.id).setAttribute("aria-activedescendant", cur.id);
    cur.scrollIntoView({ block: "nearest" });
  }
  function comboChoose(id, opt) {
    var input = document.getElementById(id);
    input.value = opt.text;
    clearErr(id);
    if (id === "f-prov") {
      if (delivery.provId !== opt.value) {
        delivery.provId = opt.value; delivery.distrito = "";
        var d = document.getElementById("f-dist"); d.value = ""; d.disabled = false;
      }
      paintDeliverySide();
    } else {
      delivery.distrito = opt.value;
    }
    persistDelivery(); comboClose();
  }
  function comboCommitText(id) {
    var input = document.getElementById(id); if (!input) return;
    var v = norm(input.value), cur = id === "f-prov" ? delivery.provId : delivery.distrito;
    if (cur && input.value && comboOptions(id).some(function (o) { return o.value === cur && o.text === input.value; })) return;
    var hit = comboOptions(id).filter(function (o) { return norm(o.text) === v || norm(o.label) === v; });
    if (hit.length === 1 && v) comboChoose(id, hit[0]);
    else if (id === "f-prov") { delivery.provId = ""; delivery.distrito = ""; var d = document.getElementById("f-dist"); if (d) { d.value = ""; d.disabled = true; } paintDeliverySide(); persistDelivery(); }
    else { delivery.distrito = ""; persistDelivery(); }
  }

  function setErr(id, msg) {
    var e = document.getElementById(id + "-err"), i = document.getElementById(id);
    if (e) e.textContent = msg;
    if (i) i.setAttribute("aria-invalid", msg ? "true" : "false");
  }
  function clearErr(id) { setErr(id, ""); }

  function validateDelivery() {
    var errs = [];
    function bad(id, msg) { errs.push([id, msg]); setErr(id, msg); }
    ["f-nombres", "f-apellidos", "f-prov", "f-dist", "f-dir", "f-cel"].forEach(clearErr);
    if (!delivery.nombres.trim()) bad("f-nombres", REQ);
    if (!delivery.apellidos.trim()) bad("f-apellidos", REQ);
    var provTxt = (document.getElementById("f-prov") || {}).value, distTxt = (document.getElementById("f-dist") || {}).value;
    comboCommitText("f-prov");
    if (!delivery.provId) bad("f-prov", provTxt ? "Elige una provincia de la lista" : REQ);
    comboCommitText("f-dist");
    if (!delivery.distrito) bad("f-dist", !delivery.provId ? "Primero elige la provincia" : (distTxt ? "Elige un distrito de la lista" : REQ));
    if (!delivery.direccion.trim()) bad("f-dir", REQ);
    if (!delivery.celular) bad("f-cel", REQ);
    else if (delivery.celular.length !== 9) bad("f-cel", "Ingresa los 9 dígitos de tu celular");
    else if (delivery.celular.charAt(0) !== "9") bad("f-cel", "El celular debe empezar con 9");
    if (errs.length) {
      var el = document.getElementById(errs[0][0]); if (el) el.focus();
      var f = document.getElementById("dform"); if (f && !REDUCED) { f.classList.remove("shake"); void f.offsetWidth; f.classList.add("shake"); }
    }
    return errs.length === 0;
  }

  /* ---------- mensaje de WhatsApp ---------- */
  function addressText() {
    var p = provById(delivery.provId), seen = {}, parts = [];
    delivery.direccion.split(",").concat([delivery.distrito]).concat(p ? provLabel(p).split(", ") : []).forEach(function (x) {
      var k = (x || "").trim().toLowerCase(); if (!k || seen[k]) return; seen[k] = 1; parts.push(x.trim());
    });
    return parts.join(", ");
  }
  function phoneText(c) { return c.replace(/(\d{3})(\d{3})(\d{3})/, "$1 $2 $3"); }
  function shipLabel(t) { return t.mode === "free" ? "Gratis" : t.mode === "flat" ? money(t.ship) : "Por cotizar"; }
  function orderText(o) {
    var SEP = "━━━━━━━━━━━━━━━━", t = o.t;
    function m(n) { return "S/ " + Number(n).toFixed(2); }
    var out = ["¡Hola dear canih.! ✋ Quiero hacer este pedido:", "", "✅ *Pedido* · " + fmtDate(o.ts) + ", " + fmtTime(o.ts), SEP];
    var blocks = [], ld = lineDiscounts(o.items);
    o.items.forEach(function (it, i) {
      var p = productById(it.productId); if (!p) return;
      var g = p.price * it.qty, d = ld[i] || 0;
      blocks.push(["⭐ *" + it.qty + " × " + p.name + "*  ·  " + (d ? "~" + m(g) + "~ " + m(g - d) : m(g))].concat(
        itemLines(it).map(function (l) { return "• " + l[0] + ": " + l[1]; })).join("\n"));
    });
    out.push(blocks.join("\n\n"), SEP);
    out.push("Productos: " + m(t.gross));
    if (t.disc) {
      out.push(discLabel(o.items) + ": -" + m(t.disc));
    }
    if (t.code) out.push("Código " + t.code.name + " (" + t.code.pct + "%): -" + m(t.code.amt));
    if (t.mode === "flat") out.push("Subtotal: " + m(t.sub));
    out.push("Envío: " + (t.mode === "free" ? "Gratis" : t.mode === "flat" ? m(t.ship) : "Por cotizar"));
    out.push("*Total: " + (t.total === null ? m(t.sub) + " + envío" : m(t.total)) + "*", SEP);
    out.push("☺ " + o.customer.name, "☎ " + phoneText(o.customer.phone), "⌂ " + o.address);
    return out.join("\n");
  }

  function placeOrder() {
    if (!validateDelivery()) return;
    var btn = document.getElementById("place");
    if (btn) { btn.disabled = true; btn.classList.add("loading"); }
    var order = {
      ts: Date.now(),
      items: cart.map(function (it) { return { productId: it.productId, color: it.color, size: it.size, name: it.name || "", qty: it.qty }; }),
      t: totals(),
      customer: { name: titleCase(delivery.nombres) + " " + titleCase(delivery.apellidos), phone: delivery.celular },
      address: addressText(),
    };
    storeSet(KEY_LAST, JSON.stringify(order));
    cart = []; persist(); updateHeader(); promoOn = false;
    delivery.code = ""; persistDelivery();
    try { window.open(waBase(orderText(order)), "_blank", "noopener"); } catch (e) { /* queda el botón Compartir */ }
    location.hash = "#/pedido-realizado";
  }

  /* ---------- comprobante (imagen) ---------- */
  function loadImg(src) {
    return new Promise(function (res, rej) {
      var im = new Image();
      im.onload = function () { res(im); };
      im.onerror = rej;
      im.src = src;
    });
  }
  function svgURL(svg) { return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg); }
  function iconImg(svg, px, color) {
    return loadImg(svgURL(svg.replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" width="' + px + '" height="' + px + '" ').replace(/currentColor/g, color || "#67645E")));
  }
  function wrapLines(ctx, text, maxW) {
    var words = text.split(" "), lines = [], cur = "";
    words.forEach(function (w) {
      var test = cur ? cur + " " + w : w;
      if (ctx.measureText(test).width > maxW && cur) { lines.push(cur); cur = w; } else cur = test;
    });
    if (cur) lines.push(cur);
    return lines;
  }
  function receiptLines(it) {
    var l = itemLines(it).map(function (x) { return x[0] + ": " + (x[0] === "Tamaño" ? shortSize(x[1]) : x[1]); });
    l.push("Cantidad: " + it.qty);
    return l;
  }

  function buildReceipt(o) {
    var F = '"Poppins", sans-serif';
    var fontsReady = Promise.all([
      document.fonts.load("600 40px Poppins"), document.fonts.load("500 30px Poppins"), document.fonts.load("400 22px Poppins"),
    ]).catch(function () { /* se dibuja con la fuente de respaldo */ });
    var logoSVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + LOGO.vb + '" width="' + LOGO.w * 1.4 + '" height="' + LOGO.h * 1.4 + '">' + LOGO.inner + "</svg>";
    var items = o.items.filter(function (it) { return productById(it.productId) && colorById(it.color); });
    var bowlImgs = items.map(function (it) { return loadImg(svgURL(bowlSVG(it.productId, it.color, it.name || "", { standalone: true, width: 600 }))); });
    return Promise.all([fontsReady, loadImg(svgURL(logoSVG)), iconImg(IC.calendar, 36), iconImg(IC.clock, 36), iconImg(IC.pin, 40)].concat(bowlImgs)).then(function (r) {
      var logo = r[1], icCal = r[2], icClock = r[3], icPin = r[4], bowls = r.slice(5);
      var W = 1080, pad = 72, R = W - pad, cw = R - pad;
      var cv = document.createElement("canvas"), ctx = cv.getContext("2d");
      cv.width = W; cv.height = 4000;
      ctx.fillStyle = "#FBF6EC"; ctx.fillRect(0, 0, W, 4000);
      ctx.textBaseline = "alphabetic";
      var GRAY = "#67645E", INK = "#11223E", LINE = "#E4DCCB";
      function hr(y) { ctx.fillStyle = LINE; ctx.fillRect(pad, y, cw, 2); }
      var yy = pad;
      ctx.drawImage(logo, pad, yy, logo.width, logo.height);
      var mid = yy + logo.height / 2;
      ctx.font = "400 30px " + F; ctx.fillStyle = GRAY; ctx.textAlign = "right";
      var dt = fmtDate(o.ts), tm = fmtTime(o.ts);
      var dw = ctx.measureText(dt).width, tw = ctx.measureText(tm).width;
      ctx.fillText(tm, R, mid + 10); ctx.drawImage(icClock, R - tw - 48, mid - 18, 36, 36);
      var divX = R - tw - 48 - 30;
      ctx.fillStyle = GRAY; ctx.fillRect(divX, mid - 26, 2, 52);
      var dR = divX - 30;
      ctx.fillText(dt, dR, mid + 10); ctx.drawImage(icCal, dR - dw - 48, mid - 18, 36, 36);
      ctx.textAlign = "left";
      yy += logo.height + 40;
      var ldr = lineDiscounts(items);
      items.forEach(function (it, i) {
        var p = productById(it.productId);
        var box = 200, tx = pad + box + 40, textW = R - tx;
        ctx.font = "400 28px " + F;
        var lines = wrapLines(ctx, receiptLines(it).join("  /  "), textW);
        var rowH = Math.max(box, 70 + lines.length * 42) + 48;
        ctx.fillStyle = "#FFFFFF"; ctx.fillRect(pad, yy + 24, box, box);
        var bw = box - 30, bh = bw * bowls[i].height / bowls[i].width;
        ctx.drawImage(bowls[i], pad + 15, yy + 24 + (box - bh) / 2, bw, bh);
        ctx.fillStyle = INK; ctx.font = "600 40px " + F;
        ctx.fillText(p.name, tx, yy + 84);
        ctx.textAlign = "right"; ctx.font = "500 32px " + F;
        var g = p.price * it.qty, d = ldr[i] || 0;
        ctx.fillText(money(g - d), R, yy + 80);
        if (d) {
          var nw = ctx.measureText(money(g - d)).width;
          ctx.font = "400 26px " + F; ctx.fillStyle = "#9B9B9B";
          var ox = R - nw - 16, ow = ctx.measureText(money(g)).width;
          ctx.fillText(money(g), ox, yy + 80); ctx.fillRect(ox - ow, yy + 70, ow, 2);
        }
        ctx.textAlign = "left";
        ctx.font = "400 28px " + F; ctx.fillStyle = GRAY;
        lines.forEach(function (l, k) { ctx.fillText(l, tx, yy + 136 + k * 42); });
        yy += rowH;
        hr(yy);
      });
      yy += 64;
      function row(label, value) {
        ctx.fillStyle = GRAY; ctx.font = "400 30px " + F;
        ctx.textAlign = "left"; ctx.fillText(label, pad, yy);
        ctx.textAlign = "right"; ctx.fillText(value, R, yy);
        yy += 50;
      }
      if (o.t.disc || o.t.code) row("Productos", money(o.t.gross));
      if (o.t.disc) row(discLabel(o.items), "-" + money(o.t.disc));
      if (o.t.code) row("Código " + o.t.code.name, "-" + money(o.t.code.amt));
      row("Subtotal", money(o.t.sub));
      row("Envío", shipLabel(o.t));
      yy += 30;
      ctx.fillStyle = "#0D0D0E"; ctx.font = "500 40px " + F; ctx.textAlign = "left"; ctx.fillText("Total", pad, yy);
      ctx.font = "600 56px " + F; ctx.textAlign = "right";
      ctx.fillText(o.t.total === null ? money(o.t.sub) + " + envío" : money(o.t.total), R, yy + 4);
      yy += 56; hr(yy); yy += 64;
      ctx.drawImage(icPin, pad, yy - 30, 40, 40);
      ctx.fillStyle = GRAY; ctx.font = "400 28px " + F; ctx.textAlign = "left";
      var al = wrapLines(ctx, o.address, cw - 64);
      al.forEach(function (l, k) { ctx.fillText(l, pad + 60, yy + k * 40); });
      yy += (al.length - 1) * 40 + pad;
      var out = document.createElement("canvas"); out.width = W; out.height = yy;
      out.getContext("2d").drawImage(cv, 0, 0, W, yy, 0, 0, W, yy);
      return new Promise(function (res, rej) {
        out.toBlob(function (b) { b ? res(b) : rej(new Error("No se pudo crear la imagen")); }, "image/png");
      });
    });
  }

  /* ---------- pantalla "pedido realizado" ---------- */
  var receiptBlob = null;
  function lastOrder() {
    var o; try { o = loadJSON(localStorage, KEY_LAST, null); } catch (e) { o = null; }
    return o && Array.isArray(o.items) && o.items.length && o.t ? o : null;
  }
  function setImgBtns(ready) {
    document.querySelectorAll("[data-needs-img]").forEach(function (b) {
      b.classList.toggle("loading", !ready);
      b.setAttribute("aria-busy", ready ? "false" : "true");
    });
  }
  function viewDone() {
    var o = lastOrder();
    if (!o) { viewNotFound("No hay un pedido reciente para mostrar.", "Ir al inicio"); return; }
    receiptBlob = null;
    var ldo = lineDiscounts(o.items);
    var rows = o.items.map(function (it, i) {
      var p = productById(it.productId); if (!p || !colorById(it.color)) return "";
      var g = p.price * it.qty, d = ldo[i] || 0;
      return '<div class="rc-item"><div class="rc-img">' + inlineStatic(it.productId, it.color, it.name || "") + '</div><div class="rc-info">' +
        '<div class="rc-top"><h3>' + esc(p.name) + "</h3><b>" + (d ? "<s>" + money(g) + "</s> " + money(g - d) : money(g)) + '</b></div><p class="li-meta">' + esc(receiptLines(it).slice(0, -1).join("  /  ")) + "</p>" +
        '<p class="li-meta">Cantidad: ' + it.qty + "</p></div></div>";
    }).join("");
    app.innerHTML =
      '<section class="wrap done"><div class="done-msg">' +
      "<h1>¡Gracias!</h1>" +
      '<p class="done-l1">Asegúrate de enviarnos tu pedido por WhatsApp.</p>' +
      '<p class="done-l2">Manda el mensaje que se abrió o compártenos esta imagen.</p>' +
      (MEDIA.thanksDog ? '<div class="done-dog">' + media(MEDIA.thanksDog, "", "", { hide: true }) + "</div>" : "") + "</div>" +
      '<div class="done-side"><div class="receipt" id="receipt"><div class="rc-head"><div class="rc-logo" id="rc-logo"></div>' +
      '<div class="rc-when"><span>' + IC.calendar + esc(fmtDate(o.ts)) + '</span><i aria-hidden="true"></i><span>' + IC.clock + esc(fmtTime(o.ts)) + "</span></div></div>" +
      rows +
      '<div class="rc-sum">' + (o.t.disc || o.t.code ? "<div><span>Productos</span><span>" + money(o.t.gross) + "</span></div>" : "") +
      (o.t.disc ? '<div class="disc"><span>' + esc(discLabel(o.items)) + '</span><span>−' + money(o.t.disc) + "</span></div>" : "") +
      (o.t.code ? '<div class="disc"><span>Código ' + esc(o.t.code.name) + "</span><span>−" + money(o.t.code.amt) + "</span></div>" : "") +
      "<div><span>Subtotal</span><span>" + money(o.t.sub) + "</span></div>" +
      "<div><span>Envío</span><span>" + esc(shipLabel(o.t)) + "</span></div>" +
      '<div class="tot"><span>Total</span><b>' + esc(o.t.total === null ? money(o.t.sub) + " + envío" : money(o.t.total)) + "</b></div></div>" +
      '<p class="rc-addr">' + IC.pin + "<span>" + esc(o.address) + "</span></p></div>" +
      '<a class="btn primary lg block" href="' + esc(waBase(orderText(o))) + '" target="_blank" rel="noopener">' + IC.whatsapp + "Enviar por WhatsApp</a>" +
      '<div class="done-actions"><button type="button" class="linkbtn" data-act="share" data-needs-img>' + IC.external + "Enviar imagen</button>" +
      '<button type="button" class="linkbtn" data-act="download" data-needs-img>' + IC.download + "Descargar imagen</button></div>" +
      '<a class="linkbtn center muted" href="#/">Volver al inicio</a></div></section>';
    document.getElementById("rc-logo").innerHTML = '<svg viewBox="' + LOGO.vb + '" aria-hidden="true">' + LOGO.inner + "</svg>";
    setImgBtns(false);
    buildReceipt(o).then(function (b) { receiptBlob = b; setImgBtns(true); }).catch(function () { setImgBtns(true); });
  }
  function withReceipt(fn) {
    var o = lastOrder(); if (!o) return;
    if (receiptBlob) return fn(receiptBlob);
    setImgBtns(false);
    buildReceipt(o).then(function (b) { receiptBlob = b; setImgBtns(true); fn(b); })
      .catch(function () { setImgBtns(true); toast("No se pudo crear la imagen. Intenta de nuevo."); });
  }
  function downloadReceipt(blob) {
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = "pedido-dearcanih.png";
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
    toast("Imagen descargada");
  }
  function shareReceipt() {
    withReceipt(function (blob) {
      var file;
      try { file = new File([blob], "pedido-dearcanih.png", { type: "image/png" }); } catch (e) { file = null; }
      if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
        navigator.share({ files: [file], title: "Mi pedido en Dearcanih" }).catch(function () { /* canceló */ });
      } else {
        downloadReceipt(blob);
        toast("Descargamos la imagen. Adjúntala en tu chat de WhatsApp.");
      }
    });
  }

  /* ---------- 404 ---------- */
  function viewNotFound(msg, cta) {
    app.innerHTML = '<section class="wrap page nf"><div class="empty"><div class="empty-art">' + inlineStatic("splash", "naranja", "") + "</div>" +
      "<h1>Uy, aquí no hay nada</h1><p>" + esc(msg || "La página que buscas no existe.") + "</p>" +
      '<a class="btn primary" href="#/">' + esc(cta || "Ir al inicio") + IC.right + "</a></div></section>";
  }

  /* ---------- footer ---------- */
  function renderFooter(route) {
    var f = document.getElementById("site-footer");
    if (route === "delivery" || route === "carrito") { f.hidden = true; f.innerHTML = ""; return; }
    var social = [];
    if (CONFIG.social.instagram) social.push('<a href="' + esc(CONFIG.social.instagram) + '" target="_blank" rel="noopener">' + IC.instagram + "Instagram</a>");
    if (CONFIG.social.tiktok) social.push('<a href="' + esc(CONFIG.social.tiktok) + '" target="_blank" rel="noopener">' + IC.tiktok + "TikTok</a>");
    social.push('<a href="' + esc(waBase(CONFIG.contactText)) + '" target="_blank" rel="noopener">' + IC.whatsapp + "WhatsApp</a>");
    var legal = CONFIG.libroReclamaciones ? '<a href="' + esc(CONFIG.libroReclamaciones) + '" target="_blank" rel="noopener">Libro de Reclamaciones</a>' : "";
    f.hidden = false;
    f.innerHTML = '<div class="wrap foot-in"><div class="foot-row"><div class="foot-left">' +
      '<a class="foot-logo" href="#/" data-act="go-top" aria-label="dear canih., ir al inicio"><svg viewBox="' + LOGO.vb + '" aria-hidden="true">' + LOGO.inner + "</svg></a>" +
      "<p>" + esc(HOME.footerText) + "</p>" +
      '<a class="btn primary" href="' + esc(waBase(CONFIG.contactText)) + '" target="_blank" rel="noopener">' + IC.whatsapp + "Escríbenos por WhatsApp</a></div>" +
      '<div class="foot-cols"><nav aria-label="Menú del pie"><h3>MENÚ</h3><a href="#/" data-act="go-section" data-target="productos">Catálogo</a><a href="#/" data-act="go-section" data-target="nosotros">Nosotros</a></nav>' +
      '<nav aria-label="Redes"><h3>SÍGUENOS</h3>' + social.join("") + "</nav></div>" +
       (MEDIA.signature ? '<div class="foot-sign">' + media(MEDIA.signature, "Love, Dearcanih", "", { hide: true }) + "</div>" : "") + "</div>" +
      '<div class="foot-bot"><p>© ' + new Date().getFullYear() + " dearcanih.</p>" + legal + "</div></div>";
    hydrateMedia(f);
  }

  /* ---------- eventos ---------- */
  function goSection(id) {
    setMenu(false);
    closeDrawer(true);
    if (currentRoute !== "") { pendingSection = id; location.hash = "#/"; return; }
    var t = document.getElementById(id);
    if (t) { t.scrollIntoView({ behavior: REDUCED ? "auto" : "smooth", block: "start" }); t.focus({ preventScroll: true }); }
  }

  document.addEventListener("click", function (e) {
    var opt = e.target.closest(".combo-list li[data-i]");
    if (opt) return;
    var el = e.target.closest("[data-act]");
    if (!el) return;
    var act = el.getAttribute("data-act");
    var id = el.getAttribute("data-id");
    function line() { return cart.filter(function (i) { return i.id === id; })[0]; }
    if (act === "open-drawer") { openDrawer("cart", el); }
    else if (act === "open-guide") { openDrawer("guide", el); }
    else if (act === "close-drawer") { closeDrawer(); }
    else if (act === "toggle-menu") { setMenu(!document.getElementById("nav").classList.contains("open")); }
    else if (act === "go-section") { e.preventDefault(); goSection(el.getAttribute("data-target")); }
    else if (act === "go-top") {
      if (currentRoute === "") { e.preventDefault(); setMenu(false); closeDrawer(true); window.scrollTo({ top: 0, behavior: REDUCED ? "auto" : "smooth" }); }
    }
    else if (act === "edit") {
      editFrom = { hash: location.hash || "#/", drawer: drawerKind === "cart" };
      var target = (el.getAttribute("href") || "");
      if (drawerKind && target === (location.hash || "")) { editFrom = null; closeDrawer(); }
    }
    else if (act === "qty-plus") { var a = line(); if (a && a.qty < 99) { a.qty += 1; refreshViews(); bumpQty(id); } }
    else if (act === "qty-minus") { var b = line(); if (b && b.qty > 1) { b.qty -= 1; refreshViews(); bumpQty(id); } }
    else if (act === "remove") { removeLine(id); }
    else if (act === "rec-prev" || act === "rec-next") {
      var tr = document.getElementById("rec-track");
      if (tr) tr.scrollBy({ left: (act === "rec-next" ? 1 : -1) * tr.clientWidth * 0.8, behavior: REDUCED ? "auto" : "smooth" });
    }
    else if (act === "toggle-sum") {
      var side = el.closest(".deliv-side"), on = !side.classList.contains("open");
      side.classList.toggle("open", on); el.setAttribute("aria-expanded", on);
    }
    else if (act === "acc") {
      var open = el.getAttribute("aria-expanded") !== "true";
      el.setAttribute("aria-expanded", open);
      el.closest(".acc").classList.toggle("open", open);
    }
    else if (act === "toggle-sound") { toggleSound(el); }
    else if (act === "code-open") { paintCode(true); }
    else if (act === "code-remove") { delivery.code = ""; persistDelivery(); paintCode(false); paintDeliverySide(); }
    else if (act === "share") { shareReceipt(); }
    else if (act === "download") { withReceipt(downloadReceipt); }
    else if (act === "color") {
      draft.color = el.getAttribute("data-color");
      document.querySelectorAll(".sw").forEach(function (b2) {
        var on = b2 === el;
        b2.classList.toggle("on", on);
        b2.setAttribute("aria-checked", on);
      });
      var lab = document.getElementById("color-label");
      lab.textContent = colorById(draft.color).label;
      if (!REDUCED) { lab.classList.remove("pop"); void lab.offsetWidth; lab.classList.add("pop"); }
      paintPreview();
    } else if (act === "size") {
      draft.size = el.getAttribute("data-size");
      document.querySelectorAll(".pill").forEach(function (b3) {
        var on = b3 === el;
        b3.classList.toggle("on", on);
        b3.setAttribute("aria-checked", on);
      });
      paintPreview();
    } else if (act === "add") { addToCart(); }
    else if (act === "buy") { addToCart("buy"); }
  });

  function bumpQty(id) {
    if (REDUCED) return;
    document.querySelectorAll('.li[data-id="' + id + '"] .qty span').forEach(function (s) { s.classList.add("bump"); });
  }
  function removeLine(id) {
    var rows = document.querySelectorAll('.li[data-id="' + id + '"]');
    var go = function () { cart = cart.filter(function (i) { return i.id !== id; }); refreshViews(); toast("Eliminado del carrito"); };
    if (!rows.length || REDUCED) return go();
    rows.forEach(function (r) { r.style.height = r.offsetHeight + "px"; void r.offsetWidth; r.classList.add("out"); });
    setTimeout(go, 280);
  }

  document.addEventListener("mousedown", function (e) {
    var li = e.target.closest(".combo-list li[data-i]");
    if (li && combo.id) { e.preventDefault(); comboChoose(combo.id, combo.items[+li.getAttribute("data-i")]); return; }
    if (combo.id && !e.target.closest(".combo")) comboClose();
  });

  document.addEventListener("input", function (e) {
    var t = e.target, id = t.id;
    if (id === "name" && !e.isComposing) { onNameInput(t); return; }
    if (id === "f-nombres" || id === "f-apellidos") {
      var v = t.value.replace(NAME_RE, "").replace(/ {2,}/g, " ").replace(/^ /, "");
      if (v !== t.value) t.value = v;
      delivery[id === "f-nombres" ? "nombres" : "apellidos"] = v; persistDelivery(); clearErr(id);
    } else if (id === "f-dir") {
      delivery.direccion = t.value; persistDelivery(); clearErr(id);
    } else if (id === "f-cel") {
      var d = t.value.replace(/\D/g, "").slice(0, 9);
      if (d !== t.value) t.value = d;
      delivery.celular = d; persistDelivery(); clearErr(id);
    } else if (id === "f-prov" || id === "f-dist") {
      if (id === "f-prov") {
        delivery.provId = ""; delivery.distrito = "";
        var dd = document.getElementById("f-dist"); dd.value = ""; dd.disabled = true;
        paintDeliverySide();
      } else delivery.distrito = "";
      persistDelivery(); clearErr(id); comboRender(id, t.value);
    }
  });
  document.addEventListener("focusin", function (e) {
    var id = e.target.id;
    if (id === "name") { nameFocused = true; paintPreview(); }
    else if (id === "f-prov" || id === "f-dist") {
      var sel = id === "f-prov" ? delivery.provId : delivery.distrito;
      comboRender(id, sel ? "" : e.target.value);
    }
  });
  document.addEventListener("click", function (e) {
    var inp = e.target.closest(".combo input");
    if (inp && !inp.disabled && combo.id !== inp.id) {
      var sel = inp.id === "f-prov" ? delivery.provId : delivery.distrito;
      comboRender(inp.id, sel ? "" : inp.value);
    } else if (e.target.closest(".combo svg") && !combo.id) {
      var i2 = e.target.closest(".combo").querySelector("input"); if (i2 && !i2.disabled) i2.focus();
    }
  });
  document.addEventListener("focusout", function (e) {
    var id = e.target.id;
    if (id === "name") { nameFocused = false; paintPreview(); }
    else if (id === "f-prov" || id === "f-dist") {
      setTimeout(function () {
        if (document.activeElement && document.activeElement.id === id) return;
        comboCommitText(id); comboClose();
      }, 120);
    }
  });
  document.addEventListener("compositionend", function (e) {
    if (e.target.id === "name") onNameInput(e.target);
  });
  document.addEventListener("submit", function (e) {
    if (e.target.id === "dform") { e.preventDefault(); placeOrder(); }
    else if (e.target.id === "codeform") { e.preventDefault(); applyCode(); }
  });
  document.addEventListener("animationend", function (e) {
    if (e.animationName === "bump" || e.animationName === "pop") e.target.classList.remove("bump", "pop");
  });
  document.addEventListener("keydown", function (e) {
    var id = e.target.id;
    if (e.key === "Escape") {
      if (combo.id) { comboClose(); return; }
      if (drawerKind) { closeDrawer(); return; }
      if (document.getElementById("nav").classList.contains("open")) { setMenu(false); return; }
    }
    if (drawerKind && e.key === "Tab") {
      var f = Array.prototype.slice.call(document.querySelectorAll(".drawer a[href]:not([tabindex='-1']), .drawer button:not([disabled])"));
      if (f.length) {
        var first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    }
    if ((id === "f-prov" || id === "f-dist") && !e.isComposing) {
      if (e.key === "ArrowDown") { e.preventDefault(); if (combo.id !== id) comboRender(id, ""); else comboMove(1); }
      else if (e.key === "ArrowUp") { e.preventDefault(); if (combo.id === id) comboMove(-1); }
      else if (e.key === "Enter" && combo.id === id && combo.items[combo.active]) { e.preventDefault(); comboChoose(id, combo.items[combo.active]); }
    }
    if (e.key === "Enter" && id === "name") { e.preventDefault(); addToCart(); }
  });
  // si otra pestaña cambia el carrito, se sincroniza
  window.addEventListener("storage", function (e) {
    if (e.key !== KEY_CART) return;
    var v; try { v = JSON.parse(e.newValue || "[]"); } catch (err) { v = []; }
    cart = Array.isArray(v) ? v.filter(validItem) : [];
    promoOn = bowlUnits() >= 2;
    updateHeader(); if (drawerKind === "cart") renderDrawer();
    if (currentRoute === "carrito") viewCart();
  });

  /* ---------- rutas ---------- */
  var reopenDrawer = false, pendingSection = null;
  var TITLES = { "": "Dearcanih", carrito: "Tu carrito | Dearcanih", delivery: "Delivery | Dearcanih", "pedido-realizado": "¡Gracias! | Dearcanih" };
  function route() {
    var h = location.hash.replace(/^#/, "") || "/";
    var parts = h.split("?");
    var segs = parts[0].split("/").filter(Boolean);
    var params = new URLSearchParams(parts[1] || "");
    if (segs[0] === "pedido") { location.replace("#/carrito"); return; }
    if (drawerKind) closeDrawer(true);
    setMenu(false);
    combo = { id: null, items: [], active: -1 };
    currentRoute = segs[0] || "";
    document.body.setAttribute("data-route", currentRoute || "home");
    var title = TITLES[currentRoute];
    if (segs[0] === "producto") { viewProduct(segs[1], params.get("editar")); var pp = productById(segs[1]); title = pp ? pp.name + " | Dearcanih" : "Dearcanih"; }
    else if (segs[0] === "carrito") viewCart();
    else if (segs[0] === "delivery") viewDelivery();
    else if (segs[0] === "pedido-realizado") viewDone();
    else if (!segs[0]) viewHome();
    else { viewNotFound(); title = "Página no encontrada | Dearcanih"; }
    document.title = title || "Dearcanih";
    renderFooter(currentRoute);
    updateHeader();
    hydrateMedia(app);
    reveal(app);
    app.classList.remove("enter"); void app.offsetWidth; if (!REDUCED) app.classList.add("enter");
    window.scrollTo(0, 0);
    app.focus({ preventScroll: true });
    if (pendingSection) { var ps = pendingSection; pendingSection = null; setTimeout(function () { goSection(ps); }, 60); }
    if (reopenDrawer) { reopenDrawer = false; openDrawer("cart"); }
    else setTimeout(checkPromo, 450);
  }
  window.addEventListener("hashchange", route);
  route();

  /* si se publicó una versión nueva, recarga sola (evita quedarse con una copia vieja en caché) */
  function checkVersion() {
    var sc = document.querySelector('script[src*="app.js"]'), cur = sc && sc.src.match(/v=(\d+)/);
    if (!cur || !window.fetch) return;
    fetch("./?nv=" + Date.now(), { cache: "no-store" }).then(function (r) { return r.text(); }).then(function (t) {
      var m = t.match(/app\.js\?v=(\d+)/);
      if (!m || m[1] === cur[1]) return;
      try { if (sessionStorage.getItem("dc-reloaded") === m[1]) return; sessionStorage.setItem("dc-reloaded", m[1]); } catch (e) { return; }
      location.reload();
    }).catch(function () {});
  }
  checkVersion();
  document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible") checkVersion(); });
})();
