/**
 * Señal de que los Registros de tiempo han cambiado (alta, edición, borrado,
 * división, importación o sincronización). Vive fuera de React para que
 * cualquier pantalla que los muestre se refresque aunque el cambio lo haya
 * hecho otra (p. ej. las vacaciones del Calendario laboral).
 *
 * Quien notifica se identifica como `source` para que su propia pantalla no se
 * recargue: ya actualizó su estado de forma optimista.
 */
export type EntriesChangedSource = object;

type Listener = (source: EntriesChangedSource) => void;

const listeners = new Set<Listener>();

export function subscribeEntriesChanged(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function notifyEntriesChanged(source: EntriesChangedSource): void {
  listeners.forEach((listener) => listener(source));
}
