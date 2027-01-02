#!/usr/bin/env python3
"""Aplica el diseño v6 a toda la web. Se puede ejecutar las veces que haga falta.

    python3 _taller/actualizar.py

Hace:
  - cabecera, temas y pie iguales en todas las páginas (salvo firma/);
  - cuenta las guías de guias/index.html y pone la cifra en la portada (en ninguna otra página:
    si va en la cabecera, cada guía nueva cambia toda la web y los PR chocan entre sí);
  - deja una guía por línea en guias/index.html y js/guias.js, por lo mismo;
  - pone la portada (img/portadas/<slug>.webp) en cada fila de guía que la tenga;
  - en cada guía: el tema encima del título y el lateral (vídeo + «¿Te queda una duda?»);
  - rehace la portada (index.html) con _taller/web.json: la guía de apertura es
    el último capítulo de la serie que tiene guía, y la serie se pinta sola;
  - en la cabecera de cada página: título corto, imagen al compartir y datos
    estructurados para Google (función seo), y la fecha de revisión en sitemap.xml;
  - avisa de lo que falte (portada, sitemap, buscador de Don Duro).
"""
import glob, html, json, os, re, subprocess, sys

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CFG = json.load(open(os.path.join(R, '_taller', 'web.json'), encoding='utf-8'))
V = CFG['version']
VC = CFG.get('version_css', V)
TK = 'https://www.tiktok.com/@cuatro.duros'
IG = 'https://www.instagram.com/cuatro.duros/'
YT = 'https://www.youtube.com/@cuatrodurosweb'


def e(s):
    return html.escape(s, quote=True)


def leer(p, crudo=False):
    s = open(os.path.join(R, p), encoding='utf-8').read()
    # el sello ?v= de las portadas lo pone sellar() al final; aquí se ignora para comparar
    return s if crudo else re.sub(r'(/img/portadas/[\w-]+\.webp)\?v=[0-9a-f.]+', r'\1', s)


def escribir(p, s):
    open(os.path.join(R, p), 'w', encoding='utf-8').write(s)


def hay_portada(slug):
    return os.path.exists(os.path.join(R, 'img', 'portadas', slug + '.webp'))


# ---------- guías, leídas del índice ----------
def leer_guias():
    s = leer('guias/index.html')
    out = []
    for sec in re.finditer(r'<section id="([^"]+)"><h2>[^<]+</h2>(.*?)</section>', s, re.S):
        sid, body = sec.groups()
        for m in re.finditer(r'<a class="g-fila" href="([^"]+)">(?:<img[^>]*>)?(?:<span class="g-cat">([^<]*)</span>)?<span class="g-txt">(?:<span class="g-cat">([^<]*)</span>)?<span class="g-tit">(.*?)</span><span class="g-sub">(.*?)</span></span><span class="g-min">([^<]*)</span>', body):
            href, cat1, cat2, tit, sub, mins = m.groups()
            b = re.search(r'<b>(.*?)</b>', sub)
            cifra = html.unescape(b.group(1)) if b else ''
            resto = sub.replace(b.group(0), '', 1) if b else sub
            resto = html.unescape(re.sub(r'<[^>]+>', '', resto)).strip().lstrip(':,').strip()
            out.append(dict(href=href, slug=href.rstrip('/').split('/')[-1], seccion=sid,
                            cat=html.unescape(cat1 or cat2 or ''), titulo=html.unescape(re.sub('<[^>]+>', '', tit)),
                            cifra=cifra, resto=resto, min=mins))
    return out


G = leer_guias()
GS = {g['slug']: g for g in G}
N = sum(1 for g in G if g['href'].startswith('/guias/'))
SERIE = CFG['serie']
VIDEO = {c['guia']: c['video'] for c in SERIE if c.get('guia') and c.get('video')}
VIDEO.update(CFG.get('videos', {}))   # guías con vídeo que no son de la serie


