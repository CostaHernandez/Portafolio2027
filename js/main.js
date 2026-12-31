const $ = s => document.querySelector(s);
const esc = s => String(s || '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const previas = {};
const ruta = p => esc(previas[p] || p);
const visor = $('#visor');
window.pintar = () => {
  document.querySelectorAll('[data-sec]').forEach(caja => {
    caja.innerHTML = DATOS.items.filter(i => i.sec === caja.dataset.sec).map(i => `<article class="card" data-id="${esc(i.id)}">
      ${i.video ? `<video src="${ruta(i.video)}" controls preload="metadata"></video>` : `<img src="${ruta(i.img)}" alt="${esc(i.titulo)}" loading="lazy">`}
      <span><b>${esc(i.titulo)}</b><small>${esc(i.desc)}</small>${/^https?:/.test(i.url) ? `<a href="${esc(i.url)}" target="_blank" rel="noopener">Abrir sitio</a>` : ''}</span></article>`).join('');
  });
  window.despuesDePintar?.();
};
document.addEventListener('click', e => {
  const img = e.target.closest('[data-sec] .card img');
  if (!img) return;
  const i = DATOS.items.find(x => x.id === img.closest('.card').dataset.id);
  if (/^https?:/.test(i.url)) return window.open(i.url, '_blank', 'noopener');
  visor.querySelector('img').src = img.src;
  visor.querySelector('p').textContent = i.titulo;
  visor.showModal();
});
visor.onclick = e => { if (e.target === visor) visor.close(); };
pintar();

const menu = $('#menu'), nav = $('#nav');
const abrir = v => { nav.classList.toggle('abierto', v); menu.setAttribute('aria-expanded', v); };
menu.onclick = () => abrir(!nav.classList.contains('abierto'));
nav.onclick = () => abrir(false);

const tema = $('#tema');
function ponerTema(t) {
  document.documentElement.dataset.tema = t;
  tema.textContent = t === 'claro' ? 'Tema oscuro' : 'Tema claro';
  try { localStorage.setItem('tema', t); } catch {}
}
let guardado; try { guardado = localStorage.getItem('tema'); } catch {}
ponerTema(guardado || 'oscuro');
tema.onclick = () => ponerTema(document.documentElement.dataset.tema === 'claro' ? 'oscuro' : 'claro');

if ($('#form')) $('#form').onsubmit = async e => {
  e.preventDefault();
  const f = e.target, estado = $('#estado'), boton = f.querySelector('button');
  boton.disabled = true; estado.textContent = 'Enviando…';
  try {
    const r = await fetch(f.action, { method: 'POST', body: new FormData(f), headers: { Accept: 'application/json' } });
    if (!r.ok) throw new Error();
    f.reset(); estado.textContent = 'Mensaje enviado. Gracias por escribir.';
  } catch {
    estado.textContent = 'No se pudo enviar. Revise su conexión o escríbame por LinkedIn.';
  }
  boton.disabled = false;
};
$('#anio').textContent = new Date().getFullYear();
