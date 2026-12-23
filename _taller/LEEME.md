# Taller de la web (diseño v6)

Esta carpeta no se publica: GitHub Pages ignora las carpetas que empiezan por `_`.
Sirve para que la web nueva no se rompa cuando se añade una guía.

## Añadir una guía nueva

1. Copia una guía v6 que se parezca (por ejemplo `guias/horas-extra.html`) y cambia el texto.
   Fírmala como «Marcos» y pon la fecha en la línea «Revisado el …».
2. Añade su fila en `guias/index.html`, en su tema, con la cifra gancho en `<b>…</b>`.
3. Añádela a `sitemap.xml` y a `js/guias.js`, que es lo que lee Don Duro para buscar.
4. Crea su portada:
   - con vídeo: `node _taller/portada/portada.js <slug> fotograma.png` (un fotograma de 1080 × 1920 del vídeo).
     El fotograma NO es el 0: Don Duro saldría inclinado y cortado, como volando. Se usa uno del gancho con
     Don Duro en reposo (manos relajadas, boca cerrada) y con Don Duro subido para que se le vean los pies, y centrado (el rig lo deja 40 px a la izquierda):
     en el HTML del vídeo se añade `<style>#dd{left:145.25px!important;top:402px!important;transform:scale(.8);transform-origin:50% 0}</style>`
     y se saca con `render.py ... --frame <segundo>`;
   - sin vídeo: `node _taller/portada/portada.js <slug>`.
5. Si es un capítulo de «Tu primer sueldo», añádelo a `serie` en `_taller/web.json`
   (`guia`, `titulo`, `alt` y, si quieres, `titular`, `entradilla` y `video`).
   El último capítulo con guía pasa solo a ser la apertura de la portada.
   Un capítulo que aún no tiene guía lleva `"guia": null` y enlaza a TikTok.
6. Ejecuta `python3 _taller/actualizar.py`. Sella cada portada con `?v=<huella>` (si cambias una imagen, los navegadores la piden de nuevo), pone cabecera, pie, portadas, lateral y portada,
   cuenta las guías y avisa de lo que falte. Se puede ejecutar las veces que haga falta.
7. Si has cambiado el CSS, sube `version_css` en `_taller/web.json` (si son los JS, `version`) y vuelve a ejecutarlo
   para que los navegadores no sirvan la versión vieja.

## Calculadoras de sueldo neto, finiquito, paro y baja médica

Las cuentas están en `js/calculos-laborales.js`, separadas de las páginas. Al cambiar una cifra (cotización, IPREM, SMI, retención):

1. Cámbiala ahí y ejecuta `node _taller/pruebas/calculos.test.js`.
2. Repasa las tablas y los ejemplos escritos en las cuatro páginas de `herramientas/`: son texto fijo. En la de sueldo, también «Qué está aprobado para 2027 y qué falta».
3. Sube `version` en `_taller/web.json` y ejecuta `actualizar.py`.

## Poner al día un PR con una guía programada

En la rama del PR, con todo guardado en commits:

    python3 _taller/al-dia.py

Parte de la web publicada (`origin/main`), le añade solo lo que trae el PR (guía, portada, fila del índice, buscador, sitemap,
capítulo o `apertura`) y lo deja en un commit que une las dos ramas, sin reescribir el historial. Después, `git push` normal.
No fusiona nada. Hay que pasarlo justo antes de publicar: aunque GitHub no marque choque, la portada pudo cambiar.
Si la guía es un capítulo de la serie, quita `apertura` para que la portada abra con él.
Si avisa de cambios en otras páginas que no ha podido unir, hay que repasarlos a mano.

## Qué no hay que hacer

- No usar el generador v5 (`generador-web-v5.zip`): saca el diseño antiguo.
- No borrar `firma/index.html` (firma de correo): el taller no la toca.
- Nada de puntos medios (·) en textos ni flechas pegadas a los enlaces: es lo que hace que una web parezca hecha por IA.
