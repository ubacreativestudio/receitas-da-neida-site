// Portão de login do webapp Método Primeira Produção — Firebase Auth + Firestore.
// Mesma conta/entitlement da Calculadora: compra do Completo libera os dois.
// Só entra quem comprou o pacote Completo (documento entitlements/{email}
// com active=true, escrito pelo webhook da Wiapy ou cadastro manual de teste).
// Cada aluna tem e-mail e senha próprios; nada de senha compartilhada.
// Enquanto firebase-config.js estiver com enabled:false, este arquivo não faz
// nada e a página abre como hoje (fase de teste do Marlon).
(function () {
  var cfg = window.NEIDA_FIREBASE_CONFIG || {};
  if (!cfg.enabled || !cfg.apiKey) return;

  var overlay = document.createElement("div");
  overlay.id = "neida-login";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-label", "Entrar no Método Primeira Produção");
  overlay.innerHTML =
    '<style>' +
    '#neida-login{position:fixed;inset:0;z-index:999;background:#FAF3E7;display:flex;align-items:center;justify-content:center;padding:18px;font-family:"Plus Jakarta Sans",system-ui,sans-serif;color:#3B2314}' +
    '#neida-login .box{background:#fff;border:1px solid #e7d9c6;border-radius:22px;max-width:430px;width:100%;padding:28px 22px;box-shadow:0 8px 30px #3b23141f}' +
    '#neida-login h2{font-family:Fraunces,serif;font-size:27px;margin:0 0 8px}' +
    '#neida-login p{font-size:17px;line-height:1.55;color:#7a6552;margin:0 0 18px}' +
    '#neida-login label{display:block;font-weight:800;font-size:16px;margin:14px 0 6px}' +
    '#neida-login input{width:100%;height:62px;font-size:19px;padding:0 14px;border:2px solid #e7d9c6;border-radius:14px;box-sizing:border-box}' +
    '#neida-login button{width:100%;min-height:68px;margin-top:18px;border:0;border-radius:16px;background:#4F7A54;color:#fff;font:inherit;font-size:19px;font-weight:800;cursor:pointer}' +
    '#neida-login button:disabled{opacity:.6}' +
    '#neida-login .link{background:none;color:#C05621;min-height:48px;font-size:16px;margin-top:6px;text-decoration:underline}' +
    '#neida-login .msg{font-size:16px;line-height:1.5;margin-top:14px;display:none}' +
    '#neida-login .msg.erro{display:block;color:#9c2b12}' +
    '#neida-login .msg.ok{display:block;color:#3c6242}' +
    '#neida-login .google{background:#fff;color:#3B2314;border:2px solid #e7d9c6;display:flex;align-items:center;justify-content:center;gap:12px}' +
    '#neida-login .ou{display:flex;align-items:center;gap:12px;color:#7a6552;font-size:15px;margin:18px 0 2px}' +
    '#neida-login .ou:before,#neida-login .ou:after{content:"";flex:1;border-top:1px solid #e7d9c6}' +
    '</style>' +
    '<div class="box">' +
    '<img src="../img/logo-horizontal-480.webp" alt="Receitas da Neida" style="height:56px;width:auto;max-width:80%;object-fit:contain;display:block;margin:0 auto 10px">' +
    '<h2 style="text-align:center">Método Primeira Produção</h2>' +
    '<p>Entre com o e-mail da sua compra do <b>pacote Completo</b> e a senha que você criou. Acesso <b>vitalício</b>, sem mensalidade. Primeiro acesso: use o link do e-mail de acesso@receitasdaneida.com.br para criar sua senha.</p>' +
    '<button id="neida-google" type="button" class="google"><svg width="22" height="22" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.7-.4-3.9z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C36.9 39.2 44 34 44 24c0-1.3-.1-2.7-.4-3.9z"/></svg>Entrar com Google</button>' +
    '<div class="ou">ou com e-mail e senha</div>' +
    '<form id="neida-login-form">' +
    '<label for="neida-email">Seu e-mail</label>' +
    '<input id="neida-email" type="email" autocomplete="email" inputmode="email" required placeholder="voce@exemplo.com">' +
    '<label for="neida-senha">Sua senha</label>' +
    '<input id="neida-senha" type="password" autocomplete="current-password" required placeholder="Sua senha">' +
    '<button id="neida-mostrar" type="button" class="link" aria-pressed="false">Mostrar senha</button>' +
    '<button id="neida-entrar" type="submit">Entrar na minha área</button>' +
    '<button id="neida-esqueci" type="button" class="link">Esqueci minha senha</button>' +
    '<div id="neida-msg" class="msg" role="status"></div>' +
    '</form></div>';
  // Login unico: a casca ja autenticou e liberou o conteudo nesta sessao.
  // Nao mostrar segundo portao piscando; conferir em silencio.
  var jaAutenticada = false;
  try { jaAutenticada = sessionStorage.getItem("neida-autenticada") === "1"; } catch (e) {}
  if (jaAutenticada) { overlay.style.display = "none"; }
  document.documentElement.appendChild(overlay);
  if (!jaAutenticada) document.body.style.overflow = "hidden";
  function mostrarPortao() { overlay.style.display = ""; document.body.style.overflow = "hidden"; }

  overlay.querySelector("#neida-mostrar").addEventListener("click", function () {
    var s = overlay.querySelector("#neida-senha");
    var mostrar = s.type === "password";
    s.type = mostrar ? "text" : "password";
    this.textContent = mostrar ? "Esconder senha" : "Mostrar senha";
    this.setAttribute("aria-pressed", String(mostrar));
  });
  var msg = overlay.querySelector("#neida-msg");
  var btn = overlay.querySelector("#neida-entrar");
  function show(text, ok) {
    msg.textContent = text;
    msg.className = "msg " + (ok ? "ok" : "erro");
  }
  function friendly(error) {
    var code = (error && error.code) || "";
    if (code.indexOf("invalid-credential") >= 0 || code.indexOf("wrong-password") >= 0 || code.indexOf("user-not-found") >= 0) {
      return "E-mail ou senha não conferem. Confira se é o e-mail da compra do Completo e tente de novo. Se ainda não criou sua senha, toque em “Esqueci minha senha”.";
    }
    if (code.indexOf("too-many-requests") >= 0) return "Muitas tentativas seguidas. Aguarde alguns minutos e tente de novo.";
    if (code.indexOf("network") >= 0) return "Sua internet falhou agora. Confira a conexão e tente de novo.";
    return "Não conseguimos entrar agora. Tente de novo em instantes.";
  }

  var V = "https://www.gstatic.com/firebasejs/10.14.1/";
  Promise.all([
    import(V + "firebase-app.js"),
    import(V + "firebase-auth.js"),
    import(V + "firebase-firestore.js")
  ]).then(function (mods) {
    var app = mods[0].initializeApp(cfg);
    var auth = mods[1].getAuth(app);
    auth.languageCode = "pt-BR";
    var db = mods[2].getFirestore(app);
    mods[1].setPersistence(auth, mods[1].browserLocalPersistence).catch(function () {});

    function liberar(user) {
      if (user) {
        window.NEIDA_USER = { email: user.email };
        window.NEIDA_GET_TOKEN = function () { return user.getIdToken(); };
        window.dispatchEvent(new CustomEvent("neida-usuario"));
      }
      overlay.remove();
      document.body.style.overflow = "";
      var topo = document.querySelector(".topo");
      if (topo && !document.getElementById("neida-sair")) {
        var sair = document.createElement("button");
        sair.id = "neida-sair";
        sair.type = "button";
        sair.textContent = "Sair";
        sair.setAttribute("aria-label", "Sair da minha área");
        sair.style.cssText = "flex:0 0 auto;min-height:44px;padding:0 14px;border:2px solid #ead9bd;border-radius:999px;background:#fff;color:#3B2314;font-weight:800;font-size:14px;cursor:pointer";
        sair.addEventListener("click", function () {
          if (!confirm("Sair da sua área? Você entra de novo com e-mail e senha.")) return;
          mods[1].signOut(auth).then(function () { location.reload(); });
        });
        topo.appendChild(sair);
      }
    }
    var conferindoUid = null;
    function conferirAcesso(user) {
      if (conferindoUid === user.uid) return Promise.resolve(true);
      conferindoUid = user.uid;
      var email = (user.email || "").toLowerCase();
      // Acesso pode estar gravado pelo UID (cadastro manual) ou pelo e-mail
      // (webhook da Wiapy). Tenta os dois; sem documento ativo, barra.
      function ativo(snap) { return snap.exists() && snap.data().active === true; }
      return mods[2].getDoc(mods[2].doc(db, "entitlements", user.uid))
        .then(function (snap) {
          if (ativo(snap)) return true;
          return mods[2].getDoc(mods[2].doc(db, "entitlements", email))
            .then(ativo)
            .catch(function () { return false; });
        })
        .catch(function () { return false; })
        .then(function (ok) {
          if (ok) { liberar(user); return true; }
          conferindoUid = null;
          try { sessionStorage.removeItem("neida-autenticada"); } catch (e) {}
          mostrarPortao();
          return mods[1].signOut(auth).then(function () {
            show("Você entrou com " + (user.email || "este e-mail") + ", mas não encontramos a compra do pacote Completo nesse e-mail. O acesso é liberado no mesmo e-mail da compra: entre com o e-mail certo. O Método Primeira Produção é exclusivo do Completo. Se você comprou agora, aguarde alguns minutos e tente de novo; se o problema continuar, fale com o suporte: receitasdaneida@gmail.com. Comprou o Essencial e quer a Plataforma? O Completo libera calculadora, bonus e acesso vitalicio: https://www.receitasdaneida.com.br/dindinlucrativo/");
            btn.disabled = false;
            return false;
          });
        });
    }

    mods[1].onAuthStateChanged(auth, function (user) {
      if (user) conferirAcesso(user).catch(function (e) { mostrarPortao(); show(friendly(e)); });
      else if (jaAutenticada) { /* sessao da casca ainda restaurando: aguarda */ setTimeout(function(){ if(!auth.currentUser) mostrarPortao(); }, 4000); }
    });

    var provider = new mods[1].GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    var pendingGoogle = null;
    var gbtn = overlay.querySelector("#neida-google");
    function googleErro(e) {
      var c = (e && e.code) || "";
      gbtn.disabled = false;
      if (c === "auth/popup-closed-by-user" || c === "auth/cancelled-popup-request") { show("Você fechou a janela do Google antes de entrar. Toque em “Entrar com Google” e escolha a conta do e-mail da sua compra."); return; }
      if (c === "auth/account-exists-with-different-credential") {
        pendingGoogle = mods[1].GoogleAuthProvider.credentialFromError(e);
        var em = (e.customData && e.customData.email) || "";
        if (em) overlay.querySelector("#neida-email").value = em;
        show("Este e-mail já tem senha aqui. Digite sua senha abaixo e toque em “Entrar na minha área”: o Google fica ligado a essa mesma conta.");
        overlay.querySelector("#neida-senha").focus();
        return;
      }
      if (c === "auth/operation-not-allowed" || c === "auth/unauthorized-domain") { show("O Entrar com Google ainda não está liberado. Entre com e-mail e senha por enquanto."); return; }
      show("Não conseguimos entrar com o Google agora. Tente de novo ou entre com e-mail e senha.");
    }
    gbtn.addEventListener("click", function () {
      gbtn.disabled = true;
      show("Abrindo o Google… escolha a conta do mesmo e-mail da sua compra.", true);
      mods[1].signInWithPopup(auth, provider)
        .then(function (cred) { return conferirAcesso(cred.user); })
        .catch(function (e) {
          if (e && /popup-blocked|operation-not-supported/.test(e.code || "")) { mods[1].signInWithRedirect(auth, provider).catch(googleErro); return; }
          googleErro(e);
        });
    });
    mods[1].getRedirectResult(auth).then(function (cred) {
      if (cred && cred.user) return conferirAcesso(cred.user);
    }).catch(googleErro);

    overlay.querySelector("#neida-login-form").addEventListener("submit", function (ev) {
      ev.preventDefault();
      btn.disabled = true;
      show("Entrando…", true);
      var email = overlay.querySelector("#neida-email").value.trim().toLowerCase();
      var senha = overlay.querySelector("#neida-senha").value;
      mods[1].signInWithEmailAndPassword(auth, email, senha)
        .then(function (cred) {
          if (pendingGoogle) {
            var pc = pendingGoogle; pendingGoogle = null;
            return mods[1].linkWithCredential(cred.user, pc).catch(function () {})
              .then(function () { return conferirAcesso(cred.user); });
          }
          return conferirAcesso(cred.user);
        })
        .catch(function (e) { show(friendly(e)); btn.disabled = false; });
    });

    overlay.querySelector("#neida-esqueci").addEventListener("click", function () {
      var email = overlay.querySelector("#neida-email").value.trim().toLowerCase();
      if (!email) { show("Primeiro escreva seu e-mail no campo acima, depois toque em “Esqueci minha senha”."); return; }
      // E-mail organizado da Neida via nosso servidor (nunca noreply Firebase).
      fetch("/api/reset-senha/", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: email }) })
        .then(function (r) { if (!r.ok) throw new Error("reset"); })
        .then(function () { show("Pronto! Se este e-mail comprou o pacote Completo, enviamos um e-mail da Receitas da Neida (acesso@receitasdaneida.com.br) para você criar uma nova senha. Se não achar, olhe também no spam/lixo eletrônico.", true); })
        .catch(function () { show("Não conseguimos enviar agora. Tente de novo em instantes ou fale com o suporte: receitasdaneida@gmail.com"); });
    });
  }).catch(function () {
    show("Não conseguimos carregar o login agora. Confira sua internet e recarregue a página.");
  });
})();
