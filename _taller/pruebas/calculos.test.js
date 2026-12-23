// Pruebas de js/calculos-laborales.js contra casos publicados y contra la ley.
//   node _taller/pruebas/calculos.test.js
const C = require('../../js/calculos-laborales.js');
let mal = 0, n = 0;
function igual(que, sale, debe, margen = 0.01) {
  n++;
  if (typeof debe === 'number' ? Math.abs(sale - debe) > margen + 1e-9 : sale !== debe) { mal++; console.log(`MAL  ${que}: sale ${sale}, debe ${debe}`); }
}
const D = (s) => Date.parse(s + 'T00:00:00Z');
const sueldo = (o) => C.sueldoNeto({ pagas: 12, anio: 2027, contrato: 'indefinido', sit: 3, hijos: 0, menores3: 0, ...o });
const fin = (o) => C.finiquito({ pagas: 12, devengo: 'semestral', vacAnio: 30, vacHechas: 0, aviso: 0, motivo: 'voluntaria', ...o, ini: D(o.ini), fin: D(o.fin) });
const paro = (o) => C.paro({ hijos: 0, jornada: 1, anio: 2027, ...o });

// --- sueldo neto ---
// guiafiscal.es: 30.000 € en 2026, 14 pagas: 16,42 %, 1.628,50 € al mes y 1.791,00 € cada extra
let s = sueldo({ anual: 30000, pagas: 14, anio: 2026 });
igual('30.000 € 2026, IRPF', s.irpf, 16.42); igual('30.000 € 2026, neto', s.netoMes, 1628.50); igual('30.000 € 2026, extra', s.extraNeta, 1791.00);
// guiafiscal.es: 30.000 € en 2027, 12 pagas: 1.926,75 €
igual('30.000 € 2027, neto', sueldo({ anual: 30000 }).netoMes, 1926.75);
// Hacienda: con el SMI de 2027 el IRPF es 0
igual('SMI 2027, IRPF', sueldo({ anual: 18004 }).irpf, 0);
igual('SMI 2027, neto', sueldo({ anual: 18004, pagas: 14 }).netoAnual, 18004 * (1 - 0.0652));
// el límite del 43 % (art. 85.4) manda en 2026 con ese sueldo: (18.004 − 15.876) × 43 % ÷ 18.004
igual('18.004 € 2026, límite 43 %', sueldo({ anual: 18004, anio: 2026 }).irpf, 5.08);
igual('por debajo del mínimo exento', sueldo({ anual: 15876, anio: 2026 }).irpf, 0);
// la rebaja de 2027 desaparece en 23.171,89 €
// a mano: base 23.200 − 1.512,64 − 2.000 = 19.687,36; cuota 4.102,47 − 1.054,50 = 3.047,97; ÷ 23.200 = 13,13 %
igual('23.200 €, ya sin rebaja', sueldo({ anual: 23200 }).irpf, 13.13);
// contrato de menos de un año: mínimo del 2 % (art. 86.2)
igual('contrato de 3 meses', sueldo({ anual: 18000, contrato: 'corto', meses: 3 }).irpf, 2);
igual('contrato de 3 meses, bruto', sueldo({ anual: 18000, contrato: 'corto', meses: 3 }).brutoAnual, 4500);
igual('temporal cotiza 6,57 %', sueldo({ anual: 18000, contrato: 'temporal' }).ssTipo, 6.57);
// base máxima: por encima solo se añade la cuota de solidaridad
igual('SS con la base máxima', sueldo({ anual: 5340.96 * 12 }).ssMes, 5340.96 * 0.0652);
// ganar más bruto nunca baja el neto en más de un redondeo del tipo
for (const anio of [2026, 2027]) for (const hijos of [0, 2]) {
  let antes = 0;
  for (let b = 12000; b <= 120000; b += 50) { const x = sueldo({ anual: b, anio, hijos }).netoAnual; if (x < antes - b * 0.0001) { mal++; console.log('MAL  baja el neto en', b, anio, hijos); } antes = x; n++; }
}
// los hijos nunca suben la retención
for (let b = 14000; b < 60000; b += 500) for (const sit of [2, 3]) { n++; if (sueldo({ anual: b, sit, hijos: 1 }).irpf > sueldo({ anual: b, sit, hijos: 0 }).irpf) { mal++; console.log('MAL  hijo sube el IRPF en', b, sit); } }

