/* Copiar el código de descuento: botón «Copiar» y enlaces «Copiar código y ver…» (data-copia). */
(function(){
  function copiar(txt){
    if(navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(txt).then(function(){return true},function(){return antiguo(txt)});
    return Promise.resolve(antiguo(txt));
  }
  function antiguo(txt){
    var t=document.createElement('textarea'), ok=false;
    t.value=txt; t.setAttribute('readonly',''); t.style.cssText='position:fixed;top:0;left:0;opacity:0';
    document.body.appendChild(t); t.select();
    try{ ok=document.execCommand('copy'); }catch(e){}
    t.remove(); return ok;
  }
  document.querySelectorAll('[data-copia]').forEach(function(el){
    el.addEventListener('click',function(){
      var original=el.dataset.txt||el.textContent; el.dataset.txt=original;
      copiar(el.dataset.copia).then(function(ok){
        if(el.tagName!=='BUTTON') return;   // los enlaces siguen su camino, copie o no
        el.textContent=ok?'Copiado':'Cópialo a mano';
        setTimeout(function(){ el.textContent=original; },2500);
      });
    });
  });
})();
