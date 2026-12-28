/* DECU: vistas 360 de referencia y AR sólo para geometrías comprobadas. */
(() => {
  'use strict';
  let modelos={},cargaModelos,biblioteca,codigoQR=0,qrLibrary,focusAntesQR;
  const preparaciones=new WeakMap(),elegidas={};
  // Auditoría de geometría del 04/12/2026: 3 paneles de 40 × 60 cm y dos huecos de 3 cm.
  const verificados=new Set(Array.from({length:18},(_,i)=>String(3492+i)));
  const escapar=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[c]));
  const medida=v=>new Intl.NumberFormat('es-AR',{maximumFractionDigits:2}).format(v);
  function variante(codigo){
    const q=new URLSearchParams(location.search),base=modelos[String(codigo)];
    const choice=elegidas[codigo]??(q.get('producto')===String(codigo)?q.get('variante'):null);
    return choice&&base?.variantes?.[choice]?choice:null;
  }
  function obtener(codigo){const base=modelos[String(codigo)];return base?.variantes?.[variante(codigo)]||base||null;}
  function paredVerificada(codigo){
    const m=obtener(codigo);
    if(variante(codigo)||m?.ar_verificado!==true||m.profundidad_cm!==2.5)return false;
    if(m.piezas===1)return (m.ancho_cm===70&&m.alto_cm===120)||(m.ancho_cm===120&&m.alto_cm===70);
    return m.piezas===2&&m.panel_ancho_cm===40&&m.panel_alto_cm===60&&m.separacion_cm===3&&m.ancho_cm===83&&m.alto_cm===60;
  }
  function promocional(codigo){
    const m=obtener(codigo);
    const king=m?.king_version===1&&m.profundidad_cm===2.5&&m.separacion_cm===3&&m.modelo===`modelos-3d/king-v1/${codigo}.glb`&&((m.panel_ancho_cm===40&&m.panel_alto_cm===70&&m.ancho_cm===126&&m.alto_cm===70)||(m.panel_ancho_cm===70&&m.panel_alto_cm===40&&m.ancho_cm===70&&m.alto_cm===126));
    return !variante(codigo)&&m?.piezas===3&&(king||((verificados.has(String(codigo))||m.triptico_verificado===true)&&m.ancho_cm===126&&m.alto_cm===60));
  }
  async function cargar(){
    if(!cargaModelos)cargaModelos=fetch('modelos-3d/modelos.json',{cache:'no-cache'}).then(r=>r.ok?r.json():{}).then(m=>{modelos=m&&typeof m==='object'?m:{};return modelos;}).catch(()=>{cargaModelos=null;return modelos;});
    return cargaModelos;
  }
  async function cargarBiblioteca(){
    if(customElements.get('model-viewer'))return;
    if(!biblioteca)biblioteca=import('https://unpkg.com/@google/model-viewer@4.0.0/dist/model-viewer.min.js').catch(e=>{biblioteca=null;throw e;});
    await biblioteca;
  }
  async function preparar(visor){
    if(preparaciones.has(visor))return preparaciones.get(visor);
    const promise=(async()=>{
      await cargarBiblioteca();
      await customElements.whenDefined('model-viewer');
      await visor.updateComplete;
      visor.addEventListener('ar-status',e=>{
        if(e.detail?.status==='failed'&&document.contains(visor))fallback360(visor.id.replace('decu-modelo-',''));
      });
      if(!visor.loaded)await new Promise((resolve,reject)=>{
        const done=error=>{clearTimeout(timer);visor.removeEventListener('load',ok);visor.removeEventListener('error',bad);error?reject(error):resolve();};
        const ok=()=>done(),bad=()=>done(new Error('No se pudo cargar el modelo'));
        const timer=setTimeout(()=>done(new Error('La carga del modelo tardó demasiado')),20000);
        visor.addEventListener('load',ok,{once:true});visor.addEventListener('error',bad,{once:true});
        if(visor.loaded)done();
      });
      return visor;
    })().catch(e=>{preparaciones.delete(visor);throw e;});
    preparaciones.set(visor,promise);return promise;
  }
  function aviso(codigo,texto){const e=document.getElementById(`decu-estado-${codigo}`);if(e)e.textContent=texto;}
  function esMovil(){return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)||matchMedia('(pointer:coarse)').matches;}
  function descripcion(codigo){
    const m=obtener(codigo);if(!m)return '';
    if(promocional(codigo)){
      if(m.king_version===1)return `Tres paneles de ${m.panel_ancho_cm} × ${m.panel_alto_cm} cm. Medida sin separación: ${m.panel_ancho_cm===40?'120 × 70':'70 × 120'} cm. Profundidad: 2,5 cm. La simulación deja 3 cm entre paneles y ocupa ${m.ancho_cm} × ${m.alto_cm} cm en la pared. Imagen adaptada con recorte ${m.encuadre==='manual'?'ajustado':'centrado'}, sin deformación.`;
      return 'Tres paneles de 40 × 60 cm. Medida sin separación: 120 × 60 cm. La simulación deja 3 cm entre paneles y ocupa 126 × 60 cm en la pared.';
    }
    if(paredVerificada(codigo))return m.piezas===1?
      `Una pieza de ${medida(m.ancho_cm)} × ${medida(m.alto_cm)} cm. Profundidad: 2,5 cm. Simulación en la pared a escala fija.`:
      'Dos paneles de 40 × 60 cm, separados por 3 cm. El conjunto ocupa 83 × 60 cm en la pared. Profundidad: 2,5 cm.';
    const piezas=m.piezas||1;
    return `Vista de referencia: ${piezas===1?'una pieza':piezas+' piezas'} de ${medida(m.ancho_cm)} × ${medida(m.alto_cm)} cm. No representa el King de tres paneles.`;
  }
  function galeria(producto){
    const m=obtener(producto.codigo);if(!m)return '';
    const c=escapar(producto.codigo),name=escapar(producto.nombre),verified=promocional(producto.codigo),wall=verified||paredVerificada(producto.codigo);
    return `<span class="decu-vista-etiqueta">${verified?`3 paneles · ${m.panel_ancho_cm||40} × ${m.panel_alto_cm||60} cm`:'Vista 360° de referencia'}</span>
      <button class="decu-activar-360" type="button" aria-pressed="false" aria-label="${verified?'Abrir vista 360 grados de':'Abrir vista 360 de referencia de'} ${name}" onclick="DecuVisor3D.activar360('${c}')"><span>360°</span></button>
      <div class="decu-galeria-3d" data-decu-visor="${c}" aria-hidden="true">
        <model-viewer id="decu-modelo-${c}" src="${escapar(m.modelo)}" poster="${escapar(m.poster)}" alt="${verified?'Tríptico de tres paneles':'Vista de referencia'} de ${name}" camera-controls touch-action="pan-y" interaction-prompt="auto" auto-rotate auto-rotate-delay="1800" rotation-per-second="18deg" shadow-intensity="0.75" shadow-softness="0.85" exposure="1.05" ${wall?'ar ar-modes="webxr scene-viewer quick-look" ar-placement="wall" ar-scale="fixed" xr-environment':''}>
          <div class="decu-carga" slot="poster" style="background-image:url('${escapar(m.poster)}')"></div>
          <span slot="ar-button"></span>
        </model-viewer>
        <button class="decu-cerrar-360" type="button" aria-label="Cerrar vista 360 grados" onclick="DecuVisor3D.cerrar360('${c}')">×</button>
        <span class="decu-ayuda-giro">Arrastrá para girar</span>
      </div>`;
  }
  function accion(producto){
    if(!obtener(producto.codigo))return '';
    const c=escapar(producto.codigo),verified=promocional(producto.codigo)||paredVerificada(producto.codigo);
    return `<div class="decu-accion-pared">
      <p class="decu-medidas-3d">${escapar(descripcion(producto.codigo))}</p>
      <p id="decu-estado-${c}" class="decu-estado-3d" role="status" aria-live="polite"></p>
      <button class="decu-boton-ar" type="button" data-decu-ar="${c}" onclick="DecuVisor3D.${verified?'verEnAmbiente':'activar360'}('${c}')">${verified?'Ver en mi pared':'Ver referencia en 360°'}</button>
      ${verified?'<p class="ar-reference-note">En computadora podés abrir el cuadro en tu celular con un QR. La cámara necesita un celular y un navegador compatibles.</p>':''}
    </div>`;
  }
  async function activar360(codigo,{mantenerAviso=false}={}){
    const visor=document.getElementById(`decu-modelo-${codigo}`);if(!visor)return false;
    if(!mantenerAviso)aviso(codigo,'Cargando vista 360°…');
    try{
      await preparar(visor);if(!document.contains(visor))return false;
      const marco=visor.closest('[data-ficha-imagen-principal]'),panel=visor.closest('[data-decu-visor]');
      if(!marco||!panel)return false;
      if(!marco.dataset.claseAntes3d)marco.dataset.claseAntes3d=marco.className;
      marco.className='ficha-imagen-recorte completa decu-3d-activo';
      panel.setAttribute('aria-hidden','false');
      marco.querySelector('.decu-activar-360')?.setAttribute('aria-pressed','true');
      visor.dismissPoster?.();
      if(!mantenerAviso)aviso(codigo,'Vista 360° lista. Arrastrá sobre el cuadro para girarlo.');
      // Keep the explanation visible on mobile after switching from the action below the image.
      marco.scrollIntoView({block:'center',behavior:'smooth'});
      return true;
    }catch{aviso(codigo,'No se pudo cargar la vista 3D. Podés seguir viendo las fotos y consultar por WhatsApp.');return false;}
  }
  function cerrar360(codigo){
    const visor=document.getElementById(`decu-modelo-${codigo}`),marco=visor?.closest('[data-ficha-imagen-principal]');if(!marco)return;
    marco.className=marco.dataset.claseAntes3d||'ficha-imagen-recorte completa';delete marco.dataset.claseAntes3d;
    visor.closest('[data-decu-visor]')?.setAttribute('aria-hidden','true');
    const trigger=marco.querySelector('.decu-activar-360');trigger?.setAttribute('aria-pressed','false');trigger?.focus({preventScroll:true});
  }
  function urlProducto(codigo){
    const url=new URL(location.href);url.searchParams.set('producto',String(codigo));url.searchParams.set('ar','1');url.hash='';
    const choice=variante(codigo);if(choice)url.searchParams.set('variante',choice);else url.searchParams.delete('variante');
    return url.href;
  }
  async function cargarQR(){
    if(window.DecuQR)return window.DecuQR;
    if(!qrLibrary)qrLibrary=new Promise((resolve,reject)=>{
      const script=document.createElement('script');script.src='vendor/qr.min.js';
      script.onload=()=>window.DecuQR?resolve(window.DecuQR):reject(new Error('No se pudo preparar el QR'));
      script.onerror=()=>{script.remove();reject(new Error('No se pudo cargar el QR'));};document.body.appendChild(script);
    }).catch(e=>{qrLibrary=null;throw e;});
    return qrLibrary;
  }
  function asegurarModalQr(){
    let modal=document.getElementById('decu-qr-modal');if(modal)return modal;
    modal=document.createElement('div');modal.id='decu-qr-modal';modal.className='decu-qr-modal';modal.hidden=true;
    modal.innerHTML=`<div class="decu-qr-fondo" data-cerrar-qr></div><section class="decu-qr-panel" role="dialog" aria-modal="true" aria-labelledby="decu-qr-titulo"><button class="decu-qr-cerrar" type="button" data-cerrar-qr aria-label="Cerrar QR">×</button><span class="decu-visor-eyebrow">ABRIR EN TU CELULAR</span><h3 id="decu-qr-titulo">Mirá este cuadro en tu pared</h3><p>Escaneá el QR con la cámara de tu teléfono.</p><img width="256" height="256" alt="QR para abrir este producto en el catálogo DECU" hidden><p class="decu-qr-estado" role="status" aria-live="polite"></p><a class="decu-qr-enlace" target="_blank" rel="noopener noreferrer">Abrir el enlace del cuadro</a><small>Después tocá “Ver en mi pared”. Necesitás un celular y un navegador compatibles.</small></section>`;
    modal.addEventListener('click',e=>{if(e.target.closest('[data-cerrar-qr]'))cerrarQr();});
    document.body.appendChild(modal);return modal;
  }
  async function abrirQr(codigo){
    const modal=asegurarModalQr(),request=++codigoQR,url=urlProducto(codigo),img=modal.querySelector('img'),status=modal.querySelector('.decu-qr-estado');
    focusAntesQR=document.activeElement;img.hidden=true;img.removeAttribute('src');status.textContent='Preparando QR…';
    modal.querySelector('.decu-qr-enlace').href=url;modal.hidden=false;modal.inert=false;
    document.getElementById('ficha-modal').inert=true;document.body.classList.add('decu-qr-abierto');modal.querySelector('.decu-qr-cerrar').focus();
    try{
      const QR=await cargarQR(),data=await QR.toDataURL(url,{width:320,margin:4,errorCorrectionLevel:'M'});
      if(request!==codigoQR||modal.hidden)return;
      img.src=data;img.hidden=false;status.textContent='';
    }catch{if(request===codigoQR&&!modal.hidden)status.textContent='No se pudo generar el QR. Podés usar el enlace del cuadro.';}
  }
  function cerrarQr(){
    codigoQR++;const modal=document.getElementById('decu-qr-modal');if(modal)modal.hidden=true;
    const ficha=document.getElementById('ficha-modal');if(ficha)ficha.inert=false;
    document.body.classList.remove('decu-qr-abierto');if(focusAntesQR&&document.contains(focusAntesQR))focusAntesQR.focus({preventScroll:true});
  }
  async function fallback360(codigo){
    const button=document.querySelector(`[data-decu-ar="${codigo}"]`);
    if(button){button.textContent='Ver cuadro en 360°';button.onclick=()=>activar360(codigo,{mantenerAviso:true});}
    button?.closest('.decu-accion-pared')?.classList.add('decu-ar-no-compatible');
    aviso(codigo,'Este navegador no permite abrir la cámara en realidad aumentada. Podés explorar el cuadro en 360°.');
    await activar360(codigo,{mantenerAviso:true});
  }
  async function verEnAmbiente(codigo){
    if(!(promocional(codigo)||paredVerificada(codigo)))return activar360(codigo);
    if(!esMovil())return abrirQr(codigo);
    const visor=document.getElementById(`decu-modelo-${codigo}`);if(!visor)return;
    const button=document.querySelector(`[data-decu-ar="${codigo}"]`);
    // Load separately if needed, preserving a direct user tap for the native camera launch.
    if(!customElements.get('model-viewer')||!visor.loaded){
      if(button)button.disabled=true;aviso(codigo,'Preparando vista en tu pared…');
      try{await preparar(visor);}catch{aviso(codigo,'No se pudo cargar la vista 3D. Podés seguir viendo las fotos y consultar por WhatsApp.');return;}
      finally{if(button)button.disabled=false;}
      if(!document.contains(visor))return;
      if(!visor.canActivateAR)return fallback360(codigo);
      if(button)button.textContent='Abrir cámara para ver en mi pared';
      aviso(codigo,'La vista está lista. Tocá “Abrir cámara para ver en mi pared”.');button?.scrollIntoView({block:'nearest'});return;
    }
    if(!visor.canActivateAR)return fallback360(codigo);
    try{await visor.activateAR();}catch{return fallback360(codigo);}
  }
  function seleccionar(codigo,choice){
    if(!modelos[String(codigo)]?.variantes?.[choice])return;
    elegidas[codigo]=choice;
    // Re-render through the catalogue so AR classification and dimensions also change.
    window.abrirFichaCompleta?.(String(codigo),{actualizarUrl:false});
  }
  document.addEventListener('keydown',e=>{
    const qr=document.getElementById('decu-qr-modal');
    if(qr&&!qr.hidden){
      if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();cerrarQr();return;}
      if(e.key==='Tab'){
        const list=[...qr.querySelectorAll('button,a[href]')].filter(x=>x.getClientRects().length),first=list[0],last=list.at(-1);
        if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}
        else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}
      }
      return;
    }
    if(e.key==='Escape'){
      const active=document.querySelector('.decu-3d-activo model-viewer');
      if(active){e.preventDefault();e.stopImmediatePropagation();cerrar360(active.id.replace('decu-modelo-',''));}
    }
  },true);
  window.addEventListener('popstate',()=>{const qr=document.getElementById('decu-qr-modal');if(qr&&!qr.hidden)cerrarQr();});
  window.DecuVisor3D={seleccionar,cargar,obtener,galeria,accion,activar360,cerrar360,verEnAmbiente,cerrarQr};
})();