// --- finiquito ---
// guía del capítulo 6: entras el 1 de enero, te vas el 20 de marzo, 1.500 € con pagas prorrateadas
let f = fin({ ini: '2027-01-01', fin: '2027-03-20', mensual: 1500 });
igual('cap. 6, días', f.salario, 1000); igual('cap. 6, vacaciones', f.vacaciones, 325, 1); igual('cap. 6, total', f.finiquito, 1325, 1);
igual('cap. 6, sin avisar', fin({ ini: '2027-01-01', fin: '2027-03-20', mensual: 1500, aviso: 15 }).finiquito, 575, 1);
// recordinglaw.com: 1.800 €, baja el 20 sep 2026, 14 pagas: 1.200 € de sueldo y 802,17 € de extra (82 de 184 días)
f = fin({ ini: '2024-01-01', fin: '2026-09-20', mensual: 1800, pagas: 14 });
igual('20 días de septiembre', f.salario, 1200); igual('extra 82/184', f.extras, 802.17);
// un año natural entero: 30 días de vacaciones, una paga semestral entera, mes completo aunque tenga 31 días
f = fin({ ini: '2025-01-01', fin: '2026-12-31', mensual: 1200, pagas: 14 });
igual('año entero, vacaciones', f.vacDias, 30); igual('año entero, extra', f.extras, 1200); igual('mes de 31 días', f.salario, 1200);
igual('febrero entero', fin({ ini: '2026-01-01', fin: '2027-02-28', mensual: 1200 }).salario, 1200);
igual('empieza y acaba el mismo mes', fin({ ini: '2026-12-05', fin: '2026-12-24', mensual: 1500 }).diasMes, 20);
// contrato que cruza el año: cuentan también las vacaciones de diciembre (38 días de 365 × 30)
igual('cruza el año', fin({ ini: '2026-12-01', fin: '2027-01-07', mensual: 1200 }).vacDias, 38 / 365 * 30);
igual('más de un año, solo las de este', fin({ ini: '2020-01-01', fin: '2027-01-31', mensual: 1200 }).vacDias, 31 / 365 * 30);
// devengo anual: el 30 de junio la paga de verano está entera y la de Navidad, a 181/365
igual('devengo anual', fin({ ini: '2020-01-01', fin: '2027-06-30', mensual: 1000, pagas: 14, devengo: 'anual' }).extras, 1000 + 1000 * 181 / 365);
// cuestioneslaborales.es: 15-02-2018 a 20-08-2026, 1.900 € prorrateados: 103 meses, 283,25 días, 17.694,63 € (con el día redondeado a 62,47 €)
f = fin({ ini: '2018-02-15', fin: '2026-08-20', mensual: 1900, motivo: 'improcedente' });
igual('meses', f.meses, 103); igual('días', f.indemDias, 283.25); igual('improcedente', f.indemnizacion, 17694.63, 2);
// guía de la calculadora judicial: del 1 ene al 2 feb, 2 meses; al 4 mar, 3; al 1 abr, 4
igual('1 ene a 2 feb', C.mesesServicio(D('2026-01-01'), D('2026-02-02')), 2);
igual('1 ene a 4 mar', C.mesesServicio(D('2026-01-01'), D('2026-03-04')), 3);
igual('1 ene a 1 abr', C.mesesServicio(D('2026-01-01'), D('2026-04-01')), 4);
igual('un año justo', C.mesesServicio(D('2026-01-01'), D('2026-12-31')), 12);
igual('31 ene a 27 feb', C.mesesServicio(D('2026-01-31'), D('2026-02-27')), 1);
igual('un solo día', C.mesesServicio(D('2026-01-10'), D('2026-01-10')), 1);
// capítulo 1: contrato de un mes con 1.200 €: un día de indemnización, unos 40 €
igual('contrato de Navidad', fin({ ini: '2026-12-01', fin: '2026-12-31', mensual: 1200, motivo: 'temporal' }).indemnizacion, 1200 * 12 / 365);
// topes: 24 mensualidades (720 días) y 12 (360 días)
igual('tope improcedente', fin({ ini: '2012-03-01', fin: '2036-12-31', mensual: 1500, motivo: 'improcedente' }).indemDias, 720);
igual('tope objetivo', fin({ ini: '2000-01-01', fin: '2026-12-31', mensual: 1500, motivo: 'objetivo' }).indemDias, 360);
// contratos anteriores al 12-02-2012: 45 días hasta esa fecha y 33 después
igual('doble tramo', fin({ ini: '2010-02-12', fin: '2014-02-11', mensual: 1500, motivo: 'improcedente' }).indemDias, 90 + 66);
igual('si te vas tú, sin indemnización', fin({ ini: '2020-01-01', fin: '2026-12-31', mensual: 1500 }).indemnizacion, 0);

