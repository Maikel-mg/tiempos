import { render, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, afterEach } from 'vitest';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '../dialog';

/**
 * Radix deja `<body>` con `pointer-events: none` y `data-scroll-locked` cuando
 * un diálogo modal desaparece con otro cierre en vuelo: la página entera deja
 * de responder hasta recargar. `ModalLockGuard` es la red que lo suelta.
 */
const leftoverLock = () => {
  document.body.style.pointerEvents = 'none';
  document.body.setAttribute('data-scroll-locked', '1');
};

const flushTimers = () => new Promise((resolve) => setTimeout(resolve, 0));

const dialog = (open: boolean, title: string) =>
  open ? (
    <Dialog open>
      <DialogContent>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>Prueba</DialogDescription>
        <DialogClose>cerrar</DialogClose>
      </DialogContent>
    </Dialog>
  ) : null;

describe('Dialog: bloqueo del body al cerrar', () => {
  afterEach(() => {
    cleanup();
    document.body.style.pointerEvents = '';
    document.body.removeAttribute('data-scroll-locked');
  });

  it('suelta el pointer-events que Radix deja en el body al desmontarse', async () => {
    const { rerender } = render(dialog(true, 'Día'));
    leftoverLock();

    rerender(dialog(false, 'Día'));
    await flushTimers();

    expect(document.body.style.pointerEvents).toBe('');
    expect(document.body.hasAttribute('data-scroll-locked')).toBe(false);
  });

  it('no suelta el bloqueo mientras queda otro diálogo abierto', async () => {
    const { rerender } = render(
      <>
        {dialog(true, 'Día')}
        {dialog(true, 'Rango')}
      </>,
    );
    leftoverLock();

    rerender(
      <>
        {dialog(false, 'Día')}
        {dialog(true, 'Rango')}
      </>,
    );
    await flushTimers();

    expect(screen.getByRole('dialog', { name: 'Rango' })).toBeInTheDocument();
    expect(document.body.style.pointerEvents).toBe('none');
  });

  it('cerrar con la X deja la página utilizable', async () => {
    const user = userEvent.setup();
    const { rerender } = render(dialog(true, 'Día'));

    await user.click(screen.getByRole('button', { name: /close/i }));
    leftoverLock();
    rerender(dialog(false, 'Día'));
    await flushTimers();

    expect(document.body.style.pointerEvents).toBe('');
  });
});
