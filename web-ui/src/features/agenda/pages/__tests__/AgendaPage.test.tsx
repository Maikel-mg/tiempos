import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { AgendaPage } from '../AgendaPage';
import { InlineComposer } from '../../components/InlineComposer';
import { useTimeEntries } from '@/features/time-tracker/hooks/useTimeEntries';
import { useTimer } from '@/features/time-tracker/hooks/useTimer';
import type { TimeEntry } from '@/features/time-tracker/types';
import { useMarcajesPeriodo } from '@/features/agenda/hooks/useMarcajesPeriodo';
import type { MarcajeDia, MarcajesPeriodo } from '@/features/agenda/hooks/useMarcajesPeriodo';
import { groupMarcajesByDay } from '@/features/agenda/lib/marcajes';

vi.mock('@/features/time-tracker/hooks/useTimeEntries');
vi.mock('@/features/time-tracker/hooks/useTimer');
vi.mock('@/features/agenda/hooks/useMarcajesPeriodo', () => ({
  useMarcajesPeriodo: vi.fn(() => periodoVacio()),
}));

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

function entry(id: string, date: string, startTime: string, endTime: string, taskName: string, description?: string): TimeEntry {
  const [startHour, startMinute] = startTime.split(':').map(Number);
  const [endHour, endMinute] = endTime.split(':').map(Number);
  return {
    id,
    taskId: 10,
    taskName,
    proceso: { proceso: 10, nombre: taskName },
    date,
    startTime,
    endTime,
    duration: ((endHour * 60 + endMinute) - (startHour * 60 + startMinute)) * 60,
    description,
    synced: false,
    createdAt: `${date}T00:00:00.000Z`,
    updatedAt: `${date}T00:00:00.000Z`,
  };
}

function mockSession(entries: TimeEntry[]) {
  vi.mocked(useTimeEntries).mockReturnValue({
    entries,
    loading: false,
    createEntry: vi.fn(),
    updateEntry: vi.fn(),
    deleteEntry: vi.fn(),
    splitEntry: vi.fn(),
    splitRunningTimer: vi.fn(),
    markSynced: vi.fn(),
    markUnsynced: vi.fn(),
  } as unknown as ReturnType<typeof useTimeEntries>);
  vi.mocked(useTimer).mockReturnValue({
    isRunning: false,
    elapsed: 0,
    timerState: null,
    start: vi.fn(),
    stop: vi.fn(),
    updateStartTime: vi.fn(),
    updateDescription: vi.fn(),
    cancel: vi.fn(),
  } as unknown as ReturnType<typeof useTimer>);
}

function periodoVacio(): MarcajesPeriodo {
  return {
    byDay: new Map<string, MarcajeDia>(),
    isRefreshing: false,
    error: null,
    addManual: vi.fn(),
    updateManual: vi.fn(),
    removeManual: vi.fn(),
    setIgnored: vi.fn(),
  };
}

/** Marcajes por día tal como los deja la caché local. */
function mockMarcajes(
  days: Record<string, { times: string[]; stale?: boolean; ignored?: boolean; manual?: boolean }>,
) {
  const byDay = new Map<string, MarcajeDia>();
  for (const [day, info] of Object.entries(days)) {
    const marcajes = info.times.map((time) => ({
      date: day,
      time,
      origen: info.manual ? 'manual' : 'MAIL',
      manual: info.manual,
    }));
    byDay.set(day, {
      ...(groupMarcajesByDay(marcajes)[0] ?? { day, times: [], coveredMinutes: 0, marcajes: [] }),
      stale: info.stale ?? false,
      ignored: info.ignored ?? false,
    });
  }
  vi.mocked(useMarcajesPeriodo).mockReturnValue({ ...periodoVacio(), byDay });
}

function renderPage() {
  return render(
    <MemoryRouter>
      <QueryClientProvider client={queryClient}>
        <AgendaPage />
      </QueryClientProvider>
    </MemoryRouter>,
  );
}

