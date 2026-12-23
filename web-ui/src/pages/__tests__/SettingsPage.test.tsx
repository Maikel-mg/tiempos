import { render, screen, fireEvent, within } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { toast } from 'sonner';
import { MemoryRouter, useLocation } from 'react-router-dom';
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
import type { SettingsSectionId } from '@/features/settings/lib/settings-sections';

// Mock sonner toast
vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}));

// Mock the mutation hook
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

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false } },
});

function LocationProbe() {
  const location = useLocation();
  return <div data-testid="location" data-location={location.pathname + location.search} />;
}

const renderSettings = (section: SettingsSectionId = 'preferencias') => {
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[`/settings?section=${section}`]}>
        <SettingsPage />
        <LocationProbe />
      </MemoryRouter>
    </QueryClientProvider>
  );
};

// Scopes queries to the active section panel; its accessible name is the section title.
const getSection = (name: RegExp) => {
  const region = screen.getByRole('region', { name });
  return within(region);
};

// Helpers to get specific inputs by id
const getServerInput = () => document.getElementById('server') as HTMLInputElement;
const getDatabaseInput = () => document.getElementById('database') as HTMLInputElement;
const getUsernameInput = () => document.getElementById('username') as HTMLInputElement;
const getPasswordInput = () => document.getElementById('password') as HTMLInputElement;
const getWizardUsuarioInput = () => document.getElementById('wizard-usuario') as HTMLInputElement;
const getWizardTipoHoraInput = () => document.getElementById('wizard-tipoHora') as HTMLInputElement;
const getWizardFaseInput = () => document.getElementById('wizard-fase') as HTMLInputElement;

