// What the game remembers between visits. The browser may refuse to keep anything (private windows): the game still runs, it just forgets.
const CLAVE = 'la-calle.ajustes';
export const DE_FABRICA = { sensibilidad: 1, volumen: 0.8, noche: false, calidad: 'auto' };

export function leerAjustes() {
  try { return { ...DE_FABRICA, ...JSON.parse(window.localStorage.getItem(CLAVE) ?? '{}') }; } catch (e) { console.warn('No se pudieron leer los ajustes:', e.message); return { ...DE_FABRICA }; }
}
export function guardarAjustes(a) {
  try { window.localStorage.setItem(CLAVE, JSON.stringify(a)); } catch (e) { console.warn('No se pudieron guardar los ajustes:', e.message); }
}
