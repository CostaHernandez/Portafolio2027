// Modo administrador. La clave es un token de GitHub: sin él nadie puede cambiar el sitio.
(() => {
  const SECCIONES = 'js/datos.js';
  let repo, token;
  try { repo = sessionStorage.repo; token = sessionStorage.token; } catch {}
  const crear = html => { document.body.insertAdjacentHTML('beforeend', html); return document.body.lastElementChild; };
  const candado = crear('<button id="candado" aria-label="Administrar">•</button>');
  const login = crear(`<dialog><form><h3>Administrador</h3>
    <label>Repositorio<input name="repo" value="CostaHernandez/portafolioCV" required></label>
    <label>Clave (token de GitHub)<input name="token" type="password" autocomplete="current-password" required></label>
    <p role="status"></p><button class="btn">Entrar</button> <button type="button" class="btn linea">Cancelar</button></form></dialog>`);
  const editor = crear(`<dialog><form><h3>Elemento</h3>
    <label>Título<input name="titulo" required></label><label>Descripción<input name="desc"></label>
    <label>Enlace (opcional)<input name="url" type="url"></label>
    <label>Imagen o video MP4<input name="archivo" type="file" accept="image/*,video/mp4"></label>
    <p role="status"></p><button class="btn">Guardar</button> <button type="button" class="btn linea">Cancelar</button></form></dialog>`);
  [login, editor].forEach(d => d.querySelector('[type=button]').onclick = () => d.close());

  async function api(path, opciones = {}) {
    const r = await fetch(`https://api.github.com/repos/${repo}${path}`, { cache: 'no-store', ...opciones,
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' } });
    if (!r.ok) throw new Error({ 401: 'Clave incorrecta o vencida.', 403: 'La clave no tiene permiso de escritura.', 404: 'No se encontró el repositorio o el archivo.', 409: 'Hubo otro cambio a la vez. Intente de nuevo.' }[r.status] || `Error de GitHub (${r.status}).`);
    return r.json();
  }
  async function leer() {
    const f = await api(`/contents/${SECCIONES}`);
    const texto = new TextDecoder().decode(Uint8Array.from(atob(f.content.replace(/\n/g, '')), c => c.charCodeAt(0)));
    return { sha: f.sha, datos: JSON.parse(texto.slice(texto.indexOf('{'), texto.lastIndexOf('}') + 1)) };
  }
  const base64 = blob => new Promise((ok, mal) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = mal; r.readAsDataURL(blob); });
  async function guardar(cambio, mensaje) {
    const { sha, datos } = await leer();
    cambio(datos.items);
    const texto = `window.DATOS = ${JSON.stringify(datos, null, 1)};\n`;
    await api(`/contents/${SECCIONES}`, { method: 'PUT', body: JSON.stringify({ message: mensaje, sha, content: await base64(new Blob([texto])) }) });
    window.DATOS = datos;
    pintar();
  }
  async function subir(archivo) {
    const video = archivo.type === 'video/mp4';
    let blob = archivo;
    if (video && archivo.size > 20e6) throw new Error('El video debe pesar menos de 20 MB.');
    if (!video) { // reduce la imagen y elimina datos de ubicación
      const img = await createImageBitmap(archivo);
      const k = Math.min(1, 1400 / Math.max(img.width, img.height));
      const c = Object.assign(document.createElement('canvas'), { width: img.width * k, height: img.height * k });
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.85));
    }
    const path = `img/u-${Date.now()}.${video ? 'mp4' : 'jpg'}`;
    await api(`/contents/${path}`, { method: 'PUT', body: JSON.stringify({ message: 'Subir archivo', content: await base64(blob) }) });
    previas[path] = URL.createObjectURL(blob);
    return { img: video ? '' : path, video: video ? path : '' };
  }
  async function borrarArchivo(path) {
    if (!path || DATOS.items.some(i => i.img === path || i.video === path)) return;
    if (/["']/.test(path) || document.querySelector(`[src="${path}"]`)) return;
    if (/^img\/(d1|p17|p4|t2|perfil)\./.test(path)) return; // usadas en la portada
    try {
      const f = await api(`/contents/${path}`);
      await api(`/contents/${path}`, { method: 'DELETE', body: JSON.stringify({ message: 'Borrar archivo', sha: f.sha }) });
    } catch { alert('El elemento se quitó, pero el archivo sigue en el repositorio.'); }
  }

  function abrirEditor(sec, item) {
    const f = editor.querySelector('form'), estado = f.querySelector('[role=status]');
    f.reset(); estado.textContent = '';
    ['titulo', 'desc', 'url'].forEach(n => f.elements[n].value = item?.[n] || '');
    f.onsubmit = async e => {
      e.preventDefault();
      const boton = f.querySelector('.btn'), archivo = f.elements.archivo.files[0];
      if (!item && !archivo) return estado.textContent = 'Elija una imagen o un video.';
      boton.disabled = true; estado.textContent = 'Guardando…';
      try {
        const nuevo = { titulo: f.elements.titulo.value, desc: f.elements.desc.value, url: f.elements.url.value, ...(archivo ? await subir(archivo) : {}) };
        await guardar(items => {
          if (!item) return items.push({ id: `i${Date.now()}`, sec, ...nuevo });
          const x = items.find(i => i.id === item.id);
          if (x) Object.assign(x, nuevo);
        }, item ? 'Modificar elemento' : 'Agregar elemento');
        if (item && archivo) await borrarArchivo(item.img || item.video);
        editor.close();
      } catch (err) { estado.textContent = err.message; }
      boton.disabled = false;
    };
    editor.showModal();
  }

  window.despuesDePintar = () => {
    if (!token) return;
    document.querySelectorAll('[data-sec]').forEach(caja => {
      const agregar = Object.assign(document.createElement('button'), { className: 'agregar', textContent: '+ Agregar' });
      agregar.onclick = () => abrirEditor(caja.dataset.sec);
      caja.prepend(agregar);
      caja.querySelectorAll('.card').forEach(card => {
        const item = DATOS.items.find(i => i.id === card.dataset.id);
        const barra = document.createElement('div');
        barra.className = 'barra';
        barra.innerHTML = '<button>Modificar</button><button>Eliminar</button>';
        barra.children[0].onclick = () => abrirEditor(item.sec, item);
        barra.children[1].onclick = async () => {
          if (!confirm(`¿Eliminar "${item.titulo}"?`)) return;
          try {
            await guardar(items => { const n = items.findIndex(i => i.id === item.id); if (n >= 0) items.splice(n, 1); }, 'Eliminar elemento');
            await borrarArchivo(item.img || item.video);
          } catch (err) { alert(err.message); }
        };
        card.append(barra);
      });
    });
  };

  async function activar() {
    const info = await api('');
    if (!info.permissions?.push) throw new Error('Esta cuenta no puede modificar el repositorio.');
    window.DATOS = (await leer()).datos;
    candado.textContent = 'Salir del modo administrador';
    candado.classList.add('activo');
    pintar();
  }
  function salir() { try { sessionStorage.clear(); } catch {} location.reload(); }
  candado.onclick = () => token ? salir() : login.showModal();
  login.querySelector('form').onsubmit = async e => {
    e.preventDefault();
    const f = e.target, estado = f.querySelector('[role=status]');
    repo = f.elements.repo.value.trim(); token = f.elements.token.value.trim();
    estado.textContent = 'Verificando…';
    try {
      await activar();
      try { sessionStorage.repo = repo; sessionStorage.token = token; } catch {}
      f.reset(); login.close();
    } catch (err) { token = null; estado.textContent = err.message; }
  };
  if (token) activar().catch(() => { token = null; });
})();