// --- paro ---
// calculadoraslaborales.com: base 1.800 €, 900 días, 2026: 1.225 y 1.080 € brutos; 1.137,70 y 992,70 € netos; 11.670 € en total
let p = paro({ dias: 900, base: 1800, anio: 2026 });
igual('María, 1.er tramo', p.primero.bruto, 1225); igual('María, 2.º', p.despues.bruto, 1080); igual('María, neto', p.primero.neto, 1137.70);
igual('María, neto 2.º', p.despues.neto, 992.70); igual('María, total', p.totalBruto, 11670); igual('María, días', p.dias, 300);
// sepeprestaciones.es, 2026: base 1.500 €: 977,25 y 827,25 €; base 2.400 € con un hijo: 1.283,60 €
p = paro({ dias: 1080, base: 1500, anio: 2026 }); igual('1.500 €', p.primero.neto, 977.25); igual('1.500 €, 2.º', p.despues.neto, 827.25);
igual('2.400 € y un hijo', paro({ dias: 720, base: 2400, hijos: 1, anio: 2026 }).primero.neto, 1283.60);
// guiafiscal.es: 3.000 € y dos hijos, 1.575 €; 750 € sin hijos, el mínimo de 560 €
igual('tope con dos hijos', paro({ dias: 1080, base: 3000, hijos: 2 }).despues.bruto, 1575);
igual('mínimo', paro({ dias: 360, base: 750 }).primero.bruto, 560); igual('mínimo con hijos', paro({ dias: 360, base: 750, hijos: 1 }).primero.bruto, 749);
// tabla del art. 269 y del subsidio (art. 277)
for (const [d, m] of [[360, 120], [539, 120], [540, 180], [719, 180], [720, 240], [900, 300], [1080, 360], [1260, 420], [1440, 480], [1620, 540], [1800, 600], [1980, 660], [2159, 660], [2160, 720], [3000, 720]]) igual(`${d} días`, paro({ dias: d, base: 1500 }).dias, m);
for (const [d, m] of [[90, 3], [119, 3], [120, 4], [150, 5], [179, 5], [180, 6], [359, 6]]) igual(`subsidio ${d}`, paro({ dias: d, base: 1500 }).meses, m);
igual('subsidio, importe', paro({ dias: 200, base: 1500 }).mes, 570); igual('89 días', paro({ dias: 89, base: 1500 }).tipo, 'nada');
igual('media jornada, tope', paro({ dias: 400, base: 1500, jornada: 0.5 }).primero.bruto, 612.5);

