#!/usr/bin/env python3
"""Pone al día la rama de una guía programada sobre la web publicada (origin/main).

    python3 _taller/al-dia.py        # desde la rama del PR, sin cambios sin guardar

No fusiona ni sube nada: deja un commit con dos padres (la rama y main). Después, «git push» normal.
Se puede repetir. Explicado en _taller/LEEME.md.
"""
import json, os, re, subprocess, sys, tempfile

MAIN = 'origin/main'


def git(*a, crudo=False, ok=(0,)):
    r = subprocess.run(['git', *a], capture_output=True)
    if r.returncode not in ok: sys.exit(f'git {" ".join(a)}: {r.stderr.decode()}')
    return r.stdout if crudo else r.stdout.decode()


def ver(ref, f):
    return git('show', f'{ref}:{f}')


def leer(f): return open(f, encoding='utf-8').read()


def escribir(f, s): open(f, 'w', encoding='utf-8').write(s)


def buscador(s):
    m = re.match(r'window\.GUIAS\s*=\s*', s)
    lista, fin = json.JSONDecoder().raw_decode(s, m.end())
    return lista, s[fin:]


def sin_generado(s):
    """Quita lo que pone actualizar.py, para ver solo los cambios escritos a mano."""
    s = re.sub(r'<!-- seo -->.*?<!-- /seo -->\n', '', s, flags=re.S)
    s = re.sub(r'\?v=[0-9a-f.]+', '', s)
    s = re.sub(r'<header class="m-cab">.*?</header>', '', s, flags=re.S)
    s = re.sub(r'<div class="m-lado-caja">.*?</a></div>', '', s, flags=re.S)
    return re.sub(r'<footer class="m-pie">.*?</footer>', '', s, flags=re.S)


def unir(f, base, rama):
    """Une a tres bandas los cambios a mano del PR en una página que ya existe. Devuelve si ha salido limpio."""
    with tempfile.TemporaryDirectory() as d:
        rutas = []
        actual = ver(MAIN, f)
        sellos = dict(re.findall(r'(/[\w./-]+)\?v=([0-9a-f.]+)', actual))
        # los sellos ?v= de main, en las tres versiones: ni chocan ni se pierden
        sello = lambda s: re.sub(r'(/[\w./-]+)\?v=([0-9a-f.]+)', lambda m: f'{m[1]}?v={sellos.get(m[1], m[2])}', s)
        cab = lambda s: re.search(r'<header class="m-cab">.*?</header>', s, re.S)
        seo = lambda s: re.search(r'<!-- seo -->.*?<!-- /seo -->\n', s, re.S)
        for n, s in (('main', actual), ('base', sello(ver(base, f))), ('pr', sello(ver(rama, f)))):
            for pieza in (cab, seo):  # lo generado, igual en los tres
                if pieza(s) and pieza(actual): s = s.replace(pieza(s).group(0), pieza(actual).group(0))
            rutas.append(os.path.join(d, n)); escribir(rutas[-1], s)
        r = subprocess.run(['git', 'merge-file', '-p', *rutas], capture_output=True)
        if r.returncode: return False
        escribir(f, r.stdout.decode())
        return True