describe('SettingsPage - DB Connection Section', () => {
  const renderPage = () => renderSettings('conexion');

  beforeEach(() => {
    localStorage.clear();
    dbConfig.reset();
    wizardConfig.reset();
    proposalConfig.reset();
    vi.clearAllMocks();
  });

  describe('Test 1: Renders 4 form fields', () => {
    it('should render server input', () => {
      renderPage();
      expect(getServerInput()).toBeDefined();
    });

    it('should render database input', () => {
      renderPage();
      expect(getDatabaseInput()).toBeDefined();
    });

    it('should render username input', () => {
      renderPage();
      expect(getUsernameInput()).toBeDefined();
    });

    it('should render password input', () => {
      renderPage();
      expect(getPasswordInput()).toBeDefined();
    });
  });

  describe('Test 2: Fields pre-populated from store', () => {
    it('should populate fields when store has saved values', () => {
      dbConfig.set({
        server: 'localhost\\SQLEXPRESS',
        database: 'TiemposDB',
        username: 'sa',
        password: 'secret123',
      });

      renderPage();

      expect(getServerInput().value).toBe('localhost\\SQLEXPRESS');
      expect(getDatabaseInput().value).toBe('TiemposDB');
      expect(getUsernameInput().value).toBe('sa');
      expect(getPasswordInput().value).toBe('secret123');
    });

    it('should show empty fields when store is empty', () => {
      renderPage();

      expect(getServerInput().value).toBe('');
      expect(getDatabaseInput().value).toBe('');
      expect(getUsernameInput().value).toBe('');
      expect(getPasswordInput().value).toBe('');
    });
  });

  describe('Test 3: Guardar persists to store', () => {
    it('should persist form values to dbConfig store when Guardar is clicked', () => {
      renderPage();

      fireEvent.change(getServerInput(), { target: { value: 'my-server' } });
      fireEvent.change(getDatabaseInput(), { target: { value: 'my-db' } });
      fireEvent.change(getUsernameInput(), { target: { value: 'admin' } });
      fireEvent.change(getPasswordInput(), { target: { value: 'pass123' } });

      // Click first Guardar button (DB section)
      const saveButtons = screen.getAllByRole('button', { name: /guardar/i });
      fireEvent.click(saveButtons[0]);

      const saved = dbConfig.get();
      expect(saved?.server).toBe('my-server');
      expect(saved?.database).toBe('my-db');
      expect(saved?.username).toBe('admin');
      expect(saved?.password).toBe('pass123');
    });
  });

  describe('Test 4: Restablecer reverts to last saved', () => {
    it('should revert form to last saved values when Restablecer is clicked', () => {
      dbConfig.set({
        server: 'saved-server',
        database: 'saved-db',
        username: 'saved-user',
        password: 'saved-pass',
      });

      renderPage();

      fireEvent.change(getServerInput(), { target: { value: 'changed-server' } });
      fireEvent.change(getDatabaseInput(), { target: { value: 'changed-db' } });

      // Click first Restablecer button (DB section)
      const resetButtons = screen.getAllByRole('button', { name: /restablecer/i });
      fireEvent.click(resetButtons[0]);

      expect(getServerInput().value).toBe('saved-server');
      expect(getDatabaseInput().value).toBe('saved-db');
      expect(getUsernameInput().value).toBe('saved-user');
      expect(getPasswordInput().value).toBe('saved-pass');
    });
  });

  describe('Test 5: Password show/hide toggle', () => {
    it('should have password type by default', () => {
      renderPage();
      expect(getPasswordInput().type).toBe('password');
    });

    it('should toggle to text type when eye button is clicked', () => {
      renderPage();

      const toggleButton = screen.getByRole('button', { name: /mostrar contraseña/i });
      fireEvent.click(toggleButton);

      expect(getPasswordInput().type).toBe('text');
    });
  });

  describe('Test 6: Probar conexión calls mutation', () => {
    it('should call useTestDbConnection mutation with form values', async () => {
      const mockMutateAsync = vi.fn().mockResolvedValue({ success: true, message: 'OK' });
      vi.mocked(await import('@/features/db-connection')).useTestDbConnection.mockReturnValue({
        mutateAsync: mockMutateAsync,
        isPending: false,
        isSuccess: false,
        isError: false,
        error: null,
        data: null,
      } as any);

      renderPage();

      fireEvent.change(getServerInput(), { target: { value: 'my-server' } });
      fireEvent.change(getDatabaseInput(), { target: { value: 'my-db' } });
      fireEvent.change(getUsernameInput(), { target: { value: 'admin' } });
      fireEvent.change(getPasswordInput(), { target: { value: 'pass123' } });

      fireEvent.click(screen.getByRole('button', { name: /probar conexión/i }));

      expect(mockMutateAsync).toHaveBeenCalledWith({
        server: 'my-server',
        database: 'my-db',
        username: 'admin',
        password: 'pass123',
      });
    });
  });

  describe('Test 7: Toast feedback on save', () => {
    it('should show success toast when Guardar is clicked', () => {
      renderPage();

      fireEvent.change(getServerInput(), { target: { value: 'my-server' } });

      const saveButtons = screen.getAllByRole('button', { name: /guardar/i });
      fireEvent.click(saveButtons[0]);

      expect(toast.success).toHaveBeenCalledWith(
        'Configuración guardada',
        expect.objectContaining({ description: expect.any(String) })
      );
    });
  });
});

