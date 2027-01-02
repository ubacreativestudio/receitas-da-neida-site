/* Prévia da nova landing: mesmo arquivo oficial adaptado (assets/js/pixel-neida.js).
   Trava de domínio: fora de receitasdaneida.com.br nada dispara nem mostra banner,
   para a prévia na Vercel não poluir dados. Ao tornar oficial em /dindinlucrativo/,
   este arquivo vai para /js/pixel-neida.js sem mudar IDs nem arquitetura.
   Pixel Meta + GA4 + Clarity — Receitas da Neida (dataset "Receitas da Neida — Site"; GA4 G-GM7KFQYDFH; Clarity 100sn52y9s8)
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
  var selfSrc = (document.currentScript && document.currentScript.src) || '/js/pixel-neida.js';
  window.NeidaPixelTrack = function () {};
  if (params.get('teste') === 'neida') return;
  var oficial = /(^|\.)receitasdaneida\.com\.br$/.test(window.location.hostname);
  if (!oficial) return;

  /* Consentimento de cookies: pixel só carrega após aceite.
     Recusa não bloqueia navegação, oferta nem checkout. */
  var consent = null;
  try { consent = localStorage.getItem('nd-cookie-consent'); } catch (e) {}
  if (consent !== 'accepted') {
    window.NeidaPixelTrack = function () {};
    if (consent !== 'rejected') {
      var showBanner = function () {
        if (document.getElementById('nd-cookie-banner')) return;
        var bar = document.createElement('div');
        bar.id = 'nd-cookie-banner';
        bar.setAttribute('role', 'region');
        bar.setAttribute('aria-label', 'Aviso de cookies');
        bar.innerHTML = '<p>Usamos cookies para medir anúncios e melhorar sua experiência. Você pode recusar e continuar normalmente. <a href="https://www.receitasdaneida.com.br/politica-de-privacidade/">Privacidade</a></p><div><button type="button" data-consent="rejected">Recusar</button><button type="button" data-consent="accepted">Aceitar</button></div>';
        var style = document.createElement('style');
        style.textContent = '#nd-cookie-banner{position:fixed;left:12px;right:12px;bottom:12px;z-index:9999;max-width:720px;margin:auto;background:#3B2314;color:#FAF3E7;border:1px solid rgba(233,185,73,.55);border-radius:16px;padding:14px 16px;box-shadow:0 18px 50px rgba(0,0,0,.35);font:600 14px/1.45 system-ui,sans-serif;display:flex;gap:14px;align-items:center;justify-content:space-between}#nd-cookie-banner p{margin:0}#nd-cookie-banner a{color:#E9B949}#nd-cookie-banner div{display:flex;gap:8px;flex:none}#nd-cookie-banner button{border:0;border-radius:999px;padding:10px 16px;font:800 14px system-ui,sans-serif;cursor:pointer}#nd-cookie-banner [data-consent="rejected"]{background:transparent;color:#FAF3E7;border:1px solid rgba(250,243,231,.65)}#nd-cookie-banner [data-consent="accepted"]{background:#E9B949;color:#3B2314}@media(max-width:620px){#nd-cookie-banner{align-items:stretch;flex-direction:column;bottom:8px;left:8px;right:8px;padding:12px}#nd-cookie-banner div{justify-content:flex-end}}';
        document.head.appendChild(style);
        document.body.appendChild(bar);
        bar.addEventListener('click', function (ev) {
          var btn = ev.target.closest ? ev.target.closest('[data-consent]') : null;
          if (!btn) return;
          var choice = btn.getAttribute('data-consent');
          try { localStorage.setItem('nd-cookie-consent', choice); } catch (e) {}
          bar.remove();
          if (choice === 'accepted') {
            var script = document.createElement('script');
            script.src = selfSrc.split('?')[0] + '?consent=accepted';
            script.async = true;
            document.head.appendChild(script);
          }
        });
      };
      if (document.body) showBanner();
      else document.addEventListener('DOMContentLoaded', showBanner);
    }
    return;
  }

  /* UTMs originais do anúncio preservadas nos parâmetros dos eventos.
     Nunca sobrescrever utm_* com a etapa interna do funil: a origem
     interna vai em nd_trigger/nd_offer. */
  function utms() {
    var out = {};
    ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'src', 'sck', 'fbclid'].forEach(function (k) {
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

  /* GA4 (G-GM7KFQYDFH): só neste ramo, ou seja, após aceite de
     cookies — mesmo consentimento do pixel. Leitura nossa de
     comportamento/funil; não envia nada à Meta e não dispara
     compra (Purchase é só da Wiapy/CAPI). */
  window.dataLayer = window.dataLayer || [];
  function gtag(){ window.dataLayer.push(arguments); }
  window.gtag = gtag;
  gtag('js', new Date());
  gtag('config', 'G-GM7KFQYDFH', { anonymize_ip: true });
  var gaScript = document.createElement('script');
  gaScript.async = true;
  gaScript.src = 'https://www.googletagmanager.com/gtag/js?id=G-GM7KFQYDFH';
  document.head.appendChild(gaScript);
  function gaEvent(name, params) {
    var out = {};
    var src = merge(params || {});
    ['nd_offer','nd_trigger','value','currency','content_name','content_category',
     'cta_position','section_name','faq_question','src','sck','fbclid',
     'utm_source','utm_medium','utm_campaign','utm_content','utm_term'].forEach(function(k){
      if (src[k] !== undefined) out[k] = src[k];
    });
    if (src.content_ids) out.items = src.content_ids.map(function(id){
      return { item_id: id, item_name: src.content_name || id,
               item_category: src.content_category || '', price: src.value, quantity: 1 };
    });
    gtag('event', name, out);
  }
  /* Microsoft Clarity (projeto 100sn52y9s8): só neste ramo, após
     aceite de cookies — mesmo consentimento do pixel/GA4.
     Gravações e mapas de calor com mascaramento padrão do Clarity
     (texto e campos sensíveis mascarados). Leitura nossa de
     comportamento; não envia nada à Meta nem dispara compra. */
  (function (c, l, a, r, i, t, y) {
    c[a] = c[a] || function () { (c[a].q = c[a].q || []).push(arguments); };
    t = l.createElement(r); t.async = 1; t.src = 'https://www.clarity.ms/tag/' + i;
    y = l.getElementsByTagName(r)[0]; y.parentNode.insertBefore(t, y);
  })(window, document, 'clarity', 'script', '100sn52y9s8');
  try { window.clarity('set', 'pagina', window.location.pathname); if (window.location.pathname.indexOf('/dindinlucrativo') === 0) window.clarity('set', 'oferta', 'metodo-primeira-producao'); } catch (e) {}

  var gaNames = { CheckoutClicado:'checkout_clicado', OfertaEspecialVista:'oferta_especial_vista',
    OfertaEspecialAceita:'oferta_especial_aceita', OfertaEspecialRecusada:'oferta_especial_recusada',
    OfertaEspecialFechada:'oferta_especial_fechada', UpsellVista:'upsell_vista',
    UpsellAceito:'upsell_aceito', UpsellRecusado:'upsell_recusado',
    UpsellTempoEsgotado:'upsell_tempo_esgotado', DownsellUpsellVista:'downsell_vista',
    DownsellUpsellAceito:'downsell_aceito', DownsellUpsellRecusado:'downsell_recusado',
    DownsellUpsellFechado:'downsell_fechado', DownsellUpsellTempoEsgotado:'downsell_tempo_esgotado', CtaOfertaClicado:'cta_oferta_clicado',
    SecaoVista:'secao_vista', FaqAberta:'faq_aberta' };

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
    gaEvent(gaNames[name] || name, params || {});
  };


  function cookie(name) {
    var m = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)'));
    return m ? decodeURIComponent(m[1]) : '';
  }
  /* ViewContent também pelo servidor (CAPI), mesmo event_id do pixel:
     a Meta deduplica e conta uma vez, com cobertura maior. Só roda
     neste ramo, ou seja, após aceite de cookies. */
  function viewContentServer(path, id) {
    setTimeout(function () {
      var payload = { consent: 'accepted', path: path, event_id: id,
        fbp: cookie('_fbp'), fbc: cookie('_fbc') };
      var fbclid = params.get('fbclid');
      if (!payload.fbc && fbclid) payload.fbc = 'fb.1.' + Date.now() + '.' + fbclid;
      var u = utms(); for (var k in u) { if (k.indexOf('utm_') === 0) payload[k] = u[k]; }
      try {
        fetch('/api/viewcontent-capi/', { method: 'POST', keepalive: true,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload) }).catch(function () {});
      } catch (e) {}
    }, 900);
  }

  fbq('init', '1205310051935642');
  fbq('track', 'PageView', merge({}), { eventID: eventId() });

  /* Eventos do funil só na landing do Dindin */
  if (window.location.pathname.indexOf('/dindinlucrativo') === 0) {
    var vcIdDindin = eventId();
    fbq('track', 'ViewContent', merge({
      content_name: 'dindin-gourmet',
      content_ids: ['dindin-gourmet'],
      content_category: 'oferta-principal',
      content_type: 'product',
      num_items: 1,
      value: 27,
      currency: 'BRL'
    }), { eventID: vcIdDindin });
    viewContentServer('/dindinlucrativo/', vcIdDindin);
    gaEvent('view_item', { content_name:'dindin-gourmet', content_ids:['dindin-gourmet'], content_category:'oferta-principal', nd_offer:'completo_2700', nd_trigger:'landing', value:27, currency:'BRL' });

    document.addEventListener('click', function (ev) {
      var btn = ev.target.closest ? ev.target.closest('[data-checkout]') : null;
      if (!btn || btn.dataset.icFired) return;
      var kind = btn.getAttribute('data-checkout');
      var trigger = btn.getAttribute('data-trigger') || 'pacote';
      /* Clique no Essencial da página abre o popup da oferta especial:
         ainda não é checkout. Só conta como checkout quando ela
         aceita ou recusa dentro do popup. */
      if (kind === 'essencial' && !btn.closest('#modal-especial') && !btn.closest('#specialOffer')) {
        fbq('trackCustom', 'OfertaEspecialVista', merge({
          content_name: 'dindin-completo-especial',
          content_ids: ['dindin-completo-especial'],
          nd_trigger: 'essencial_click',
          nd_offer: 'completo_especial_2190',
          value: 21.9,
          currency: 'BRL'
        }), { eventID: eventId() });
        gaEvent('oferta_especial_vista', { content_name:'dindin-completo-especial', content_ids:['dindin-completo-especial'], nd_trigger:'essencial_click', nd_offer:'completo_especial_2190', value:21.9, currency:'BRL' });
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
        gaEvent(kind === 'completo-especial' ? 'oferta_especial_aceita' : 'oferta_especial_recusada', { content_name:'dindin-completo-especial', content_ids:['dindin-completo-especial'], nd_trigger:'essencial_click', nd_offer:'completo_especial_2190', value:21.9, currency:'BRL' });
      }
      var values = { 'essencial': 19.9, 'completo': 27, 'completo-especial': 21.9 };
      /* Intenção de checkout na landing. O InitiateCheckout padrão é
         disparado uma única vez pela Wiapy ao abrir o checkout. */
      fbq('trackCustom', 'CheckoutClicado', merge({
        content_name: 'dindin-' + kind,
        content_ids: ['dindin-' + kind],
        nd_trigger: trigger,
        nd_offer: kind === 'completo-especial' ? 'completo_especial_2190' : (kind === 'essencial' ? 'essencial_1990' : 'completo_2700'),
        content_category: kind === 'completo-especial' ? 'oferta-especial' : 'oferta-principal',
        content_type: 'product',
        num_items: 1,
        value: values[kind] || 27,
        currency: 'BRL'
      }), { eventID: eventId() });
      gaEvent('checkout_clicado', {
        content_name: 'dindin-' + kind, content_ids: ['dindin-' + kind],
        nd_trigger: trigger,
        nd_offer: kind === 'completo-especial' ? 'completo_especial_2190' : (kind === 'essencial' ? 'essencial_1990' : 'completo_2700'),
        content_category: kind === 'completo-especial' ? 'oferta-especial' : 'oferta-principal',
        value: values[kind] || 27, currency: 'BRL'
      });
    }, true);

    /* CTAs que levam à oferta, por posição (hero, flutuante etc.) */
    document.addEventListener('click', function (ev) {
      var cta = ev.target.closest ? ev.target.closest('a[href="#oferta"][data-pos]') : null;
      if (!cta) return;
      var pos = cta.getAttribute('data-pos') || '';
      window.NeidaPixelTrack('CtaOfertaClicado', {
        content_name: 'dindin-completo', content_ids: ['dindin-completo'],
        content_category: 'oferta-principal', nd_trigger: pos, cta_position: pos,
        nd_offer: 'completo_2700', value: 27, currency: 'BRL'
      });
    }, true);

    /* Scroll por seção nomeada, uma vez por seção */
    if ('IntersectionObserver' in window) {
      var secoesVistas = {};
      var ioSecao = new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          if (!e.isIntersecting) return;
          var nome = e.target.getAttribute('data-section') || e.target.id || '';
          if (!nome || secoesVistas[nome]) return;
          secoesVistas[nome] = 1;
          window.NeidaPixelTrack('SecaoVista', {
            content_name: 'dindin-gourmet', content_category: 'landing',
            nd_trigger: nome, section_name: nome, nd_offer: 'completo_2700'
          });
          ioSecao.unobserve(e.target);
        });
      }, { threshold: 0.35 });
      document.querySelectorAll('section[data-section]').forEach(function (sec) { ioSecao.observe(sec); });
    }

    /* FAQ: qual pergunta foi aberta */
    document.querySelectorAll('details').forEach(function (d) {
      d.addEventListener('toggle', function () {
        if (!d.open) return;
        var sum = d.querySelector('summary');
        var pergunta = sum ? sum.textContent.trim().replace(/\s+/g, ' ').slice(0, 160) : '';
        window.NeidaPixelTrack('FaqAberta', {
          content_name: 'dindin-gourmet', content_category: 'faq',
          nd_trigger: 'faq', faq_question: pergunta, nd_offer: 'completo_2700'
        });
      });
    });

    /* Voltou do checkout (bfcache): libera novo clique/evento */
    window.addEventListener('pageshow', function () {
      document.querySelectorAll('[data-checkout]').forEach(function (b) {
        delete b.dataset.icFired;
      });
    });
  }

  /* Upsell pós-compra: 50 Receitas de Sobremesas que Vendem (R$ 47) */
  if (window.location.pathname.indexOf('/upsell-sobremesas') === 0) {
    var upsellBase = {
      content_name: '50-sobremesas-que-vendem',
      content_ids: ['50-sobremesas-que-vendem'],
      content_category: 'upsell',
      content_type: 'product',
      num_items: 1,
      nd_trigger: 'upsell_pos_compra',
      nd_offer: 'sobremesas_4700',
      value: 47,
      currency: 'BRL'
    };
    var vcIdUpsell = eventId();
    fbq('track', 'ViewContent', merge(Object.assign({}, upsellBase)), { eventID: vcIdUpsell });
    viewContentServer('/upsell-sobremesas/', vcIdUpsell);
    gaEvent('view_item', Object.assign({}, upsellBase));
    gaEvent('upsell_vista', Object.assign({}, upsellBase));
    fbq('trackCustom', 'UpsellVista', merge(Object.assign({}, upsellBase)), { eventID: eventId() });

    document.addEventListener('click', function (ev) {
      var btn = ev.target.closest ? ev.target.closest('[data-upsell]') : null;
      if (!btn || btn.dataset.upFired) return;
      btn.dataset.upFired = '1';
      var action = btn.getAttribute('data-upsell');
      if (action === 'aceitar') {
        fbq('trackCustom', 'UpsellAceito', merge(Object.assign({}, upsellBase)), { eventID: eventId() });
        gaEvent('upsell_aceito', Object.assign({}, upsellBase));
        gaEvent('checkout_clicado', Object.assign({}, upsellBase));
        /* Intenção de checkout; InitiateCheckout padrão é da Wiapy. */
        fbq('trackCustom', 'CheckoutClicado', merge(Object.assign({}, upsellBase)), { eventID: eventId() });
      } else if (action === 'recusar') {
        fbq('trackCustom', 'UpsellRecusado', merge(Object.assign({}, upsellBase)), { eventID: eventId() });
        gaEvent('upsell_recusado', Object.assign({}, upsellBase));
      } else if (action === 'aceitar-downsell' || action === 'recusar-downsell') {
        /* Downsell de saída do upsell: mesmo produto por R$ 37.
           Vista/fechado/tempo esgotado são medidos na página via
           NeidaPixelTrack (DownsellUpsellVista/Fechado/TempoEsgotado). */
        var downsellBase = Object.assign({}, upsellBase, {
          content_category: 'downsell-upsell',
          nd_trigger: 'upsell_exit',
          nd_offer: 'sobremesas_3700',
          value: 37
        });
        if (action === 'aceitar-downsell') {
          fbq('trackCustom', 'DownsellUpsellAceito', merge(Object.assign({}, downsellBase)), { eventID: eventId() });
          gaEvent('downsell_aceito', Object.assign({}, downsellBase));
          gaEvent('checkout_clicado', Object.assign({}, downsellBase));
          fbq('trackCustom', 'CheckoutClicado', merge(Object.assign({}, downsellBase)), { eventID: eventId() });
        } else {
          fbq('trackCustom', 'DownsellUpsellRecusado', merge(Object.assign({}, downsellBase)), { eventID: eventId() });
          gaEvent('downsell_recusado', Object.assign({}, downsellBase));
        }
      }
    }, true);
  }
})();