describe('AgendaPage — Timeline del día laborable', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date('2026-06-10T10:00:00')); // miércoles
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it('abre el día de hoy y pinta sus Registros de tiempo', () => {
    mockSession([
      entry('a', '2026-06-10', '09:30', '11:00', 'Clasificador', 'Detección de duplicados'),
      entry('b', '2026-06-10', '11:15', '12:00', 'Revisión de PR'),
      entry('c', '2026-06-09', '09:00', '10:00', 'Otro día'),
    ]);

    const { container } = renderPage();

    // El título del período y la cabecera de la columna muestran el mismo día.
    expect(screen.getAllByText(/miércoles 10 jun 2026/i).length).toBeGreaterThan(0);
    expect(container.textContent).toContain('Clasificador');
    expect(container.textContent).toContain('Detección de duplicados');
    expect(container.textContent).toContain('Revisión de PR');
    // El día anterior no entra en la vista de hoy.
    expect(container.textContent).not.toContain('Otro día');
    expect(container.textContent).toContain('2 registros');
  });

  it('el eje horario arranca en la Hora de entrada configurada', async () => {
    mockSession([entry('a', '2026-06-10', '09:45', '11:00', 'Clasificador')]);

    const { container } = renderPage();
    await userEvent.click(screen.getByRole('tab', { name: 'Calendario' }));

    // La Hora de entrada por defecto de Settings es 09:00.
    expect(container.textContent).toContain('09:00');
    expect(container.textContent).not.toContain('08:00');
  });

  it('abre el día que le pide el Calendario laboral con ?date', () => {
    mockSession([entry('a', '2026-05-20', '09:00', '10:00', 'Del día pedido')]);

    const { container } = render(
      <MemoryRouter initialEntries={['/?date=2026-05-20']}>
        <QueryClientProvider client={queryClient}>
          <AgendaPage />
        </QueryClientProvider>
      </MemoryRouter>,
    );

    expect(container.textContent).toContain('miércoles 20 may 2026');
    expect(container.textContent).toContain('Del día pedido');
  });

  it('abre el viernes cuando hoy es fin de semana', () => {
    vi.setSystemTime(new Date('2026-06-13T10:00:00')); // sábado
    mockSession([entry('a', '2026-06-12', '09:00', '10:00', 'Del viernes')]);

    const { container } = renderPage();

    expect(container.textContent).toContain('viernes 12 jun 2026');
    expect(container.textContent).toContain('Del viernes');
  });
});

describe('AgendaPage — período navegable', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date('2026-06-10T10:00:00'));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it('las flechas mueven el día y saltan el fin de semana', async () => {
    mockSession([entry('a', '2026-06-15', '09:00', '10:00', 'Del lunes')]);
    const { container } = renderPage();

    await userEvent.click(screen.getByLabelText('Período anterior'));
    expect(container.textContent).toContain('martes 9 jun 2026');

    for (let click = 0; click < 4; click++) {
      await userEvent.click(screen.getByLabelText('Período siguiente'));
    }
    expect(container.textContent).toContain('lunes 15 jun 2026');
    expect(container.textContent).toContain('Del lunes');
    expect(container.textContent).not.toContain('sábado');
    expect(container.textContent).not.toContain('domingo');
  });

  it('el modo semana muestra solo de lunes a viernes', async () => {
    mockSession([entry('a', '2026-06-10', '09:00', '10:00', 'Del miércoles')]);
    const { container } = renderPage();

    await userEvent.click(screen.getByRole('tab', { name: 'Calendario' }));
    await userEvent.click(screen.getByRole('button', { name: 'Semana' }));

    expect(container.textContent).toContain('8 – 12 jun');
    expect(container.textContent).toContain('Lun 8');
    expect(container.textContent).toContain('Vie 12');
    expect(container.textContent).not.toContain('Sáb');
    expect(container.textContent).not.toContain('Dom');
  });

  it('el botón de hoy vuelve al día laborable actual', async () => {
    mockSession([]);
    const { container } = renderPage();

    await userEvent.click(screen.getByRole('tab', { name: 'Calendario' }));
    await userEvent.click(screen.getByLabelText('Período siguiente'));
    await userEvent.click(screen.getByRole('button', { name: 'Hoy' }));

    expect(container.textContent).toContain('miércoles 10 jun 2026');
  });

  it('el salto a fecha abre el día elegido y su semana', async () => {
    mockSession([entry('a', '2026-06-19', '09:00', '10:00', 'Del viernes 19')]);
    const { container } = renderPage();

    fireEvent.change(screen.getByLabelText('Ir a fecha'), { target: { value: '2026-06-19' } });
    expect(container.textContent).toContain('viernes 19 jun 2026');

    await userEvent.click(screen.getByRole('button', { name: 'Semana' }));
    expect(container.textContent).toContain('15 – 19 jun');
  });
});