# ---------- piezas comunes ----------
def cabecera(busca, actual):
    def a(href, txt, key):
        cur = ' aria-current="page"' if key == actual else ''
        return f'<a href="{href}"{cur}>{txt}</a>'
    f = ''
    if busca:
        f = f'<form class="m-busca" role="search" data-dd-busca><input type="search" name="q" maxlength="200" aria-label="Pregúntale a Don Duro" placeholder="Busca en las guías"><button type="submit">Buscar</button></form>'
    return f'''<header class="m-cab"><div class="m-caja">
  <a class="m-marca" href="/" aria-label="Cuatro Duros, inicio"><img src="/img/avatar.webp?v={V}" alt="" width="34" height="34">Cuatro Duros</a>
  {f}
  <nav class="m-redes" aria-label="Redes"><a href="{TK}" rel="noopener" target="_blank">TikTok</a><a href="{IG}" rel="noopener" target="_blank">Instagram</a><a href="{YT}" rel="noopener" target="_blank">YouTube</a><a class="m-pide-cab" href="/#pide">Pídeme un vídeo</a></nav>
</div></header>
<nav class="m-temas" aria-label="Temas"><div class="m-caja">
  {a('/guias/#primer-sueldo','Primer sueldo','primer-sueldo')}{a('/guias/#bancos','Bancos','bancos')}{a('/guias/#ahorrar','Ahorrar','ahorrar')}{a('/guias/#invertir','Invertir','invertir')}{a('/guias/','Todas las guías','guias')}<span class="m-sep" aria-hidden="true"></span>{a('/comparativas/cuentas-estudiantes','Comparativa de cuentas','comparativa')}{a('/herramientas/','Calculadoras','herramientas')}{a('/sobre-mi','Sobre mí','sobre-mi')}
</div></nav>'''


PIE = f'''<footer class="m-pie"><div class="m-caja">
  <div><a class="m-marca" href="/" aria-label="Cuatro Duros, inicio"><img src="/img/avatar.webp?v={V}" alt="" width="34" height="34">Cuatro Duros</a>
  <p>Finanzas personales para quien empieza con poco. Divulgación, no asesoramiento financiero personalizado. Si un enlace es de afiliado, lo indico siempre.</p></div>
  <div><h2>Temas</h2><ul><li><a href="/guias/#primer-sueldo">Primer sueldo</a></li><li><a href="/guias/#bancos">Bancos</a></li><li><a href="/guias/#ahorrar">Ahorrar</a></li><li><a href="/guias/#invertir">Invertir</a></li><li><a href="/guias/">Todas las guías</a></li></ul></div>
  <div><h2>Herramientas</h2><ul><li><a href="/comparativas/cuentas-estudiantes">Comparativa de cuentas</a></li><li><a href="/herramientas/calculadora-sueldo-neto">Sueldo neto</a></li><li><a href="/herramientas/calculadora-finiquito">Finiquito</a></li><li><a href="/herramientas/calculadora-paro">Paro</a></li><li><a href="/herramientas/calculadora-baja-medica">Baja médica</a></li><li><a href="/herramientas/ahorro-movil">Ahorro en el móvil</a></li><li><a href="/herramientas/calculadora-interes-compuesto">Interés compuesto</a></li><li><a href="/herramientas/alquiler-y-sueldo">Alquiler y sueldo</a></li><li><a href="/checklist-primera-nomina">Checklist del primer sueldo</a></li></ul></div>
  <div><h2>Cuatro Duros</h2><ul><li><a href="/sobre-mi">Sobre mí</a></li><li><a href="/tiktok">Vídeos</a></li><li><a href="/#pide">Pídeme un vídeo</a></li></ul></div>
  <div><h2>Síguenos</h2><ul><li><a href="{TK}" rel="noopener" target="_blank">TikTok</a></li><li><a href="{IG}" rel="noopener" target="_blank">Instagram</a></li><li><a href="{YT}" rel="noopener" target="_blank">YouTube</a></li></ul></div>
  <div class="m-legal"><span>© 2027 Cuatro Duros</span><a href="/aviso-legal">Aviso legal</a><a href="/privacidad">Privacidad</a><a href="/cookies">Cookies</a></div>
</div></footer>'''


def img_fila(slug):
    return f'<img class="g-img" src="/img/portadas/{slug}.webp" alt="" width="64" height="80" loading="lazy">'


