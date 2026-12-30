// Bot de ayuda para profesoras de Innit. No usa IA ni ve datos de estudiantes: busca en esta guía.
// Para sumar una respuesta, agregá una línea a GUIA: t = título, c = palabras con las que se puede preguntar, r = pasos.
(()=>{
const GUIA=[
{t:'Agregar un estudiante',c:'agregar cargar crear alta nuevo alumno estudiante persona inscribir sumar',r:['Gestionar → Estudiantes → "＋ Agregar estudiante".','Completá nombre y email, y elegí segmento, grupo y nivel.','Tocá "Guardar".'],ir:['gestionar','gestion']},
{t:'Agregar un estudiante particular',c:'particular particulares individual clase particular agregar cargar crear nuevo alumno estudiante',r:['Gestionar → Estudiantes → "＋ Agregar estudiante".','En Segmento elegí "Particulares". En Grupo queda "＋ Crear su grupo particular".','Completá fecha de inicio, profesora, días y horario, y tocá "Guardar". El grupo se crea solo.'],ir:['gestionar','gestion']},
{t:'Sumar a otro segmento a alguien que ya está (mismo mail)',c:'mismo mail email repetido ya existe ya esta avenga y particular dos segmentos dos grupos otro segmento tambien ambos duplicado',r:['No cambies su ficha actual: usá "＋ Agregar estudiante" con el mismo mail.','Elegí el otro segmento y tocá "Guardar". Te va a avisar que ya existe: tocá "Agregar".','Quedan dos fichas. La anterior conserva todo su historial, y la persona entra con su mail y elige cuál ver.'],n:'Dentro de un mismo segmento, el mail no se puede repetir.',ir:['gestionar','gestion']},
{t:'Cargar varios estudiantes juntos',c:'cargar varios muchos lista estudiantes alumnos juntos pegar masivo',r:['Gestionar → Estudiantes → "Cargar varios".','Elegí el grupo y pegá una persona por línea, con nombre y email.','Guardá. Si alguna no se pudo cargar, te dice cuál.'],ir:['gestionar','gestion']},
{t:'Poner un horario distinto cada día',c:'horario distinto diferente cada dia hora dias horarios distintos',r:['Particulares: Gestionar → Estudiantes y tocá a la persona. Otros grupos: Gestionar → Grupos y segmentos y tocá el grupo.','Marcá los días. Con dos o más aparece "Horario distinto cada día": activalo.','Poné Desde y Hasta de cada día y guardá.'],ir:['gestionar','grupos']},
{t:'Cambiar el horario, la profesora o las fechas de un grupo',c:'cambiar editar modificar horario dias profesora profe fecha inicio cierre grupo',r:['Gestionar → Grupos y segmentos.','Tocá el grupo, cambiá lo que necesites y tocá "Guardar".'],ir:['gestionar','grupos']},
{t:'Cambiar a un estudiante de grupo',c:'cambiar pasar mover estudiante alumno grupo otro cambio de grupo',r:['Gestionar → Estudiantes y tocá a la persona.','Elegí el grupo nuevo y tocá "Guardar". Se guarda sola una nota de "cambio de grupo".'],n:'Es para grupos del mismo segmento. Si lo pasás a otro segmento, se lleva todo su historial y RRHH de su empresa deja de verlo.',ir:['gestionar','gestion']},
{t:'Corregir los datos o el mail de un estudiante',c:'corregir editar cambiar modificar mail email correo nombre datos ficha estudiante alumno mal escrito',r:['Gestionar → Estudiantes y tocá a la persona.','Corregí el dato y tocá "Guardar".'],n:'Si cambiás el mail, desde ese momento entra a la plataforma con el nuevo.',ir:['gestionar','gestion']},
{t:'Dar de baja a un estudiante',c:'baja dar de baja dejo dejar se fue no viene mas abandono estudiante alumno',r:['Gestionar → Estudiantes y tocá a la persona.','Destildá "Cursa actualmente" y completá motivo y fecha de baja.','Tocá "Guardar". Su historial se conserva.'],n:'No uses "Eliminar estudiante" si la persona dejó de venir: eso borra también su asistencia y sus observaciones.',ir:['gestionar','gestion']},
{t:'Volver a activar a alguien que estaba de baja',c:'reactivar volver activar volvio regreso retoma baja estudiante alumno',r:['Gestionar → Estudiantes y tocá a la persona.','Tildá "Cursa actualmente", revisá el grupo y tocá "Guardar".'],ir:['gestionar','gestion']},
{t:'Cambiar el nivel de un estudiante',c:'nivel cambiar subir actualizar level b1 b2 a2 c1 estudiante alumno',r:['Gestionar → Estudiantes y tocá a la persona.','Elegí el nivel nuevo y tocá "Guardar". El cambio queda registrado en su ficha.'],ir:['gestionar','gestion']},
{t:'Cargar la asistencia',c:'asistencia tomar cargar pasar lista presente ausente presentes clase falta faltas marcar',r:['Entrá a Asistencia y elegí grupo y fecha.','Marcá Presente o Ausente. "Todos presentes" marca a todos juntos.','A cada ausente podés ponerle la causa. Al final tocá "Guardar lista".'],ir:['lista']},
{t:'Corregir una asistencia ya cargada',c:'corregir editar cambiar modificar asistencia lista cargada equivoque error mal presente ausente',r:['Entrá a Asistencia y elegí el mismo grupo y la misma fecha.','Cambiá lo que haga falta y volvé a guardar.'],ir:['lista']},
{t:'Marcar que no hubo clase',c:'no hubo clase cancelada suspendida sin clase cancelar se cancelo feriado no se dicto',r:['En Inicio, buscá la clase entre las listas pendientes.','Tocá "No hubo clase" y poné el motivo.'],n:'Para deshacerlo: Consultar → Clases y tocá esa clase.',ir:['home']},
{t:'Ver qué clases faltan cargar',c:'pendientes pendiente faltan falta cargar listas clases mes calendario dictadas ver',r:['En Inicio aparecen las listas pendientes.','Para ver el mes completo: Consultar → Clases. Con ⏳ están las pendientes. Tocá una para cargarla.'],ir:['consultar','clases']},
{t:'Justificar faltas',c:'justificar justificada falta faltas causa motivo ausencia inasistencia vacaciones trabajo',r:['Al cargar la lista, elegí la causa al lado de cada ausente.','Si ya avisó varias faltas seguidas: Gestionar → Seguimiento, tocá a la persona y después "Justificar faltas".'],ir:['gestionar','seguimiento']},
{t:'Mandar el mail por inasistencias',c:'mail inasistencias inasistencia faltas seguidas seguimiento enviar aviso ausencias tres 3',r:['Gestionar → Seguimiento. Aparecen quienes tienen 3 faltas seguidas sin justificar.','Tocá a la persona y "Enviar mail": copiás el mail y abrís Gmail para mandarlo.','Cuando conteste, usá "Registrar respuesta".'],ir:['gestionar','seguimiento']},
{t:'Cargar los temas de clase',c:'tema temas contenido vimos clase cargar agregar unidad',r:['Gestionar → Temas y elegí el grupo.','Escribí el tema, elegí el mes y tocá "Agregar".'],n:'Los ve cada estudiante del grupo en su ficha.',ir:['gestionar','temas']},
{t:'Cargar una observación',c:'observacion observaciones trimestral examen final nota interna comentario informe cargar escribir',r:['Gestionar → Observaciones. Elegí grupo y estudiante.','Elegí el tipo, escribí el texto y tocá "Guardar observación".'],n:'La "Nota interna" es para las profes. Las que dicen "compartida" las ven el estudiante y RRHH de su empresa.',ir:['gestionar','obs']},
{t:'Subir una devolución en PDF',c:'devolucion devoluciones pdf archivo subir feedback adjuntar',r:['Gestionar → Observaciones. Elegí grupo y estudiante.','En "Subir devolución en PDF" poné un título, elegí el archivo y tocá "Subir devolución".'],n:'La ve solo ese estudiante. RRHH no.',ir:['gestionar','obs']},
{t:'Descargar un reporte en Excel',c:'reporte reportes excel descargar bajar exportar informe porcentaje asistencia empresa grupo',r:['Consultar → Reportes.','Elegí si es por estudiante, grupo o segmento, y el período.','Tocá "⬇ Descargar Excel".'],ir:['consultar','reportes']},
{t:'Ver la ficha de un estudiante',c:'ver ficha estudiante alumno historial informacion como la ve vista',r:['Consultar → Fichas y elegí a la persona.','Con "👁 Vista de estudiante" ves lo mismo que ve esa persona.'],ir:['consultar','fichas']},
{t:'Crear un grupo',c:'crear nuevo grupo agregar armar curso',r:['Gestionar → Grupos y segmentos → "＋ Nuevo grupo".','Completá nombre, segmento, profesora, días y horario, y tocá "Guardar".'],n:'Para un estudiante particular no hace falta: el grupo se crea al cargarlo.',ir:['gestionar','grupos']},
{t:'Eliminar un grupo',c:'eliminar borrar grupo repetido vacio sacar',r:['Gestionar → Grupos y segmentos y tocá el grupo.','Tocá "Eliminar grupo".'],n:'Solo se puede si no tiene estudiantes ni asistencia cargada. Si ya terminó, ponele fecha de cierre.',ir:['gestionar','grupos']},
{t:'Agregar una empresa o segmento y su contacto de RRHH',c:'empresa segmento rrhh hr recursos humanos contacto acceso agregar crear nueva',r:['Gestionar → Grupos y segmentos.','Escribí el nombre y tocá "Agregar segmento".','Para darle acceso a RRHH, tocá "＋ HR" en ese segmento. Va a ver solo los datos de su segmento.'],ir:['gestionar','grupos']},
{t:'Un estudiante no puede entrar',c:'no puede entrar ingresar acceso cuenta login contraseña clave olvido password crear cuenta estudiante alumno',r:['Fijate en su ficha que el email sea exactamente el que está usando.','Si es la primera vez, tiene que tocar "Crear cuenta" con ese email.','Si olvidó la contraseña, en la pantalla de entrada toca "¿Olvidaste tu contraseña?" y le llega un link.'],n:'Si entra con otro mail, cargalo en "Email de acceso" de su ficha.',ir:['gestionar','gestion']},
{t:'Usar Practice Corner',c:'practice corner practica actividad tarea homework asignar correccion corregir ejercicio curso',r:['Tocá "Practice Corner" arriba a la derecha.','En "Asignar" le mandás actividades a un grupo o a estudiantes sueltos.','En "Correcciones" ves las tareas escritas y en "Cursos" armás las clases de cada grupo.']},
{t:'Responder consultas de la web',c:'consulta consultas web formulario responder contestar interesados mensaje',r:['Gestionar → Consultas.','Tocá "Responder" para abrir Gmail. Después, "Marcar como atendida".'],ir:['gestionar','consultas']},
{t:'Hacer una copia de seguridad',c:'copia seguridad backup respaldo descargar todo base',r:['En Inicio, bajá hasta "Copia de seguridad".','Tocá "⬇ Descargar backup completo" y guardalo en Drive.'],ir:['home']},
];
const VACIAS=new Set('a al algo alguien ante aca ahi asi como con cual cuando de del desde donde el ella en entre es esa ese eso esta este esto estan estar fue ha hacer hace hago hay la las le les lo los me mi mis muy necesito no nos o para pero podemos por porque puedo puede pueden que quien quiero se ser si sin sobre son su sus tengo tiene tienen un una unas uno unos va voy y ya yo hola gracias favor plataforma innit'.split(' '));
const SIN={alumna:'estudiante',alumno:'estudiante',alumnas:'estudiante',alumnos:'estudiante',chico:'estudiante',chicos:'estudiante',estudiantes:'estudiante',correo:'mail',mails:'mail',email:'mail',emails:'mail',subo:'subir',cargo:'cargar',agrego:'agregar',anoto:'agregar',anotar:'agregar',sumo:'sumar',borro:'borrar',elimino:'eliminar',saco:'eliminar',cambio:'cambiar',cambia:'cambiar',paso:'pasar',edito:'editar',corrijo:'corregir',creo:'crear',armo:'armar',tomo:'tomar',marco:'marcar',mando:'enviar',mandar:'enviar',envio:'enviar',descargo:'descargar',bajo:'descargar',veo:'ver',justifico:'justificar',profesor:'profesora',profes:'profesora',profe:'profesora',falto:'falta',faltas:'falta',falte:'falta',clases:'clase',grupos:'grupo',horarios:'horario',hora:'horario',horas:'horario',dias:'dia',temas:'tema',particulares:'particular',segmentos:'segmento',empresas:'empresa',observaciones:'observacion',devoluciones:'devolucion',reportes:'reporte',distintos:'distinto',distintas:'distinto',diferentes:'distinto',diferente:'distinto',clave:'contrasena',password:'contrasena',ausentes:'ausente',presentes:'presente',consultas:'consulta',cancelaron:'cancelar',cancelo:'cancelar',cancelada:'cancelar',suspendio:'cancelar',suspendida:'cancelar',entra:'entrar',ingresar:'entrar',ingresa:'entrar',niveles:'nivel',tareas:'tarea',actividades:'actividad',inasistencias:'inasistencia'};
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const palabras=s=>[...new Set((norm(s).match(/[a-z0-9]+/g)||[]).filter(w=>!VACIAS.has(w)).map(w=>SIN[w]||w))];
GUIA.forEach(g=>{ g._t=new Set(palabras(g.t)); g._c=new Set([...palabras(g.c),...g._t]); });
const peso={}; GUIA.forEach(g=>g._c.forEach(w=>peso[w]=(peso[w]||0)+1)); Object.keys(peso).forEach(w=>peso[w]=Math.log(1+GUIA.length/peso[w]));
const conocida=w=>peso[w]?w:(w.length>4&&Object.keys(peso).find(k=>k.length>4&&(k.startsWith(w.slice(0,-1))||w.startsWith(k.slice(0,-1)))))||null;
function buscar(q){
  const ws=palabras(q); if(!ws.length||/precio|cu[aá]nto (sale|salen|cuesta|cuestan|cobra|cobran|vale)/i.test(q)) return []; // precios: no están en la guía
  const ks=ws.map(conocida), max=ws.reduce((s,w,i)=>s+(ks[i]?peso[ks[i]]:2.2),0), n=norm(q);
  return GUIA.map(g=>{ let p=0; ks.forEach(k=>{ if(k&&g._c.has(k)) p+=peso[k]*(g._t.has(k)?1.25:1); });
    if(/no hubo|no hay clase/.test(n)&&g.t==='Marcar que no hubo clase') p+=3;
    if(/no (puede|pueden|le deja|logra).*(entrar|ingresar)|no entra/.test(n)&&g.t==='Un estudiante no puede entrar') p+=3;
    return {g,p:p/max}; }).filter(x=>x.p>=.5).sort((a,b)=>b.p-a.p);
}
// Un mensaje puede traer varias preguntas
const PREG='c[oó]mo|d[oó]nde|qu[eé]|cu[aá]ndo|qui[eé]n|puedo|se puede';
function separar(t){ return t.split(new RegExp('\\?+|\\n+|;|\\.\\s+|,?\\s+(?:y|e|adem[aá]s|tambi[eé]n)\\s+(?=¿?(?:'+PREG+')(?=\\s))','i')).map(x=>x.replace(/[¿¡!]/g,'').trim()).filter(x=>palabras(x).length); }
function responder(t){ return separar(t).slice(0,6).map(q=>{ const r=buscar(q); return {q,ok:r[0]?r[0].g:null,otras:r.slice(1,3).filter(x=>x.p>r[0].p*.75).map(x=>x.g)}; }); }

let opc=null,caja=null;
const el=(tag,cls,txt)=>{ const e=document.createElement(tag); if(cls) e.className=cls; if(txt!=null) e.textContent=txt; return e; };
const CSS=`#ay-btn{position:fixed;right:18px;bottom:18px;z-index:60;background:#1B1A17;color:#fff;border:none;border-radius:99px;padding:12px 18px;font:600 14px Inter,system-ui,sans-serif;cursor:pointer;box-shadow:0 6px 20px rgba(0,0,0,.22)}
#ay{position:fixed;right:18px;bottom:18px;z-index:61;width:min(390px,calc(100vw - 24px));height:min(580px,calc(100dvh - 36px));background:#fff;color:#1B1A17;border:1px solid #E7E1D2;border-radius:16px;box-shadow:0 14px 44px rgba(0,0,0,.24);display:flex;flex-direction:column;overflow:hidden;font:14px/1.5 Inter,system-ui,sans-serif}
#ay[hidden],#ay-btn[hidden]{display:none}#ay header{background:#1B1A17;color:#fff;padding:12px 14px;display:flex;justify-content:space-between;align-items:center;font-weight:600}#ay header button{background:none;border:none;color:#fff;font-size:20px;line-height:1;padding:4px 8px;cursor:pointer}
#ay-m{flex:1;overflow:auto;padding:14px;display:flex;flex-direction:column;gap:10px;background:#F7F3E8}.ay-y{align-self:flex-end;background:#1B1A17;color:#fff;border-radius:14px 14px 3px 14px;padding:9px 13px;max-width:85%;overflow-wrap:anywhere}
.ay-b{align-self:flex-start;background:#fff;border:1px solid #E7E1D2;border-radius:14px 14px 14px 3px;padding:11px 14px;max-width:94%}.ay-b ol{margin:6px 0 0;padding-left:20px}.ay-b li{margin:3px 0}.ay-n{margin-top:8px;padding-top:8px;border-top:1px solid #E7E1D2;color:#6A6459;font-size:13px}
.ay-c{display:flex;flex-wrap:wrap;gap:6px;margin-top:9px}.ay-c button{background:#F7F3E8;border:1px solid #E7E1D2;border-radius:99px;padding:6px 11px;font:500 13px Inter,system-ui,sans-serif;color:#1B1A17;cursor:pointer;text-align:left}.ay-c button.ir{background:#FFC91F;border-color:#FFC91F;font-weight:600}
#ay form{display:flex;gap:8px;padding:10px;border-top:1px solid #E7E1D2}#ay input{flex:1;min-width:0;font-size:16px;padding:10px 12px}#ay form button{background:#FFC91F;color:#1B1A17;border:none;border-radius:10px;padding:0 14px;font-weight:600;cursor:pointer}
@media print{#ay,#ay-btn{display:none}}`;
function chips(gs,ir){ const c=el('div','ay-c'); if(ir){ const b=el('button','ir','Llevame ahí'); b.type='button'; b.onclick=()=>{ abrir(false); opc.ir(...ir); }; c.append(b); } gs.forEach(g=>{ const b=el('button','',g.t); b.type='button'; b.onclick=()=>{ yo(g.t); mostrar(g,[]); }; c.append(b); }); return c; }
function poner(e){ const m=document.getElementById('ay-m'); m.append(e); return e; }
const yo=t=>poner(el('div','ay-y',t));
function mostrar(g,otras){ const b=el('div','ay-b'); b.append(el('b','',g.t)); const o=el('ol'); g.r.forEach(x=>o.append(el('li','',x))); b.append(o); if(g.n) b.append(el('div','ay-n','💡 '+g.n)); if(g.ir||otras.length) b.append(chips(otras,g.ir)); poner(b); b.scrollIntoView({block:'nearest'}); }
function preguntar(t){
  const y=yo(t), rs=responder(t);
  if(!rs.length) poner(el('div','ay-b','Contame qué querés hacer, por ejemplo: "¿cómo cargo la asistencia?"'));
  const dichas=new Set();
  rs.forEach(r=>{ if(r.ok){ if(!dichas.has(r.ok)){ dichas.add(r.ok); mostrar(r.ok,r.otras); } return; }
    const b=el('div','ay-b'); b.append(el('div','',`Todavía no tengo una respuesta para "${r.q}". La dejé anotada para sumarla a la guía. Mientras tanto, consultale a Nieves.`)); poner(b);
    if(opc.anotar) Promise.resolve(opc.anotar(r.q)).then(ok=>{ if(ok===false) b.firstChild.textContent=`Todavía no tengo una respuesta para "${r.q}". Consultale a Nieves.`; }); });
  y.scrollIntoView({block:'start'});
}
function abrir(si){ caja.hidden=!si; document.getElementById('ay-btn').hidden=si; if(si) document.getElementById('ay-q').focus(); else document.getElementById('ay-btn').focus(); }
function quitar(){ ['ay','ay-btn'].forEach(i=>{ const e=document.getElementById(i); if(e) e.remove(); }); caja=null; }
function montar(o){
  opc=o; if(caja&&document.body.contains(caja)) return;
  if(!document.getElementById('ay-css')){ const s=el('style'); s.id='ay-css'; s.textContent=CSS; document.head.append(s); }
  const b=el('button','','¿Cómo hago…?'); b.id='ay-btn'; b.type='button'; b.onclick=()=>abrir(true);
  caja=el('section'); caja.id='ay'; caja.hidden=true; caja.dataset.noi18n='1'; b.dataset.noi18n='1'; caja.setAttribute('role','dialog'); caja.setAttribute('aria-label','Ayuda');
  const h=el('header'); h.append(el('span','','Ayuda de Innit')); const x=el('button','','×'); x.type='button'; x.setAttribute('aria-label','Cerrar'); x.onclick=()=>abrir(false); h.append(x);
  const m=el('div'); m.id='ay-m'; m.setAttribute('aria-live','polite');
  const f=el('form'), i=el('input'); i.id='ay-q'; i.placeholder='Escribí una o varias preguntas'; i.maxLength=500; i.autocomplete='off'; i.setAttribute('aria-label','Tu pregunta'); const e=el('button','','Enviar'); f.append(i,e);
  f.onsubmit=ev=>{ ev.preventDefault(); const t=i.value.trim(); if(!t) return; i.value=''; preguntar(t); };
  caja.onkeydown=ev=>{ if(ev.key==='Escape') abrir(false); };
  caja.append(h,m,f); document.body.append(b,caja);
  const s=el('div','ay-b'); s.append(el('div','','¡Hola! Preguntame cómo hacer algo en la plataforma. Podés hacerme varias preguntas juntas.')); s.append(chips([1,2,11,8].map(k=>GUIA[k]))); m.append(s);
}
window.InnitAyuda={montar,quitar,responder};
})();