describe('SettingsPage - Wizard Config Section', () => {
  const renderPage = () => renderSettings('preferencias');

  beforeEach(() => {
    localStorage.clear();
    dbConfig.reset();
    wizardConfig.reset();
    proposalConfig.reset();
    vi.clearAllMocks();
  });

  describe('Test 1: Renders wizard section with fields', () => {
    it('should render section heading "Preferencias de Importación"', () => {
      renderPage();
      expect(
        getSection(/preferencias de importación/i).getByText(/preferencias de importación/i),
      ).toBeDefined();
    });

    it('should render wizard usuario input', () => {
      renderPage();
      expect(getWizardUsuarioInput()).toBeDefined();
    });

    it('should render tipoHora input', () => {
      renderPage();
      expect(getWizardTipoHoraInput()).toBeDefined();
    });

    it('should render fase as read-only input', () => {
      renderPage();
      expect(getWizardFaseInput()).toBeDefined();
      expect(getWizardFaseInput().readOnly).toBe(true);
    });
  });

  describe('Test 2: Fase is read-only', () => {
    it('should have readonly attribute on fase input', () => {
      renderPage();
      expect(getWizardFaseInput().readOnly).toBe(true);
      expect(getWizardFaseInput().disabled).toBe(true);
    });
  });

  describe('Test 3: Fields pre-populated from wizardConfig store', () => {
    it('should populate usuario and tipoHora when store has values', () => {
      wizardConfig.set({
        usuario: 'MG01',
        tipoHora: '15',
        fase: '38653',
      });

      renderPage();

      expect(getWizardUsuarioInput().value).toBe('MG01');
      expect(getWizardTipoHoraInput().value).toBe('15');
    });
  });

  describe('Test 4: Guardar persists wizard config', () => {
    it('should persist usuario and tipoHora to wizardConfig store', () => {
      renderPage();

      fireEvent.change(getWizardUsuarioInput(), { target: { value: 'MG02' } });
      fireEvent.change(getWizardTipoHoraInput(), { target: { value: '20' } });

      // Click Guardar in the wizard section
      fireEvent.click(
        getSection(/preferencias de importación/i).getByRole('button', { name: /guardar/i })
      );

      const saved = wizardConfig.get();
      expect(saved?.usuario).toBe('MG02');
      expect(saved?.tipoHora).toBe('20');
    });
  });

  describe('Test 5: Restablecer reverts wizard config', () => {
    it('should revert wizard fields to last saved values', () => {
      wizardConfig.set({
        usuario: 'SAVED',
        tipoHora: '11',
        fase: '99999',
      });

      renderPage();

      fireEvent.change(getWizardUsuarioInput(), { target: { value: 'CHANGED' } });

      // Click Restablecer in the wizard section
      fireEvent.click(
        getSection(/preferencias de importación/i).getByRole('button', { name: /restablecer/i })
      );

      expect(getWizardUsuarioInput().value).toBe('SAVED');
    });
  });

  describe('Test 6: Toast on wizard save', () => {
    it('should show success toast when wizard Guardar is clicked', () => {
      renderPage();

      fireEvent.click(
        getSection(/preferencias de importación/i).getByRole('button', { name: /guardar/i })
      );

      expect(toast.success).toHaveBeenCalled();
    });
  });
});

describe('SettingsPage - Proposal Config Section', () => {
  const renderPage = () => renderSettings('propuestas');

  beforeEach(() => {
    localStorage.clear();
    dbConfig.reset();
    wizardConfig.reset();
    proposalConfig.reset();
    vi.clearAllMocks();
  });

  const getProposalThresholdInput = () => document.getElementById('proposal-threshold') as HTMLInputElement;

  describe('Renders proposal section', () => {
    it('should render "Detección de Propuestas" heading', () => {
      renderPage();
      expect(
        getSection(/detección de propuestas/i).getByText(/detección de propuestas/i),
      ).toBeDefined();
    });

    it('should render "Umbral de horas para propuestas" label', () => {
      renderPage();
      expect(
        getSection(/detección de propuestas/i).getByText(/umbral de horas para propuestas/i),
      ).toBeDefined();
    });
  });

  describe('Input has correct attributes', () => {
    it('should have type="number", min=1, max=100', () => {
      renderPage();
      const input = getProposalThresholdInput();
      expect(input.type).toBe('number');
      expect(input.min).toBe('1');
      expect(input.max).toBe('100');
    });
  });

  describe('Default value is 8', () => {
    it('should show 8 when store is empty', () => {
      renderPage();
      expect(getProposalThresholdInput().value).toBe('8');
    });
  });

  describe('Pre-populated from store', () => {
    it('should show saved thresholdHours from store', () => {
      proposalConfig.set({ thresholdHours: 15 });
      renderPage();
      expect(getProposalThresholdInput().value).toBe('15');
    });
  });

  describe('Guardar persists to store', () => {
    it('should persist thresholdHours when save is clicked', () => {
      renderPage();

      fireEvent.change(getProposalThresholdInput(), { target: { value: '25' } });

      fireEvent.click(
        getSection(/detección de propuestas/i).getByRole('button', { name: /guardar/i })
      );

      const saved = proposalConfig.get();
      expect(saved?.thresholdHours).toBe(25);
    });
  });

  describe('Restablecer reverts to last saved', () => {
    it('should revert to saved value when reset is clicked', () => {
      proposalConfig.set({ thresholdHours: 12 });
      renderPage();

      fireEvent.change(getProposalThresholdInput(), { target: { value: '50' } });

      fireEvent.click(
        getSection(/detección de propuestas/i).getByRole('button', { name: /restablecer/i })
      );

      expect(getProposalThresholdInput().value).toBe('12');
    });
  });

  describe('Input validation clamps values', () => {
    it('should clamp value to 1 when typing 0', () => {
      renderPage();

      fireEvent.change(getProposalThresholdInput(), { target: { value: '0' } });

      expect(getProposalThresholdInput().value).toBe('1');
    });

    it('should clamp value to 100 when typing 200', () => {
      renderPage();

      fireEvent.change(getProposalThresholdInput(), { target: { value: '200' } });

      expect(getProposalThresholdInput().value).toBe('100');
    });
  });

  describe('Toast on save', () => {
    it('should show success toast when Guardar is clicked', () => {
      renderPage();

      fireEvent.click(
        getSection(/detección de propuestas/i).getByRole('button', { name: /guardar/i })
      );

      expect(toast.success).toHaveBeenCalledWith(
        'Umbral guardado',
        expect.objectContaining({ description: expect.any(String) })
      );
    });
  });
});

