// Crea la portada de una guía en img/portadas/<slug>.webp (640 x 800).
//   node _taller/portada/portada.js <slug>                 -> portada dibujada con la cifra de la guía
//   node _taller/portada/portada.js <slug> fotograma.png    -> fotograma real del vídeo (1080 x 1920)
// Los datos (categoría, título, cifra y texto) salen de guias/index.html.
// Si la guía tiene vídeo, mejor el fotograma: las dibujadas se parecen todas entre sí.
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs'), { execFileSync } = require('child_process');
const R = path.resolve(__dirname, '..', '..');
const [slug, frame] = process.argv.slice(2);
// Temas serios: Don Duro sale con cara de sorpresa, nunca riéndose.
const SERIAS = ['cuanto-cuesta-rescate-montana'];
if (!slug) { console.log('Uso: node _taller/portada/portada.js <slug> [fotograma.png]'); process.exit(1); }
const salida = path.join(R, 'img', 'portadas', slug + '.webp');

(async () => {
  const b = await chromium.launch();
  const pg = await b.newPage({ viewport: { width: 640, height: 800 } });
  let png;
  if (frame) {
    // Recorte del vídeo: sin la franja de arriba de TikTok, en proporción 4:5.
    const data = 'data:image/png;base64,' + fs.readFileSync(path.resolve(frame)).toString('base64');
    await pg.setContent(`<body style="margin:0"><canvas id="c" width="640" height="800"></canvas></body>`);
    const url = await pg.evaluate(async (src) => {
      const im = new Image(); im.src = src; await im.decode();
      const c = document.getElementById('c'); c.getContext('2d').drawImage(im, 0, 110, 1080, 1350, 0, 0, 640, 800);
      return c.toDataURL('image/webp', 0.86);
    }, data);
    fs.writeFileSync(salida, Buffer.from(url.split(',')[1], 'base64'));
  } else {
    const g = JSON.parse(execFileSync('python3', ['-c',
      `import sys,json;sys.path.insert(0,${JSON.stringify(path.join(R, '_taller'))});import actualizar as a;print(json.dumps(a.GS.get(${JSON.stringify(slug)})))`]).toString());
    if (!g) { console.log('No encuentro ' + slug + ' en guias/index.html. Añade antes su fila.'); process.exit(1); }
    let t = g.titulo.split(':')[0]; if (t.length < 14) t = g.titulo;
    await pg.goto('file://' + path.join(__dirname, 'plantilla.html'));
    await pg.evaluate(async ({ t, g, otra }) => {
      if (otra) document.getElementById('dd').src = '../../img/dd-sorpresa.webp';
      document.getElementById('c').textContent = g.cat;
      document.getElementById('t').textContent = t;
      document.getElementById('n').textContent = g.cifra;
      document.getElementById('l').textContent = g.resto;
      await document.fonts.ready; await document.getElementById('dd').decode();
      const n = document.getElementById('n'); let z = 112; n.style.setProperty('--z', z + 'px');
      while ((n.scrollWidth > 552 || n.getBoundingClientRect().height > 130) && z > 56) { z -= 4; n.style.setProperty('--z', z + 'px'); }
      const tt = document.getElementById('t'); let tz = 44; tt.style.setProperty('--tz', tz + 'px');
      while (tt.getBoundingClientRect().height > 150 && tz > 30) { tz -= 2; tt.style.setProperty('--tz', tz + 'px'); }
    }, { t, g, otra: slug.length % 3 === 1 || SERIAS.includes(slug) });
    const bajo = await pg.evaluate(() => document.querySelector('.s').getBoundingClientRect().bottom);
    if (bajo > 520) console.log('AVISO: el texto baja hasta ' + Math.round(bajo) + ' px y puede tocar a Don Duro. Acorta la cifra o el texto en guias/index.html.');
    png = await pg.screenshot();
    await pg.setContent(`<canvas id="c" width="640" height="800"></canvas>`);
    const url = await pg.evaluate(async (src) => {
      const im = new Image(); im.src = src; await im.decode();
      const c = document.getElementById('c'); c.getContext('2d').drawImage(im, 0, 0);
      return c.toDataURL('image/webp', 0.86);
    }, 'data:image/png;base64,' + png.toString('base64'));
    fs.writeFileSync(salida, Buffer.from(url.split(',')[1], 'base64'));
  }
  await b.close();
  console.log('Hecha: img/portadas/' + slug + '.webp');
})();