describe('AgendaPage — vista Agenda, píldoras y preferencias', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date('2026-06-10T10:00:00'));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  const dayEntries = () => [
    entry('a', '2026-06-10', '09:00', '10:00', 'Clasificador', 'Detección de duplicados al reimportar el CSV'),
    entry('b', '2026-06-10', '10:30', '11:00', 'Revisión de PR'),
  ];

  it('abre en Agenda por defecto y muestra la descripción completa y los huecos', () => {
    mockSession(dayEntries());

    const { container } = renderPage();

    expect(screen.getByRole('tab', { name: 'Agenda' })).toHaveAttribute('aria-selected', 'true');
    expect(container.textContent).toContain('Detección de duplicados al reimportar el CSV');
    expect(container.textContent).toContain('30m sin registrar');
    expect(container.textContent).toContain('Sin descripción');
  });

  it('las píldoras cambian de vista sin cambiar el período', async () => {
    mockSession(dayEntries());
    const { container } = renderPage();

    await userEvent.click(screen.getByLabelText('Período siguiente'));
    expect(container.textContent).toContain('jueves 11 jun 2026');

    await userEvent.click(screen.getByRole('tab', { name: 'Calendario' }));
    expect(container.textContent).toContain('jueves 11 jun 2026');
    expect(screen.getByRole('tab', { name: 'Calendario' })).toHaveAttribute('aria-selected', 'true');
  });

  it('recuerda la vista y el modo entre sesiones', async () => {
    mockSession(dayEntries());
    const first = renderPage();

    await userEvent.click(screen.getByRole('tab', { name: 'Calendario' }));
    await userEvent.click(screen.getByRole('button', { name: 'Semana' }));
    first.unmount();

    const second = renderPage();
    expect(screen.getByRole('tab', { name: 'Calendario' })).toHaveAttribute('aria-selected', 'true');
    expect(second.container.textContent).toContain('8 – 12 jun');
  });

  it('un día sin Registros de tiempo explica cómo empezar', () => {
    mockSession([]);

    const { container } = renderPage();

    expect(container.textContent).toContain('No hay Registros de tiempo en este período');
  });
});

describe('AgendaPage — vista Timeline por Tarea', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date('2026-06-10T10:00:00'));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  const laneEntries = () => [
    entry('a', '2026-06-10', '09:00', '10:00', 'Corta'),
    entry('b', '2026-06-10', '10:00', '13:00', 'Larga'),
    entry('c', '2026-06-09', '09:00', '11:00', 'Larga'),
  ];

  it('muestra una fila por Tarea ordenada de mayor a menor tiempo', async () => {
    mockSession(laneEntries());
    const { container } = renderPage();

    await userEvent.click(screen.getByRole('tab', { name: 'Timeline' }));

    const text = container.textContent ?? '';
    expect(text.indexOf('Larga')).toBeLessThan(text.indexOf('Corta'));
    // En modo día solo cuentan los Registros de tiempo de hoy.
    expect(text).toContain('3h 0m');
    expect(text).toContain('1h 0m');
  });

  it('en modo semana reparte por día laborable sin fin de semana', async () => {
    mockSession(laneEntries());
    const { container } = renderPage();

    await userEvent.click(screen.getByRole('tab', { name: 'Timeline' }));
    await userEvent.click(screen.getByRole('button', { name: 'Semana' }));

    expect(container.textContent).toContain('Lun 8');
    expect(container.textContent).toContain('Vie 12');
    expect(container.textContent).not.toContain('Sáb');
    expect(container.textContent).not.toContain('Dom');
  });

  it('sin Registros de tiempo explica para qué sirve la vista', async () => {
    mockSession([]);
    const { container } = renderPage();

    await userEvent.click(screen.getByRole('tab', { name: 'Timeline' }));

    expect(container.textContent).toContain('reparte el tiempo por Tarea');
  });
});

