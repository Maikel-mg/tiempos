import { render, screen, fireEvent, within, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { MemoryRouter, Link, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SettingsPage } from '../SettingsPage';
import {
  dbConfig,
  wizardConfig,
  proposalConfig,
  scheduleConfig,
  vacationConfig,
  remindersConfig,
} from '@/config/stores';
import { SETTINGS_LAST_SECTION_KEY } from '@/features/settings/lib/settings-sections';

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

vi.mock('@/features/db-connection', () => ({
  useTestDbConnection: vi.fn(() => ({
    mutateAsync: vi.fn(),
    isPending: false,
    isSuccess: false,
    isError: false,
    error: null,
    data: null,
  })),
}));

function LocationProbe() {
  const location = useLocation();
  const navigate = useNavigate();
  return (
    <div>
      <div data-testid="location" data-location={location.pathname + location.search} />
      <button type="button" onClick={() => navigate(-1)}>
        Atrás
      </button>
      <button type="button" onClick={() => navigate(1)}>
        Adelante
      </button>
      <Link to="/otra">Salir a otra pantalla</Link>
    </div>
  );
}

const renderSettings = (entry = '/settings?section=preferencias') =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[entry]}>
        <Routes>
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/otra" element={<div>Otra pantalla</div>} />
        </Routes>
        <LocationProbe />
      </MemoryRouter>
    </QueryClientProvider>,
  );

const locationValue = () => screen.getByTestId('location').dataset.location ?? '';
const nav = () => screen.getByRole('navigation', { name: /secciones de configuración/i });
const searchInput = () => screen.getByRole('combobox', { name: /buscar ajustes/i });
const region = (name: RegExp) => screen.getByRole('region', { name });

beforeEach(() => {
  localStorage.clear();
  dbConfig.reset();
  wizardConfig.reset();
  proposalConfig.reset();
  scheduleConfig.reset();
  vacationConfig.reset();
  remindersConfig.reset();
  vi.clearAllMocks();
  vi.setSystemTime(new Date('2026-02-10T10:00:00'));
});

afterEach(() => {
  vi.useRealTimers();
});

