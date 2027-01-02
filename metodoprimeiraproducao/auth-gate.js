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
    '</style>' +
    '<div class="box">' +
    '<img src="../img/logo-horizontal-480.webp" alt="Receitas da Neida" style="height:56px;width:auto;max-width:80%;object-fit:contain;display:block;margin:0 auto 10px">' +
    '<h2 style="text-align:center">Método Primeira Produção</h2>' +
    '<p>Entre com o e-mail da sua compra do <b>pacote Completo</b> e a senha que você criou. Acesso <b>vitalício</b>, sem mensalidade. Primeiro acesso: use o link do e-mail de acesso@receitasdaneida.com.br para criar sua senha.</p>' +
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
  document.documentElement.appendChild(overlay);
  document.body.style.overflow = "hidden";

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
    function conferirAcesso(user) {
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
          return mods[1].signOut(auth).then(function () {
            show("Não encontramos a compra do pacote Completo neste e-mail. O Método Primeira Produção é exclusivo do Completo. Se você comprou agora, aguarde alguns minutos e tente de novo; se o problema continuar, fale com o suporte: receitasdaneida@gmail.com");
            btn.disabled = false;
            return false;
          });
        });
    }

    mods[1].onAuthStateChanged(auth, function (user) {
      if (user) conferirAcesso(user).catch(function (e) { show(friendly(e)); });
    });

    overlay.querySelector("#neida-login-form").addEventListener("submit", function (ev) {
      ev.preventDefault();
      btn.disabled = true;
      show("Entrando…", true);
      var email = overlay.querySelector("#neida-email").value.trim().toLowerCase();
      var senha = overlay.querySelector("#neida-senha").value;
      mods[1].signInWithEmailAndPassword(auth, email, senha)
        .then(function (cred) { return conferirAcesso(cred.user); })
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
