/* Mapa da loja (Contato e localização), em arquivo próprio.
   A imagem reserva (arrastável, com zoom) funciona desde a abertura
   da página. O mapa interativo de verdade é pesado, então a
   biblioteca dele (hatch-maps.js, hatch-maps.css e map_helpers.js,
   nesta mesma pasta) só é baixada quando o cliente chega perto do
   mapa na tela — quem não rola até lá não baixa nada disso.
   Onde o mapa interativo não roda ou o download falha, fica a
   imagem reserva do mesmo lugar (Rua Coronel Guilherme de
   Paula, nº 947 - Centro), também arrastável e com zoom. */
(function () {
  "use strict";
  var caixa = document.getElementById("mapa-interativo");
  var reserva = document.getElementById("mapa-fallback");
  var img = document.getElementById("mapa-fallback-img");
  if (!caixa || !reserva || !img) return;

  /* ---- imagem reserva: arrastar, roda do mouse, pinça e botões ---- */
  var escala = 1.35, tx = 0, ty = 0; /* já começa com folga pra arrastar */
  function aplicar() {
    img.style.transform = "translate(" + tx + "px," + ty + "px) scale(" + escala + ")";
  }
  function limitar() {
    var r = reserva.getBoundingClientRect();
    var mx = (escala - 1) * r.width / 2, my = (escala - 1) * r.height / 2;
    tx = Math.max(-mx, Math.min(mx, tx));
    ty = Math.max(-my, Math.min(my, ty));
  }
  function zoom(fator, cx, cy) {
    var r = reserva.getBoundingClientRect();
    var px = (cx == null ? r.width / 2 : cx - r.left) - r.width / 2;
    var py = (cy == null ? r.height / 2 : cy - r.top) - r.height / 2;
    var nova = Math.max(1, Math.min(4, escala * fator));
    var k = nova / escala;
    tx = px - (px - tx) * k;
    ty = py - (py - ty) * k;
    escala = nova;
    if (escala === 1) { tx = 0; ty = 0; }
    limitar(); aplicar();
  }
  var ponteiros = {};
  reserva.addEventListener("pointerdown", function (e) {
    if (e.target.closest(".mapa-zoom")) return;
    ponteiros[e.pointerId] = { x: e.clientX, y: e.clientY };
    reserva.setPointerCapture(e.pointerId);
    reserva.classList.add("arrastando");
  });
  reserva.addEventListener("pointermove", function (e) {
    var anterior = ponteiros[e.pointerId];
    if (!anterior) return;
    var ids = Object.keys(ponteiros);
    if (ids.length === 2) {
      var outro = ponteiros[ids[0] == e.pointerId ? ids[1] : ids[0]];
      var dAntes = Math.hypot(anterior.x - outro.x, anterior.y - outro.y);
      var dAgora = Math.hypot(e.clientX - outro.x, e.clientY - outro.y);
      if (dAntes > 0) zoom(dAgora / dAntes, (e.clientX + outro.x) / 2, (e.clientY + outro.y) / 2);
    } else {
      tx += e.clientX - anterior.x;
      ty += e.clientY - anterior.y;
      limitar(); aplicar();
    }
    ponteiros[e.pointerId] = { x: e.clientX, y: e.clientY };
  });
  function soltar(e) {
    delete ponteiros[e.pointerId];
    if (!Object.keys(ponteiros).length) reserva.classList.remove("arrastando");
  }
  reserva.addEventListener("pointerup", soltar);
  reserva.addEventListener("pointercancel", soltar);
  reserva.addEventListener("wheel", function (e) {
    e.preventDefault();
    zoom(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX, e.clientY);
  }, { passive: false });
  reserva.addEventListener("dblclick", function (e) { zoom(1.6, e.clientX, e.clientY); });
  document.getElementById("mapa-mais").addEventListener("click", function () { zoom(1.4); });
  document.getElementById("mapa-menos").addEventListener("click", function () { zoom(1 / 1.4); });
  aplicar();

  /* ---- mapa interativo por cima, só quando o cliente chegar nele ---- */
  function mostrarReserva() {
    caixa.hidden = true;
    reserva.style.display = "";
  }
  /* Pasta deste arquivo (assets/), para achar os arquivos do mapa
     ao lado dele, esteja a página onde estiver. */
  var pastaMapa = ((document.currentScript &&
    document.currentScript.src) || "").replace(/mapa\.js(?:\?.*)?$/, "");
  if (!pastaMapa) pastaMapa = "assets/";
  function baixar(tag, atributos) {
    return new Promise(function (resolve, reject) {
      var el = document.createElement(tag);
      Object.keys(atributos).forEach(function (nome) {
        el[nome] = atributos[nome];
      });
      el.onload = resolve;
      el.onerror = reject;
      document.head.appendChild(el);
    });
  }
  function montarMapa() {
    try {
      if (!window.MapHelpers || !window.HatchMaps) {
        mostrarReserva();
        return;
      }
      caixa.hidden = false;
      /* Centro e marcador fixos nas coordenadas exatas da loja
         (Rua Coronel Guilherme de Paula, 947 - Centro, Laranjeiras
         do Sul - PR). Não buscar pelo nome: existe loja de mesmo
         nome em Nova Prata/RS e a busca já caiu lá. */
      var loja = { lat: -25.404464, lng: -52.415994 };
      var mapa = MapHelpers.mountMap(caixa, {
        center: loja,
        zoom: 15,
        places: [{
          label: "Model Eletrônica",
          venue: "Model Eletrônica",
          address: "Rua Coronel Guilherme de Paula, 947 - Centro",
          locality: "Laranjeiras do Sul",
          region: "PR",
          country: "Brasil",
          lat: loja.lat,
          lng: loja.lng
        }],
        baseStyle: "light"
      }, mostrarReserva);
      if (mapa) {
        reserva.style.display = "none";
      } else {
        mostrarReserva();
      }
    } catch (erro) {
      mostrarReserva();
    }
  }
  var carregandoMapa = false;
  function carregarMapa() {
    if (carregandoMapa) return;
    carregandoMapa = true;
    Promise.all([
      baixar("link", { rel: "stylesheet", href: pastaMapa + "hatch-maps.css" }),
      baixar("script", { src: pastaMapa + "hatch-maps.js" }),
      baixar("script", { src: pastaMapa + "map_helpers.js" })
    ]).then(montarMapa).catch(mostrarReserva);
  }
  /* Começa a baixar um pouco antes de o mapa aparecer (400px), para
     ele já estar pronto quando o cliente chegar nele, sem baixar
     nada de quem não rola até o contato. */
  var areaMapa = caixa.parentElement || caixa;
  if ("IntersectionObserver" in window) {
    var observadorMapa = new IntersectionObserver(function (entradas) {
      var chegou = entradas.some(function (entrada) {
        return entrada.isIntersecting;
      });
      if (chegou) {
        observadorMapa.disconnect();
        carregarMapa();
      }
    }, { rootMargin: "400px 0px" });
    observadorMapa.observe(areaMapa);
  } else {
    carregarMapa();
  }
})();