def filas(s):
    def vieja(m):  # formato v5: categoría fuera del texto
        href, cat = m.groups()
        slug = href.rstrip('/').split('/')[-1]
        img = img_fila(slug) if hay_portada(slug) else ''
        return f'<a class="g-fila" href="{href}">{img}<span class="g-txt"><span class="g-cat">{cat}</span>'
    s = re.sub(r'<a class="g-fila" href="([^"]+)"><span class="g-cat">([^<]*)</span><span class="g-txt">', vieja, s)

    def sin_img(m):  # formato v6 sin imagen: se la pone si ya existe
        href = m.group(1)
        slug = href.rstrip('/').split('/')[-1]
        return f'<a class="g-fila" href="{href}">' + (img_fila(slug) if hay_portada(slug) else '') + '<span class="g-txt">'
    return re.sub(r'<a class="g-fila" href="([^"]+)"><span class="g-txt">', sin_img, s)


def lado_guia(slug):
    v = ''
    if slug in VIDEO:
        v = f'<div class="m-lado-caja"><h2>El vídeo de esta guía</h2><a class="m-video" href="{TK}" rel="noopener" target="_blank"><img src="/img/portadas/{slug}.webp" alt="" width="96" height="120" loading="lazy"><span><b>{e(VIDEO[slug])}</b><i>Verlo en TikTok</i></span></a></div>'
    return v + '<div class="m-duda"><h2>¿Te queda una duda?</h2><p>Pregúntasela a Don Duro o pídeme un vídeo sobre ella.</p><a class="m-btn" href="#" data-don-duro>Preguntar a Don Duro</a><a class="m-enl" href="/#pide">Pídeme un vídeo</a></div>'


def pagina(rel):
    s0 = s = leer(rel)
    slug = os.path.basename(rel)[:-5]
    es_guia = rel.startswith('guias/') and slug != 'index'
    actual = ''
    if es_guia: actual = GS.get(slug, {}).get('seccion', '')
    elif rel == 'guias/index.html': actual = 'guias'
    elif rel.startswith('comparativas/'): actual = 'comparativa'
    elif rel.startswith('herramientas/'): actual = 'herramientas'
    elif rel == 'sobre-mi.html': actual = 'sobre-mi'
    cab = cabecera(rel != 'index.html', actual)
    s = re.sub(r'<header class="top">.*?</header>|<header class="m-cab">.*?</header>\s*<nav class="m-temas".*?</nav>', lambda m: cab, s, count=1, flags=re.S)
    s = re.sub(r'<footer class="(?:pie|m-pie)">.*?</footer>', lambda m: PIE, s, count=1, flags=re.S)
    s = s.replace('<link rel="preload" href="/fonts/archivo.woff2" as="font" type="font/woff2" crossorigin>\n<link rel="preload" href="/fonts/inter.woff2" as="font" type="font/woff2" crossorigin>',
                  '<link rel="preload" href="/fonts/franklin-normal-latin.woff2" as="font" type="font/woff2" crossorigin>')
    # las portadas llevan su propio sello (sellar); aquí solo el ?v= de versión del resto
    s = re.sub(r'([\w/.-]*\.(?:css|js|webp))\?v=[\d.]+(?![0-9a-f])', lambda m: m.group(0) if '/portadas/' in m.group(1) else f'{m.group(1)}?v={V}', s)
    s = re.sub(r'(/css/estilos\.css)\?v=[\d.]+', rf'\g<1>?v={VC}', s)
    s = re.sub(r'<div class="meta">.*?</div>', lambda m: m.group(0).replace(' · Revisado', '<br>Revisado').replace(' · Actualizado', '<br>Actualizado').replace(' · ', ', '), s, flags=re.S)
    s = filas(s)
    if es_guia:
        lado = lado_guia(slug)
        if '<div class="m-duda">' in s:
            s = re.sub(r'(?:<div class="m-lado-caja">.*?</a></div>)?<div class="m-duda">.*?</div>', lambda m: lado, s, count=1, flags=re.S)
        else:
            s = s.replace('</details></aside>', '</details>' + lado + '</aside>', 1)
        g = GS.get(slug)
        if g and '<span class="m-tema">' not in s:
            s = re.sub(r'(</nav>\s*)<h1>', lambda m: m.group(1) + f'<span class="m-tema">{e(g["cat"])}</span>\n  <h1>', s, count=1)
    if s != s0:
        escribir(rel, s)
        return True
    return False