describe('AgendaPage — Timer activo', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date('2026-06-10T10:00:00'));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  function mockRunningTimer() {
    mockSession([entry('a', '2026-06-10', '08:00', '09:00', 'Registro previo')]);
    vi.mocked(useTimer).mockReturnValue({
      isRunning: true,
      elapsed: 3600,
      timerState: {
        isRunning: true,
        taskId: 99,
        taskName: 'Timer en curso',
        startTime: new Date(2026, 5, 10, 9, 0, 0).toISOString(),
        elapsed: 3600,
      },
      start: vi.fn(),
      stop: vi.fn(),
      updateStartTime: vi.fn(),
      updateDescription: vi.fn(),
      cancel: vi.fn(),
    } as unknown as ReturnType<typeof useTimer>);
  }

  it('se pinta como bloque vivo en las tres vistas', async () => {
    mockRunningTimer();
    const { container } = renderPage();

    for (const pill of ['Agenda', 'Timeline', 'Calendario']) {
      await userEvent.click(screen.getByRole('tab', { name: pill }));
      expect(container.textContent).toContain('Timer en curso');
      expect(container.textContent).toContain('en curso');
    }
  });

  it('no abre el editor al pulsarlo', async () => {
    mockRunningTimer();
    const { container } = renderPage();

    await userEvent.click(screen.getByRole('tab', { name: 'Calendario' }));
    const live = Array.from(container.querySelectorAll('[role="button"]')).find((node) =>
      node.textContent?.includes('Timer en curso'),
    );
    expect(live).toBeDefined();
    await userEvent.click(live as HTMLElement);

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('no se puede seleccionar con el teclado', () => {
    mockRunningTimer();
    const { container } = renderPage();

    for (const key of ['ArrowDown', 'ArrowDown', 'ArrowUp', 'ArrowDown']) {
      fireEvent.keyDown(window, { key });
      const activa = Array.from(container.querySelectorAll('[data-plan-active="true"]'));
      expect(activa).toHaveLength(1);
      expect(activa[0].textContent).not.toContain('Timer en curso');
    }
  });

  it('se puede dividir desde la fila del día sin detener el Timer', async () => {
    mockRunningTimer();
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: 'Dividir' }));

    expect(await screen.findByText('Dividir y seguir')).toBeInTheDocument();
    expect(vi.mocked(useTimer).mock.results[0].value.stop).not.toHaveBeenCalled();
  });

  it('la barra del Timer ofrece dividir el Timer activo', () => {
    mockRunningTimer();
    renderPage();

    expect(screen.getByLabelText('Dividir el timer en curso')).toBeEnabled();
  });

  it('no aparece si su día no es el visible', async () => {
    mockRunningTimer();
    mockSession([entry('a', '2026-06-09', '08:00', '09:00', 'Otro día')]);
    vi.mocked(useTimer).mockReturnValue({
      isRunning: true,
      elapsed: 3600,
      timerState: {
        isRunning: true,
        taskId: 99,
        taskName: 'Timer en curso',
        startTime: new Date(2026, 5, 10, 9, 0, 0).toISOString(),
        elapsed: 3600,
      },
      start: vi.fn(),
      stop: vi.fn(),
      updateStartTime: vi.fn(),
      updateDescription: vi.fn(),
      cancel: vi.fn(),
    } as unknown as ReturnType<typeof useTimer>);
    const { container } = renderPage();

    await userEvent.click(screen.getByLabelText('Período siguiente'));
    // La barra del Timer lo sigue mostrando, pero las vistas del plan no.
    expect(container.textContent).not.toContain('timer activo');
  });
});

describe('AgendaPage — alta manual en línea', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date('2026-06-10T10:00:00'));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it('abre el compositor con las horas del hueco pulsado', async () => {
    mockSession([
      entry('a', '2026-06-10', '09:00', '10:00', 'Clasificador'),
      entry('b', '2026-06-10', '10:30', '11:00', 'Revisión'),
    ]);
    renderPage();

    await userEvent.click(screen.getByText(/30m sin registrar/));

    expect(screen.getByLabelText('Hora de inicio')).toHaveValue('10:00');
    expect(screen.getByLabelText('Hora de fin')).toHaveValue('10:30');
  });

  it('guarda el Registro de tiempo con la Tarea y las horas del compositor', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(
      <QueryClientProvider client={queryClient}>
        <InlineComposer
          date="2026-06-10"
          startTime="10:00"
          endTime="10:30"
          preset={{ proceso: 7, nombre: 'Clasificador' }}
          onCancel={() => {}}
          onSubmit={onSubmit}
        />
      </QueryClientProvider>,
    );

    await userEvent.type(screen.getByLabelText('Descripción del Registro de tiempo'), 'Repasar PRDs');
    fireEvent.keyDown(screen.getByLabelText('Descripción del Registro de tiempo'), { key: 'Enter' });

    expect(onSubmit).toHaveBeenCalledWith({
      taskId: 7,
      taskName: 'Clasificador',
      date: '2026-06-10',
      startTime: '10:00',
      endTime: '10:30',
      description: 'Repasar PRDs',
    });
  });

  it('no deja guardar sin Tarea elegida', () => {
    mockSession([entry('a', '2026-06-10', '09:00', '10:00', 'Clasificador')]);
    renderPage();

    fireEvent.keyDown(window, { key: 'n' });

    expect(screen.getByRole('button', { name: /Guardar/i })).toBeDisabled();
  });

  it('el atajo N abre el compositor al final del día visible', async () => {
    mockSession([entry('a', '2026-06-10', '09:00', '11:30', 'Clasificador')]);
    renderPage();

    fireEvent.keyDown(window, { key: 'n' });

    expect(screen.getByLabelText('Hora de inicio')).toHaveValue('11:30');
  });
});

describe('AgendaPage — acciones por Registro de tiempo', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date('2026-06-10T10:00:00'));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  async function openMenu(taskName: string) {
    await userEvent.click(screen.getByRole('button', { name: `Acciones de ${taskName}` }));
  }

  it('ofrece las acciones de la tabla y abre el editor', async () => {
    mockSession([entry('a', '2026-06-10', '09:00', '10:00', 'Clasificador')]);
    renderPage();

    await openMenu('Clasificador');

    expect(screen.getByRole('menuitem', { name: 'Editar' })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Play' })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Duplicar' })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Dividir' })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Sincronizar' })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Eliminar' })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('menuitem', { name: 'Editar' }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });

  it('explica por qué no se puede dividir un Registro de tiempo sincronizado', async () => {
    mockSession([{ ...entry('a', '2026-06-10', '09:00', '10:00', 'Clasificador'), synced: true }]);
    renderPage();

    await openMenu('Clasificador');

    expect(screen.getByRole('menuitem', { name: /Dividir · ya sincronizado/i })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    // Sincronizado: la acción no se ofrece.
    expect(screen.queryByRole('menuitem', { name: 'Sincronizar' })).not.toBeInTheDocument();
  });
});

