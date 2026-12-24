import { useCallback, useEffect, useRef } from 'react';

/**
 * Abre el modal global de Propuestas recordando el control que lo abrió, para
 * devolverle el foco al cerrarlo. Si ese control ya no está en el documento
 * (p. ej. se abrió desde la paleta), el foco vuelve al acceso fijo de la barra.
 */
export function useProposalsOpener(
  open: boolean,
  setOpen: (open: boolean) => void,
): () => void {
  const openerRef = useRef<HTMLElement | null>(null);

  const openProposals = useCallback(() => {
    const active = document.activeElement;
    openerRef.current = active instanceof HTMLElement && active !== document.body ? active : null;
    setOpen(true);
  }, [setOpen]);

  useEffect(() => {
    if (open) return;
    const opener = openerRef.current;
    if (!opener) return;
    openerRef.current = null;
    if (opener.isConnected) opener.focus();
    else document.querySelector<HTMLElement>('[data-proposals-access]')?.focus();
  }, [open]);

  return openProposals;
}
