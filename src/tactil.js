// Controls for phones and tablets: a stick on the left, drag anywhere on the right to look, and buttons that change on foot and at the wheel.
const RADIO = 52, MIRA = 2.3;

export function crearTactil({ palanca, teclas, mirar, acciones }) {
  const raiz = document.getElementById('tactil'), base = document.getElementById('palanca'), bola = document.getElementById('palanca-bola'), zona = document.getElementById('zona-palanca'), vista = document.getElementById('zona-mira');
  let dedo = null, otro = null, centro = null, previo = null;
  const suya = (e, id) => [...e.changedTouches].find((t) => t.identifier === id);
  function mover(t) {
    let x = t.clientX - centro.x, y = t.clientY - centro.y; const l = Math.hypot(x, y); if (l > RADIO) { x *= RADIO / l; y *= RADIO / l; }
    bola.style.transform = `translate(${x}px, ${y}px)`; palanca.x = x / RADIO; palanca.y = -y / RADIO;
  }
  function soltar() { dedo = null; palanca.x = palanca.y = 0; bola.style.transform = ''; }
  // `preventDefault` keeps the page from scrolling, zooming or making up mouse clicks
  const oye = (el, tipo, f) => { el.addEventListener(tipo, (e) => { if (e.cancelable) { e.preventDefault(); } f(e); }, { passive: false }); };
  oye(zona, 'touchstart', (e) => { if (dedo !== null) { return; } const t = e.changedTouches[0], r = base.getBoundingClientRect(); dedo = t.identifier; centro = { x: r.left + r.width / 2, y: r.top + r.height / 2 }; mover(t); });
  oye(zona, 'touchmove', (e) => { const t = suya(e, dedo); if (t) { mover(t); } });
  for (const tipo of ['touchend', 'touchcancel']) { oye(zona, tipo, (e) => { if (suya(e, dedo)) { soltar(); } }); oye(vista, tipo, (e) => { if (suya(e, otro)) { otro = null; } }); }
  oye(vista, 'touchstart', (e) => { if (otro !== null) { return; } const t = e.changedTouches[0]; otro = t.identifier; previo = { x: t.clientX, y: t.clientY }; });
  oye(vista, 'touchmove', (e) => { const t = suya(e, otro); if (!t) { return; } mirar((t.clientX - previo.x) * MIRA, (t.clientY - previo.y) * MIRA); previo = { x: t.clientX, y: t.clientY }; });

  const botones = Object.fromEntries([...raiz.querySelectorAll('[data-hace]')].map((b) => [b.dataset.hace, b])), corre = botones.correr;
  for (const [que, b] of Object.entries(botones)) {
    oye(b, 'touchstart', () => {
      if (que === 'correr') { if (teclas.has('ShiftLeft')) { teclas.delete('ShiftLeft'); } else { teclas.add('ShiftLeft'); } corre.classList.toggle('puesto', teclas.has('ShiftLeft')); } else if (que === 'freno') { teclas.add('Space'); b.classList.add('puesto'); } else { acciones[que](); }
    });
    if (que === 'freno') { for (const tipo of ['touchend', 'touchcancel']) { oye(b, tipo, () => { teclas.delete('Space'); b.classList.remove('puesto'); }); } }
  }
  return {
    mostrar(si) { raiz.classList.toggle('fuera', !si); if (!si) { soltar(); otro = null; teclas.clear(); corre.classList.remove('puesto'); botones.freno.classList.remove('puesto'); } },
    // what can be done right now is lit; the rest stays dim
    actualizar({ alVolante, auto, toma, asalta }) {
      raiz.classList.toggle('al-volante', alVolante); botones.auto.textContent = alVolante ? 'Bajar' : 'Auto';
      botones.auto.classList.toggle('puede', alVolante || auto); botones.tomar.classList.toggle('puede', toma); botones.asaltar.classList.toggle('puede', asalta);
    },
  };
}
