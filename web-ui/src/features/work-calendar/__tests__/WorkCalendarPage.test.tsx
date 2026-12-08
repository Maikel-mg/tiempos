import { render, screen, fireEvent, within, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { toast } from 'sonner';
import { WorkCalendarPage } from '../pages/WorkCalendarPage';
import { scheduleConfig } from '@/config/stores';
import { getDailyTarget } from '@/features/time-tracker/lib/schedule';

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}));

const intensiva = {
  start: '2025-06-30',
  end: '2025-09-05',
  dailyHours: 7,
  tipo: 'intensiva' as const,
  descripcion: 'Jornada intensiva',
};
const asuncion = {
  start: '2025-08-15',
  end: '2025-08-15',
  dailyHours: 0,
  tipo: 'festivo' as const,
  descripcion: 'Asunción de la Virgen',
};

const renderPage = () =>
  render(
    <MemoryRouter>
      <WorkCalendarPage />
    </MemoryRouter>,
  );

/** Casilla del día; el año visible es 2025 (reloj congelado en el test). */
const cell = (date: string) => {
  const element = document.querySelector(`[data-date="${date}"]`);
  if (!element) throw new Error(`No hay casilla para ${date}`);
  return element as HTMLElement;
};

describe('WorkCalendarPage', () => {
  beforeEach(() => {
    // Congela solo Date: el reloj del sistema fija el año por defecto y "hoy".
    vi.setSystemTime(new Date('2025-06-11T10:00:00'));
    scheduleConfig.reset();
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('abre en el año actual y la casilla muestra lo que devuelve el motor', () => {
    scheduleConfig.set({ exceptions: [] });
    renderPage();

    expect(screen.getByRole('heading', { name: 'Calendario laboral' })).toBeInTheDocument();
    expect(screen.getByText('2025')).toBeInTheDocument();

    // 2025-03-10 es lunes: 8,25 h del horario semanal
    expect(cell('2025-03-10').getAttribute('aria-label')).toContain('8:15 h');
    expect(getDailyTarget('2025-03-10')).toBe(8.25);
  });

  it('distingue festivos, intensiva y jornadas especiales con sus horas y descripción', () => {
    scheduleConfig.set({ exceptions: [intensiva, asuncion] });
    renderPage();

    expect(cell('2025-08-15').getAttribute('aria-label')).toContain('0 h');
    expect(cell('2025-08-15').getAttribute('aria-label')).toContain('Asunción de la Virgen');
    expect(cell('2025-07-16').getAttribute('aria-label')).toContain('7 h');
    expect(cell('2025-07-16').getAttribute('aria-label')).toContain('Jornada intensiva');
  });

  it('la casilla enseña día y horas en una línea, sin el texto del tipo', () => {
    scheduleConfig.set({ exceptions: [intensiva, asuncion] });
    renderPage();

    // Día y horas, y nada más: el tipo se lee por el color y el aria-label.
    expect(cell('2025-08-15').textContent).toBe('15 0');
    expect(cell('2025-07-16').textContent).toBe('16 7');
    expect(cell('2025-03-10').textContent).toBe('10 8:15');
    expect(cell('2025-08-15').textContent).not.toContain('Asunción');
    expect(cell('2025-08-15').getAttribute('title')).toContain('Asunción de la Virgen');
  });

  it('cada casilla anuncia fecha, horas y tipo al lector de pantalla', () => {
    scheduleConfig.set({ exceptions: [intensiva, asuncion] });
    renderPage();

    expect(cell('2025-08-15')).toHaveAccessibleName(
      /15 de agosto de 2025.*festivo.*Asunción de la Virgen.*0 h/i,
    );
    expect(cell('2025-07-16')).toHaveAccessibleName(/16 de julio de 2025.*jornada intensiva.*7 h/i);
    expect(cell('2025-03-10')).toHaveAccessibleName(/10 de marzo de 2025.*laborable.*8:15 h/i);
    expect(cell('2025-03-08')).toHaveAccessibleName(/8 de marzo de 2025.*no laborable/i);
  });

  it('el clic en una casilla permite marcarla como festivo y repinta la rejilla', async () => {
    const user = userEvent.setup();
    scheduleConfig.set({ exceptions: [] });
    renderPage();

    await user.click(cell('2025-04-16'));
    const dialog = await screen.findByRole('dialog', { name: /16 de abril de 2025/i });
    await user.type(within(dialog).getByLabelText(/nombre/i), 'Víspera de Jueves Santo');
    await user.click(within(dialog).getByRole('button', { name: /marcar festivo/i }));

    expect(scheduleConfig.get()?.exceptions).toEqual([
      {
        start: '2025-04-16',
        end: '2025-04-16',
        dailyHours: 0,
        tipo: 'festivo',
        descripcion: 'Víspera de Jueves Santo',
      },
    ]);
    expect(cell('2025-04-16').getAttribute('aria-label')).toContain('0 h');
    expect(toast.success).toHaveBeenCalled();
  });

  it('el menú de un día cubierto por un tramo borra el tramo completo', async () => {
    const user = userEvent.setup();
    scheduleConfig.set({ exceptions: [intensiva] });
    renderPage();

    await user.click(cell('2025-07-16'));
    const dialog = await screen.findByRole('dialog', { name: /16 de julio de 2025/i });
    await user.click(within(dialog).getByRole('button', { name: /borrar «jornada intensiva»/i }));

    expect(scheduleConfig.get()?.exceptions).toEqual([]);
    expect(cell('2025-07-16').getAttribute('aria-label')).toContain('8:15 h');
  });

  it('permite marcar una jornada especial con sus horas', async () => {
    const user = userEvent.setup();
    scheduleConfig.set({ exceptions: [] });
    renderPage();

    await user.click(cell('2025-04-30'));
    const dialog = await screen.findByRole('dialog');
    const horas = within(dialog).getByLabelText(/horas/i);
    fireEvent.change(horas, { target: { value: '6.5' } });
    await user.type(within(dialog).getByLabelText(/nombre/i), 'Víspera');
    await user.click(within(dialog).getByRole('button', { name: /jornada especial/i }));

    expect(scheduleConfig.get()?.exceptions).toEqual([
      {
        start: '2025-04-30',
        end: '2025-04-30',
        dailyHours: 6.5,
        tipo: 'especial',
        descripcion: 'Víspera',
      },
    ]);
    expect(cell('2025-04-30').getAttribute('aria-label')).toContain('6:30 h');
  });

  it('navega entre casillas con las flechas del teclado', () => {
    scheduleConfig.set({ exceptions: [] });
    renderPage();

    cell('2025-04-16').focus();
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(cell('2025-04-17'));

    fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(cell('2025-04-24'));

    fireEvent.keyDown(document.activeElement!, { key: 'ArrowLeft' });
    expect(document.activeElement).toBe(cell('2025-04-23'));

    fireEvent.keyDown(document.activeElement!, { key: 'ArrowUp' });
    expect(document.activeElement).toBe(cell('2025-04-16'));
  });

  it('cambia de año y solo pinta las excepciones del año visible', async () => {
    const user = userEvent.setup();
    scheduleConfig.set({ exceptions: [asuncion] });
    renderPage();

    expect(cell('2025-08-15').getAttribute('aria-label')).toContain('Asunción de la Virgen');

    await user.click(screen.getByRole('button', { name: /año siguiente/i }));

    expect(screen.getByText('2026')).toBeInTheDocument();
    expect(cell('2026-08-15').getAttribute('aria-label')).not.toContain('Asunción de la Virgen');
    // 2026-08-15 es sábado: el horario semanal manda
    expect(cell('2026-08-15').getAttribute('aria-label')).toContain('0 h');

    await user.click(screen.getByRole('button', { name: /año anterior/i }));
    expect(cell('2025-08-15').getAttribute('aria-label')).toContain('Asunción de la Virgen');
  });

  it('un CSV con una línea inválida no guarda ninguna excepción e identifica la línea', async () => {
    const user = userEvent.setup();
    scheduleConfig.set({ exceptions: [] });
    renderPage();

    await user.click(screen.getByRole('button', { name: /pegar csv/i }));
    const dialog = await screen.findByRole('dialog', { name: /pegar csv/i });
    fireEvent.change(within(dialog).getByLabelText(/csv/i), {
      target: { value: '2025-01-01,2025-01-01,0,Año Nuevo\n2025-02-30,2025-02-30,0,Imposible' },
    });
    await user.click(within(dialog).getByRole('button', { name: /importar/i }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(/línea 2/i);
    expect(within(dialog).getByRole('alert')).toHaveTextContent(/2025-02-30/);
    expect(scheduleConfig.get()?.exceptions).toEqual([]);
  });

  it('importa el calendario de la empresa desde el CSV', async () => {
    const user = userEvent.setup();
    scheduleConfig.set({ exceptions: [] });
    renderPage();

    await user.click(screen.getByRole('button', { name: /pegar csv/i }));
    const dialog = await screen.findByRole('dialog', { name: /pegar csv/i });
    fireEvent.change(within(dialog).getByLabelText(/csv/i), {
      target: {
        value: [
          '2025-01-01,2025-01-01,0,Año Nuevo',
          '2025-06-30,2025-09-05,7,Jornada intensiva',
          '2025-08-15,2025-08-15,0,Asunción de la Virgen',
        ].join('\n'),
      },
    });
    await user.click(within(dialog).getByRole('button', { name: /importar/i }));

    expect(scheduleConfig.get()?.exceptions).toHaveLength(3);
    expect(cell('2025-01-01').getAttribute('aria-label')).toContain('0 h');
    expect(cell('2025-07-16').getAttribute('aria-label')).toContain('7 h');
  });

  it('da de alta la jornada intensiva como un rango de fechas', async () => {
    const user = userEvent.setup();
    scheduleConfig.set({ exceptions: [] });
    renderPage();

    await user.click(screen.getByRole('button', { name: /añadir rango/i }));
    const dialog = await screen.findByRole('dialog', { name: /rango/i });
    fireEvent.change(within(dialog).getByLabelText(/desde/i), { target: { value: '2025-06-30' } });
    fireEvent.change(within(dialog).getByLabelText(/hasta/i), { target: { value: '2025-09-05' } });
    fireEvent.change(within(dialog).getByLabelText(/horas/i), { target: { value: '7' } });
    fireEvent.change(within(dialog).getByLabelText(/nombre/i), {
      target: { value: 'Jornada intensiva' },
    });
    await user.click(within(dialog).getByRole('button', { name: /guardar tramo/i }));

    expect(scheduleConfig.get()?.exceptions).toEqual([intensiva]);
    expect(cell('2025-07-16').getAttribute('aria-label')).toContain('7 h');
    expect(cell('2025-09-08').getAttribute('aria-label')).toContain('8:15 h');
  });
});
