import { useEffect, useRef, useState, type CSSProperties } from 'react';

/** Ancho del globo y alto de referencia para decidir si cabe debajo del icono. */
const POPOVER_WIDTH = 420;
const POPOVER_HEIGHT = 460;

/**
 * Anclaje de un globo al icono de marcajes de un día: lo coloca debajo (encima si
 * no cabe), se recoloca con el scroll, al redimensionar y cuando cambia la vista,
 * lo cierra con Escape o al pulsar fuera, y lleva y devuelve el foco.
 *
 * Vive aparte del componente porque esto es coordinación con el DOM, no pintado:
 * el icono está en la cabecera de la vista y el globo, al final del documento.
 *
 * `remeasure` es cualquier cosa que cambie la posición del icono sin mover la
 * ventana (la vista o el modo de la Agenda): al cambiar, se vuelve a colocar.
 * El foco va en su propio efecto para que recolocar no se lo lleve por delante.
 */
export function useMarcajesDayAnchor(day: string | null, onClose: () => void, remeasure?: unknown) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<CSSProperties | null>(null);
  // El cierre se lee por ref: con la función en las dependencias del efecto, un
  // callback que cambie de identidad reengancharía en cada render y se realimentaría.
  const cerrar = useRef(onClose);
  useEffect(() => {
    cerrar.current = onClose;
  });
  /** El cierre lo pidió un clic fuera: el foco se queda donde el usuario pulsó. */
  const cerradoPorClick = useRef(false);

  useEffect(() => {
    if (!day) return;

    const iconOf = () => document.querySelector<HTMLElement>(`[data-marcajes-icon="${day}"]`);

    const colocar = () => {
      const icono = iconOf();
      if (!icono) {
        setPosition(null);
        return;
      }
      const rect = icono.getBoundingClientRect();
      const debajo = rect.bottom + 6;
      const top =
        debajo + POPOVER_HEIGHT > window.innerHeight ? Math.max(8, rect.top - POPOVER_HEIGHT - 6) : debajo;
      setPosition({ top, left: Math.max(8, Math.min(rect.left, window.innerWidth - POPOVER_WIDTH - 8)) });
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') cerrar.current();
    };
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target || panelRef.current?.contains(target)) return;
      // El icono no cierra: alterna, y eso lo decide la cabecera.
      if (target.closest?.(`[data-marcajes-icon="${day}"]`)) return;
      cerradoPorClick.current = true;
      cerrar.current();
    };

    colocar();
    window.addEventListener('scroll', colocar, true);
    window.addEventListener('resize', colocar);
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('scroll', colocar, true);
      window.removeEventListener('resize', colocar);
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [day, remeasure]);

  // Foco: entra al abrirse y vuelve al icono al cerrarse. Nunca al recolocarse.
  useEffect(() => {
    if (!day) return;
    // El globo vive al final del documento: sin esto, el teclado no lo alcanza.
    panelRef.current?.focus();
    return () => {
      if (!cerradoPorClick.current) {
        document.querySelector<HTMLElement>(`[data-marcajes-icon="${day}"]`)?.focus();
      }
      cerradoPorClick.current = false;
    };
  }, [day]);

  return { panelRef, position };
}
