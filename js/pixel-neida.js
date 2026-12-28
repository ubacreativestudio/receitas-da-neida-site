/* Pixel Meta — Receitas da Neida (dataset "Receitas da Neida — Site")
   Modo teste interno: ?teste=neida não dispara nada. */
(function () {
  var params = new URLSearchParams(window.location.search);
  if (params.get('teste') === 'neida') return;

  /* UTMs preservadas nos parâmetros dos eventos do funil */
  function utms() {
    var out = {};
    ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'].forEach(function (k) {
      var v = params.get(k);
      if (v) out[k] = v;
    });
    return out;
  }
  function merge(base) {
    var u = utms();
    for (var k in u) base[k] = u[k];
    return base;
  }

  /* Código base padrão Meta */
  !(function (f, b, e, v, n, t, s) {
    if (f.fbq) return;
    n = f.fbq = function () {
      n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments);
    };
    if (!f._fbq) f._fbq = n;
    n.push = n;
    n.loaded = !0;
    n.version = '2.0';
    n.queue = [];
    t = b.createElement(e);
    t.async = !0;
    t.src = v;
    s = b.getElementsByTagName(e)[0];
    s.parentNode.insertBefore(t, s);
  })(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');

  /* Eventos customizados da landing (exit-intent etc.), UTMs originais preservadas.
     Em ?teste=neida esta função nem existe: nada dispara. */
  window.NeidaPixelTrack = function (name, params) {
    fbq('trackCustom', name, merge(params || {}));
  };

  fbq('init', '1205310051935642');
  fbq('track', 'PageView');

  /* Eventos do funil só na landing do Dindin */
  if (window.location.pathname.indexOf('/dindinlucrativo') === 0) {
    fbq('track', 'ViewContent', merge({
      content_name: 'dindin-gourmet',
      content_category: 'oferta-principal',
      content_type: 'product',
      value: 27,
      currency: 'BRL'
    }));

    document.addEventListener('click', function (ev) {
      var btn = ev.target.closest ? ev.target.closest('[data-checkout]') : null;
      if (!btn || btn.dataset.icFired) return;
      var kind = btn.getAttribute('data-checkout');
      /* Clique no Essencial da página abre o popup da oferta especial:
         ainda não é checkout. Só dispara quando ela aceita ou recusa. */
      if (kind === 'essencial' && !btn.closest('#specialOffer')) {
        fbq('trackCustom', 'OfertaEspecialVista', merge({
          content_name: 'dindin-completo-especial',
          nd_trigger: 'essencial_click',
          nd_offer: 'completo_especial_2190',
          value: 21.9,
          currency: 'BRL'
        }));
        return;
      }
      btn.dataset.icFired = '1';
      var values = { 'essencial': 19.9, 'completo': 27, 'completo-especial': 21.9 };
      fbq('track', 'InitiateCheckout', merge({
        content_name: 'dindin-' + kind,
        nd_trigger: btn.getAttribute('data-trigger') || 'pacote',
        nd_offer: kind === 'completo-especial' ? 'completo_especial_2190' : kind,
        content_category: kind === 'completo-especial' ? 'oferta-especial' : 'oferta-principal',
        content_type: 'product',
        value: values[kind] || 27,
        currency: 'BRL'
      }));
    }, true);
  }
})();