def main():
    os.chdir(git('rev-parse', '--show-toplevel').strip())
    if git('status', '--porcelain', '--untracked-files=no').strip(): sys.exit('Hay cambios sin guardar: haz commit antes.')
    nombre = git('branch', '--show-current').strip()
    if nombre in ('main', ''): sys.exit('Ponte en la rama del PR.')
    git('fetch', 'origin', 'main')
    rama = git('rev-parse', 'HEAD').strip(); publicada = git('rev-parse', MAIN).strip()
    base = git('merge-base', rama, publicada).strip()
    en_main = set(git('ls-tree', '-r', '--name-only', publicada).split('\n'))
    estado = [l.split('\t') for l in git('diff', '--no-renames', '--name-status', base, rama).strip().split('\n') if l]
    nuevos = [f for e, f in estado if e == 'A' and f not in en_main]
    guias = [f[6:-5] for f in nuevos if re.fullmatch(r'guias/[\w-]+\.html', f)]
    if not guias: sys.exit('Este PR no trae ninguna guía que no esté ya publicada.')

    indice, js, mapa = ver(rama, 'guias/index.html'), buscador(ver(rama, 'js/guias.js'))[0], ver(rama, 'sitemap.xml')
    cfg_b, cfg_r = json.loads(ver(base, '_taller/web.json')), json.loads(ver(rama, '_taller/web.json'))

    git('read-tree', '--reset', '-u', publicada)
    for f in nuevos:
        os.makedirs(os.path.dirname(f) or '.', exist_ok=True)
        open(f, 'wb').write(git('show', f'{rama}:{f}', crudo=True))

    # índice, buscador y sitemap
    ind, (lista, fin), sm = leer('guias/index.html'), buscador(leer('js/guias.js')), leer('sitemap.xml')
    for g in guias:
        fila = re.search(rf'<li><a class="g-fila" href="/guias/{g}">.*?</a></li>', indice, re.S)
        seccion = next((m for m in re.finditer(r'<section id="([^"]+)">.*?</section>', indice, re.S) if fila and fila.group(0) in m.group(0)), None)
        ficha = next((x for x in js if x['u'] == f'/guias/{g}'), None)
        url = re.search(rf'[ \t]*<url><loc>https://cuatroduros\.es/guias/{g}</loc>.*?</url>\n?', mapa)
        if not (seccion and ficha and url): sys.exit(f'{g}: falta en guias/index.html, js/guias.js o sitemap.xml del PR.')
        ind, n = re.subn(rf'(<section id="{seccion.group(1)}"><h2>[^<]*</h2><ol>)', lambda m: m.group(1) + fila.group(0), ind, count=1)
        if not n: sys.exit(f'{g}: ya no existe la sección «{seccion.group(1)}» en guias/index.html.')
        lista.append(ficha)
        sm = sm.replace('</urlset>', url.group(0).rstrip('\n') + '\n</urlset>')
    escribir('guias/index.html', ind); escribir('sitemap.xml', sm)
    escribir('js/guias.js', 'window.GUIAS=' + json.dumps(lista, ensure_ascii=False) + fin)

    # con qué abre la portada
    cfg = json.loads(leer('_taller/web.json'))
    caps = [c for c in cfg_r['serie'] if c.get('guia') in guias]
    abre = None
    if caps:
        cfg['serie'] = sorted([c for c in cfg['serie'] if c['cap'] not in [x['cap'] for x in caps]] + caps, key=lambda c: c['cap'])
        cfg.pop('apertura', None)
        abre = cfg['serie'][-1]['guia']
    elif cfg_r.get('apertura') != cfg_b.get('apertura'):
        cfg['apertura'] = cfg_r['apertura']; abre = cfg['apertura']['guia']
    escribir('_taller/web.json', escribe_cfg(cfg))

    # cambios a mano del PR en páginas que ya existían
    aparte, unidas = [], []
    for e, f in estado:
        if e != 'M' or f in ('index.html', 'guias/index.html', 'js/guias.js', 'sitemap.xml', '_taller/web.json') or f.endswith('.pyc'): continue
        if f not in en_main: aparte.append(f); continue
        if f.startswith('_taller/') or not f.endswith('.html'):
            # si todo lo que añadía el PR ya está publicado, no hay nada que repasar
            antes, ya = set(ver(base, f).split('\n')), set(ver(MAIN, f).split('\n'))
            if any(l not in antes and l not in ya for l in ver(rama, f).split('\n')): aparte.append(f)
        elif sin_generado(ver(base, f)) != sin_generado(ver(rama, f)):
            (unidas if unir(f, base, rama) else aparte).append(f)

    for _ in range(2):
        r = subprocess.run([sys.executable, '-B', '_taller/actualizar.py'], capture_output=True, text=True)
        if r.returncode: sys.exit(r.stderr)
    portada = re.search(r'<main id="contenido" class="m-inicio">.*?<div class="m-bloque-cab">', leer('index.html'), re.S).group(0)
    if abre and f'/guias/{abre}' not in portada: sys.exit(f'La portada no abre con {abre}. No se ha guardado nada en la rama.')

    git('add', '-A', '--', *[f for f in git('ls-files', '-m').split('\n') if f], *nuevos)
    if git('rev-parse', f'{rama}^{{tree}}') == git('write-tree') and base == publicada:
        print('Ya estaba al día.')
    else:
        c = git('commit-tree', git('write-tree').strip(), '-p', rama, '-p', publicada, '-m', 'Pone la guía al día con la web publicada').strip()
        git('update-ref', f'refs/heads/{nombre}', c, rama)
        print('Commit', c[:8], 'en', nombre)
    print('Guías:', ', '.join(guias)); print('La portada abre con:', abre or '(sin cambios)')
    if unidas: print('Cambios del PR unidos también en:', ', '.join(unidas))
    for f in aparte: print('REPASAR A MANO, se ha dejado la versión publicada:', f)
    print('\n'.join(l for l in r.stdout.split('\n') if l.startswith('AVISO')))


def escribe_cfg(cfg):
    """Mismo formato que web.json: un elemento de cada lista por línea, para que los cambios se lean bien."""
    j = lambda x: json.dumps(x, ensure_ascii=False)
    out = []
    for k, v in cfg.items():
        out.append(f' {j(k)}: ' + ('[\n  ' + ',\n  '.join(map(j, v)) + '\n ]' if isinstance(v, list) and v and not isinstance(v[0], str) else j(v)))
    return '{\n' + ',\n'.join(out) + '\n}\n'


if __name__ == '__main__':
    main()
