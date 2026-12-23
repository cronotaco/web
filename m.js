/* Medición anónima: sin cookies, sin guardar nada y sin datos de la persona. Solo suma en el recuento agregado de Cloudflare. */
(function(){var D=document,ya={},t=0;
function m(n){if(ya[n]||!D.body)return;ya[n]=1;var f=D.createElement('iframe');f.src='/m-'+n+'.html';f.title='Recuento';f.tabIndex=-1;f.setAttribute('aria-hidden','true');f.style.cssText='position:fixed;left:-9px;top:0;width:1px;height:1px;border:0;opacity:0;pointer-events:none';D.body.appendChild(f)}
window.__m=m;if(window.top!==window)return;
setInterval(function(){if(D.visibilityState!=='visible')return;t++;if(t===30)m('30s');if(t===120)m('2min')},1000);
D.addEventListener('input',function(e){if(e.target.closest&&e.target.closest('main'))m('uso')},true);D.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('button,a');if(a&&/copiar|descargar/i.test(a.textContent))m('copia')},true);
})();