// --- baja médica ---
const baja = (o) => C.baja({ motivo: 'comun', cotizado: true, entrada: 'antes', ...o, ini: D(o.ini || '2027-01-11') });
// guía de la web: 1.300 € en 14 pagas, 30 días: 50,56 € al día; 0 + 516 + 379 = 895 €
let b = baja({ base: 1300 * 14 / 12, dias: 30 });
igual('baja, día', b.dia, 50.56); igual('baja, total', b.total, 895, 0.5); igual('baja, 4 a 20', b.tramos[1].importe + b.tramos[2].importe, 516, 0.5); igual('baja, desde 21', b.tramos[3].importe, 379, 0.5);
// guiafiscal.es (regla nueva): 1.800 € y 30 días, 1.062 €; 2.500 € y 10 días, 350 €
igual('1.800 €', baja({ base: 1800, dias: 30 }).total, 1062); igual('2.500 €', baja({ base: 2500, dias: 10 }).total, 350, 0.05);
// guiafiscal.es: accidente de trabajo, 2.100 € y 730 € de horas extra al año, 11 días: base de 72 € y 540 € desde el día 2; el día 1 va entero
b = baja({ motivo: 'profesional', base: 2100, extrasAnio: 730, dias: 11 });
igual('profesional, base', b.dia, 72); igual('profesional, 2 a 11', b.tramos[1].importe, 540); igual('profesional, día 1', b.tramos[0].importe, 70);
// cada día suma lo suyo y los tramos cubren todos los días
for (let d = 1; d <= 545; d++) {
  let s = 0; for (let i = 1; i <= d; i++) s += i < 4 ? 0 : i < 21 ? .6 : .75;
  b = baja({ base: 1500, dias: d }); igual('suma ' + d, b.total, s * 50); igual('días ' + d, b.tramos.reduce((x, t) => x + t.dias, 0), d);
}
// nómina que cuenta: hasta el 30-11-2026, el mes anterior; desde el 1-12, dos meses antes; si acabas de entrar, el mes anterior o el mismo
for (const [i, e, m] of [['2026-11-30', 'antes', '2026-10-01'], ['2026-12-01', 'antes', '2026-10-01'], ['2027-01-31', 'antes', '2026-11-01'], ['2027-02-10', 'antes', '2026-12-01'], ['2027-03-01', 'antes', '2027-01-01'], ['2027-01-11', 'previo', '2026-12-01'], ['2027-01-11', 'mismo', '2027-01-01']]) igual('mes ' + i + e, C.mesBaja(D(i), e), D(m));
igual('sin 180 días', baja({ base: 1500, dias: 30, cotizado: false }).total, 0); igual('accidente sin 180 días', baja({ base: 1500, dias: 10, cotizado: false, motivo: 'accidente' }).total, 210);
igual('base máxima', baja({ base: 9000, dias: 30 }).dia, 170.04); igual('tres días', baja({ base: 1500, dias: 3 }).total, 0);
// tiempo parcial (art. 248): sep, oct y nov son 91 días
igual('parcial', baja({ base: 910, dias: 10, parcial: true }).dia, 30);
// convenio: hasta el 100 % desde el día 1 da el sueldo entero; desde el 4, todo menos tres días
igual('convenio 100', baja({ base: 1500, dias: 30, completa: 100 }).total, 1500); igual('convenio desde el 4', baja({ base: 1500, dias: 30, completa: 100, desde: 4 }).total, 1350);
igual('convenio desde el 10', baja({ base: 1500, dias: 30, completa: 100, desde: 10 }).total, 6 * 30 + 21 * 50); igual('convenio en accidente', baja({ base: 1500, dias: 30, completa: 100, motivo: 'profesional' }).total, 1500);

// --- números escritos por la gente ---
for (const [t, v] of [['1.500', 1500], ['1500,50', 1500.5], ['1.234,5', 1234.5], ['1500.50', 1500.5], ['24.000 €', 24000], ['', 0], ['18004', 18004]]) igual('leer ' + t, C.num(t), v);
igual('escribir', C.eur(1234567.891, 1), '1.234.567,89\u00a0€'); igual('negativo', C.eur(-750), '−750\u00a0€'); igual('decimales', C.dec(6.5, 2), '6,5'); igual('entero', C.dec(30, 1), '30');

console.log(mal ? `${mal} de ${n} comprobaciones mal` : `Todo bien: ${n} comprobaciones`);
process.exit(mal ? 1 : 0);
