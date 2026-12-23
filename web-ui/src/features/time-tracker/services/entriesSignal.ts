/**
 * Señal de que los Registros de tiempo han cambiado (alta, edición, borrado,
 * división, importación o sincronización). Vive fuera de React para que
 * cualquier pantalla que los muestre se refresque aunque el cambio lo haya
 * hecho otra (p. ej. las vacaciones del Calendario laboral).
 */
type Listener = () => void;

const listeners = new Set<Listener>();

export function subscribeEntriesChanged(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function notifyEntriesChanged(): void {
  listeners.forEach((listener) => listener());
}