describe('SettingsPage - Horario Laboral Section', () => {
  const renderPage = () => renderSettings('horario');

  beforeEach(() => {
    localStorage.clear();
    dbConfig.reset();
    wizardConfig.reset();
    proposalConfig.reset();
    scheduleConfig.reset();
    vi.clearAllMocks();
  });

  const festivo = {
    start: '2025-08-15',
    end: '2025-08-15',
    dailyHours: 0,
    tipo: 'festivo' as const,
    descripcion: 'Asunción',
  };

  it('should not edit exceptions here: the Calendario laboral is the only place', () => {
    scheduleConfig.set({ exceptions: [festivo] });

    renderPage();
    fireEvent.click(
      getSection(/horario laboral/i).getByRole('button', { name: /guardar/i })
    );

    expect(getSection(/horario laboral/i).queryByRole('button', { name: /agregar/i })).toBeNull();
    expect(document.querySelectorAll('input[type="date"]')).toHaveLength(0);
    expect(scheduleConfig.get()?.exceptions).toEqual([festivo]);
  });

  it('should link to the Calendario laboral screen', () => {
    renderPage();

    expect(
      getSection(/horario laboral/i).getByRole('link', { name: /calendario laboral/i })
    ).toHaveAttribute('href', '/calendario-laboral');
  });
});