# ---------- portada ----------
def corto(g):
    return g['titulo'].split(':')[0]


def datos_guia(slug):
    s = leer(f'guias/{slug}.html')
    h1 = re.search(r'<h1>(.*?)</h1>', s, re.S)
    desc = re.search(r'<meta name="description" content="([^"]*)"', s)
    fecha = re.search(r'(?:Revisado|Actualizado|Publicado) el ([^,<]+)', s)
    return dict(h1=html.unescape(re.sub('<[^>]+>', '', h1.group(1))) if h1 else slug,
                desc=html.unescape(desc.group(1)) if desc else '', fecha=fecha.group(1).strip() if fecha else '')


def portada():
    s = leer('index.html')
    pv = re.search(r'<div class="pv">.*?</div>\s*</div>', s, re.S).group(0)
    con_guia = [c for c in SERIE if c.get('guia') and os.path.exists(os.path.join(R, 'guias', c['guia'] + '.html'))]
    lead = con_guia[-1]
    tema_lead = f'Tu primer sueldo, capítulo {lead["cap"]}'
    rel = [c['guia'] for c in reversed(con_guia[:-1])] + CFG.get('relacionadas_fijas', [])
    # «apertura» en web.json: abre la portada con otra guía (p. ej. el vídeo de eSIM de la semana)
    ap = CFG.get('apertura')
    if ap and os.path.exists(os.path.join(R, 'guias', ap['guia'] + '.html')):
        lead, tema_lead, rel = ap, ap['tema'], ap.get('relacionadas', []) + [c['guia'] for c in reversed(con_guia)]
    lg = GS[lead['guia']]
    ld = datos_guia(lead['guia'])
    titular = lead.get('titular') or ld['h1']
    entradilla = lead.get('entradilla') or ld['desc']
    rel = [r for r in rel if r in GS][:2]
    rel_html = ''.join(f'<li><a href="{GS[r]["href"]}">{e(corto(GS[r]))}{"" if corto(GS[r]).endswith("?") else ":"} <b>{e(GS[r]["cifra"])}</b> {e(GS[r]["resto"])}</a></li>' for r in rel)
    vid = '<span class="m-vid">Con vídeo</span>' if lead.get('video') else ''
    fecha = f'<span>{e(ld["fecha"])}</span>' if ld['fecha'] else ''

    tarjetas = ''
    for c in SERIE[-3:]:  # los 3 últimos capítulos y el siguiente: 4 tarjetas
        href, ext = (f'/guias/{c["guia"]}', '') if c in con_guia else (TK, ' rel="noopener" target="_blank"')
        tarjetas += f'\n    <a class="m-tarjeta" href="{href}"{ext}><div class="m-foto"><img src="/img/portadas/{c["portada"] if c.get("portada") else c["guia"]}.webp" alt="{e(c.get("alt", ""))}" width="640" height="800" loading="lazy"></div><span class="m-tema">Capítulo {c["cap"]}</span><h3>{e(c["titulo"])}</h3></a>'
    sig = max(c['cap'] for c in SERIE) + 1
    # «Próximamente»: sin Don Duro; la última portada, desenfocada y oscurecida, de fondo
    fondo = SERIE[-1].get('portada') or SERIE[-1].get('guia')
    tarjetas += f'\n    <a class="m-tarjeta m-pronto" href="{TK}" rel="noopener" target="_blank"><div class="m-foto"><img src="/img/portadas/{fondo}.webp" alt="" width="640" height="800" loading="lazy"><div class="m-prox"><span>Próximamente</span><strong>Capítulo {sig}</strong><small>En TikTok, @cuatro.duros</small></div></div><span class="m-tema">Capítulo {sig}</span><h3>Sígueme en TikTok para verlo el primero</h3></a>'

    empieza = ''.join(f'\n      <li><a href="{h}"><span>{e(t)}<small>{e(sub)}</small></span></a></li>' for h, t, sub in CFG['empieza'])

    def col(id_, nombre, slugs):
        lis = ''.join(f'<li><a href="{GS[x]["href"]}">{e(GS[x]["titulo"])}<b><strong>{e(GS[x]["cifra"])}</strong> {e(GS[x]["resto"])}</b></a></li>' for x in slugs if x in GS)
        return f'<div class="m-col"><h3>{nombre} <a href="/guias/#{id_}">Ver todas</a></h3><ul>{lis}</ul></div>'
    cols = '\n    '.join(col(*t) for t in CFG['temas'])
    foto_lead = lead.get('portada') or lead['guia']

    # «atajos» en web.json: lo que nombran los vídeos, a la vista al llegar desde el perfil. El primero, en oro
    atajos = ''.join(f'<a href="{h}" style="font:700 14.5px/1.2 var(--x);border-radius:999px;padding:9px 14px;text-decoration:none;{"background:var(--oro);color:var(--noche)" if i == 0 else "color:#E3EAE5;border:1px solid #355044"}">{e(t)}</a>' for i, (h, t) in enumerate(CFG.get('atajos', [])))
    if atajos: atajos = f'\n    <nav aria-label="Lo que sale en los vídeos" style="display:flex;flex-wrap:wrap;gap:8px;margin-top:14px">{atajos}</nav>'

    main = f'''<main id="contenido" class="m-inicio">
<section class="m-pregunta" aria-labelledby="h-pre"><div class="m-caja">
  <div class="m-txt">
    <h1 id="h-pre">¿Qué duda de dinero tienes?</h1>
    <form class="m-busca" role="search" data-dd-busca><input type="search" name="q" maxlength="200" aria-label="Pregúntale a Don Duro" placeholder="Por ejemplo: finiquito"><button type="submit">Preguntar</button></form>{atajos}
    <p class="m-ayuda">Don Duro busca en las {N} guías y te lleva a la respuesta, con su fuente.</p>
    <div class="m-chips"><button type="button" data-dd-q="horas extra pagar">¿Me tienen que pagar las horas extra?</button><button type="button" data-dd-q="tengo que hacer la renta estudiante">¿Tengo que hacer la renta?</button><button type="button" data-dd-q="cuenta sin comisiones">¿Qué cuenta no cobra comisiones?</button><button type="button" data-dd-q="cuanto dinero empezar a invertir">¿Con cuánto empiezo a invertir?</button></div>
  </div>
  <img class="m-dd" src="/img/dd-senala.webp?v={V}" alt="Don Duro, la moneda de Cuatro Duros, señalando hacia arriba" width="250" height="245">
</div></section>

<section class="m-apertura"><div class="m-caja">
  <article class="m-lead">
    <a class="m-foto" href="{lg["href"]}"><img src="/img/portadas/{foto_lead}.webp" alt="{e(lead.get("alt", ""))}" width="640" height="800"></a>
    <div>
      <span class="m-tema">{e(tema_lead)}</span>
      <h2 class="m-lead-tit"><a href="{lg["href"]}">{e(titular)}</a></h2>
      <p class="m-dek">{e(entradilla)}</p>
      <p class="m-meta"><span>Por Marcos</span>{fecha}<span>{e(lg["min"])}</span>{vid}</p>
      <ul class="m-rel">
        {rel_html}
      </ul>
    </div>
  </article>
  <aside class="m-lateral">
    <h2>Empieza por aquí</h2>
    <ol class="m-lista-n">{empieza}
    </ol>
    <section class="m-pide" id="pide" aria-labelledby="h-pide">
      <h2 id="h-pide">¿No encuentras tu duda?</h2>
      <p>Pídemela. Las que más se repiten acaban siendo vídeo y guía.</p>
      {pv}
    </section>
  </aside>
</div></section>

<section class="m-bloque" aria-labelledby="h-serie"><div class="m-caja">
  <div class="m-bloque-cab"><div><h2 id="h-serie">Tu primer sueldo</h2><p>La serie de TikTok, capítulo a capítulo.</p></div><a href="{TK}" rel="noopener" target="_blank">Ver la serie en TikTok</a></div>
  <div class="m-serie">{tarjetas}
  </div>
</div></section>

<section class="m-bloque" aria-labelledby="h-temas"><div class="m-caja">
  <div class="m-bloque-cab"><div><h2 id="h-temas">Por temas</h2><p>{N} guías, cada una con la cifra que importa.</p></div><a href="/guias/">Todas las guías</a></div>
  <div class="m-cols">
    {cols}
  </div>
</div></section>

<section class="m-bloque" aria-labelledby="h-util"><div class="m-caja">
  <div class="m-bloque-cab"><div><h2 id="h-util">Haz tus cuentas</h2><p>Gratis y sin registrarte.</p></div><a href="/herramientas/">Todas las calculadoras</a></div>
  <div class="m-utiles">
    <a class="m-util" href="/herramientas/calculadora-sueldo-neto"><span class="m-tipo">Calculadora</span><h3>¿Cuánto te llega de tu sueldo en 2027?</h3><p>De bruto a neto, con el IRPF nuevo.</p><span class="m-usar">Calcular</span></a>
    <a class="m-util" href="/herramientas/calculadora-finiquito"><span class="m-tipo">Calculadora</span><h3>¿Cuánto te deben de finiquito?</h3><p>Si te vas, te echan o se acaba tu contrato.</p><span class="m-usar">Calcular</span></a>
    <a class="m-util" href="/herramientas/calculadora-paro"><span class="m-tipo">Calculadora</span><h3>¿Cuánto cobrarías de paro?</h3><p>La cantidad al mes y cuántos meses.</p><span class="m-usar">Calcular</span></a>
    <a class="m-util" href="/herramientas/ahorro-movil"><span class="m-tipo">Calculadora</span><h3>¿Cuánto ahorras si cambias de compañía de móvil?</h3><p>Con tarifas baratas y sin permanencia.</p><span class="m-usar">Calcular</span></a>
  </div>
</div></section>

<section class="m-caja m-detras-caja" aria-labelledby="h-detras"><div class="m-detras">
  <img src="/img/dd-hola.webp?v={V}" alt="Don Duro saludando" width="220" height="256" loading="lazy">
  <div><h2 id="h-detras">Hola, soy Marcos. Don Duro es mi moneda.</h2><p>Empecé igual que tú: con el primer sueldo y sin saber por dónde. Explico el dinero en vídeos cortos y aquí dejo la guía completa, con la cifra exacta y la ley o la fuente de cada dato.</p></div>
  <div class="m-enl"><a class="m-oro" href="{TK}" rel="noopener" target="_blank">Ver los vídeos en TikTok</a><a href="/sobre-mi">Más sobre mí</a></div>
</div></section>
</main>'''
    s2 = re.sub(r'<main id="contenido"[^>]*>.*?</main>', lambda m: main, s, count=1, flags=re.S)
    if s2 != s:
        escribir('index.html', s2)
        return True
    return False