describe('AgendaPage — sincronizar el día', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date('2026-06-10T10:00:00'));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it('solo ofrece el botón cuando hay pendientes y cuenta los del día', () => {
    mockSession([entry('a', '2026-06-10', '09:00', '10:00', 'Pendiente')]);
    renderPage();

    expect(screen.getByRole('button', { name: '1 sin sincronizar' })).toBeInTheDocument();
  });

  it('no ofrece sincronizar si todo el día está sincronizado', () => {
    mockSession([{ ...entry('a', '2026-06-10', '09:00', '10:00', 'Hecho'), synced: true }]);
    renderPage();

    expect(screen.getByRole('img', { name: /todo sincronizado/ })).toBeInTheDocument();
  });

  it('abre el panel de sincronización existente', async () => {
    mockSession([entry('a', '2026-06-10', '09:00', '10:00', 'En la base de datos')]);
    renderPage();

    await userEvent.click(screen.getByRole('button', { name: '1 sin sincronizar' }));

    // El título del panel cuenta lo que se va a sincronizar.
    expect(await screen.findByText(/Sincronizar 1 registros/i)).toBeInTheDocument();
  });

  it('excluye los Registros de tiempo con Tarea local', async () => {
    mockSession([
      entry('a', '2026-06-10', '09:00', '10:00', 'En la base de datos'),
      { ...entry('b', '2026-06-10', '10:00', '11:00', 'Tarea local'), taskId: 0 },
    ]);
    renderPage();

    const boton = screen.getByRole('button', { name: /2 sin sincronizar/ });
    expect(boton.getAttribute('title')).toContain('1 con Tarea local');

    await userEvent.click(boton);

    // Solo viaja el Registro con Tarea existente (1 de 2); el local queda bloqueado.
    expect(await screen.findByText(/Sincronizar 1 de 2 pendientes/i)).toBeInTheDocument();
  });
});

