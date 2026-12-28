/* Pixel Meta — Receitas da Neida (dataset "Receitas da Neida — Site")
   Modo teste interno: ?teste=neida não dispara nada.

   Arquitetura do funil (fonte única por evento padrão):
   - Landing: PageView, ViewContent e eventos customizados de intenção
     (OfertaEspecialVista/Aceita/Recusada/Fechada, CheckoutClicado).
   - Wiapy: InitiateCheckout e Purchase (integração nativa + CAPI).
   A landing NÃO dispara InitiateCheckout: sem event_id compartilhado
   entre os domínios, disparar nos dois lados duplicaria o checkout
   na Meta. O clique aqui é intenção (CheckoutClicado, com valor e
   origem); o checkout aberto é contado uma vez, na Wiapy. */
(function () {
  var params = new URLSearchParams(window.location.search);
  if (params.get('teste') === 'neida') return;

  /* UTMs originais do anúncio preservadas nos parâmetros dos eventos.
     Nunca sobrescrever utm_* com a etapa interna do funil: a origem
     interna vai em nd_trigger/nd_offer. */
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
  /* eventID único por disparo: pronto para deduplicação browser/CAPI
     se um dia a landing também enviar eventos pelo servidor. */
  function eventId() {
    return 'nd-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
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
    fbq('trackCustom', name, merge(params || {}), { eventID: eventId() });
  };

  fbq('init', '1205310051935642');
  fbq('track', 'PageView', merge({}), { eventID: eventId() });

  /* Eventos do funil só na landing do Dindin */
  if (window.location.pathname.indexOf('/dindinlucrativo') === 0) {
    fbq('track', 'ViewContent', merge({
      content_name: 'dindin-gourmet',
      content_ids: ['dindin-gourmet'],
      content_category: 'oferta-principal',
      content_type: 'product',
      num_items: 1,
      value: 27,
      currency: 'BRL'
    }), { eventID: eventId() });

    document.addEventListener('click', function (ev) {
      var btn = ev.target.closest ? ev.target.closest('[data-checkout]') : null;
      if (!btn || btn.dataset.icFired) return;
      var kind = btn.getAttribute('data-checkout');
      var trigger = btn.getAttribute('data-trigger') || 'pacote';
      /* Clique no Essencial da página abre o popup da oferta especial:
         ainda não é checkout. Só conta como checkout quando ela
         aceita ou recusa dentro do popup. */
      if (kind === 'essencial' && !btn.closest('#specialOffer')) {
        fbq('trackCustom', 'OfertaEspecialVista', merge({
          content_name: 'dindin-completo-especial',
          content_ids: ['dindin-completo-especial'],
          nd_trigger: 'essencial_click',
          nd_offer: 'completo_especial_2190',
          value: 21.9,
          currency: 'BRL'
        }), { eventID: eventId() });
        return;
      }
      btn.dataset.icFired = '1';
      /* Resposta à oferta especial do popup do Essencial */
      if (trigger === 'essencial_click') {
        fbq('trackCustom', kind === 'completo-especial' ? 'OfertaEspecialAceita' : 'OfertaEspecialRecusada', merge({
          content_name: 'dindin-completo-especial',
          content_ids: ['dindin-completo-especial'],
          nd_trigger: 'essencial_click',
          nd_offer: 'completo_especial_2190',
          value: 21.9,
          currency: 'BRL'
        }), { eventID: eventId() });
      }
      var values = { 'essencial': 19.9, 'completo': 27, 'completo-especial': 21.9 };
      /* Intenção de checkout na landing. O InitiateCheckout padrão é
         disparado uma única vez pela Wiapy ao abrir o checkout. */
      fbq('trackCustom', 'CheckoutClicado', merge({
        content_name: 'dindin-' + kind,
        content_ids: ['dindin-' + kind],
        nd_trigger: trigger,
        nd_offer: kind === 'completo-especial' ? 'completo_especial_2190' : kind,
        content_category: kind === 'completo-especial' ? 'oferta-especial' : 'oferta-principal',
        content_type: 'product',
        num_items: 1,
        value: values[kind] || 27,
        currency: 'BRL'
      }), { eventID: eventId() });
    }, true);

    /* Voltou do checkout (bfcache): libera novo clique/evento */
    window.addEventListener('pageshow', function () {
      document.querySelectorAll('[data-checkout]').forEach(function (b) {
        delete b.dataset.icFired;
      });
    });
  }
})();