# ---------- buscadores: título, imagen al compartir, datos estructurados y sitemap ----------
WEB = 'https://cuatroduros.es'
MESES = 'enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre'.split()
EDITOR = {'@type': 'Organization', '@id': WEB + '/#org', 'name': 'Cuatro Duros', 'url': WEB + '/',
          'logo': WEB + '/img/avatar.webp', 'sameAs': [TK, IG, YT]}


def fecha_iso(s):
    """Fecha de la línea «Revisado el 23 de diciembre de 2026» de la página, o ''."""
    m = re.search(r'(?:Revisado|Actualizado|Publicado) el (\d{1,2}) de (\w+) de (\d{4})', s)
    return f'{m.group(3)}-{MESES.index(m.group(2)) + 1:02d}-{int(m.group(1)):02d}' if m and m.group(2) in MESES else ''


def primera_fecha(rel, revisada):
    """Día en que la página entró en el repositorio (o el de revisión, si es anterior)."""
    r = subprocess.run(['git', '-C', R, 'log', '--diff-filter=A', '--format=%as', '--', rel], capture_output=True, text=True)
    return min([d for d in r.stdout.split()[-1:] + [revisada] if d], default='')


def seo(rel):
    s0 = s = leer(rel)
    if re.search(r'<meta name="robots" content="[^"]*noindex', s): return False
    # Google ya enseña el nombre del sitio aparte: en los títulos largos sobra
    def titulo(m):
        t = m.group(2)
        return m.group(1) + (t.removesuffix(' — Cuatro Duros') if len(html.unescape(t)) > 60 else t) + m.group(3)
    s = re.sub(r'(<title>)(.*?)(</title>)', titulo, s, count=1)
    s = re.sub(r'(<meta property="og:title" content=")([^"]*)(")', titulo, s, count=1)
    url = re.search(r'<link rel="canonical" href="([^"]+)"', s).group(1)
    desc = html.unescape(re.search(r'<meta name="description" content="([^"]*)"', s).group(1))
    h1 = html.unescape(re.sub('<[^>]+>', '', re.search(r'<h1[^>]*>(.*?)</h1>', s, re.S).group(1))).strip()
    slug = os.path.basename(rel)[:-5]
    es_guia = rel.startswith('guias/') and slug != 'index'
    img = f'{WEB}/img/portadas/{slug}.webp' if hay_portada(slug) else ''
    antes = re.search(r'"datePublished": ?"([\d-]+)', s)
    s = re.sub(r'<!-- seo -->.*?<!-- /seo -->\n', '', s, flags=re.S)
    s = re.sub(r'<script type="application/ld\+json">\{"@context": "https://schema\.org", "@type": "Article".*?</script>\n', '', s, flags=re.S)
    s = re.sub(r'<meta property="og:type" content="[^"]*">', f'<meta property="og:type" content="{"article" if es_guia else "website"}">', s)
    grafo = []
    if es_guia:
        rev = fecha_iso(s)
        pub = antes.group(1) if antes else primera_fecha(rel, rev)
        art = {'@type': 'Article', 'headline': h1, 'description': desc, 'datePublished': pub, 'dateModified': max(rev, pub),
               'author': {'@type': 'Person', 'name': 'Marcos', 'url': WEB + '/sobre-mi'}, 'publisher': EDITOR,
               'image': img, 'mainEntityOfPage': url, 'inLanguage': 'es'}
        grafo.append({k: v for k, v in art.items() if v})
    elif rel.startswith('herramientas/') and slug != 'index':
        grafo.append({'@type': 'WebApplication', 'name': h1, 'description': desc, 'url': url, 'applicationCategory': 'FinanceApplication',
                      'operatingSystem': 'Web', 'inLanguage': 'es', 'isAccessibleForFree': True, 'publisher': EDITOR})
    elif rel == 'index.html':
        grafo += [{'@type': 'WebSite', '@id': WEB + '/#web', 'name': 'Cuatro Duros', 'alternateName': 'cuatroduros.es', 'url': WEB + '/', 'inLanguage': 'es', 'publisher': {'@id': EDITOR['@id']}}, EDITOR]
    if es_guia or (rel.startswith('herramientas/') and slug != 'index'):
        padre = ('Guías', '/guias/') if es_guia else ('Calculadoras', '/herramientas/')
        grafo.append({'@type': 'BreadcrumbList', 'itemListElement': [
            {'@type': 'ListItem', 'position': 1, 'name': 'Inicio', 'item': WEB + '/'},
            {'@type': 'ListItem', 'position': 2, 'name': padre[0], 'item': WEB + padre[1]},
            {'@type': 'ListItem', 'position': 3, 'name': h1}]})
    b = '<!-- seo -->\n<meta name="robots" content="max-image-preview:large">\n<meta property="og:site_name" content="Cuatro Duros">\n<meta property="og:locale" content="es_ES">\n'
    if img: b += f'<meta property="og:image" content="{img}">\n<meta property="og:image:width" content="640">\n<meta property="og:image:height" content="800">\n<meta name="twitter:card" content="summary_large_image">\n'
    if grafo: b += '<script type="application/ld+json">' + json.dumps({'@context': 'https://schema.org', '@graph': grafo}, ensure_ascii=False).replace('</', '<\\/') + '</script>\n'
    s = s.replace('</head>', b + '<!-- /seo -->\n</head>', 1)
    if s != s0:
        escribir(rel, s)
        return True
    return False