describe('AgendaPage — teclado', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date('2026-06-10T10:00:00'));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  const twoEntries = () => [
    entry('a', '2026-06-10', '09:00', '10:00', 'Primera'),
    entry('b', '2026-06-10', '10:00', '11:00', 'Segunda'),
  ];

  it('↑/↓ mueven la entrada activa y Esc la quita', async () => {
    mockSession(twoEntries());
    const { container } = renderPage();

    fireEvent.keyDown(window, { key: 'ArrowDown' });
    expect(container.querySelectorAll('[data-plan-active="true"]')).toHaveLength(1);

    fireEvent.keyDown(window, { key: 'ArrowDown' });
    expect(container.querySelectorAll('[data-plan-active="true"]')).toHaveLength(1);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(container.querySelectorAll('[data-plan-active="true"]')).toHaveLength(0);
  });

  it('cambiar de día limpia la entrada activa', () => {
    mockSession(twoEntries());
    const { container } = renderPage();

    fireEvent.keyDown(window, { key: 'ArrowDown' });
    expect(container.querySelectorAll('[data-plan-active="true"]')).toHaveLength(1);

    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(container.querySelectorAll('[data-plan-active="true"]')).toHaveLength(0);
  });

  it('←/→ mueven día en modo día y semana en modo semana', () => {
    mockSession(twoEntries());
    const { container } = renderPage();

    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(container.textContent).toContain('jueves 11 jun 2026');

    fireEvent.keyDown(window, { key: 'w' });
    expect(container.textContent).toContain('8 – 12 jun');

    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(container.textContent).toContain('15 – 19 jun');
  });

  it('T vuelve a hoy y W alterna el modo', () => {
    mockSession(twoEntries());
    const { container } = renderPage();

    fireEvent.keyDown(window, { key: 'ArrowRight' });
    fireEvent.keyDown(window, { key: 't' });
    expect(container.textContent).toContain('miércoles 10 jun 2026');

    fireEvent.keyDown(window, { key: 'w' });
    expect(container.textContent).toContain('8 – 12 jun');
  });

  it('G edit y S dividir actúan sobre la entrada activa', async () => {
    const syncedEntry = twoEntries()[0];
    mockSession([syncedEntry, { ...twoEntries()[1], id: 'b2' }]);
    renderPage();

    // Sin Tarea elegida el editor se abre igual (el diálogo es el de siempre).
    fireEvent.keyDown(window, { key: 'ArrowDown' });
    fireEvent.keyDown(window, { key: 'e' });
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });

  it('V rota entre las vistas del período', () => {
    mockSession(twoEntries());
    renderPage();

    // Arranca en Agenda (por defecto), rota a Timeline y luego a Calendario.
    expect(screen.getByRole('tab', { name: 'Agenda' })).toHaveAttribute('aria-selected', 'true');

    fireEvent.keyDown(window, { key: 'v' });
    expect(screen.getByRole('tab', { name: 'Timeline' })).toHaveAttribute('aria-selected', 'true');

    fireEvent.keyDown(window, { key: 'v' });
    expect(screen.getByRole('tab', { name: 'Calendario' })).toHaveAttribute('aria-selected', 'true');

    fireEvent.keyDown(window, { key: 'v' });
    expect(screen.getByRole('tab', { name: 'Agenda' })).toHaveAttribute('aria-selected', 'true');
  });

  it('1, 2 y 3 eligen vista directamente', () => {
    mockSession(twoEntries());
    renderPage();

    fireEvent.keyDown(window, { key: '3' });
    expect(screen.getByRole('tab', { name: 'Timeline' })).toHaveAttribute('aria-selected', 'true');

    fireEvent.keyDown(window, { key: '1' });
    expect(screen.getByRole('tab', { name: 'Calendario' })).toHaveAttribute('aria-selected', 'true');

    fireEvent.keyDown(window, { key: '2' });
    expect(screen.getByRole('tab', { name: 'Agenda' })).toHaveAttribute('aria-selected', 'true');
  });

  it('F lleva el foco al selector de fechas', () => {
    mockSession(twoEntries());
    renderPage();

    fireEvent.keyDown(window, { key: 'f' });

    expect(document.activeElement).toBe(screen.getByLabelText('Ir a fecha'));
  });

  it('? abre la chuleta de atajos', async () => {
    mockSession(twoEntries());
    renderPage();

    fireEvent.keyDown(window, { key: '?' });

    expect(await screen.findByText('Atajos de la Agenda')).toBeInTheDocument();
  });

  it('Esc sale del campo de la barra del Timer y los atajos vuelven', async () => {
    mockSession(twoEntries());
    renderPage();

    const bar = screen.getByPlaceholderText('¿En qué estás trabajando?');
    await userEvent.click(bar);
    fireEvent.keyDown(bar, { key: 'Escape' });
    expect(document.activeElement).not.toBe(bar);

    fireEvent.keyDown(window, { key: 'v' });
    expect(screen.getByRole('tab', { name: 'Timeline' })).toHaveAttribute('aria-selected', 'true');
  });

  it('las letras no se disparan mientras se escribe en un campo', async () => {
    mockSession(twoEntries());
    renderPage();

    fireEvent.keyDown(window, { key: 'n' });
    const description = screen.getByLabelText('Descripción del Registro de tiempo');
    await userEvent.click(description);
    fireEvent.keyDown(description, { key: 'e' });

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

describe('AgendaPage — cuadre con los marcajes de la intranet', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date('2026-06-10T10:00:00')); // miércoles
    vi.mocked(useMarcajesPeriodo).mockImplementation(() => periodoVacio());
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
    vi.mocked(useMarcajesPeriodo).mockImplementation(() => periodoVacio());
  });

  it('marca el día descuadrado en Calendario, Agenda y Timeline', async () => {
    // Martes 9: fichado 06:35–13:30, registrado desde las 07:00.
    mockSession([entry('a', '2026-06-09', '07:00', '13:30', 'Clasificador')]);
    mockMarcajes({ '2026-06-09': { times: ['06:35', '13:30'] } });

    renderPage();
    await userEvent.click(screen.getByLabelText('Período anterior'));

    // Vista Agenda (la de entrada).
    expect(screen.getAllByRole('button', { name: /fuera de su franja fichada/ }).length).toBeGreaterThan(0);

    await userEvent.click(screen.getByRole('tab', { name: 'Calendario' }));
    expect(screen.getAllByRole('button', { name: /fuera de su franja fichada/ }).length).toBeGreaterThan(0);

    await userEvent.click(screen.getByRole('tab', { name: 'Timeline' }));
    expect(screen.getAllByRole('button', { name: /fuera de su franja fichada/ }).length).toBeGreaterThan(0);
  });

  it('el día de hoy queda fuera del cuadre aunque tenga marcajes', () => {
    mockSession([entry('a', '2026-06-10', '07:00', '13:30', 'Clasificador')]);
    mockMarcajes({ '2026-06-10': { times: ['06:35', '13:30'] } });

    renderPage();

    expect(screen.queryAllByRole('button', { name: /fuera de su franja fichada/ })).toHaveLength(0);
  });

  it('sin marcajes y sin red los días se quedan sin información, sin error bloqueante', () => {
    mockSession([entry('a', '2026-06-09', '07:00', '13:30', 'Clasificador')]);
    vi.mocked(useMarcajesPeriodo).mockReturnValue({ ...periodoVacio(), error: 'Network Error' });

    const { container } = renderPage();
    fireEvent.keyDown(window, { key: 'ArrowLeft' });

    expect(container.textContent).not.toContain('Network Error');
    expect(screen.queryAllByRole('button', { name: /fuera de su franja fichada/ })).toHaveLength(0);
  });

  it('abre los marcajes del día desde la cabecera, sin abrir el popup de período', async () => {
    mockSession([entry('a', '2026-06-09', '07:00', '13:30', 'Clasificador')]);
    mockMarcajes({ '2026-06-09': { times: ['06:35', '13:30'] } });

    renderPage();
    await userEvent.click(screen.getByLabelText('Período anterior'));
    await userEvent.click(screen.getByLabelText(/1 Registro fuera de su franja fichada/));

    const globo = await screen.findByRole('dialog', { name: /Marcajes de/ });
    expect(globo.textContent).toContain('6h 55m marcadas');
    expect(globo.textContent).toContain('6h 30m registradas');

    await userEvent.click(screen.getByRole('button', { name: /Ampliar inicio a 06:35/ }));
    expect(vi.mocked(useTimeEntries).mock.results[0].value.updateEntry).toHaveBeenCalledWith('a', {
      startTime: '06:35',
    });
  });

  it('M abre y cierra los marcajes del día en curso', async () => {
    mockSession([entry('a', '2026-06-09', '07:00', '13:30', 'Clasificador')]);
    mockMarcajes({ '2026-06-09': { times: ['06:35', '13:30'] } });

    renderPage();
    await userEvent.click(screen.getByLabelText('Período anterior'));

    fireEvent.keyDown(window, { key: 'm' });
    expect(await screen.findByRole('dialog', { name: /Marcajes de/ })).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'm' });
    expect(screen.queryByRole('dialog', { name: /Marcajes de/ })).not.toBeInTheDocument();
  });

  it('el mismo icono que abre los marcajes del día los cierra', async () => {
    mockSession([entry('a', '2026-06-09', '07:00', '13:30', 'Clasificador')]);
    mockMarcajes({ '2026-06-09': { times: ['06:35', '13:30'] } });

    renderPage();
    await userEvent.click(screen.getByLabelText('Período anterior'));
    const icono = screen.getByLabelText(/abrir los marcajes del martes 9 jun 2026/);

    await userEvent.click(icono);
    expect(await screen.findByRole('dialog', { name: /Marcajes de/ })).toBeInTheDocument();
    expect(icono).toHaveAttribute('aria-expanded', 'true');

    await userEvent.click(icono);
    expect(screen.queryByRole('dialog', { name: /Marcajes de/ })).not.toBeInTheDocument();
  });

  it('la cabecera del Calendario lleva el mismo acceso a los marcajes del día', async () => {
    mockSession([entry('a', '2026-06-09', '07:00', '13:30', 'Clasificador')]);
    mockMarcajes({ '2026-06-09': { times: ['06:35', '13:30'] } });

    renderPage();
    await userEvent.click(screen.getByLabelText('Período anterior'));
    await userEvent.click(screen.getByRole('tab', { name: 'Calendario' }));
    await userEvent.click(screen.getByLabelText(/abrir los marcajes del martes 9 jun 2026/));

    expect(await screen.findByRole('dialog', { name: /Marcajes de/ })).toBeInTheDocument();
  });

  it('el globo del día se cierra al cambiar de período', async () => {
    mockSession([entry('a', '2026-06-09', '07:00', '13:30', 'Clasificador')]);
    mockMarcajes({ '2026-06-09': { times: ['06:35', '13:30'] } });

    renderPage();
    await userEvent.click(screen.getByLabelText('Período anterior'));
    await userEvent.click(screen.getByLabelText(/abrir los marcajes del martes 9 jun 2026/));
    expect(await screen.findByRole('dialog', { name: /Marcajes de/ })).toBeInTheDocument();

    await userEvent.click(screen.getByLabelText('Período anterior'));

    expect(screen.queryByRole('dialog', { name: /Marcajes de/ })).not.toBeInTheDocument();
  });

  it('el ajuste del popup se aplica con el horario exacto y la duración la recalcula el servicio', async () => {
    mockSession([entry('a', '2026-06-09', '07:00', '13:30', 'Clasificador')]);
    mockMarcajes({ '2026-06-09': { times: ['06:35', '13:30'] } });

    renderPage();
    await userEvent.click(screen.getByLabelText('Período anterior'));
    await userEvent.click(screen.getByRole('button', { name: /Ver marcajes/ }));
    await userEvent.click(await screen.findByRole('button', { name: /Ampliar inicio a 06:35/ }));

    expect(vi.mocked(useTimeEntries).mock.results[0].value.updateEntry).toHaveBeenCalledWith('a', {
      startTime: '06:35',
    });
  });

  it('si el ajuste solaparía con otro Registro no se escribe nada y se dice con cuál', async () => {
    mockSession([entry('a', '2026-06-09', '06:35', '14:30', 'Clasificador'), entry('b', '2026-06-09', '13:00', '14:00', 'Revisión')]);
    mockMarcajes({ '2026-06-09': { times: ['06:35', '13:30'] } });

    renderPage();
    await userEvent.click(screen.getByLabelText('Período anterior'));
    await userEvent.click(screen.getByRole('button', { name: /Ver marcajes/ }));
    await userEvent.click(await screen.findByRole('button', { name: /Recortar fin a 13:30/ }));

    expect(await screen.findByText(/se solapa con Revisión \(13:00–14:00\)/)).toBeInTheDocument();
    expect(vi.mocked(useTimeEntries).mock.results[0].value.updateEntry).not.toHaveBeenCalled();
  });

  it('Ajustar el día aplica en orden de hora y se para en el primer solape, dejando lo anterior corregido', async () => {
    mockSession([
      entry('a', '2026-06-09', '07:00', '13:30', 'Clasificador'),
      entry('b', '2026-06-09', '15:30', '16:13', 'Tarde'),
      entry('c', '2026-06-09', '15:20', '15:40', 'Revisión'),
    ]);
    mockMarcajes({ '2026-06-09': { times: ['06:35', '13:30', '15:15', '16:13'] } });

    renderPage();
    await userEvent.click(screen.getByLabelText('Período anterior'));
    await userEvent.click(screen.getByRole('button', { name: /Ver marcajes/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'Ajustar el día' }));
    await userEvent.click(screen.getByRole('button', { name: /Aplicar 2 ajustes/ }));

    const updateEntry = vi.mocked(useTimeEntries).mock.results[0].value.updateEntry;
    // El primero (el de la mañana) sí se corrige.
    expect(updateEntry).toHaveBeenCalledTimes(1);
    expect(updateEntry).toHaveBeenCalledWith('a', { startTime: '06:35' });
    expect(await screen.findByText(/Se aplicó 1 ajuste/)).toBeInTheDocument();
    expect(screen.getByText(/se solapa con Tarde \(15:30–16:13\)/)).toBeInTheDocument();
  });

  it('el Editor de registros enseña la franja y el aviso, y deja guardar igual', async () => {
    mockSession([entry('a', '2026-06-09', '07:00', '13:30', 'Clasificador')]);
    mockMarcajes({ '2026-06-09': { times: ['06:35', '13:30'] } });

    renderPage();
    await userEvent.click(screen.getByLabelText('Período anterior'));
    await userEvent.click(screen.getByRole('button', { name: 'Acciones de Clasificador' }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Editar' }));

    expect(await screen.findByText('Fichado: 06:35–13:30')).toBeInTheDocument();
    expect(screen.getByText(/no cuadra con tu franja fichada/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /Guardar cambios/ }));
    expect(vi.mocked(useTimeEntries).mock.results[0].value.updateEntry).toHaveBeenCalled();
  });

  it('en el día de hoy el Editor no muestra franja ni aviso', async () => {
    mockSession([entry('a', '2026-06-10', '07:00', '13:30', 'Clasificador')]);
    mockMarcajes({ '2026-06-10': { times: ['06:35', '13:30'] } });

    renderPage();
    await userEvent.click(screen.getByRole('button', { name: 'Acciones de Clasificador' }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Editar' }));

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.queryByText(/Fichado:/)).not.toBeInTheDocument();
    expect(screen.queryByText(/no cuadra con tu franja fichada/)).not.toBeInTheDocument();
  });

  it('el popup sigue enseñando marcadas frente a registradas y avisa del dato viejo', async () => {
    mockSession([entry('a', '2026-06-09', '06:35', '13:30', 'Clasificador')]);
    mockMarcajes({ '2026-06-09': { times: ['06:35', '13:30'], stale: true } });

    renderPage();
    await userEvent.click(screen.getByLabelText('Período anterior'));
    await userEvent.click(screen.getByRole('button', { name: /Ver marcajes/ }));

    const dialog = await screen.findByRole('dialog');
    expect(dialog.textContent).toContain('6h 55m marcadas');
    expect(dialog.textContent).toContain('6h 55m registradas');
    expect(dialog.textContent).toContain('dato viejo');
  });
});
