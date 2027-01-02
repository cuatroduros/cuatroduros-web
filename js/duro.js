/* Don Duro: asistente sin IA. Solo busca en las guías de Cuatro Duros (window.GUIAS). */
(function(){
  const G = window.GUIAS || [];
  const norm = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9ñ%€ ]+/g,' ');
  const STOP = new Set('a al algo como con cual cuales cuando cuanto cuanta cuantos cuantas de del el ella ellos en es esa ese eso esta este esto estoy hay la las le les lo los me mi mis mucho muy no o para pero por que se si sin sobre soy su sus te tengo ti tu tus un una uno unos y ya yo hacer hago puedo quiero saber debo deberia tiene tienen ser estar mas menos bien mal hola gracias don duro dime explica explicame'.split(' '));
  // sinónimos: la palabra del usuario suma también estas
  const SIN = {
    nomina:['sueldo','salario','neto','bruto','cobrar','paga'], sueldo:['nomina','salario'], salario:['nomina','sueldo'],
    hacienda:['irpf','impuestos','renta','tributan','declaracion'], impuestos:['irpf','hacienda','renta','tributan'], irpf:['tramos','hacienda','retencion'],
    renta:['declaracion','hacienda','borrador'], declaracion:['renta'],
    banco:['cuenta','comisiones','bancaria'], bancos:['cuenta','comisiones'], cuenta:['banco','bancaria','cuentas'], comision:['comisiones'],
    invertir:['inversion','etf','fondo','fondos','indexado','broker','cartera'], inversion:['invertir','etf','fondo'], bolsa:['invertir','etf','broker'],
    etf:['fondo','indexado','invertir'], fondo:['fondos','indexado','etf'], broker:['brokers','brokeres','invertir'],
    ahorrar:['ahorro','ahorros'], ahorro:['ahorrar'], colchon:['emergencia','fondo'], emergencia:['colchon'],
    movil:['tarifa','compania','gb','telefono'], telefono:['movil'], tarifa:['movil'],
    roaming:['esim','viajar','datos','extranjero'], suiza:['roaming','fuera','destino'], marruecos:['roaming','fuera','destino'], turquia:['roaming','fuera','destino'], londres:['roaming','fuera','destino','reino'], unidos:['roaming','fuera','destino'], usa:['roaming','fuera','destino','estados'], eeuu:['roaming','fuera','destino','estados'], extranjero:['roaming','fuera','destino'], andorra:['roaming','esim'], esim:['roaming','andorra'], viaje:['viajar','erasmus','vuelos'], viajar:['viaje','roaming','erasmus'], erasmus:['viajar','cuenta'],
    loteria:['decimo','premio','navidad'], decimo:['loteria'], premio:['loteria'],
    fiesta:['salir','noche','copas'], tarjeta:['credito','debito'], credito:['tarjeta'], debito:['tarjeta'],
    pension:['pensiones','jubilacion','plan'], jubilacion:['pensiones','plan'],
    elecciones:['partido','partidos','29n','votar'], interes:['compuesto','calculadora'], calculadora:['interes','compuesto'],
    estudiante:['estudiantes','joven','jovenes'], joven:['jovenes','estudiante'], dieciocho:['18'], '18':['abrir','primera']
  };
  const raiz = w => w.length > 5 ? w.slice(0,5) : w;
  const tokens = s => norm(s).replace(/\binternet\b/g,'datos movil').split(/\s+/).filter(w => w && !STOP.has(w));
  const IDX = G.map(g => ({g, t:tokens(g.t).map(raiz), h:tokens(g.h.join(' ')).map(raiz), d:tokens(g.d+' '+g.c).map(raiz)}));

  // Las palabras raras (Marruecos, IBAN…) pesan más que las que salen en muchas guías (roaming, banco…)
  const DF = {}; IDX.forEach(o => new Set([...o.t,...o.h,...o.d]).forEach(w => DF[w] = (DF[w]||0) + 1));
  const peso = w => 1 + Math.log(IDX.length / (DF[w]||1)) / 3;
  function buscar(q){
    let ws = tokens(q); const extra = [];
    ws.forEach(w => (SIN[w]||[]).forEach(x => extra.push(x)));
    const base = ws.map(raiz), mas = extra.map(raiz);
    const r = IDX.map(o => {
      let p = 0;
      base.forEach(w => { const k = peso(w); if(o.t.includes(w)) p += 4*k; if(o.h.includes(w)) p += 2*k; if(o.d.includes(w)) p += 1.5*k; });
      mas.forEach(w => { if(o.t.includes(w)) p += 1.5; if(o.h.includes(w)) p += .8; if(o.d.includes(w)) p += .6; });
      return {g:o.g, p};
    }).filter(x => x.p >= 3).sort((a,b) => b.p - a.p);
    if(!r.length) return [];
    return r.filter(x => x.p >= r[0].p * .55).slice(0,3).map(x => x.g);
  }

  // Respuestas fijas. Don Duro no se sale nunca de esto.
  const RIESGO = /(suicid|matarme|quitarme la vida|no quiero vivir|me quiero morir|quiero morir|me voy a morir|me estoy muriendo|hacerme dano|autolesi|me corto|emergencia|ambulancia|me han agredido|maltrato|socorro)/;
  const FEO = /\b(puta|putas|puto|putos|hijoputa|polla|pollas|follar|follo|sexo|sexual|porno|porn|cono|gilipollas|subnormal|idiota|imbecil|mierda|cabron|zorra|nazi|desnud\w*|nudes?|tetas?|culo|pene|vagina|paja|pajas|mamada|verga|onlyfans|maricon|cojones|capullo|mamon|retrasado|matar|violar|viola\w*)\b/;
  const SALUDO = /^(hola|buenas|hey|ey|que tal|buenos dias|buenas tardes|buenas noches)\b/;
  const GRACIAS = /(gracias|genial|perfecto|crack|top)\b/;
  const CODIGO = /\b(simbye|cuatroduros|cupon|codigo (de )?(descuento|promocional|esim))\b/;
  const PEDIR = /(video|pedir|pideme|propon|sugerenc|podrias hacer|haz un)/;

  const T = {
    hola:'¡Hola! Soy Don Duro. Pregúntame lo que quieras sobre las guías de Cuatro Duros: nómina, bancos, renta, ahorro o inversión.',
    riesgo:'Si estás en peligro o es una emergencia, llama al <b>112</b>. Si lo estás pasando mal, el <b>024</b> te atiende gratis, las 24 horas y de forma confidencial. Yo solo puedo ayudarte con las guías de la web.',
    feo:'Yo solo hablo de dinero y de las guías de Cuatro Duros. ¿Te busco alguna?',
    gracias:'¡A ti! Si te surge otra duda, aquí estoy.',
    nada:'Eso todavía no lo tengo en la web. ¿Quieres pedirle a Marcos un vídeo sobre ese tema?',
    codigo:'Con el código <b>CUATRODUROS</b> tienes un 15 % en las eSIM de datos de Simbye. Se resta en el carrito. Publi: si compras, recibimos una comisión.<a class="dd-guia" href="/simbye"><span>Publi · enlace de afiliado</span><b>Elige tu destino con el 15 % puesto</b></a>',
    encontrado:'Esto lo tengo explicado aquí:'
  };

  // --- interfaz ---
  const AV = window.DD_AVATAR || '/img/avatar.webp?v=5.6';
  document.body.insertAdjacentHTML('beforeend', `
  <button class="dd-boton" type="button" aria-label="Pregúntale a Don Duro"><img src="${AV}" alt=""><span>Pregúntale a Don Duro</span></button>
  <section class="dd-panel" role="dialog" aria-label="Don Duro" aria-modal="false">
    <header class="dd-cab"><img src="${AV}" alt=""><div><b>Don Duro</b><small>Responde con las guías de Cuatro Duros</small></div><button class="dd-cerrar" type="button" aria-label="Cerrar">×</button></header>
    <div class="dd-msgs" aria-live="polite"></div>
    <div class="dd-chips"></div>
    <form class="dd-form"><input type="text" maxlength="200" placeholder="Escribe tu duda…" aria-label="Tu pregunta"><button type="submit" aria-label="Enviar"><svg viewBox="0 0 18 18"><path d="M2 9h13M10 4l5 5-5 5"/></svg></button></form>
    <p class="dd-pie">Solo te enseña lo que hay en las guías. No es asesoramiento personalizado.</p>
  </section>`);
  const boton = document.querySelector('.dd-boton'), panel = document.querySelector('.dd-panel');
  const msgs = panel.querySelector('.dd-msgs'), chips = panel.querySelector('.dd-chips'), form = panel.querySelector('.dd-form'), input = form.querySelector('input');
  let iniciado = false;

  const esc = s => s.replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  function msg(html, quien, extra=''){ const d=document.createElement('div'); d.className='dd-m '+quien+' '+extra; d.innerHTML=html; msgs.appendChild(d); msgs.scrollTop=msgs.scrollHeight; }
  function tarjetas(lista){ return lista.map(g => `<a class="dd-guia" href="${g.u}"><span>${esc(g.c||'Guía')}</span><b>${esc(g.t)}</b><i>${esc(g.d)}</i></a>`).join(''); }
  function ponerChips(lista){ chips.innerHTML = lista.map(c => `<button type="button" class="dd-chip${c.oro?' oro':''}" data-q="${esc(c.q)}">${esc(c.t)}</button>`).join(''); }
  const CHIPS_INI = [{t:'¿Cómo hago la renta?',q:'como hago la renta'},{t:'¿Qué cuenta abro con 18?',q:'abrir cuenta 18'},{t:'¿Cuánto necesito para invertir?',q:'cuanto dinero empezar invertir'},{t:'Pedir un vídeo',q:'__video',oro:true}];

  function responder(q){
    const n = norm(q).trim();
    if(!n){ return; }
    if(RIESGO.test(n)){ msg(T.riesgo,'el','aviso'); ponerChips(CHIPS_INI); return; }
    if(FEO.test(n)){ msg(T.feo,'el'); ponerChips(CHIPS_INI); return; }
    if(PEDIR.test(n)){ irAPedir(q); return; }
    if(CODIGO.test(n)){ msg(T.codigo,'el'); ponerChips([{t:'Otra duda',q:'__otra'}]); return; }
    const r = buscar(q);
    if(r.length){ msg(T.encontrado + tarjetas(r),'el'); ponerChips([{t:'Otra duda',q:'__otra'},{t:'Pedir un vídeo',q:'__video',oro:true}]); return; }
    if(SALUDO.test(n)){ msg(T.hola,'el'); ponerChips(CHIPS_INI); return; }
    if(GRACIAS.test(n)){ msg(T.gracias,'el'); ponerChips(CHIPS_INI); return; }
    msg(T.nada,'el'); ponerChips([{t:'Sí, pedir un vídeo',q:'__video:'+q,oro:true},{t:'Probar con otra pregunta',q:'__otra'}]);
  }
  function irAPedir(tema){
    cerrar();
    const s = document.getElementById('pide'); if(!s){ location.href = (window.DD_PIDE || '/#pide'); return; }
    const ta = s.querySelector('textarea'); if(ta && tema && !/^(pedir|quiero pedir)/i.test(tema)) ta.value = tema;
    s.scrollIntoView({behavior:'smooth'}); setTimeout(() => ta && ta.focus({preventScroll:true}), 500);
  }
  function abrir(){
    panel.classList.add('abierto'); boton.classList.add('oculto');
    if(!iniciado){ iniciado = true; msg(T.hola,'el'); ponerChips(CHIPS_INI); }
    if(matchMedia('(min-width:861px)').matches) input.focus();
  }
  function cerrar(){ panel.classList.remove('abierto'); boton.classList.remove('oculto'); }

  const heroDD = document.querySelector('.hero-dd');
  if(heroDD && 'IntersectionObserver' in window){ new IntersectionObserver(es => es.forEach(e => boton.classList.toggle('enhero', e.isIntersecting)), {threshold:.25}).observe(heroDD); }
  boton.addEventListener('click', abrir);
  panel.querySelector('.dd-cerrar').addEventListener('click', cerrar);
  document.addEventListener('keydown', e => { if(e.key === 'Escape') cerrar(); });
  document.querySelectorAll('[data-don-duro]').forEach(el => { el.addEventListener('click', e => { e.preventDefault(); abrir(); }); el.addEventListener('keydown', e => { if(e.key==='Enter') abrir(); }); });
  form.addEventListener('submit', e => { e.preventDefault(); const q = input.value.trim(); if(!q) return; msg(esc(q),'yo'); input.value=''; setTimeout(() => responder(q), 250); });
  chips.addEventListener('click', e => {
    const b = e.target.closest('.dd-chip'); if(!b) return; const q = b.dataset.q;
    if(q === '__otra'){ input.focus(); return; }
    if(q.startsWith('__video')){ irAPedir(q.split(':').slice(1).join(':')); return; }
    msg(esc(b.textContent),'yo'); setTimeout(() => responder(q), 250);
  });

  // Buscadores de la cabecera y la portada: abren a Don Duro con la pregunta ya hecha
  function preguntar(q, mostrar){ q = String(q||'').trim(); abrir(); if(!q) return; msg(esc(mostrar||q),'yo'); setTimeout(() => responder(q), 250); }
  document.querySelectorAll('form[data-dd-busca]').forEach(f => f.addEventListener('submit', e => { e.preventDefault(); const i = f.querySelector('input'); preguntar(i.value); i.value=''; }));
  document.querySelectorAll('[data-dd-q]').forEach(b => b.addEventListener('click', e => { e.preventDefault(); preguntar(b.getAttribute('data-dd-q'), b.textContent); }));

  // --- Pídeme un vídeo ---
  // Solo texto (sin archivos ni enlaces), filtro de palabrotas, trampa para bots y máximo 3 envíos al día por navegador.
  // La petición llega al correo de Cuatro Duros con Web3Forms. Si deja su correo y acepta, se apunta en MailerLite
  // (grupo «Peticiones») para avisarle cuando salga el vídeo o la guía. No se publica nada en la web.
  const CFG = window.DD_CFG || {};
  const ENLACE = /(https?:|www\.|\.(com|es|net|org|io|ly|me|tk|xyz)\b|@\w)/i;
  const pv = document.querySelector('.pv form');
  if(pv){
    const nota = pv.querySelector('.pv-nota'), notaIni = nota.innerHTML, mail = pv.querySelector('[name=email]'), ok = pv.querySelector('[name=acepto]');
    const avisar = t => { nota.textContent = t; nota.classList.add('error'); };
    mail.addEventListener('input', () => { pv.querySelector('.consent').classList.toggle('visible', !!mail.value.trim()); });
    pv.addEventListener('submit', async e => {
      e.preventDefault(); nota.classList.remove('error'); nota.innerHTML = notaIni;
      const caja = pv.closest('.pv'), datos = new FormData(pv);
      if(datos.get('botcheck')) return;
      const tema = String(datos.get('tema')||'').trim(), correo = String(datos.get('email')||'').trim(), n = norm(tema);
      if(tema.length < 10) return avisar('Cuéntame un poco más: mínimo 10 caracteres.');
      if(ENLACE.test(tema)) return avisar('Sin enlaces, por favor. Escribe solo el tema.');
      if(FEO.test(n)) return avisar('Ese mensaje no pasa el filtro. Escribe solo el tema del vídeo.');
      if(correo && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(correo)) return avisar('Ese correo no parece válido.');
      if(correo && !ok.checked) return avisar('Para avisarte por correo, marca la casilla de privacidad.');
      const hoy = new Date().toISOString().slice(0,10), k = 'dd_peticiones_'+hoy, usadas = +(localStorage.getItem(k)||0);
      if(usadas >= 3) return avisar('Ya me has pedido 3 vídeos hoy. ¡Vuelve mañana!');
      if(!CFG.web3forms){
        // Sin clave de Web3Forms: se abre el correo de la persona con la idea ya escrita. Nunca se finge un envío.
        const dest = CFG.correo || 'cuatroduros.web@gmail.com';
        location.href = 'mailto:' + dest + '?subject=' + encodeURIComponent('Idea para un vídeo') + '&body=' + encodeURIComponent(tema);
        nota.textContent = 'Se abrirá tu app de correo con tu idea escrita. Solo tienes que darle a enviar.';
        return;
      }
      try{
        {
          const f = new FormData(); f.append('access_key', CFG.web3forms); f.append('subject','Nueva petición de vídeo'); f.append('from_name','Cuatro Duros web');
          f.append('tema', tema); f.append('aviso_por_correo', correo ? 'sí' : 'no'); if(correo) f.append('correo', correo); f.append('botcheck','');
          const r = await fetch('https://api.web3forms.com/submit', {method:'POST', body:f}); if(!r.ok) throw 0;
        }
        if(correo && CFG.mailerlite){
          const f = new FormData(); f.append('fields[email]', correo); f.append('fields[peticion]', tema); f.append('ml-submit','1'); f.append('anticsrf','true');
          await fetch(CFG.mailerlite, {method:'POST', body:f, mode:'no-cors'});
        }
        localStorage.setItem(k, usadas+1);
        caja.classList.add('enviado');
      }catch(err){ avisar('No se ha podido enviar. Prueba otra vez en un momento.'); }
    });
  }
})();
