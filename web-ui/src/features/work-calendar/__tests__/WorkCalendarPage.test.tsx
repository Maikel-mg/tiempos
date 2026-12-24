import { render, screen, fireEvent, within, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { toast } from 'sonner';
import { WorkCalendarPage } from '../pages/WorkCalendarPage';
import { scheduleConfig, vacationConfig } from '@/config/stores';
import { getDailyTarget } from '@/features/time-tracker/lib/schedule';
import { timeTrackingService } from '@/features/time-tracker/services/timeTrackingService';
import { DEFAULT_BAGS } from '../lib/vacations';

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}));

// La persistencia no es lo que se prueba aquí: basta con ver qué se le pide.
vi.mock('@/features/time-tracker/services/timeTrackingService', () => ({
  timeTrackingService: {
    createEntry: vi.fn(async () => ({ id: 'entry-1' })),
    updateEntry: vi.fn(async () => ({ id: 'entry-1' })),
    getEntry: vi.fn(async () => ({ id: 'entry-1', synced: false })),
    deleteEntry: vi.fn(async () => undefined),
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
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <WorkCalendarPage />
      </MemoryRouter>
    </QueryClientProvider>,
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
    vacationConfig.reset();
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

  describe('resaltar un tipo de día', () => {
    beforeEach(() => {
      scheduleConfig.set({ exceptions: [intensiva, asuncion] });
    });

    const leyenda = (name: RegExp) => screen.getByRole('button', { name });

    it('la leyenda enciende los días de un tipo y apaga el resto', async () => {
      const user = userEvent.setup();
      renderPage();

      // Sin nada elegido, todas las casillas se ven igual.
      expect(cell('2025-08-15')).not.toHaveClass('opacity-25');

      await user.click(leyenda(/^Festivo$/));

      expect(leyenda(/^Festivo$/)).toHaveAttribute('aria-pressed', 'true');
      expect(cell('2025-08-15')).toHaveClass('ring-2');
      expect(cell('2025-08-15')).not.toHaveClass('opacity-25');
      // Un día laborable y uno de jornada intensiva se apagan.
      expect(cell('2025-03-10')).toHaveClass('opacity-25');
      expect(cell('2025-07-16')).toHaveClass('opacity-25');
    });

    it('volver a pulsar el mismo tipo quita el resaltado', async () => {
      const user = userEvent.setup();
      renderPage();

      await user.click(leyenda(/^Jornada intensiva$/));
      expect(cell('2025-07-16')).toHaveClass('ring-2');

      await user.click(leyenda(/^Jornada intensiva$/));

      expect(leyenda(/^Jornada intensiva$/)).toHaveAttribute('aria-pressed', 'false');
      expect(cell('2025-07-16')).not.toHaveClass('ring-2');
      expect(cell('2025-03-10')).not.toHaveClass('opacity-25');
    });

    it('cambiar de tipo resaltado cambia los días encendidos', async () => {
      const user = userEvent.setup();
      renderPage();

      await user.click(leyenda(/^Festivo$/));
      await user.click(leyenda(/^Jornada intensiva$/));

      expect(leyenda(/^Festivo$/)).toHaveAttribute('aria-pressed', 'false');
      expect(cell('2025-08-15')).toHaveClass('opacity-25');
      expect(cell('2025-07-16')).toHaveClass('ring-2');
    });
  });

  describe('vacaciones', () => {
    const TAREA = { proceso: 4242, nombre: 'IPKWEB. Vacaciones' };

    beforeEach(() => {
      scheduleConfig.set({ exceptions: [intensiva] });
      vacationConfig.set({ target: TAREA });
    });

    /** La bolsa de por defecto es la primera del año: los 17 días obligatorios. */
    const marcarVacaciones = async (date: string) => {
      const user = userEvent.setup();
      await user.click(cell(date));
      const dialog = await screen.findByRole('dialog');
      await user.click(within(dialog).getByRole('button', { name: /^vacaciones$/i }));
    };

    it('marca el día, lo deja a 0 h e imputa el tiempo a la tarea común', async () => {
      renderPage();
      expect(cell('2025-08-20').getAttribute('aria-label')).toContain('7 h');

      await marcarVacaciones('2025-08-20');

      // 17 días a 7 h: el Registro entra a las 09:00 y dura lo que dice la bolsa.
      expect(timeTrackingService.createEntry).toHaveBeenCalledWith({
        taskId: TAREA.proceso,
        taskName: TAREA.nombre,
        date: '2025-08-20',
        startTime: '09:00',
        endTime: '16:00',
        description: 'Vacaciones · Jornada intensiva (obligatorios)',
        recoverable: true,
      });

      expect(vacationConfig.get()?.years['2025'].days['2025-08-20']).toEqual({
        bagId: 'intensiva',
        entryId: 'entry-1',
      });

      // El día deja de repartir horas y la casilla lo dice.
      expect(getDailyTarget('2025-08-20')).toBe(0);
      expect(cell('2025-08-20').getAttribute('aria-label')).toContain('vacaciones');
      expect(cell('2025-08-20').textContent).toContain('20');
      expect(cell('2025-08-20').querySelector('[data-original-hours]')).toHaveTextContent('7');
      expect(cell('2025-08-20').querySelector('[data-original-mark]')).toBeNull();
    });

    it('cada bolsa se distingue con insignia, color y jornada original visible', () => {
      vacationConfig.set({
        target: TAREA,
        years: {
          '2025': {
            bags: DEFAULT_BAGS,
            days: {
              '2025-08-20': { bagId: 'intensiva' },
              '2025-08-21': { bagId: 'elegir' },
              '2025-08-22': { bagId: 'libre' },
            },
          },
        },
      });
      renderPage();

      const intensivaCell = cell('2025-08-20');
      const elegirCell = cell('2025-08-21');
      const libreCell = cell('2025-08-22');

      expect(intensivaCell.querySelector('[data-bag-badge]')).toHaveTextContent('O');
      expect(elegirCell.querySelector('[data-bag-badge]')).toHaveTextContent('A');
      expect(libreCell.querySelector('[data-bag-badge]')).toHaveTextContent('D');
      expect(intensivaCell.className).not.toBe(elegirCell.className);
      expect(elegirCell.className).not.toBe(libreCell.className);

      // 2025-08-20 está en jornada intensiva (7 h): un solo badge con la letra de
      // la bolsa y las horas originales del día tachadas.
      expect(intensivaCell.querySelector('[data-original-mark]')).toBeNull();
      expect(intensivaCell.querySelector('[data-original-hours]')).toHaveTextContent('7');
      expect(intensivaCell.querySelector('[data-original-hours]')).toHaveClass('line-through');
      expect(intensivaCell.querySelector('[data-original-hours]')?.parentElement).toBe(
        intensivaCell.querySelector('[data-bag-badge]')?.parentElement,
      );

      const aria = intensivaCell.getAttribute('aria-label') ?? '';
      expect(aria).toMatch(/vacaciones/i);
      expect(aria).toMatch(/Jornada intensiva \(obligatorios\)/i);
      expect(aria).toMatch(/jornada intensiva/i);
      expect(aria).toMatch(/7 h/i);
      expect(aria).toMatch(/0 h/i);
      expect(intensivaCell.getAttribute('title')).toContain('Jornada intensiva (obligatorios)');
    });

    it('una bolsa desconocida usa el estilo genérico de vacaciones', () => {
      const otra = { id: 'otra', nombre: 'Otra bolsa', dias: 1, horasPorDia: 8 };
      vacationConfig.set({
        target: TAREA,
        years: {
          '2025': {
            bags: [...DEFAULT_BAGS, otra],
            days: { '2025-08-20': { bagId: 'otra' } },
          },
        },
      });
      renderPage();

      const otraCell = cell('2025-08-20');
      expect(otraCell.querySelector('[data-bag-badge]')).toBeNull();
      expect(otraCell).toHaveClass('bg-emerald-500/30');
    });

    it('un festivo de origen conserva la marca F pero no horas originales', () => {
      scheduleConfig.set({ exceptions: [intensiva, asuncion] });
      vacationConfig.set({
        target: TAREA,
        years: {
          '2025': {
            bags: DEFAULT_BAGS,
            days: { '2025-08-15': { bagId: 'elegir' } },
          },
        },
      });
      renderPage();

      const festivoCell = cell('2025-08-15');
      expect(festivoCell.querySelector('[data-original-mark]')).toBeNull();
      expect(festivoCell.querySelector('[data-original-hours]')).toBeNull();
      expect(festivoCell.querySelector('[data-bag-badge]')).toHaveTextContent('A');
    });

    it('un día laborable normal muestra sus horas originales junto a la bolsa', () => {
      vacationConfig.set({
        target: TAREA,
        years: {
          '2025': {
            bags: DEFAULT_BAGS,
            days: { '2025-03-10': { bagId: 'libre' } },
          },
        },
      });
      renderPage();

      const lunes = cell('2025-03-10');
      expect(lunes.querySelector('[data-original-mark]')).toBeNull();
      expect(lunes.querySelector('[data-original-hours]')).toHaveTextContent('8:15');
      expect(lunes.querySelector('[data-bag-badge]')).toHaveTextContent('D');
      expect(lunes.querySelector('[data-original-hours]')?.parentElement).toBe(
        lunes.querySelector('[data-bag-badge]')?.parentElement,
      );
      expect(lunes.getAttribute('aria-label')).toMatch(/vacaciones.*laborable.*8:15 h.*0 h/i);
    });

    it('un fin de semana de vacaciones no añade marca ni horas originales', () => {
      vacationConfig.set({
        target: TAREA,
        years: {
          '2025': {
            bags: DEFAULT_BAGS,
            days: { '2025-08-23': { bagId: 'intensiva' } },
          },
        },
      });
      renderPage();

      const sabado = cell('2025-08-23');
      expect(sabado.querySelector('[data-original-mark]')).toBeNull();
      expect(sabado.querySelector('[data-original-hours]')).toBeNull();
      expect(sabado.querySelector('[data-bag-badge]')).toHaveTextContent('O');
    });

    it('la leyenda conserva una sola entrada de Vacaciones y resalta todas las bolsas', async () => {
      const user = userEvent.setup();
      vacationConfig.set({
        target: TAREA,
        years: {
          '2025': {
            bags: DEFAULT_BAGS,
            days: {
              '2025-08-20': { bagId: 'intensiva' },
              '2025-08-21': { bagId: 'elegir' },
            },
          },
        },
      });
      renderPage();

      expect(screen.getAllByRole('button', { name: /^Vacaciones$/ })).toHaveLength(1);
      await user.click(screen.getByRole('button', { name: /^Vacaciones$/ }));

      expect(cell('2025-08-20')).toHaveClass('ring-2');
      expect(cell('2025-08-21')).toHaveClass('ring-2');
      expect(cell('2025-03-10')).toHaveClass('opacity-25');
    });

    it('los totales del calendario no cambian y las vacaciones van en su propia fila', async () => {
      renderPage();
      // Agosto de 2025 tiene 21 laborables: el 15 es festivo.
      expect(screen.getByTitle(/^Agosto 2025: 21 días laborables/)).toBeInTheDocument();
      expect(screen.getByText(/^Año 2025:/)).toHaveTextContent(/261 días laborables/);

      await marcarVacaciones('2025-08-20');

      // El calendario sigue igual; las vacaciones se descuentan en la fila de abajo.
      expect(screen.getByTitle(/^Agosto 2025: 21 días laborables/)).toBeInTheDocument();
      expect(screen.getByText(/^Año 2025:/)).toHaveTextContent(/261 días laborables/);
      expect(screen.getByTitle(/^Agosto 2025: 1 día de vacaciones/)).toHaveTextContent(/1 d/);
      expect(screen.getByTitle(/^Agosto 2025: 1 día de vacaciones/)).toHaveTextContent(/7 h/);
      expect(screen.getByText(/^Año 2025:/)).toHaveTextContent(/Vacaciones: 1 d · 7 h/);
    });

    it('quitar el día borra el Registro y devuelve el día a su jornada', async () => {
      vacationConfig.set({
        years: { '2025': { bags: [{ id: 'intensiva', nombre: 'Jornada intensiva', dias: 17, horasPorDia: 7 }], days: { '2025-08-20': { bagId: 'intensiva', entryId: 'entry-1' } } } },
      });
      renderPage();

      const user = userEvent.setup();
      await user.click(cell('2025-08-20'));
      const dialog = await screen.findByRole('dialog');
      await user.click(within(dialog).getByRole('button', { name: /quitar vacaciones/i }));

      expect(timeTrackingService.deleteEntry).toHaveBeenCalledWith('entry-1');
      expect(vacationConfig.get()?.years['2025'].days).toEqual({});
      expect(cell('2025-08-20').getAttribute('aria-label')).toContain('7 h');
    });

    it('si el Registro ya está sincronizado no lo borra ni quita el día', async () => {
      vi.mocked(timeTrackingService.getEntry).mockResolvedValueOnce({ id: 'entry-1', synced: true } as never);
      vacationConfig.set({
        years: { '2025': { bags: [{ id: 'intensiva', nombre: 'Jornada intensiva', dias: 17, horasPorDia: 7 }], days: { '2025-08-20': { bagId: 'intensiva', entryId: 'entry-1' } } } },
      });
      renderPage();

      const user = userEvent.setup();
      await user.click(cell('2025-08-20'));
      const dialog = await screen.findByRole('dialog');
      await user.click(within(dialog).getByRole('button', { name: /quitar vacaciones/i }));

      expect(timeTrackingService.deleteEntry).not.toHaveBeenCalled();
      expect(vacationConfig.get()?.years['2025'].days['2025-08-20']).toBeDefined();
      expect(toast.error).toHaveBeenCalled();
    });

    it('sin tarea donde imputar no se puede marcar el día', async () => {
      vacationConfig.set({ target: null });
      renderPage();

      const user = userEvent.setup();
      await user.click(cell('2025-08-20'));
      const dialog = await screen.findByRole('dialog');

      expect(within(dialog).getByText(/configura en configuración la tarea/i)).toBeInTheDocument();
      expect(within(dialog).queryByRole('button', { name: /^vacaciones$/i })).not.toBeInTheDocument();
      // El resto del menú sigue igual: festivo y jornada especial no dependen de la tarea.
      expect(within(dialog).getByRole('button', { name: /marcar festivo/i })).toBeInTheDocument();
    });

    it('las bolsas ya no se editan aquí: se configuran en Configuración', () => {
      renderPage();

      expect(screen.queryByRole('spinbutton', { name: /días de/i })).not.toBeInTheDocument();
      expect(screen.getByRole('link', { name: /configuración/i })).toHaveAttribute(
        'href',
        '/settings?section=vacaciones',
      );
    });
  });

  describe('atajos de teclado', () => {
    const TAREA = { proceso: 4242, nombre: 'IPKWEB. Vacaciones' };

    beforeEach(() => {
      scheduleConfig.set({ exceptions: [intensiva] });
      vacationConfig.set({ target: TAREA });
    });

    it('al entrar el foco cae en la casilla de hoy', () => {
      renderPage();

      expect(document.activeElement).toBe(cell('2025-06-11'));
    });

    it('V marca el día enfocado como vacaciones', async () => {
      renderPage();

      cell('2025-08-20').focus();
      fireEvent.keyDown(document.activeElement!, { key: 'v' });

      await vi.waitFor(() =>
        expect(vacationConfig.get()?.years['2025'].days['2025-08-20']).toBeDefined(),
      );
    });

    it('F marca el día enfocado como festivo', () => {
      renderPage();

      cell('2025-08-20').focus();
      fireEvent.keyDown(document.activeElement!, { key: 'f' });

      expect(scheduleConfig.get()?.exceptions).toContainEqual({
        start: '2025-08-20',
        end: '2025-08-20',
        dailyHours: 0,
        tipo: 'festivo',
        descripcion: undefined,
      });
    });

    it('Supr borra la excepción del día enfocado', () => {
      renderPage();

      cell('2025-07-16').focus();
      fireEvent.keyDown(document.activeElement!, { key: 'Delete' });

      expect(scheduleConfig.get()?.exceptions).toEqual([]);
    });

    it('? abre la chuleta de atajos', () => {
      renderPage();

      fireEvent.keyDown(window, { key: '?' });

      expect(screen.getByRole('dialog', { name: /atajos del calendario laboral/i })).toBeInTheDocument();
    });

    it('dentro del diálogo V marca las vacaciones de la bolsa por defecto', async () => {
      renderPage();

      fireEvent.click(cell('2025-08-20'));
      const dialog = await screen.findByRole('dialog');
      fireEvent.keyDown(dialog, { key: 'v' });

      await vi.waitFor(() =>
        expect(vacationConfig.get()?.years['2025'].days['2025-08-20']).toBeDefined(),
      );
    });
  });
});
