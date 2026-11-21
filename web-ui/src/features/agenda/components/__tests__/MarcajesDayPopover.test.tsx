import { describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MarcajesDayPopover } from '../MarcajesDayPopover';
import { cuadrarDia } from '../../lib/cuadre';
import { groupMarcajesByDay } from '../../lib/marcajes';
import type { MarcajeDia } from '../../hooks/useMarcajesPeriodo';
import type { TimeEntry } from '@/features/time-tracker/types';

const DAY = '2026-11-04';
const TODAY = '2026-11-05';

function entry(id: string, startTime: string, endTime: string, taskName = 'Clasificador'): TimeEntry {
  const [sh, sm] = startTime.split(':').map(Number);
  const [eh, em] = endTime.split(':').map(Number);
  return {
    id,
    taskId: 10,
    taskName,
    proceso: { proceso: 10, nombre: taskName },
    date: DAY,
    startTime,
    endTime,
    duration: (eh * 60 + em - (sh * 60 + sm)) * 60,
    synced: false,
    createdAt: `${DAY}T00:00:00.000Z`,
    updatedAt: `${DAY}T00:00:00.000Z`,
  };
}

function marcajesDe(times: string[], manualTimes: string[] = []): MarcajeDia {
  const marcajes = [
    ...times.map((time) => ({ date: DAY, time, origen: 'MAIL' })),
    ...manualTimes.map((time) => ({ date: DAY, time, origen: 'manual', manual: true })),
  ];
  return {
    ...(groupMarcajesByDay(marcajes)[0] ?? { day: DAY, times: [], coveredMinutes: 0, marcajes: [] }),
    stale: false,
    ignored: false,
  };
}

function renderPopover({
  day = DAY as string | null,
  times = ['06:35', '13:30'],
  manualTimes = [] as string[],
  entries = [entry('a', '07:00', '13:30')],
  remeasure = 'agenda:day' as unknown,
  onClose = vi.fn(),
} = {}) {
  const acciones = {
    onApplyFix: vi.fn(async () => null),
    onSplit: vi.fn(),
    onApplyAll: vi.fn(async () => ({ applied: 0 })),
    onAddManual: vi.fn(async () => undefined),
    onUpdateManual: vi.fn(async () => undefined),
    onRemoveManual: vi.fn(async () => undefined),
    onToggleIgnored: vi.fn(async () => undefined),
  };

  const contenido = (dia: string | null, vista: unknown = remeasure) => (
    <MarcajesDayPopover
      day={dia}
      info={marcajesDe(times, manualTimes)}
      cuadre={cuadrarDia({ day: DAY, today: TODAY, times, entries })}
      entries={entries}
      remeasure={vista}
      onClose={onClose}
      {...acciones}
    />
  );
  const { unmount, rerender } = render(contenido(day));

  return {
    onClose,
    unmount,
    cambiarDia: (dia: string | null) => rerender(contenido(dia)),
    cambiarVista: (vista: string) => rerender(contenido(day, vista)),
    ...acciones,
  };
}

describe('MarcajesDayPopover — el día abierto junto a su icono', () => {
  it('no pinta nada si no hay día abierto', () => {
    const { container } = render(
      <MarcajesDayPopover
        day={null}
        entries={[]}
        onClose={vi.fn()}
        onApplyFix={vi.fn(async () => null)}
        onApplyAll={vi.fn(async () => ({ applied: 0 }))}
        onAddManual={vi.fn(async () => undefined)}
        onUpdateManual={vi.fn(async () => undefined)}
        onRemoveManual={vi.fn(async () => undefined)}
        onToggleIgnored={vi.fn(async () => undefined)}
      />,
    );

    expect(container).toBeEmptyDOMElement();
  });

  it('enseña los marcajes del día y el ajuste exacto de un Registro', async () => {
    const { onApplyFix } = renderPopover();

    expect(screen.getByRole('dialog', { name: /Marcajes de/ })).toBeInTheDocument();
    expect(screen.getByText('06:35')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /Ampliar inicio a 06:35/ }));
    expect(onApplyFix).toHaveBeenCalledWith(
      expect.objectContaining({ entryId: 'a', patch: { startTime: '06:35' } }),
    );
  });

  it('Escape dentro del campo cancela solo la corrección: el globo sigue abierto', async () => {
    const { onClose } = renderPopover({ manualTimes: ['16:13'] });

    await userEvent.click(screen.getByRole('button', { name: /Corregir el marcaje manual de las 16:13/ }));
    fireEvent.keyDown(screen.getByLabelText('Nueva hora del marcaje manual de las 16:13'), {
      key: 'Escape',
    });

    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: /Corregir el marcaje manual de las 16:13/ })).toBeInTheDocument();
  });

  it('se cierra con Escape', () => {
    const { onClose } = renderPopover();

    fireEvent.keyDown(window, { key: 'Escape' });

    expect(onClose).toHaveBeenCalled();
  });

  it('recolocarse al cambiar de vista no saca el foco del globo', () => {
    const { cambiarVista } = renderPopover();
    expect(screen.getByRole('dialog')).toHaveFocus();

    cambiarVista('calendar:week');

    expect(screen.getByRole('dialog')).toHaveFocus();
  });

  it('al reabrir el mismo día el foco vuelve a entrar', () => {
    const { cambiarDia } = renderPopover();

    cambiarDia(null);
    cambiarDia(DAY);

    expect(screen.getByRole('dialog')).toHaveFocus();
  });

  it('se cierra al pulsar fuera y no al pulsar dentro', () => {
    const { onClose } = renderPopover();

    fireEvent.mouseDown(screen.getByRole('dialog'));
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.mouseDown(document.body);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('lleva el foco al globo al abrirlo y lo devuelve al icono al cerrarse', () => {
    const icono = document.createElement('button');
    icono.setAttribute('data-marcajes-icon', DAY);
    document.body.appendChild(icono);

    const { unmount } = renderPopover();
    expect(screen.getByRole('dialog')).toHaveFocus();

    unmount();
    expect(icono).toHaveFocus();
    icono.remove();
  });

  it('el borrador de una corrección no sobrevive al cambio de día', async () => {
    const { cambiarDia } = renderPopover({ manualTimes: ['16:13'] });

    await userEvent.click(screen.getByRole('button', { name: /Corregir el marcaje manual de las 16:13/ }));
    expect(screen.getByLabelText('Nueva hora del marcaje manual de las 16:13')).toBeInTheDocument();

    cambiarDia('2026-11-05');

    expect(screen.queryByLabelText('Nueva hora del marcaje manual de las 16:13')).not.toBeInTheDocument();
  });

  it('al cerrar con un clic fuera no le roba el foco al control pulsado', () => {
    const icono = document.createElement('button');
    icono.setAttribute('data-marcajes-icon', DAY);
    document.body.appendChild(icono);
    const otro = document.createElement('button');
    document.body.appendChild(otro);

    const { cambiarDia } = renderPopover();
    otro.focus();
    act(() => {
      fireEvent.mouseDown(otro);
      cambiarDia(null);
    });

    expect(otro).toHaveFocus();
    otro.remove();
    icono.remove();
  });

  it('no se cierra al pulsar su propio icono: lo que hace es alternarlo', () => {
    const { onClose } = renderPopover();
    const icono = document.createElement('button');
    icono.setAttribute('data-marcajes-icon', DAY);
    document.body.appendChild(icono);

    fireEvent.mouseDown(icono);

    expect(onClose).not.toHaveBeenCalled();
    icono.remove();
  });
});