def fechas_sitemap():
    def linea(m):
        ruta = m.group(1)[len(WEB) + 1:]
        f = os.path.join(R, ruta + '.html')
        d = fecha_iso(open(f, encoding='utf-8').read()) if ruta and os.path.isfile(f) else ''
        return f'<url><loc>{m.group(1)}</loc>' + (f'<lastmod>{d}</lastmod>' if d else '') + '</url>'
    s = leer('sitemap.xml')
    n = re.sub(r'<url><loc>([^<]+)</loc>(?:<lastmod>[^<]*</lastmod>)?</url>', linea, s)
    if n != s: escribir('sitemap.xml', n)


# ---------- una guía por línea: dos PR que añaden guías distintas no tocan la misma línea ----------
def una_por_linea():
    out = []
    s = leer('guias/index.html', crudo=True)
    n = s.replace('</li><li><a class="g-fila"', '</li>\n<li><a class="g-fila"')
    if n != s: escribir('guias/index.html', n); out.append('guias/index.html')
    s = leer('js/guias.js')
    m = re.match(r'window\.GUIAS\s*=\s*', s)
    lista, fin = json.JSONDecoder().raw_decode(s, m.end())
    n = 'window.GUIAS=[\n' + ',\n'.join(json.dumps(x, ensure_ascii=False) for x in lista) + '\n]' + s[fin:]
    if n != s: escribir('js/guias.js', n); out.append('js/guias.js')
    return out


