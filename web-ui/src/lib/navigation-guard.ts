/**
 * Punto único para que una pantalla (Configuración) pueda pedir confirmación
 * antes de que otra fuente de navegación programática (paleta, atajos) salga
 * de ella. Sin guardia registrada, la navegación sigue de inmediato.
 */
export type NavigationGuardHandler = (target: string, proceed: () => void) => void;

let activeGuard: NavigationGuardHandler | null = null;

export function setNavigationGuard(handler: NavigationGuardHandler | null): () => void {
  activeGuard = handler;
  return () => {
    if (activeGuard === handler) activeGuard = null;
  };
}

export function requestNavigation(target: string, proceed: () => void): void {
  if (activeGuard) activeGuard(target, proceed);
  else proceed();
}
