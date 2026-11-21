import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useMarcajesDayAnchor } from '../useMarcajesDayAnchor';

const DAY = '2026-11-04';

/** Icono de cabecera con la caja que devolvería el navegador. */
function montarIcono(top: number, left: number, height = 24) {
  const icono = document.createElement('button');
  icono.setAttribute('data-marcajes-icon', DAY);
  icono.getBoundingClientRect = () =>
    ({
      top,
      left,
      bottom: top + height,
      right: left + 20,
      width: 20,
      height,
      x: left,
      y: top,
      toJSON: () => ({}),
    }) as DOMRect;
  document.body.appendChild(icono);
  return icono;
}

describe('useMarcajesDayAnchor — el globo pegado a su icono', () => {
  // Cada test monta su icono: sin limpiar, el anterior se cuela en la búsqueda.
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('sale debajo del icono cuando hay sitio', () => {
    montarIcono(100, 300);

    const { result } = renderHook(() => useMarcajesDayAnchor(DAY, vi.fn()));

    expect(result.current.position).toEqual({ top: 130, left: 300 });
  });

  it('se abre encima cuando no cabe debajo', () => {
    // 768px de alto en jsdom: 700 + 460 no cabe.
    montarIcono(694, 300);

    const { result } = renderHook(() => useMarcajesDayAnchor(DAY, vi.fn()));

    expect(result.current.position).toEqual({ top: 228, left: 300 });
  });

  it('recorta la izquierda para no salirse por la derecha', () => {
    montarIcono(100, 1000);

    const { result } = renderHook(() => useMarcajesDayAnchor(DAY, vi.fn()));

    expect(result.current.position).toEqual({ top: 130, left: 1024 - 420 - 8 });
  });

  it('se recoloca al hacer scroll', () => {
    const icono = montarIcono(100, 300);
    const { result } = renderHook(() => useMarcajesDayAnchor(DAY, vi.fn()));

    icono.getBoundingClientRect = () => ({ top: 200, left: 320, bottom: 224, right: 340 }) as DOMRect;
    act(() => {
      window.dispatchEvent(new Event('scroll'));
    });

    expect(result.current.position).toEqual({ top: 230, left: 320 });
  });

  it('se recoloca cuando cambia la vista, sin mover la ventana', () => {
    const icono = montarIcono(100, 300);
    const { result, rerender } = renderHook(
      ({ vista }: { vista: string }) => useMarcajesDayAnchor(DAY, vi.fn(), vista),
      { initialProps: { vista: 'agenda:day' } },
    );
    expect(result.current.position).toEqual({ top: 130, left: 300 });

    // La cabecera del Calendario coloca el icono en otro sitio.
    icono.getBoundingClientRect = () => ({ top: 150, left: 420, bottom: 174, right: 440 }) as DOMRect;
    rerender({ vista: 'calendar:day' });

    expect(result.current.position).toEqual({ top: 180, left: 420 });
  });

  it('sin día abierto no coloca nada', () => {
    const { result } = renderHook(() => useMarcajesDayAnchor(null, vi.fn()));

    expect(result.current.position).toBeNull();
  });
});
