import { describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DaySyncMark } from '../DaySyncMark';
import { CalendarView } from '../CalendarView';
import { AgendaView } from '../AgendaView';
import { TimelineView } from '../TimelineView';
import type { TimeEntry } from '@/features/time-tracker/types';

function entry(id: string, date: string, synced: boolean, taskId = 10): TimeEntry {
  return {
    id,
    taskId,
    taskName: 'Clasificador',
    proceso: { proceso: 10, nombre: 'Clasificador' },
    date,
    startTime: '09:00',
    endTime: '10:00',
    duration: 3600,
    synced,
    createdAt: `${date}T00:00:00.000Z`,
    updatedAt: `${date}T00:00:00.000Z`,
  };
}

describe('DaySyncMark — estado de sincronización del día', () => {
  it('con todo sincronizado lo dice sin ofrecer sincronizar', () => {
    render(<DaySyncMark entries={[entry('a', '2026-06-08', true)]} onSyncDay={vi.fn()} />);

    expect(screen.getByRole('img', { name: /todo sincronizado/ })).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('a medias cuenta los pendientes sobre el total y sincroniza los que se pueden', async () => {
    const onSyncDay = vi.fn();
    render(
      <DaySyncMark
        entries={[entry('a', '2026-06-08', true), entry('b', '2026-06-08', false), entry('c', '2026-06-08', false, -5)]}
        onSyncDay={onSyncDay}
      />,
    );

    const button = screen.getByRole('button', { name: /1 de 3 sincronizados · 2 pendientes · 1 con Tarea local/ });
    expect(button).toHaveTextContent('2');

    await userEvent.click(button);
    expect(onSyncDay).toHaveBeenCalledWith(['b']);
  });

  it('sin nada sincronizado lo dice tal cual', () => {
    render(<DaySyncMark entries={[entry('a', '2026-06-08', false)]} onSyncDay={vi.fn()} />);

    expect(screen.getByRole('button', { name: '1 sin sincronizar' })).toBeInTheDocument();
  });

  it('un día sin Registros no pinta nada', () => {
    const { container } = render(<DaySyncMark entries={[]} onSyncDay={vi.fn()} />);
    expect(container.textContent).toBe('');
  });
});

const week = ['2026-06-08', '2026-06-09'];
const entries = [entry('a', '2026-06-08', true), entry('b', '2026-06-09', false)];

describe('estado de sincronización en las tres vistas del período', () => {
  it('Calendario pinta el estado del día que no está sincronizado', () => {
    render(<CalendarView entries={entries} days={week} mode="week" workdayStart={540} onSyncDay={vi.fn()} />);

    expect(screen.getByRole('img', { name: /todo sincronizado/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '1 sin sincronizar' })).toBeInTheDocument();
  });

  it('Agenda pinta el estado en la cabecera de cada día', () => {
    render(<AgendaView entries={entries} days={week} mode="week" workdayStart={540} onSyncDay={vi.fn()} />);

    expect(screen.getByRole('img', { name: /todo sincronizado/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '1 sin sincronizar' })).toBeInTheDocument();
  });

  it('Timeline pinta el estado de cada día en su columna', () => {
    render(<TimelineView entries={entries} days={week} mode="week" workdayStart={540} onSyncDay={vi.fn()} />);

    expect(screen.getByRole('img', { name: /todo sincronizado/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '1 sin sincronizar' })).toBeInTheDocument();
  });
});

describe('orden de los indicadores de la cabecera del día', () => {
  // Los tests miran el DOM, no los componentes: el mismo orden en todas las vistas.
  const orderOf = (container: HTMLElement) =>
    [...container.querySelectorAll('[data-marcajes-icon], [data-sync-mark]')].map((element) =>
      element.hasAttribute('data-marcajes-icon') ? 'marcajes' : 'sync',
    );

  const slot = (day: string) => <span data-marcajes-icon={day} />;

  const porDia = ['marcajes', 'sync', 'marcajes', 'sync'];

  it.each([
    ['Calendario semana', <CalendarView entries={entries} days={week} mode="week" workdayStart={540} dayMarcajesSlot={slot} />, porDia],
    ['Agenda semana', <AgendaView entries={entries} days={week} mode="week" workdayStart={540} dayMarcajesSlot={slot} />, porDia],
    ['Timeline semana', <TimelineView entries={entries} days={week} mode="week" workdayStart={540} dayMarcajesSlot={slot} />, porDia],
    ['Timeline día', <TimelineView entries={entries} days={[week[0]]} mode="day" workdayStart={540} dayMarcajesSlot={slot} />, ['marcajes', 'sync']],
  ])('%s: marcajes y después sincronización', (_nombre, view, esperado) => {
    const { container } = render(view);
    expect(orderOf(container)).toEqual(esperado);
  });
});