describe('SettingsPage - Vacaciones', () => {
  const renderPage = () => renderSettings('vacaciones');

  beforeEach(() => {
    localStorage.clear();
    dbConfig.reset();
    wizardConfig.reset();
    proposalConfig.reset();
    scheduleConfig.reset();
    vacationConfig.reset();
    remindersConfig.reset();
    vi.clearAllMocks();
    // El año visible es el actual; congelarlo deja el test independiente del calendario.
    vi.setSystemTime(new Date('2026-02-10T10:00:00'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('muestra las bolsas del año con las cifras del calendario de la empresa', () => {
    renderPage();
    const section = getSection(/vacaciones/i);

    expect(section.getByLabelText(/días de jornada intensiva/i)).toHaveValue(17);
    expect(section.getByLabelText(/horas por día de jornada intensiva/i)).toHaveValue(7);
    expect(section.getByLabelText(/días de a elegir/i)).toHaveValue(5);
    expect(section.getByLabelText(/días de libre disposición/i)).toHaveValue(3);
    expect(section.getByText(/0 de 17 · quedan 17/i)).toBeInTheDocument();
  });

  it('ajusta los días de una bolsa y lo guarda sin botón de guardar', () => {
    renderPage();

    fireEvent.change(getSection(/vacaciones/i).getByLabelText(/días de a elegir/i), {
      target: { value: '6' },
    });

    expect(vacationConfig.get()?.years['2026'].bags).toContainEqual({
      id: 'elegir',
      nombre: 'A elegir',
      dias: 6,
      horasPorDia: 8.25,
    });
    expect(getSection(/vacaciones/i).getByText(/0 de 6 · quedan 6/i)).toBeInTheDocument();
  });

  it('cuenta los días ya marcados en el calendario', () => {
    vacationConfig.set({
      years: {
        '2026': {
          bags: [
            { id: 'intensiva', nombre: 'Jornada intensiva (obligatorios)', dias: 17, horasPorDia: 7 },
            { id: 'elegir', nombre: 'A elegir', dias: 5, horasPorDia: 8.25 },
            { id: 'libre', nombre: 'Libre disposición', dias: 3, horasPorDia: 8.25 },
          ],
          days: {
            '2026-07-06': { bagId: 'intensiva' },
            '2026-07-07': { bagId: 'intensiva' },
          },
        },
      },
    });

    renderPage();

    expect(getSection(/vacaciones/i).getByText(/2 de 17 · quedan 15 · 14 h imputadas/i)).toBeInTheDocument();
  });

  it('despliega los días marcados de cada bolsa al pulsar', () => {
    vacationConfig.set({
      years: {
        '2026': {
          bags: [
            { id: 'intensiva', nombre: 'Jornada intensiva (obligatorios)', dias: 17, horasPorDia: 7 },
            { id: 'elegir', nombre: 'A elegir', dias: 5, horasPorDia: 8.25 },
            { id: 'libre', nombre: 'Libre disposición', dias: 3, horasPorDia: 8.25 },
          ],
          days: {
            '2026-07-07': { bagId: 'intensiva' },
            '2026-07-06': { bagId: 'intensiva' },
            '2026-08-03': { bagId: 'libre' },
          },
        },
      },
    });

    renderPage();
    const section = getSection(/vacaciones/i);

    // Solo las bolsas con días marcados ofrecen desplegar la lista.
    expect(section.getAllByRole('button', { name: /ver días/i })).toHaveLength(2);
    expect(section.getByText(/sin días marcados/i)).toBeInTheDocument();
    expect(section.queryByTitle('6 de julio de 2026')).toBeNull();

    const toggle = section.getByRole('button', { name: /ver días \(2\)/i });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(toggle).toHaveTextContent(/ocultar días/i);

    // Dos días seguidos se muestran como un solo tramo enlazado al primero.
    const tramos = Array.from(
      document.querySelectorAll<HTMLElement>('[data-vacation-from]'),
    ).map((el) => `${el.dataset.vacationFrom}..${el.dataset.vacationTo}`);
    expect(tramos).toEqual(['2026-07-06..2026-07-07']);
    expect(section.getByRole('link', { name: /6–7 jul/i })).toHaveAttribute(
      'href',
      '/?date=2026-07-06',
    );

    fireEvent.click(toggle);
    expect(document.querySelectorAll('[data-vacation-from]')).toHaveLength(0);
  });

  it('cambia de año sin perder las cifras del anterior', () => {
    renderPage();

    fireEvent.change(getSection(/vacaciones/i).getByLabelText(/días de libre disposición/i), {
      target: { value: '4' },
    });
    fireEvent.click(getSection(/vacaciones/i).getByRole('button', { name: /año siguiente/i }));

    // El año nuevo entra con las cifras de fábrica y no pisa las del anterior.
    expect(getSection(/vacaciones/i).getByText('2027')).toBeInTheDocument();
    expect(getSection(/vacaciones/i).getByLabelText(/días de libre disposición/i)).toHaveValue(3);
    expect(vacationConfig.get()?.years['2026'].bags).toContainEqual(
      expect.objectContaining({ id: 'libre', dias: 4 }),
    );
  });

  it('enlaza al Calendario laboral, que es donde se marcan los días', () => {
    renderPage();

    expect(getSection(/vacaciones/i).getByRole('link', { name: /calendario laboral/i })).toHaveAttribute(
      'href',
      '/calendario-laboral',
    );
  });
});