# ---------- comprobaciones ----------
def avisos():
    out = []
    sitemap = leer('sitemap.xml')
    buscador = leer('js/guias.js')
    for p in sorted(glob.glob(os.path.join(R, 'guias', '*.html'))):
        slug = os.path.basename(p)[:-5]
        if slug == 'index': continue
        u = f'/guias/{slug}'
        if slug not in GS: out.append(f'{u}: no está en guias/index.html')
        if not hay_portada(slug): out.append(f'{u}: falta img/portadas/{slug}.webp (node _taller/portada/portada.js {slug})')
        if u not in sitemap: out.append(f'{u}: no está en sitemap.xml')
        if f'"{u}"' not in buscador: out.append(f'{u}: Don Duro no la encuentra (falta en js/guias.js)')
    return out


# ---------- sello de las portadas: ?v=<huella> para que nadie vea una portada vieja en caché ----------
def sellar(rel):
    import hashlib
    s = leer(rel, crudo=True)
    def huella(m):
        f = os.path.join(R, 'img', 'portadas', m.group(1) + '.webp')
        if not os.path.exists(f): return m.group(0)
        return f'/img/portadas/{m.group(1)}.webp?v={hashlib.md5(open(f, "rb").read()).hexdigest()[:8]}'
    n = re.sub(r'/img/portadas/([\w-]+)\.webp(?:\?v=[0-9a-f]+)?', huella, s)
    if n != s: escribir(rel, n); return True
    return False


if __name__ == '__main__':
    cambios = []
    for p in sorted(glob.glob(os.path.join(R, '**', '*.html'), recursive=True)):
        rel = os.path.relpath(p, R)
        if rel.startswith(('firma/', '_taller/')): continue
        if pagina(rel): cambios.append(rel)
    if portada() and 'index.html' not in cambios: cambios.append('index.html')
    for p in sorted(glob.glob(os.path.join(R, '**', '*.html'), recursive=True)):
        rel = os.path.relpath(p, R)
        if rel.startswith(('firma/', '_taller/')): continue
        if seo(rel) and rel not in cambios: cambios.append(rel)
        if sellar(rel) and rel not in cambios: cambios.append(rel)
    fechas_sitemap()
    cambios += [x for x in una_por_linea() if x not in cambios]
    print(f'{N} guías. Páginas cambiadas: {len(cambios)}')
    for c in cambios: print('  ', c)
    a = avisos()
    for x in a: print('AVISO', x)
    sys.exit(0)
