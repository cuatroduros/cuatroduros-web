/* Cálculos de las calculadoras de sueldo neto, finiquito, paro y baja médica.
   Solo cuentas, sin tocar la página, para poder probarlas: node _taller/pruebas/calculos.test.js
   Cifras revisadas el 23 dic 2026. Al cambiar de año o si sale la orden de cotización, se tocan aquí. */
(function(raiz){
  // Seguridad Social del trabajador, en % (LGSS y Orden PJC/297/2026; 2027: RDL 46/2026).
  // comunes 4,70 + desempleo 1,55 (1,60 si es temporal) + formación 0,10 + MEI (0,15 en 2026, 0,17 en 2027)
  var SS={
    2026:{comunes:4.70,mei:.15,desIndef:1.55,desTemp:1.60,fp:.10,baseMax:5101.20,solidaridad:[.19,.21,.24]},
    // base máxima de 2027: 5.101,20 € + 4,7 % (la cifra exacta la fija la orden de cotización, sin publicar)
    2027:{comunes:4.70,mei:.17,desIndef:1.55,desTemp:1.60,fp:.10,baseMax:5340.96,solidaridad:[.23,.25,.29]}
  };
  var SMI={2026:17094,2027:18004}; // al año, jornada completa
  var IPREM=600; // al mes; sigue igual en 2027 mientras no haya Presupuestos nuevos

  function red(n){return Math.round((n+1e-9)*100)/100}
  function trunca(n){return Math.floor(n*100+1e-6)/100}

  // ---------- sueldo neto (Reglamento del IRPF, arts. 80 a 86) ----------
  function escala(b){
    var t=[[0,19],[12450,24],[20200,30],[35200,37],[60000,45],[300000,47]],c=0;
    for(var i=0;i<t.length;i++){var fin=i+1<t.length?t[i+1][0]:Infinity;if(b>t[i][0])c+=(Math.min(b,fin)-t[i][0])*t[i][1]/100}
    return red(c);
  }
  function limiteExento(sit,hijos){ // art. 81
    var T={1:[17644,17644,18694],2:[17197,18130,19262],3:[15876,16342,16867]};
    return T[sit][Math.min(hijos,2)];
  }
  function cuotaSS(brutoMes,anio,temporal){
    var s=SS[anio],tipo=s.comunes+s.mei+s.fp+(temporal?s.desTemp:s.desIndef);
    var c=Math.min(brutoMes,s.baseMax)*tipo/100,ex=brutoMes-s.baseMax,m=s.baseMax;
    if(ex>0)c+=(Math.min(ex,m*.1)*s.solidaridad[0]+Math.max(0,Math.min(ex,m*.5)-m*.1)*s.solidaridad[1]+Math.max(0,ex-m*.5)*s.solidaridad[2])/100;
    return {cuota:c,tipo:tipo};
  }
  // o: {retrib, cotiz, anio, sit (1 familia monoparental, 2 cónyuge sin ingresos, 3 resto), hijos, menores3, minimo2}
  function retencion(o){
    var R=o.retrib,h=o.hijos||0,m3=Math.min(o.menores3||0,h),sit=o.sit||3;
    if(R<=0)return 0;
    var lim=limiteExento(sit,h),tipo=0;
    if(R>lim){
      var rnt=Math.max(0,R-o.cotiz),r20=0;
      if(rnt<=14852)r20=7302;
      else if(rnt<=17673.52)r20=7302-1.75*(rnt-14852);
      else if(rnt<19747.5)r20=2364.34-1.14*(rnt-17673.52);
      var base=Math.max(0,rnt-2000-red(r20)-(h>2?600:0));
      var min=0,porHijo=[2400,2700,4000,4500];
      for(var i=0;i<h;i++)min+=porHijo[Math.min(i,3)];
      min=5550+(min+2800*m3)*(sit===1?1:.5); // entre dos progenitores, por mitad
      var cuota=Math.max(0,escala(base)-escala(min));
      if(o.anio>=2027&&R<23171.89)cuota=Math.max(0,cuota-(R<=18004?1033.58:1033.58-.2*(R-18004)));
      if(R<=35200)cuota=Math.min(cuota,(R-lim)*.43);
      tipo=trunca(cuota/R*100);
    }
    return o.minimo2?Math.max(tipo,2):tipo;
  }
  // o: {anual, pagas (12|14), anio, contrato ('indefinido'|'temporal'|'corto'), meses, sit, hijos, menores3}
  function sueldoNeto(o){
    var corto=o.contrato==='corto',meses=corto?o.meses:12,temporal=o.contrato!=='indefinido';
    var ss=cuotaSS(o.anual/12,o.anio,temporal),retrib=o.anual*meses/12,cotiz=ss.cuota*meses;
    var irpf=retencion({retrib:retrib,cotiz:cotiz,anio:o.anio,sit:o.sit,hijos:o.hijos,menores3:o.menores3,minimo2:corto});
    var paga=o.anual/o.pagas,irpfPaga=paga*irpf/100;
    var extras=(o.pagas-12)*paga*meses/12;
    return {brutoMes:paga,ssMes:ss.cuota,ssTipo:ss.tipo,irpf:irpf,irpfMes:irpfPaga,netoMes:paga-ss.cuota-irpfPaga,
      extraBruta:o.pagas>12?(corto?extras:paga):0,extraNeta:o.pagas>12?(corto?extras:paga)*(1-irpf/100):0,
      brutoAnual:retrib,ssAnual:cotiz,irpfAnual:retrib*irpf/100,netoAnual:retrib-cotiz-retrib*irpf/100};
  }

  // ---------- finiquito e indemnización (Estatuto de los Trabajadores) ----------
  var DIA=864e5;
  function fecha(a,m,d){return Date.UTC(a,m,d)}
  function partes(t){var x=new Date(t);return [x.getUTCFullYear(),x.getUTCMonth(),x.getUTCDate()]}
  function diasEntre(a,b){return b<a?0:Math.round((b-a)/DIA)+1} // los dos incluidos
  function ultimoDia(a,m){return new Date(Date.UTC(a,m+1,0)).getUTCDate()}
  // meses de servicio; los días sueltos cuentan como un mes entero (criterio del Supremo y del CGPJ)
  function mesesServicio(ini,fin){
    if(fin<ini)return 0;
    var a=partes(ini),b=partes(fin+DIA),n=(b[0]-a[0])*12+b[1]-a[1];
    var dia=Math.min(a[2],ultimoDia(b[0],b[1]));
    return b[2]>dia?n+1:n;
  }
  // o: {ini, fin (UTC ms), mensual, pagas, devengo ('semestral'|'anual'), vacAnio, vacHechas, motivo, aviso}
  // motivo: voluntaria | temporal | sustitucion | objetivo | improcedente | disciplinario | prueba
  function finiquito(o){
    var f=partes(o.fin),dia=o.mensual/30,anual=o.mensual*o.pagas,diaReg=anual/365;
    // último mes: mes entero si trabajas del primer al último día; si no, días sobre 30
    var iniMes=Math.max(o.ini,fecha(f[0],f[1],1)),dMes=diasEntre(iniMes,o.fin),ult=ultimoDia(f[0],f[1]);
    var diasMes=dMes===ult?30:Math.min(dMes,30);
    var salario=dia*diasMes;
    // vacaciones ganadas: desde que entraste si llevas un año o menos; si llevas más, desde el 1 de enero
    var ene=fecha(f[0],0,1),largo=diasEntre(ene,fecha(f[0],11,31)),servicio=diasEntre(o.ini,o.fin),nuevo=servicio<=largo;
    var ganadas=Math.min(o.vacAnio,(nuevo?servicio:diasEntre(ene,o.fin))/largo*o.vacAnio),vacDias=ganadas-o.vacHechas,vacaciones=vacDias*dia;
    // pagas extra
    var extras=0;
    if(o.pagas>12){
      var per=o.devengo==='anual'
        ?[[f[1]<6?fecha(f[0]-1,6,1):fecha(f[0],6,1),f[1]<6?fecha(f[0],5,30):fecha(f[0]+1,5,30)],[ene,fecha(f[0],11,31)]]
        :[f[1]<6?[ene,fecha(f[0],5,30)]:[fecha(f[0],6,1),fecha(f[0],11,31)]];
      per.forEach(function(p){extras+=o.mensual*diasEntre(Math.max(o.ini,p[0]),o.fin)/diasEntre(p[0],p[1])});
    }
    // aviso: si no avisas tú, te lo pueden descontar; si no avisa la empresa, te lo paga
    var aviso=0,n=o.aviso||0;
    if(o.motivo==='voluntaria')aviso=-n*dia;
    else if(o.motivo==='objetivo'||o.motivo==='temporal')aviso=Math.min(n,15)*diaReg;
    // indemnización, por meses
    var meses=mesesServicio(o.ini,o.fin),dias=0,corte=fecha(2012,1,12);
    if(o.motivo==='temporal')dias=meses*12/12;
    else if(o.motivo==='objetivo')dias=Math.min(meses*20/12,360);
    else if(o.motivo==='improcedente'){
      if(o.ini<corte){
        var antes=mesesServicio(o.ini,Math.min(o.fin,corte-DIA))*45/12,desp=o.fin>=corte?mesesServicio(corte,o.fin)*33/12:0;
        dias=antes>720?Math.min(antes,1260):Math.min(antes+desp,720);
      }else dias=Math.min(meses*33/12,720);
    }
    var ind=dias*diaReg,fin=salario+vacaciones+extras+aviso;
    return {dia:dia,diaReg:diaReg,diasMes:diasMes,salario:salario,nuevo:nuevo,ganadas:ganadas,vacDias:vacDias,vacaciones:vacaciones,extras:extras,
      aviso:aviso,meses:meses,indemDias:dias,indemnizacion:ind,finiquito:fin,total:fin+ind,
      paro:o.motivo!=='voluntaria'};
  }

  // ---------- paro (LGSS, arts. 269, 270, 273 y 277) ----------
  // o: {dias, base (bruto al mes con pagas extra), hijos, jornada (0-1), anio}
  function paro(o){
    var d=Math.min(o.dias,2190),s=SS[o.anio];
    if(d<90)return {tipo:'nada',faltan:90-d};
    if(d<360)return {tipo:'subsidio',meses:d>=180?6:Math.floor(d/30),mes:red(IPREM*.95),faltan:360-d};
    var dur=Math.min(720,Math.floor(d/180)*60);
    var ref=IPREM*7/6*o.jornada,max=ref*[1.75,2,2.25][Math.min(o.hijos,2)],min=ref*(o.hijos?1.07:.8);
    var br=Math.min(o.base,s.baseMax),desc=br*(s.comunes+s.mei)/100;
    function tramo(p){var b=Math.min(max,Math.max(min,br*p));return {bruto:b,neto:b-desc,tope:br*p>max,suelo:br*p<min}}
    var a=tramo(.7),b=dur>180?tramo(.6):null;
    return {tipo:'paro',dias:dur,meses:dur/30,max:max,min:min,descuento:desc,tipoSS:s.comunes+s.mei,primero:a,despues:b,
      totalBruto:a.bruto*Math.min(dur,180)/30+(b?b.bruto*(dur-180)/30:0),
      totalNeto:a.neto*Math.min(dur,180)/30+(b?b.neto*(dur-180)/30:0)};
  }

  // ---------- baja médica (LGSS, arts. 171 a 173, con la redacción del RDL 31/2026) ----------
  var REGLA_BAJA=fecha(2026,11,1); // desde el 1-12-2026 la base sale de dos meses antes, no del mes anterior
  // mes de la nómina que cuenta, como fecha de su día 1. entrada: 'antes' | 'previo' | 'mismo', según cuándo entraste en la empresa
  function mesBaja(ini,entrada){
    var p=partes(ini),atras=ini<REGLA_BAJA?1:2;
    if(entrada==='previo')atras=1;
    if(entrada==='mismo')atras=0;
    return fecha(p[0],p[1]-atras,1);
  }
  // o: {ini (UTC ms), dias, base (cotización de ese mes, con extras), motivo ('comun'|'accidente'|'profesional'), cotizado, entrada,
  //     parcial (base = media de los tres meses que acaban en mesBaja), extrasAnio (horas extra), completa (% del convenio), desde (día)}
  function baja(o){
    var mes=mesBaja(o.ini,o.entrada),m=partes(mes),prof=o.motivo==='profesional',base=Math.min(o.base,SS[m[0]].baseMax),div=30;
    if(o.parcial&&o.entrada==='antes')div=diasEntre(fecha(m[0],m[1]-2,1),fecha(m[0],m[1],ultimoDia(m[0],m[1])))/3;
    var dia=red(base/div+(prof?(o.extrasAnio||0)/365:0)),normal=o.base/30,n=Math.min(o.dias,545);
    var r={mes:mes,dia:dia,tope:o.base>base,normal:normal*n,dias:n,tramos:[],total:0,complemento:0};
    if(o.motivo==='comun'&&!o.cotizado)return r;
    var T=prof?[[1,1,100,'empresa'],[2,545,75,'mutua']]:[[1,3,0,'nadie'],[4,15,60,'empresa'],[16,20,60,'mutua'],[21,545,75,'mutua']];
    T.forEach(function(t){
      var k=Math.min(n,t[1])-t[0]+1;if(k<1)return;
      var dueno=prof&&t[0]===1,imp=dueno?normal:k*dia*t[2]/100;
      r.tramos.push({de:t[0],a:t[0]+k-1,dias:k,pct:t[2],paga:t[3],importe:imp});r.total+=imp;
      var c=t[0]+k-Math.max(t[0],o.desde||1); // días de este tramo que mejora el convenio
      if(!dueno&&c>0&&o.completa>t[2])r.complemento+=c*dia*(Math.min(o.completa,100)-t[2])/100;
    });
    r.total+=r.complemento;
    return r;
  }

  // ---------- leer y escribir números en español ----------
  function num(s){ // «1.500», «1500,50», «1.234,5» y «1500.50»
    s=String(s).replace(/[^\d.,]/g,'');
    if(s.indexOf(',')>=0)s=s.replace(/\./g,'').replace(',','.');
    else if(/^\d{1,3}(\.\d{3})+$/.test(s))s=s.replace(/\./g,'');
    return parseFloat(s)||0;
  }
  function eur(n,dec){
    var neg=n<0&&Math.abs(n)>=(dec?.005:.5),p=Math.abs(n).toFixed(dec?2:0).split('.');
    return (neg?'−':'')+p[0].replace(/\B(?=(\d{3})+(?!\d))/g,'.')+(p[1]?','+p[1]:'')+'\u00a0€';
  }
  function dec(n,d){return String(parseFloat(n.toFixed(d))).replace('.',',')}

  var api={SS:SS,SMI:SMI,IPREM:IPREM,retencion:retencion,sueldoNeto:sueldoNeto,mesesServicio:mesesServicio,finiquito:finiquito,paro:paro,mesBaja:mesBaja,baja:baja,num:num,eur:eur,dec:dec};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else raiz.CD=api;
})(this);