describe('SettingsPage - navegación por secciones', () => {
  it('muestra la sección indicada en la URL y la marca como activa', async () => {
    renderSettings('/settings?section=horario');

    expect(region(/horario laboral/i)).toBeInTheDocument();
    expect(within(nav()).getByRole('link', { name: /horario laboral/i })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(locationValue()).toBe('/settings?section=horario');
  });

  it('cae en la primera sección si la URL trae una sección inválida', async () => {
    renderSettings('/settings?section=no-existe');

    expect(region(/preferencias de importación/i)).toBeInTheDocument();
    await waitFor(() => expect(locationValue()).toBe('/settings?section=preferencias'));
  });

  it('sin parámetro abre la última sección visitada', async () => {
    localStorage.setItem(SETTINGS_LAST_SECTION_KEY, 'horario');
    renderSettings('/settings');

    expect(region(/horario laboral/i)).toBeInTheDocument();
    await waitFor(() => expect(locationValue()).toBe('/settings?section=horario'));
  });

  it('sin parámetro ni memoria abre Preferencias de Importación', async () => {
    renderSettings('/settings');

    expect(region(/preferencias de importación/i)).toBeInTheDocument();
    await waitFor(() => expect(locationValue()).toBe('/settings?section=preferencias'));
  });

  it('al cambiar de sección actualiza URL y memoria, y Atrás/Adelante recorren el historial', async () => {
    renderSettings('/settings?section=preferencias');

    fireEvent.click(within(nav()).getByRole('link', { name: /detección de propuestas/i }));
    await waitFor(() => expect(locationValue()).toBe('/settings?section=propuestas'));
    expect(region(/detección de propuestas/i)).toBeInTheDocument();
    expect(localStorage.getItem(SETTINGS_LAST_SECTION_KEY)).toBe('propuestas');

    fireEvent.click(screen.getByRole('button', { name: 'Atrás' }));
    await waitFor(() => expect(locationValue()).toBe('/settings?section=preferencias'));
    expect(region(/preferencias de importación/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Adelante' }));
    await waitFor(() => expect(locationValue()).toBe('/settings?section=propuestas'));
    expect(region(/detección de propuestas/i)).toBeInTheDocument();
  });
});

describe('SettingsPage - búsqueda de ajustes', () => {
  it('busca por etiqueta y ayuda, agrupa por sección y abre el control con foco y resaltado', async () => {
    renderSettings();
    const input = searchInput();

    fireEvent.change(input, { target: { value: 'umbral' } });

    expect(screen.getByRole('listbox', { name: /resultados de búsqueda/i })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: /detección de propuestas/i })).toBeInTheDocument();
    expect(
      screen.getByRole('option', { name: 'Umbral de horas para propuestas' }),
    ).toBeInTheDocument();

    // El primer resultado es la propia sección; el segundo, el control.
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Enter' });

    await waitFor(() => expect(locationValue()).toBe('/settings?section=propuestas'));
    const target = await waitFor(() => {
      const element = document.getElementById('proposal-threshold');
      if (!element) throw new Error('falta el control de umbral');
      return element;
    });
    expect(region(/detección de propuestas/i)).toContainElement(target);
    await waitFor(() => expect(target).toHaveFocus());
    await waitFor(() => expect(target).toHaveAttribute('data-highlighted', 'true'));

    fireEvent.pointerDown(target);
    expect(target).not.toHaveAttribute('data-highlighted');
  });

  it('recorre resultados con flechas y Esc limpia la búsqueda', () => {
    renderSettings();
    const input = searchInput();

    fireEvent.change(input, { target: { value: 'usuario' } });
    const options = screen.getAllByRole('option');
    expect(options.length).toBeGreaterThan(1);
    expect(options[0]).toHaveAttribute('aria-selected', 'true');

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(screen.getAllByRole('option')[1]).toHaveAttribute('aria-selected', 'true');

    fireEvent.keyDown(input, { key: 'Escape' });
    expect(input).toHaveValue('');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('abre la sección y enfoca el control al pulsar un resultado con el mouse', async () => {
    renderSettings();

    fireEvent.change(searchInput(), { target: { value: 'contraseña' } });
    fireEvent.click(screen.getByRole('option', { name: 'Contraseña' }));

    await waitFor(() => expect(locationValue()).toBe('/settings?section=conexion'));
    await waitFor(() => expect(document.getElementById('password')).toHaveFocus());
    await waitFor(() =>
      expect(document.getElementById('password')).toHaveAttribute('data-highlighted', 'true'),
    );
  });

  it('la tecla / enfoca el buscador solo fuera de campos editables', () => {
    renderSettings('/settings?section=conexion');

    const server = document.getElementById('server') as HTMLInputElement;
    server.focus();
    fireEvent.keyDown(server, { key: '/' });
    expect(server).toHaveFocus();

    server.blur();
    fireEvent.keyDown(document.body, { key: '/' });
    expect(searchInput()).toHaveFocus();
  });

  it('muestra Sin resultados y no busca en valores guardados', () => {
    dbConfig.set({
      server: 'servidor-secreto-198',
      database: 'TiemposDB',
      username: 'sa',
      password: '',
    });
    renderSettings();

    fireEvent.change(searchInput(), { target: { value: 'servidor-secreto-198' } });
    expect(screen.getAllByText('Sin resultados').length).toBeGreaterThan(0);

    fireEvent.change(searchInput(), { target: { value: 'xyz-no-existe' } });
    expect(screen.getAllByText('Sin resultados').length).toBeGreaterThan(0);
  });
});

describe('SettingsPage - cambios sin guardar', () => {
  it('pide confirmación al cambiar de sección y permite quedarse o descartar', async () => {
    dbConfig.set({ server: 'orig', database: 'TiemposDB', username: 'sa', password: '' });
    renderSettings('/settings?section=conexion');

    const server = document.getElementById('server') as HTMLInputElement;
    fireEvent.change(server, { target: { value: 'nuevo' } });

    fireEvent.click(within(nav()).getByRole('link', { name: /vacaciones/i }));
    const dialog = await screen.findByRole('dialog', { name: /descartar cambios sin guardar/i });
    expect(dialog).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('button', { name: /seguir editando/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(region(/conexión a base de datos/i)).toBeInTheDocument();
    expect(document.getElementById('server')).toHaveValue('nuevo');

    fireEvent.click(within(nav()).getByRole('link', { name: /vacaciones/i }));
    const dialog2 = await screen.findByRole('dialog', { name: /descartar cambios sin guardar/i });
    fireEvent.click(within(dialog2).getByRole('button', { name: /descartar cambios/i }));

    await waitFor(() => expect(locationValue()).toBe('/settings?section=vacaciones'));
    expect(region(/vacaciones/i)).toBeInTheDocument();

    fireEvent.click(within(nav()).getByRole('link', { name: /conexión a base de datos/i }));
    await waitFor(() => expect(locationValue()).toBe('/settings?section=conexion'));
    expect(document.getElementById('server')).toHaveValue('orig');
  });

  it('Guardar y Restablecer limpian el estado sucio y no piden confirmación', async () => {
    dbConfig.set({ server: 'orig', database: 'TiemposDB', username: 'sa', password: '' });
    renderSettings('/settings?section=conexion');

    const server = document.getElementById('server') as HTMLInputElement;
    fireEvent.change(server, { target: { value: 'guardado' } });
    fireEvent.click(within(region(/conexión a base de datos/i)).getByRole('button', { name: 'Guardar' }));

    fireEvent.click(within(nav()).getByRole('link', { name: /vacaciones/i }));
    await waitFor(() => expect(locationValue()).toBe('/settings?section=vacaciones'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.click(within(nav()).getByRole('link', { name: /conexión a base de datos/i }));
    await waitFor(() => expect(locationValue()).toBe('/settings?section=conexion'));

    fireEvent.change(document.getElementById('server') as HTMLInputElement, {
      target: { value: 'otro' },
    });
    fireEvent.click(
      within(region(/conexión a base de datos/i)).getByRole('button', { name: 'Restablecer' }),
    );

    fireEvent.click(within(nav()).getByRole('link', { name: /horario laboral/i }));
    await waitFor(() => expect(locationValue()).toBe('/settings?section=horario'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('Vacaciones con autoguardado no pide confirmación al cambiar de sección', async () => {
    renderSettings('/settings?section=vacaciones');

    fireEvent.change(within(region(/vacaciones/i)).getByLabelText(/días de a elegir/i), {
      target: { value: '6' },
    });

    fireEvent.click(within(nav()).getByRole('link', { name: /horario laboral/i }));
    await waitFor(() => expect(locationValue()).toBe('/settings?section=horario'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('avisa antes de salir de Configuración con cambios sin guardar', async () => {
    renderSettings('/settings?section=conexion');
    fireEvent.change(document.getElementById('server') as HTMLInputElement, {
      target: { value: 'nuevo' },
    });

    const unload = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(unload);
    expect(unload.defaultPrevented).toBe(true);

    fireEvent.click(screen.getByRole('link', { name: 'Salir a otra pantalla' }));
    const dialog = await screen.findByRole('dialog', { name: /descartar cambios sin guardar/i });
    fireEvent.click(within(dialog).getByRole('button', { name: /descartar cambios/i }));

    await waitFor(() => expect(locationValue()).toBe('/otra'));
  });

  it('sin cambios no bloquea la salida ni el cierre de pestaña', async () => {
    renderSettings('/settings?section=conexion');

    const unload = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(unload);
    expect(unload.defaultPrevented).toBe(false);

    fireEvent.click(screen.getByRole('link', { name: 'Salir a otra pantalla' }));
    await waitFor(() => expect(locationValue()).toBe('/otra'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

describe('SettingsPage - ventanas angostas', () => {
  it('abre el panel de secciones por teclado, navega y cierra con Esc devolviendo el foco', async () => {
    renderSettings('/settings?section=preferencias');

    const trigger = screen.getByRole('button', { name: /^secciones/i });
    fireEvent.click(trigger);

    const drawer = await screen.findByRole('dialog', { name: 'Secciones' });
    expect(within(drawer).getByRole('combobox', { name: /buscar ajustes/i })).toBeInTheDocument();

    fireEvent.click(within(drawer).getByRole('link', { name: /horario laboral/i }));
    await waitFor(() => expect(locationValue()).toBe('/settings?section=horario'));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: /^secciones/i }));
    const drawer2 = await screen.findByRole('dialog', { name: 'Secciones' });
    fireEvent.keyDown(drawer2, { key: 'Escape' });

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /^secciones/i })).toHaveFocus(),
    );
  });
});
