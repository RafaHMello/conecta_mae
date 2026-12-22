/* Motor dos formulários da Mãe do Conteúdo: uma pergunta por tela.
   Cada página define window.FORM (passos, finais) antes de carregar este arquivo.
   As respostas ficam guardadas no navegador enquanto a pessoa responde e vão para
   o banco da VPS 1 (perfilpronto-api, rota /perfilpronto/formulario). */
(function () {
  'use strict';
  var F = window.FORM;
  var HOST = location.hostname;
  var PRODUCAO = HOST === 'lp.maedoconteudo.com.br';
  var API = HOST === 'mcp.dtmcrm.com.br' ? '/perfilpronto/formulario' : 'https://mcp.dtmcrm.com.br/perfilpronto/formulario';
  var CHAVE = 'mdc-form:' + F.id;
  var passos = F.passos;
  var porId = {};
  passos.forEach(function (p, i) { p._i = i; porId[p.id] = p; });
  var perguntas = passos.filter(function (p) { return p.tipo !== 'capa'; });
  var main = document.getElementById('form');
  var elBarra = document.querySelector('.barra i');
  var elCont = document.querySelector('.topo .cont');
  var elVoltar = document.getElementById('voltar');
  var elSalvo = document.getElementById('salvo');

  // ---------- estado ----------
  var est = carrega() || novo();
  function novo() {
    return { sessao: uuid(), r: {}, hist: [], i: 0, utm: utms(), inicio: new Date().toISOString(), enviado: false };
  }
  function carrega() {
    try { var s = JSON.parse(localStorage.getItem(CHAVE)); return s && s.sessao && !s.enviado ? s : null; } catch (e) { return null; }
  }
  function guarda() { try { localStorage.setItem(CHAVE, JSON.stringify(est)); } catch (e) {} }
  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
      var r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16);
    });
  }
  function utms() {
    var q = new URLSearchParams(location.search), o = {};
    ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'fbclid', 'gclid', 'src', 'sck'].forEach(function (k) {
      if (q.get(k)) o[k] = q.get(k).slice(0, 200);
    });
    if (document.referrer) o.referrer = document.referrer.slice(0, 300);
    return o;
  }
  // Pré-preenchimento pelo link (ex.: ?email=... no e-mail de boas-vindas da compra).
  (function () {
    var q = new URLSearchParams(location.search);
    passos.forEach(function (p) {
      if (p.prefill && q.get(p.prefill) && !est.r[p.id]) est.r[p.id] = q.get(p.prefill).slice(0, 200);
    });
  })();

  // ---------- eventos para o GTM (o pixel da Meta vem pelo GTM-P4KNCV7W) ----------
  function px(ev, dados) { if (!PRODUCAO) return; window.dataLayer = window.dataLayer || []; dataLayer.push(Object.assign({ event: String(ev).replace(/([a-z])([A-Z])/g, '$1_$2').toLowerCase() }, dados || {})); }

  // ---------- validação ----------
  function soDigitos(v) { return String(v || '').replace(/\D/g, ''); }
  function normInsta(v) {
    v = String(v || '').trim();
    var m = v.match(/instagram\.com\/([^/?#\s]+)/i); if (m) v = m[1];
    return v.replace(/^@+/, '').replace(/\s+/g, '').toLowerCase();
  }
  function normTel(v) {
    var d = soDigitos(v);
    if ((d.length === 12 || d.length === 13) && d.indexOf('55') === 0) d = d.slice(2);
    return d;
  }
  var DOMINIOS = { 'gmail.con': 'gmail.com', 'gmal.com': 'gmail.com', 'gmial.com': 'gmail.com', 'gmail.co': 'gmail.com', 'gmail.com.br': 'gmail.com',
    'hotmal.com': 'hotmail.com', 'hotmail.con': 'hotmail.com', 'hotmai.com': 'hotmail.com', 'outlok.com': 'outlook.com', 'yahoo.con': 'yahoo.com', 'icloud.con': 'icloud.com' };
  function valida(p, v) {
    var vazio = v == null || String(v).trim() === '';
    if (vazio) return p.obrigatoria ? (p.tipo === 'escolha' || p.tipo === 'varias' ? 'Escolha uma opção para continuar.' : 'Essa resposta é obrigatória.') : '';
    if (p.tipo === 'email') {
      v = String(v).trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/.test(v)) return 'Confira o e-mail: parece que falta alguma coisa.';
      var dom = v.split('@')[1];
      if (DOMINIOS[dom] && !p._avisouDominio) { p._avisouDominio = true; return 'Você quis dizer ' + v.split('@')[0] + '@' + DOMINIOS[dom] + '? Se estiver certo, é só continuar.'; }
    }
    if (p.tipo === 'instagram' && !/^[a-z0-9._]{1,30}$/.test(normInsta(v))) return 'Escreva só o seu @, por exemplo: @seuperfil';
    if (p.tipo === 'tel') { var d = normTel(v); if (d.length < 10 || d.length > 11) return 'Coloque o número com DDD, por exemplo: (11) 91234-5678'; }
    return '';
  }
  function limpa(p, v) {
    if (v == null) return v;
    if (p.tipo === 'email') return String(v).trim().toLowerCase();
    if (p.tipo === 'instagram') return normInsta(v);
    if (p.tipo === 'tel') return normTel(v);
    return typeof v === 'string' ? v.trim() : v;
  }
  function mascaraTel(d) {
    d = soDigitos(d).slice(0, 11);
    if (d.length <= 2) return d ? '(' + d : '';
    if (d.length <= 6) return '(' + d.slice(0, 2) + ') ' + d.slice(2);
    if (d.length <= 10) return '(' + d.slice(0, 2) + ') ' + d.slice(2, 6) + '-' + d.slice(6);
    return '(' + d.slice(0, 2) + ') ' + d.slice(2, 7) + '-' + d.slice(7);
  }

  // ---------- envio ----------
  var timerParcial = null, enviando = false;
  // Formulário de produto pago (F.exigeCompra): só segue quem usar o e-mail da compra.
  function compraOk() { return !F.exigeCompra || (est.r.email && est.compra === est.r.email); }
  function temIdentificacao() { return compraOk() && (F.identificacao || []).some(function (k) { return est.r[k]; }); }
  var API_COMPRA = API + '/compra';
  function confereCompra(seguir) {
    tela('<div class="rotulo">Só um instante</div><h2>Conferindo a sua compra…</h2>');
    fetch(API_COMPRA, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ formulario: F.id, email: est.r.email }) })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (!j || !j.ok) throw new Error('erro');
        if (j.comprou) { est.compra = est.r.email; guarda(); return seguir(); }
        delete est.compra; guarda();
        document.body.classList.remove('escuro');
        elVoltar.hidden = true; if (elSalvo) elSalvo.textContent = '';
        tela('<div class="rotulo">Acesso só para quem comprou</div><h2>Não encontramos uma compra com este e-mail</h2>' +
          '<p class="apoio">Você digitou <b>' + est.r.email.replace(/</g, '') + '</b>. Para responder, use exatamente o mesmo e-mail que você colocou na hora da compra' +
          (F.produto ? ' do ' + F.produto : '') + '. Ele está no e-mail de confirmação que você recebeu.</p>' +
          '<div class="acoes"><button class="btn" id="outro-email">Usar outro e-mail</button></div>');
        document.getElementById('outro-email').onclick = function () { est.i = porId.email._i; delete est.r.email; guarda(); mostraPasso(true); };
      })
      .catch(function () {
        tela('<div class="rotulo">Ops</div><h2>Não conseguimos conferir a sua compra agora</h2>' +
          '<p class="apoio">Confira a sua internet e tente de novo em instantes.</p>' +
          '<div class="acoes"><button class="btn" id="tentar">Tentar de novo</button></div>');
        document.getElementById('tentar').onclick = function () { confereCompra(seguir); };
      });
  }
  function corpo(completo) {
    return JSON.stringify({ formulario: F.id, sessao: est.sessao, completo: !!completo, respostas: est.r,
      utm: est.utm, pagina: location.origin + location.pathname, inicio: est.inicio, passo: passos[est.i] && passos[est.i].id });
  }
  function parcial() {
    if (!temIdentificacao() || est.enviado) return;
    clearTimeout(timerParcial);
    timerParcial = setTimeout(function () {
      fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: corpo(false), keepalive: true })
        .then(function (r) { if (r.ok && elSalvo && !est.enviado && !enviando) elSalvo.textContent = 'Progresso salvo'; }).catch(function () {});
    }, 1200);
  }
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden' && temIdentificacao() && !est.enviado) {
      try { navigator.sendBeacon(API, new Blob([corpo(false)], { type: 'text/plain' })); } catch (e) {}
    }
  });
  function enviaFinal(fim) {
    if (enviando) return; enviando = true; clearTimeout(timerParcial);
    tela('<div class="rotulo">Enviando</div><h2>Só um instante…</h2><p class="apoio">Estamos guardando as suas respostas.</p>');
    fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: corpo(true) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok || !j.ok) throw new Error(j.motivo || r.status); return j; }); })
      .then(function () {
        enviando = false; est.enviado = true; guarda();
        try { localStorage.removeItem(CHAVE); } catch (e) {}
        if (F.aoConcluir) F.aoConcluir(est.r, px);
        mostraFinal(fim);
      })
      .catch(function () {
        enviando = false;
        tela('<div class="rotulo">Ops</div><h2>Não conseguimos enviar agora</h2>' +
          '<p class="apoio">Suas respostas continuam guardadas neste aparelho. Confira a sua internet e tente de novo.</p>' +
          '<div class="acoes"><button class="btn" id="tentar">Tentar de novo</button></div>');
        document.getElementById('tentar').onclick = function () { enviaFinal(fim); };
      });
  }

  // ---------- telas ----------
  function tela(html, volta) {
    main.innerHTML = '<div class="tela' + (volta ? ' volta' : '') + '">' + html + '</div>';
    window.scrollTo(0, 0);
  }
  function progresso() {
    var p = passos[est.i];
    var feitas = perguntas.filter(function (q) { return q._i < est.i; }).length;
    var total = perguntas.filter(function (q) { return !q.mostrarSe || q.mostrarSe(est.r) || q._i >= est.i; }).length;
    elBarra.style.width = Math.round(100 * feitas / total) + '%';
    if (p && p.tipo !== 'capa') elCont.textContent = 'Pergunta ' + (feitas + 1) + ' de ' + total;
    else elCont.textContent = p && p.bloco ? p.bloco : '';
    document.body.classList.toggle('escuro', !!(p && p.tipo === 'capa'));
    elVoltar.hidden = !est.hist.length;
  }
  function mostraPasso(volta) {
    // Sem compra conferida, ninguém passa da pergunta do e-mail (nem retomando pelo aparelho).
    if (F.exigeCompra && porId.email && est.i > porId.email._i && !compraOk()) { est.i = porId.email._i; est.hist = []; }
    var p = passos[est.i];
    progresso();
    var h = '';
    if (p.tipo === 'capa') {
      h += (p.hero ? '<div class="hero"><img src="' + p.hero.img + '" alt=""><span><b>' + p.hero.nome + '</b>' + p.hero.sub + '</span></div>' : '');
      h += '<div class="rotulo">' + (p.rotulo || '') + '</div><h1>' + p.titulo + '</h1>';
      if (p.apoio) h += '<p class="apoio">' + p.apoio + '</p>';
      if (est.i === 0 && est.i_salvo > 0) {
        h += '<div class="retomar"><b>Você já tinha começado.</b><br><span class="dica">Suas respostas anteriores estão guardadas neste aparelho.</span>' +
          '<div class="acoes"><button class="btn ouro" id="retomar">Continuar de onde parei</button><button class="link" id="recomecar">Começar do zero</button></div></div>';
      }
      h += '<div class="acoes"><button class="btn" id="seguir">' + (p.botao || 'Continuar') + ' →</button><span class="dica teclado">ou aperte Enter</span></div>';
      tela(h, volta);
      document.getElementById('seguir').onclick = function () { avanca(); };
      var rt = document.getElementById('retomar');
      if (rt) {
        rt.onclick = function () { est.hist = est.hist_salvo || []; est.i = est.i_salvo || 0; delete est.hist_salvo; delete est.i_salvo; mostraPasso(); };
        document.getElementById('recomecar').onclick = function () { var u = est.utm; est = novo(); est.utm = u; guarda(); mostraPasso(); };
      }
      return;
    }
    var n = perguntas.indexOf(p) + 1;
    if (p.rotulo) h += '<div class="rotulo">' + p.rotulo + '</div>';
    if (p.aviso) h += '<div class="aviso">' + p.aviso + '</div>';
    h += '<h2>' + p.titulo + (p.obrigatoria ? '' : '<span class="opcional">(opcional)</span>') + '</h2>';
    if (p.apoio) h += '<p class="apoio">' + p.apoio + '</p>';
    var v = est.r[p.id];
    if (p.tipo === 'escolha' || p.tipo === 'varias') {
      var marc = p.tipo === 'varias' ? String(v || '').split(' | ') : [v];
      h += (p.tipo === 'varias' ? '<p class="dica">Pode marcar mais de uma.</p>' : '') + '<div class="opcoes">' + p.opcoes.map(function (o, k) {
        return '<button type="button" class="opcao' + (marc.indexOf(o) >= 0 ? ' marcada' : '') + '" data-v="' + k + '"><span class="tecla">' + String.fromCharCode(65 + k) + '</span><span>' + o + '</span></button>';
      }).join('') + '</div>';
      if (p.outro) {
        var ov = marc.filter(function (x) { return x && x.indexOf('Outro: ') === 0; })[0];
        h += '<input class="campo outro" id="outro" type="text" autocomplete="off" placeholder="' + (p.tipo === 'varias' ? 'Outro? Escreva aqui' : 'Outro? Escreva aqui e aperte OK') + '" value="' + (ov ? ov.slice(7).replace(/"/g, '&quot;') : '') + '">';
      }
    } else if (p.tipo === 'texto') {
      h += '<textarea class="campo" id="campo" placeholder="' + (p.placeholder || (F.audio ? 'Escreva aqui ou responda por áudio…' : 'Escreva aqui…')) + '"></textarea>';
      if (F.audio) h += '<div class="audio"><button type="button" class="btn-audio" id="gravar">🎙️ Responder por áudio</button><span class="audio-status" id="audio-status"></span></div>';
    } else if (p.tipo === 'instagram') {
      h += '<div class="prefixo"><span>@</span><input class="campo" id="campo" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="seuperfil"></div>';
    } else {
      var tp = p.tipo === 'email' ? 'email' : p.tipo === 'tel' ? 'tel' : 'text';
      var ac = p.tipo === 'email' ? 'email' : p.tipo === 'tel' ? 'tel' : (p.autocomplete || 'off');
      h += '<input class="campo" id="campo" type="' + tp + '" inputmode="' + (p.tipo === 'tel' ? 'tel' : p.tipo === 'email' ? 'email' : 'text') +
        '" autocomplete="' + ac + '" placeholder="' + (p.placeholder || '') + '">';
    }
    h += '<div class="erro" id="erro"></div>';
    if (p.tipo !== 'escolha' || p.outro) {
      h += '<div class="acoes"><button class="btn" id="seguir">' + (p.botao || (proximoIndice() < 0 ? 'Enviar respostas' : 'OK')) + ' →</button>' +
        '<span class="dica teclado">' + (p.tipo === 'texto' ? 'Ctrl + Enter para seguir' : 'ou aperte Enter') + '</span></div>';
    }
    tela(h, volta);
    var campo = document.getElementById('campo');
    if (campo) {
      campo.value = v == null ? '' : (p.tipo === 'tel' ? mascaraTel(v) : v);
      if (p.tipo === 'tel') campo.addEventListener('input', function () { campo.value = mascaraTel(campo.value); });
      campo.addEventListener('input', function () { campo.classList.remove('invalido'); document.getElementById('erro').textContent = ''; });
      if (!('ontouchstart' in window)) setTimeout(function () { campo.focus(); }, 60);
      document.getElementById('seguir').onclick = function () { responde(campo.value); };
      if (F.audio && p.tipo === 'texto') ligaAudio(p, campo);
    } else if (p.tipo === 'varias') {
      var junta = function () {
        var sel = [];
        Array.prototype.forEach.call(document.querySelectorAll('.opcao.marcada'), function (x) { sel.push(p.opcoes[+x.dataset.v]); });
        var o = document.getElementById('outro'); if (o && o.value.trim()) sel.push('Outro: ' + o.value.trim());
        return sel.join(' | ');
      };
      Array.prototype.forEach.call(document.querySelectorAll('.opcao'), function (b) {
        b.onclick = function () { b.classList.toggle('marcada'); document.getElementById('erro').textContent = ''; };
      });
      document.getElementById('seguir').onclick = function () { responde(junta()); };
    } else {
      if (p.outro) document.getElementById('seguir').onclick = function () {
        var o = document.getElementById('outro').value.trim();
        if (o) return responde('Outro: ' + o);
        var m = document.querySelector('.opcao.marcada'); responde(m ? p.opcoes[+m.dataset.v] : '');
      };
      Array.prototype.forEach.call(document.querySelectorAll('.opcao'), function (b) {
        b.onclick = function () {
          Array.prototype.forEach.call(document.querySelectorAll('.opcao'), function (x) { x.classList.remove('marcada'); });
          b.classList.add('marcada');
          setTimeout(function () { responde(p.opcoes[+b.dataset.v]); }, 220);
        };
      });
    }
  }
  function responde(valor) {
    var p = passos[est.i];
    var msg = valida(p, valor);
    if (msg) {
      var e = document.getElementById('erro'); e.textContent = msg;
      var c = document.getElementById('campo'); if (c) c.classList.add('invalido');
      return;
    }
    var v = limpa(p, valor);
    if (v === '' || v == null) delete est.r[p.id]; else est.r[p.id] = v;
    if (F.exigeCompra && p.id === 'email' && est.compra !== v) return confereCompra(function () { if (p.recuperar) return recupera(avanca); avanca(); });
    if (p.recuperar) return recupera(avanca);
    avanca();
  }

  // ---------- respostas anteriores (mesmo e-mail e mesmo @) ----------
  function recupera(seguir) {
    var chave = (est.r.email || '') + '|' + (est.r.instagram || '');
    if (!est.r.email || !est.r.instagram || est.checado === chave) return seguir();
    est.checado = chave; guarda();
    fetch(API + '/recuperar', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ formulario: F.id, email: est.r.email, instagram: est.r.instagram, sessao: est.sessao }) })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (!j || !j.encontrado) return seguir();
        var quando = new Date(j.quando).toLocaleDateString('pt-BR');
        document.body.classList.remove('escuro');
        tela('<div class="rotulo">Que bom te ver de novo</div><h2>Encontramos respostas suas de ' + quando + '</h2>' +
          '<p class="apoio">Você já tinha respondido ' + j.respondidas + ' pergunta' + (j.respondidas > 1 ? 's' : '') + ' com este e-mail e este @' +
          (j.completo ? ' e enviado o briefing' : '') + '. Quer puxar essas respostas para revisar e completar?</p>' +
          '<div class="acoes"><button class="btn" id="puxar">Puxar minhas respostas</button><button class="link" id="zero">Responder do zero</button></div>');
        document.getElementById('zero').onclick = seguir;
        document.getElementById('puxar').onclick = function () {
          var atual = { email: est.r.email, instagram: est.r.instagram }, ant = j.respostas || {};
          passos.forEach(function (q) { if (q.tipo !== 'capa' && ant[q.id] != null && ant[q.id] !== '') est.r[q.id] = ant[q.id]; });
          est.r.email = atual.email; est.r.instagram = atual.instagram;
          if (!j.completo) est.sessao = j.sessao; // continua a mesma resposta; se já tinha enviado, vira uma versão nova
          var k = est.i + 1;
          while (k < passos.length && (passos[k].tipo === 'capa' || est.r[passos[k].id] != null)) k++;
          if (k >= passos.length) k = est.i + 1;
          est.hist.push(est.i); est.i = k; guarda(); parcial(); mostraPasso();
          if (elSalvo) elSalvo.textContent = 'Respostas anteriores carregadas';
        };
      })
      .catch(function () { seguir(); });
  }

  // ---------- resposta por áudio ----------
  var API_AUDIO = API.replace(/formulario$/, 'audio');
  function ligaAudio(p, campo) {
    var b = document.getElementById('gravar'), st = document.getElementById('audio-status'), seguir = document.getElementById('seguir');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) { b.parentNode.style.display = 'none'; return; }
    // Grava em trechos de 20 s e já manda cada trecho para transcrever; ao parar, só falta o último.
    var stream = null, rec = null, gravando = false, t0 = 0, tim = null, corte = null, textos = [], pendentes = [], falhou = false;
    function trecho() {
      var partes = [], n = textos.length; textos.push('');
      rec = new MediaRecorder(stream);
      rec.ondataavailable = function (e) { if (e.data && e.data.size) partes.push(e.data); };
      rec.onstop = function () {
        var blob = new Blob(partes, { type: rec.mimeType || 'audio/webm' });
        if (blob.size >= 1500) pendentes.push(transcreve(blob).then(function (t) { textos[n] = t; }, function () { falhou = true; }));
        if (gravando) trecho(); else fim();
      };
      rec.start(1000);
      corte = setTimeout(function () { if (rec.state === 'recording') rec.stop(); }, 20000);
    }
    function transcreve(blob) {
      return fetch(API_AUDIO, { method: 'POST', headers: { 'Content-Type': blob.type || 'audio/webm' }, body: blob })
        .then(function (r) { return r.json(); })
        .then(function (j) { if (!j.ok) throw new Error(j.motivo || 'erro'); return j.texto || ''; });
    }
    b.onclick = function () {
      if (gravando) { gravando = false; clearTimeout(corte); clearInterval(tim); if (rec.state === 'recording') rec.stop(); return; }
      navigator.mediaDevices.getUserMedia({ audio: true }).then(function (s) {
        stream = s; gravando = true; textos = []; pendentes = []; falhou = false; t0 = Date.now(); seguir.disabled = true;
        b.classList.add('gravando'); b.innerHTML = '■ Parar e transcrever';
        trecho();
        tim = setInterval(function () {
          var x = Math.floor((Date.now() - t0) / 1000);
          st.textContent = 'Gravando… ' + Math.floor(x / 60) + ':' + ('0' + x % 60).slice(-2) + ' (até 5 min)';
          if (x >= 300) b.onclick();
        }, 500);
      }).catch(function () {
        st.textContent = 'Não consegui acessar o microfone. Libere o microfone no navegador ou escreva a resposta.';
      });
    };
    function fim() {
      stream.getTracks().forEach(function (t) { t.stop(); });
      b.classList.remove('gravando'); b.innerHTML = '🎙️ Responder por áudio'; b.disabled = true; seguir.disabled = false;
      st.textContent = 'Finalizando a transcrição…';
      Promise.all(pendentes).then(function () {
        b.disabled = false;
        var texto = textos.filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
        if (!texto) { st.textContent = falhou ? 'Não consegui transcrever agora. Tente de novo ou escreva a resposta.' : 'Não consegui entender o áudio. Tente de novo ou escreva.'; return; }
        var noCampo = document.body.contains(campo);
        var atual = noCampo ? campo.value.trim() : String(est.r[p.id] || '').trim();
        var novo = atual ? atual + '\n\n' + texto : texto;
        if (noCampo) { campo.value = novo; st.textContent = falhou ? 'Parte do áudio não foi transcrita. Confira o texto.' : 'Pronto! Confira o texto e ajuste o que precisar.'; }
        else { est.r[p.id] = novo; guarda(); parcial(); }
      });
    }
  }

  function proximoIndice() {
    var p = passos[est.i];
    var desvio = p.depois ? p.depois(est.r[p.id], est.r) : null;
    if (desvio && desvio.indexOf('FIM:') === 0) return -2;
    var j = desvio ? porId[desvio]._i : est.i + 1;
    while (j < passos.length && passos[j].mostrarSe && !passos[j].mostrarSe(est.r)) j++;
    return j < passos.length ? j : -1;
  }
  function avanca() {
    var p = passos[est.i];
    var desvio = p.depois ? p.depois(est.r[p.id], est.r) : null;
    if (desvio && desvio.indexOf('FIM:') === 0) { mostraFinal(desvio.slice(4)); return; }
    delete est.i_salvo; delete est.hist_salvo;
    var j = proximoIndice();
    // Respostas de perguntas que deixaram de valer (ex.: mudou o "Não" para "Sim") são apagadas.
    passos.forEach(function (q) { if (q.mostrarSe && !q.mostrarSe(est.r)) delete est.r[q.id]; });
    if (j < 0) { guarda(); if (!compraOk()) { est.i = porId.email._i; mostraPasso(); return; } enviaFinal(F.escolheFinal ? F.escolheFinal(est.r) : 'padrao'); return; }
    est.hist.push(est.i); est.i = j; guarda();
    if (elSalvo) elSalvo.textContent = 'Respostas guardadas neste aparelho';
    parcial();
    mostraPasso();
  }
  function volta() {
    if (!est.hist.length) return;
    est.i = est.hist.pop(); guarda(); mostraPasso(true);
  }
  function mostraFinal(k) {
    var f = F.finais[k] || F.finais.padrao;
    document.body.classList.remove('escuro');
    elBarra.style.width = '100%'; elCont.textContent = ''; elVoltar.hidden = true; if (elSalvo) elSalvo.textContent = '';
    tela('<div class="rotulo">' + (f.rotulo || '') + '</div><h1>' + f.titulo + '</h1>' + f.html);
  }

  // ---------- teclado ----------
  document.addEventListener('keydown', function (e) {
    var p = passos[est.i]; if (!p || enviando || !document.getElementById('seguir') && p.tipo !== 'escolha') return;
    if (e.key === 'Enter') {
      if (p.tipo === 'texto' && !(e.ctrlKey || e.metaKey)) return;
      var s = document.getElementById('seguir'); if (s) { e.preventDefault(); s.click(); }
    } else if ((p.tipo === 'escolha' || p.tipo === 'varias') && document.activeElement && document.activeElement.id !== 'outro' && /^[a-z]$/i.test(e.key) && !e.ctrlKey && !e.metaKey) {
      var b = document.querySelector('.opcao[data-v="' + (e.key.toLowerCase().charCodeAt(0) - 97) + '"]'); if (b) b.click();
    }
  });
  elVoltar.onclick = volta;

  // Se havia progresso salvo, começa pela primeira tela oferecendo retomar.
  if (est.i > 0) { est.i_salvo = est.i; est.hist_salvo = est.hist; est.i = 0; est.hist = []; }
  mostraPasso();
})();
