import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { ProcessSelector } from '../ProcessSelector';
import { useProjects } from '@/features/projects/hooks/use-projects';
import { useProjectTree } from '@/features/projects/hooks/use-project-tree';

// Mock hooks
vi.mock('@/features/projects/hooks/use-projects', () => ({
  useProjects: vi.fn(),
}));

vi.mock('@/features/projects/hooks/use-project-tree', () => ({
  useProjectTree: vi.fn(),
}));

describe('ProcessSelector', () => {
  it('should render dialog with title when open', () => {
    vi.mocked(useProjects).mockReturnValue({
      data: [],
      isLoading: false,
      isError: false,
    } as any);
    vi.mocked(useProjectTree).mockReturnValue({ isLoading: false } as any);

    const onSelect = vi.fn();
    const onOpenChange = vi.fn();

    render(
      <ProcessSelector
        open={true}
        onOpenChange={onOpenChange}
        onSelect={onSelect}
      />
    );

    expect(screen.getByText('Seleccionar ID de Tarea')).toBeDefined();
  });

  it('should display project list when data is loaded', () => {
    const mockProjects = [
      { CodCli: '1', NomCliente: 'Client A', NomProy: 'Project A', Proyecto: 'P1' },
      { CodCli: '2', NomCliente: 'Client B', NomProy: 'Project B', Proyecto: 'P2' },
    ];

    vi.mocked(useProjects).mockReturnValue({
      data: mockProjects,
      isLoading: false,
      isError: false,
    } as any);

    render(<ProcessSelector open={true} onOpenChange={() => {}} onSelect={() => {}} />);

    // Check headers
    expect(screen.getByText('Cliente')).toBeDefined();
    expect(screen.getByText('Proyecto')).toBeDefined();
    expect(screen.getByText('Código')).toBeDefined();

    // Check data
    expect(screen.getByText('Client A')).toBeDefined();
    expect(screen.getByText('Project A')).toBeDefined();
    expect(screen.getByText('P1')).toBeDefined();
    expect(screen.getByText('Client B')).toBeDefined();
    expect(screen.getByText('Project B')).toBeDefined();
    expect(screen.getByText('P2')).toBeDefined();
  });

  it('should switch to processes view when a project is clicked', () => {
    const mockProjects = [
      { CodCli: '1', NomCliente: 'Client A', NomProy: 'Project A', Proyecto: 'P1' },
    ];

    vi.mocked(useProjects).mockReturnValue({
      data: mockProjects,
      isLoading: false,
      isError: false,
    } as any);

    render(<ProcessSelector open={true} onOpenChange={() => {}} onSelect={() => {}} />);

    const row = screen.getByText('Client A').closest('tr');
    if (!row) throw new Error('Row not found');
    
    fireEvent.click(row);

    expect(screen.getByText(/Procesos para: Project A/)).toBeDefined();
    expect(screen.getByText('Volver a proyectos')).toBeDefined();
  });

  it('should call onOpenChange(false) when Escape is pressed at level 1', () => {
    vi.mocked(useProjects).mockReturnValue({
      data: [],
      isLoading: false,
      isError: false,
    } as any);

    const onOpenChange = vi.fn();
    render(<ProcessSelector open={true} onOpenChange={onOpenChange} onSelect={() => {}} />);

    fireEvent.keyDown(window, { key: 'Escape' });

    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('should go back to projects view when Escape is pressed at level 2', () => {
    vi.mocked(useProjects).mockReturnValue({
      data: [{ CodCli: '1', NomCliente: 'C1', NomProy: 'P1', Proyecto: 'K1' }],
      isLoading: false,
      isError: false,
    } as any);

    const onOpenChange = vi.fn();
    render(<ProcessSelector open={true} onOpenChange={onOpenChange} onSelect={() => {}} />);

    // Go to level 2
    fireEvent.click(screen.getByText('C1'));
    expect(screen.getByText(/Procesos para: P1/)).toBeDefined();

    // Press Escape
    fireEvent.keyDown(window, { key: 'Escape' });

    // Should NOT close dialog, but go back to level 1
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(screen.getByText('Cliente')).toBeDefined();
  });

  it('should show loading state when fetching project tree (level 2)', () => {
    const mockProjects = [{ CodCli: '1', NomCliente: 'C1', NomProy: 'P1', Proyecto: 'K1' }];
    vi.mocked(useProjects).mockReturnValue({
      data: mockProjects,
      isLoading: false,
    } as any);

    // Mock level 2 loading
    vi.mocked(useProjectTree).mockReturnValue({
      isLoading: true,
      data: undefined
    } as any);

    render(<ProcessSelector open={true} onOpenChange={() => {}} onSelect={() => {}} />);

    // Click project to trigger Level 2
    fireEvent.click(screen.getByText('C1'));

    expect(screen.getByText('Cargando procesos...')).toBeDefined();
  });

  it('should show error state when project tree fetch fails', () => {
    const mockProjects = [{ CodCli: '1', NomCliente: 'C1', NomProy: 'P1', Proyecto: 'K1' }];
    vi.mocked(useProjects).mockReturnValue({
      data: mockProjects,
      isLoading: false,
    } as any);

    vi.mocked(useProjectTree).mockReturnValue({
      isLoading: false,
      isError: true,
      error: new Error('Network Error')
    } as any);

    render(<ProcessSelector open={true} onOpenChange={() => {}} onSelect={() => {}} />);

    fireEvent.click(screen.getByText('C1'));

    expect(screen.getByText(/Error al cargar los procesos/)).toBeDefined();
    expect(screen.getByText('Network Error')).toBeDefined();
  });

  it('should display flattened process list from project tree', () => {
    const mockProjects = [{ CodCli: '1', NomCliente: 'C1', NomProy: 'P1', Proyecto: 'K1' }];
    vi.mocked(useProjects).mockReturnValue({
      data: mockProjects,
      isLoading: false,
    } as any);

    const mockTree = {
      cliente: { codCli: 1, cliente: 'C1', nomCliente: 'Client 1' },
      proyecto: { codCli: 1, proyecto: 1, nomProy: 'P1', cerrado: false, cmmi: false, esCM: false, esPET: false },
      disciplinas: [
        {
          idDisciplina: 10,
          nombre: 'Diseño',
          sinDisciplina: false,
          orden: 1,
          fases: [
            {
              fase: 20,
              nombre: 'Fase 1',
              cerrado: false,
              orden: 1,
              procesos: [
                { proceso: 123, nombre: 'Proceso A' },
                { proceso: 124, nombre: 'Proceso B' }
              ]
            }
          ]
        },
        {
          idDisciplina: 11,
          nombre: 'Desarrollo',
          sinDisciplina: false,
          orden: 2,
          fases: [
            {
              fase: 30,
              nombre: 'Fase 2',
              cerrado: false,
              orden: 1,
              procesos: [
                { proceso: 456, nombre: 'Proceso C' }
              ]
            }
          ]
        }
      ]
    };

    vi.mocked(useProjectTree).mockReturnValue({
      isLoading: false,
      data: { data: mockTree }
    } as any);

    render(<ProcessSelector open={true} onOpenChange={() => {}} onSelect={() => {}} />);

    fireEvent.click(screen.getByText('C1'));

    // Check headers
    expect(screen.getByText('ID')).toBeDefined();
    expect(screen.getByText('Proceso')).toBeDefined();
    expect(screen.getByText('Ruta')).toBeDefined();

    // Check flattened data
    expect(screen.getByText('123')).toBeDefined();
    expect(screen.getByText('Proceso A')).toBeDefined();
    expect(screen.getAllByText('Diseño / Fase 1')[0]).toBeDefined();

    expect(screen.getByText('124')).toBeDefined();
    expect(screen.getByText('Proceso B')).toBeDefined();

    expect(screen.getByText('456')).toBeDefined();
    expect(screen.getByText('Proceso C')).toBeDefined();
    expect(screen.getByText('Desarrollo / Fase 2')).toBeDefined();
  });

  it('should show empty state when project tree has no processes', () => {
    const mockProjects = [{ CodCli: '1', NomCliente: 'C1', NomProy: 'P1', Proyecto: 'K1' }];
    vi.mocked(useProjects).mockReturnValue({
      data: mockProjects,
      isLoading: false,
    } as any);

    // Empty tree
    vi.mocked(useProjectTree).mockReturnValue({
      isLoading: false,
      data: { cliente: {}, proyecto: {}, disciplinas: [] }
    } as any);

    render(<ProcessSelector open={true} onOpenChange={() => {}} onSelect={() => {}} />);

    fireEvent.click(screen.getByText('C1'));

    expect(screen.getByText('No se encontraron procesos')).toBeDefined();
  });

  it('should return to level 1 when "Volver a proyectos" is clicked', () => {
    const mockProjects = [{ CodCli: '1', NomCliente: 'C1', NomProy: 'P1', Proyecto: 'K1' }];
    vi.mocked(useProjects).mockReturnValue({
      data: mockProjects,
      isLoading: false,
    } as any);

    vi.mocked(useProjectTree).mockReturnValue({
      isLoading: false,
      data: { cliente: {}, proyecto: {}, disciplinas: [] }
    } as any);

    render(<ProcessSelector open={true} onOpenChange={() => {}} onSelect={() => {}} />);

    // Go to Level 2
    fireEvent.click(screen.getByText('C1'));
    expect(screen.getByText(/Procesos para/)).toBeDefined();

    // Click Volver
    fireEvent.click(screen.getByText('Volver a proyectos'));

    // Check Level 1
    expect(screen.getByText('Cliente')).toBeDefined();
     expect(screen.queryByText(/Procesos para/)).toBeNull();
   });

  describe('Search functionality', () => {
    beforeEach(() => {
      vi.mocked(useProjects).mockReturnValue({
        data: [],
        isLoading: false,
        isError: false,
      } as any);
      vi.mocked(useProjectTree).mockReturnValue({ isLoading: false } as any);
    });

    it('should render search input in projects view', () => {
      vi.spyOn(window, 'confirm').mockReturnValue(true);
      const mockProjects = [
        { CodCli: '1', NomCliente: 'Client A', NomProy: 'Project Alpha', Proyecto: 'PA' },
        { CodCli: '2', NomCliente: 'Client B', NomProy: 'Project Beta', Proyecto: 'PB' },
      ];
      vi.mocked(useProjects).mockReturnValue({
        data: mockProjects,
        isLoading: false,
        isError: false,
      } as any);

      render(<ProcessSelector open={true} onOpenChange={() => {}} onSelect={() => {}} />);

      expect(screen.getByPlaceholderText('Buscar proyectos...')).toBeDefined();
      expect(screen.queryByRole('button', { name: /Limpiar búsqueda de proyectos/i })).not.toBeInTheDocument();
    });

    it('should filter projects by name and code (case-insensitive)', async () => {
      const user = userEvent.setup();
      const mockProjects = [
        { CodCli: '1', NomCliente: 'Client A', NomProy: 'Project Alpha', Proyecto: 'PA' },
        { CodCli: '2', NomCliente: 'Client B', NomProy: 'Project Beta', Proyecto: 'PB' },
        { CodCli: '3', NomCliente: 'Client C', NomProy: 'Gamma Project', Proyecto: 'PG' },
      ];
      vi.mocked(useProjects).mockReturnValue({
        data: mockProjects,
        isLoading: false,
        isError: false,
      } as any);
      vi.spyOn(window, 'confirm').mockReturnValue(true);

      render(<ProcessSelector open={true} onOpenChange={() => {}} onSelect={() => {}} />);

      const searchInput = screen.getByPlaceholderText('Buscar proyectos...');

      // Search for "alpha" (partial match on NomProy)
      await user.type(searchInput, 'alpha');
      expect(screen.getByText('Project Alpha')).toBeDefined();
      expect(screen.queryByText('Project Beta')).toBeNull();
      expect(screen.queryByText('Gamma Project')).toBeNull();

      // Clear and search by code "pb"
      await user.click(screen.getByRole('button', { name: /Limpiar búsqueda de proyectos/i }));
      await user.type(searchInput, 'pb');
      expect(screen.getByText('Project Beta')).toBeDefined();
      expect(screen.queryByText('Project Alpha')).toBeNull();

      // Case insensitivity: search for "GAMMA"
      await user.click(screen.getByRole('button', { name: /Limpiar búsqueda de proyectos/i }));
      await user.type(searchInput, 'GAMMA');
      expect(screen.getByText('Gamma Project')).toBeDefined();
    });

    it('should show clear button only when search term is non-empty', async () => {
      const user = userEvent.setup();
      const mockProjects = [
        { CodCli: '1', NomCliente: 'Client A', NomProy: 'Project Alpha', Proyecto: 'PA' },
      ];
      vi.mocked(useProjects).mockReturnValue({
        data: mockProjects,
        isLoading: false,
        isError: false,
      } as any);
      vi.spyOn(window, 'confirm').mockReturnValue(true);

      render(<ProcessSelector open={true} onOpenChange={() => {}} onSelect={() => {}} />);

      const searchInput = screen.getByPlaceholderText('Buscar proyectos...');
      const clearButton = screen.queryByRole('button', { name: /Limpiar búsqueda de proyectos/i });

      expect(clearButton).not.toBeInTheDocument();

      await user.type(searchInput, 'test');
      expect(screen.getByRole('button', { name: /Limpiar búsqueda de proyectos/i })).toBeInTheDocument();
    });

    it('should clear search and show all projects when clear button is clicked', async () => {
      const user = userEvent.setup();
      const mockProjects = [
        { CodCli: '1', NomCliente: 'Client A', NomProy: 'Project Alpha', Proyecto: 'PA' },
        { CodCli: '2', NomCliente: 'Client B', NomProy: 'Project Beta', Proyecto: 'PB' },
      ];
      vi.mocked(useProjects).mockReturnValue({
        data: mockProjects,
        isLoading: false,
        isError: false,
      } as any);
      vi.spyOn(window, 'confirm').mockReturnValue(true);

      render(<ProcessSelector open={true} onOpenChange={() => {}} onSelect={() => {}} />);

      const searchInput = screen.getByPlaceholderText('Buscar proyectos...');
      await user.type(searchInput, 'Alpha');
      expect(screen.queryByText('Project Beta')).toBeNull();

      await user.click(screen.getByRole('button', { name: /Limpiar búsqueda de proyectos/i }));
      expect((searchInput as HTMLInputElement).value).toBe('');
    });

    it('should reset opposite view search term when view changes', async () => {
      const user = userEvent.setup();
      const mockProjects = [
        { CodCli: '1', NomCliente: 'Client A', NomProy: 'Project Alpha', Proyecto: 'PA' },
      ];
      const mockTree = {
        cliente: { codCli: 1, cliente: 'C1', nomCliente: 'Client 1' },
        proyecto: { codCli: 1, proyecto: 1, nomProy: 'P1', cerrado: false, cmmi: false, esCM: false, esPET: false },
        disciplinas: [
          {
            idDisciplina: 10,
            nombre: 'Diseño',
            sinDisciplina: false,
            orden: 1,
            fases: [
              {
                fase: 20,
                nombre: 'Fase 1',
                cerrado: false,
                orden: 1,
                procesos: [
                  { proceso: 123, nombre: 'Proceso A' }
                ]
              }
            ]
          }
        ]
      };

      vi.mocked(useProjects).mockReturnValue({
        data: mockProjects,
        isLoading: false,
        isError: false,
      } as any);

      vi.mocked(useProjectTree).mockReturnValue({
        isLoading: false,
        data: { data: mockTree }
      } as any);

      render(<ProcessSelector open={true} onOpenChange={() => {}} onSelect={() => {}} />);

      // In projects view, type in project search
      const projectSearch = screen.getByPlaceholderText('Buscar proyectos...');
      await user.type(projectSearch, 'alpha');
      expect((projectSearch as HTMLInputElement).value).toBe('alpha');

      // Navigate to processes view (by clicking project)
      await user.click(screen.getByText('Client A'));

      // Now processes search should appear and project search term should be reset
      expect(screen.getByPlaceholderText('Buscar procesos...')).toBeDefined();
      // Check project search is empty (but the input is not in the DOM when view is processes)
      // We can't query it directly; instead we can verify that if we go back, it's empty.
      // But we can test that the opposite view's search was cleared by checking after we go back.
      // However, the spec says "clears the search term of the view being left".
      // So when we left projects view, the projectSearchTerm should be cleared.
      // Let's go back to projects view
      await user.click(screen.getByText('Volver a proyectos'));
      // Now project search input should be present and empty (cleared when going to L2)
      expect((screen.getByPlaceholderText('Buscar proyectos...') as HTMLInputElement).value).toBe('');
    });

    it('should still allow row selection with active filter', async () => {
      const user = userEvent.setup();
      const mockProjects = [
        { CodCli: '1', NomCliente: 'Client A', NomProy: 'Project Alpha', Proyecto: 'PA' },
        { CodCli: '2', NomCliente: 'Client B', NomProy: 'Project Beta', Proyecto: 'PB' },
      ];
      vi.mocked(useProjects).mockReturnValue({
        data: mockProjects,
        isLoading: false,
        isError: false,
      } as any);

      render(<ProcessSelector open={true} onOpenChange={() => {}} onSelect={() => {}} />);

      const searchInput = screen.getByPlaceholderText('Buscar proyectos...');
      await user.type(searchInput, 'alpha');

      // Only one row visible - click it
      const row = screen.getByText('Client A').closest('tr');
      if (!row) throw new Error('Row not found');

      await user.click(row!);

      // Should go to L2 (processes view), not call onSelect
      expect(screen.getByText(/Procesos para: Project Alpha/)).toBeDefined();
    });
  });

  describe('Clear confirmation', () => {
    beforeEach(() => {
      // Reset spies/implementations first: restoreAllMocks() also wipes the
      // module-mock return values, so re-establish them afterwards.
      vi.restoreAllMocks();
      vi.mocked(useProjects).mockReturnValue({
        data: [
          { CodCli: '1', NomCliente: 'Client A', NomProy: 'Project Alpha', Proyecto: 'PA' },
        ],
        isLoading: false,
        isError: false,
      } as any);
      vi.mocked(useProjectTree).mockReturnValue({ isLoading: false } as any);
      // Mock confirm before each test
      vi.spyOn(window, 'confirm').mockReturnValue(true);
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    it('should show confirmation dialog when X button is clicked', async () => {
      const user = userEvent.setup();
      const mockProjects = [
        { CodCli: '1', NomCliente: 'Client A', NomProy: 'Project Alpha', Proyecto: 'PA' },
      ];
      vi.mocked(useProjects).mockReturnValue({
        data: mockProjects,
        isLoading: false,
        isError: false,
      } as any);

      render(<ProcessSelector open={true} onOpenChange={() => {}} onSelect={() => {}} />);

      // Type in search to show X button
      const searchInput = screen.getByPlaceholderText('Buscar proyectos...');
      await user.type(searchInput, 'test');

      // X button should be visible
      const clearButton = screen.getByRole('button', { name: /Limpiar búsqueda de proyectos/i });
      expect(clearButton).toBeInTheDocument();

      // Click X button - should trigger confirmation
      await user.click(clearButton);

      expect(window.confirm).toHaveBeenCalledWith('¿Limpiar valor?');
    });

    it('should clear search value when confirmation is confirmed', async () => {
      const user = userEvent.setup();

      render(<ProcessSelector open={true} onOpenChange={() => {}} onSelect={() => {}} />);

      // Type in search
      const searchInput = screen.getByPlaceholderText('Buscar proyectos...');
      await user.type(searchInput, 'test');
      expect((searchInput as HTMLInputElement).value).toBe('test');

      // Click X button and confirm
      await user.click(screen.getByRole('button', { name: /Limpiar búsqueda de proyectos/i }));

      // Search should be cleared
      expect((searchInput as HTMLInputElement).value).toBe('');
    });

    it('should preserve search value when confirmation is cancelled', async () => {
      const user = userEvent.setup();
      vi.spyOn(window, 'confirm').mockReturnValue(false);

      render(<ProcessSelector open={true} onOpenChange={() => {}} onSelect={() => {}} />);

      // Type in search
      const searchInput = screen.getByPlaceholderText('Buscar proyectos...');
      await user.type(searchInput, 'test');
      expect((searchInput as HTMLInputElement).value).toBe('test');

      // Click X button and cancel
      await user.click(screen.getByRole('button', { name: /Limpiar búsqueda de proyectos/i }));

      // Search value should be preserved
      expect((searchInput as HTMLInputElement).value).toBe('test');
    });

    it('should show confirmation dialog when Escape is pressed on input with value', async () => {
      const user = userEvent.setup();

      render(<ProcessSelector open={true} onOpenChange={() => {}} onSelect={() => {}} />);

      // Type in search
      const searchInput = screen.getByPlaceholderText('Buscar proyectos...');
      await user.type(searchInput, 'test');

      // Press Escape while focused on input
      await user.keyboard('{Escape}');

      expect(window.confirm).toHaveBeenCalledWith('¿Limpiar valor?');
    });

    it('should clear input value on Escape when confirmation is confirmed', async () => {
      const user = userEvent.setup();

      render(<ProcessSelector open={true} onOpenChange={() => {}} onSelect={() => {}} />);

      // Type in search
      const searchInput = screen.getByPlaceholderText('Buscar proyectos...');
      await user.type(searchInput, 'test');
      expect((searchInput as HTMLInputElement).value).toBe('test');

      // Press Escape and confirm
      await user.keyboard('{Escape}');

      // Input should be cleared
      expect((searchInput as HTMLInputElement).value).toBe('');
    });

    it('should preserve input value on Escape when confirmation is cancelled', async () => {
      const user = userEvent.setup();
      vi.spyOn(window, 'confirm').mockReturnValue(false);

      render(<ProcessSelector open={true} onOpenChange={() => {}} onSelect={() => {}} />);

      // Type in search
      const searchInput = screen.getByPlaceholderText('Buscar proyectos...');
      await user.type(searchInput, 'test');
      expect((searchInput as HTMLInputElement).value).toBe('test');

      // Press Escape and cancel
      await user.keyboard('{Escape}');

      // Input value should be preserved
      expect((searchInput as HTMLInputElement).value).toBe('test');
    });

    it('should NOT show confirmation when input is empty on Escape', async () => {
      const user = userEvent.setup();
      vi.spyOn(window, 'confirm').mockReturnValue(true);

      render(<ProcessSelector open={true} onOpenChange={() => {}} onSelect={() => {}} />);

      // Input should be empty
      const searchInput = screen.getByPlaceholderText('Buscar proyectos...');
      expect((searchInput as HTMLInputElement).value).toBe('');

      // Press Escape while focused on empty input
      await user.keyboard('{Escape}');

      // Should NOT show confirmation - just close the dialog normally
      // (The Escape handler should delegate to handleEscape which closes dialog)
      // Window.confirm should NOT have been called
      expect(window.confirm).not.toHaveBeenCalled();

      vi.spyOn(window, 'confirm').mockRestore();
    });

    it('should show clear button on hover when input has value', async () => {
      const user = userEvent.setup();
      const mockProjects = [
        { CodCli: '1', NomCliente: 'Client A', NomProy: 'Project Alpha', Proyecto: 'PA' },
      ];
      vi.mocked(useProjects).mockReturnValue({
        data: mockProjects,
        isLoading: false,
        isError: false,
      } as any);

      render(<ProcessSelector open={true} onOpenChange={() => {}} onSelect={() => {}} />);

      // Type in search to show X button
      const searchInput = screen.getByPlaceholderText('Buscar proyectos...');
      await user.type(searchInput, 'test');

      // X button should be in the document
      const clearButton = screen.getByRole('button', { name: /Limpiar búsqueda de proyectos/i });
      expect(clearButton).toBeInTheDocument();
    });
  });

  describe('Keyboard navigation', () => {
    beforeEach(() => {
      vi.mocked(useProjects).mockReturnValue({
        data: [],
        isLoading: false,
        isError: false,
      } as any);
      vi.mocked(useProjectTree).mockReturnValue({ isLoading: false } as any);
    });

    it('should highlight first row by default when popup opens (L1)', async () => {
      const mockProjects = [
        { CodCli: '1', NomCliente: 'Client A', NomProy: 'Project Alpha', Proyecto: 'PA' },
        { CodCli: '2', NomCliente: 'Client B', NomProy: 'Project Beta', Proyecto: 'PB' },
      ];
      vi.mocked(useProjects).mockReturnValue({
        data: mockProjects,
        isLoading: false,
        isError: false,
      } as any);

      render(<ProcessSelector open={true} onOpenChange={() => {}} onSelect={() => {}} />);

      // First row should have selected state
      const firstRow = screen.getByText('Client A').closest('tr');
      expect(firstRow?.getAttribute('data-state')).toBe('selected');
    });

    it('should navigate down with ArrowDown in L1', async () => {
      const user = userEvent.setup();
      const mockProjects = [
        { CodCli: '1', NomCliente: 'Client A', NomProy: 'Project Alpha', Proyecto: 'PA' },
        { CodCli: '2', NomCliente: 'Client B', NomProy: 'Project Beta', Proyecto: 'PB' },
      ];
      vi.mocked(useProjects).mockReturnValue({
        data: mockProjects,
        isLoading: false,
        isError: false,
      } as any);

      render(<ProcessSelector open={true} onOpenChange={() => {}} onSelect={() => {}} />);

      // Press ArrowDown
      await user.keyboard('{ArrowDown}');

      // Second row should now be selected
      const secondRow = screen.getByText('Client B').closest('tr');
      expect(secondRow?.getAttribute('data-state')).toBe('selected');
    });

    it('should navigate up with ArrowUp in L1', async () => {
      const user = userEvent.setup();
      const mockProjects = [
        { CodCli: '1', NomCliente: 'Client A', NomProy: 'Project Alpha', Proyecto: 'PA' },
        { CodCli: '2', NomCliente: 'Client B', NomProy: 'Project Beta', Proyecto: 'PB' },
      ];
      vi.mocked(useProjects).mockReturnValue({
        data: mockProjects,
        isLoading: false,
        isError: false,
      } as any);

      render(<ProcessSelector open={true} onOpenChange={() => {}} onSelect={() => {}} />);

      // Press ArrowDown twice to go to second row
      await user.keyboard('{ArrowDown}');
      await user.keyboard('{ArrowDown}');

      // Now press ArrowUp to go back
      await user.keyboard('{ArrowUp}');

      // First row should be selected again
      const firstRow = screen.getByText('Client A').closest('tr');
      expect(firstRow?.getAttribute('data-state')).toBe('selected');
    });

    it('should select project and go to L2 on Enter in L1', async () => {
      const user = userEvent.setup();
      const mockProjects = [
        { CodCli: '1', NomCliente: 'Client A', NomProy: 'Project Alpha', Proyecto: 'PA' },
      ];
      vi.mocked(useProjects).mockReturnValue({
        data: mockProjects,
        isLoading: false,
        isError: false,
      } as any);

      const mockTree = {
        cliente: { codCli: 1, cliente: 'C1', nomCliente: 'Client 1' },
        proyecto: { codCli: 1, proyecto: 1, nomProy: 'P1', cerrado: false, cmmi: false, esCM: false, esPET: false },
        disciplinas: [
          {
            idDisciplina: 10,
            nombre: 'Diseño',
            sinDisciplina: false,
            orden: 1,
            fases: [
              {
                fase: 20,
                nombre: 'Fase 1',
                cerrado: false,
                orden: 1,
                procesos: [
                  { proceso: 123, nombre: 'Proceso A' },
                ]
              }
            ]
          }
        ]
      };

      vi.mocked(useProjectTree).mockReturnValue({
        isLoading: false,
        data: { data: mockTree }
      } as any);

      render(<ProcessSelector open={true} onOpenChange={() => {}} onSelect={() => {}} />);

      // Press Enter to select the project
      await user.keyboard('{Enter}');

      // Should switch to processes view
      expect(screen.getByText(/Procesos para: Project Alpha/)).toBeDefined();
    });

    it('should navigate down with ArrowDown in L2', async () => {
      const user = userEvent.setup();
      const mockProjects = [
        { CodCli: '1', NomCliente: 'Client A', NomProy: 'Project Alpha', Proyecto: 'PA' },
      ];
      const mockTree = {
        cliente: { codCli: 1, cliente: 'C1', nomCliente: 'Client 1' },
        proyecto: { codCli: 1, proyecto: 1, nomProy: 'P1', cerrado: false, cmmi: false, esCM: false, esPET: false },
        disciplinas: [
          {
            idDisciplina: 10,
            nombre: 'Diseño',
            sinDisciplina: false,
            orden: 1,
            fases: [
              {
                fase: 20,
                nombre: 'Fase 1',
                cerrado: false,
                orden: 1,
                procesos: [
                  { proceso: 123, nombre: 'Proceso A' },
                  { proceso: 124, nombre: 'Proceso B' }
                ]
              }
            ]
          }
        ]
      };

      vi.mocked(useProjects).mockReturnValue({
        data: mockProjects,
        isLoading: false,
        isError: false,
      } as any);

      vi.mocked(useProjectTree).mockReturnValue({
        isLoading: false,
        data: { data: mockTree }
      } as any);

      render(<ProcessSelector open={true} onOpenChange={() => {}} onSelect={() => {}} />);

      // Navigate to L2
      await user.click(screen.getByText('Client A'));
      expect(screen.getByText(/Procesos para/)).toBeDefined();

      // First process should be selected by default
      const firstRow = screen.getByText('123').closest('tr');
      expect(firstRow?.getAttribute('data-state')).toBe('selected');

      // Press ArrowDown
      await user.keyboard('{ArrowDown}');

      // Second process should be selected
      const secondRow = screen.getByText('124').closest('tr');
      expect(secondRow?.getAttribute('data-state')).toBe('selected');
    });

    it('should select process and call onSelect on Enter in L2', async () => {
      const user = userEvent.setup();
      const onSelect = vi.fn();
      const mockProjects = [
        { CodCli: '1', NomCliente: 'Client A', NomProy: 'Project Alpha', Proyecto: 'PA' },
      ];
      const mockTree = {
        cliente: { codCli: 1, cliente: 'C1', nomCliente: 'Client 1' },
        proyecto: { codCli: 1, proyecto: 1, nomProy: 'P1', cerrado: false, cmmi: false, esCM: false, esPET: false },
        disciplinas: [
          {
            idDisciplina: 10,
            nombre: 'Diseño',
            sinDisciplina: false,
            orden: 1,
            fases: [
              {
                fase: 20,
                nombre: 'Fase 1',
                cerrado: false,
                orden: 1,
                procesos: [
                  { proceso: 123, nombre: 'Proceso A' },
                  { proceso: 124, nombre: 'Proceso B' }
                ]
              }
            ]
          }
        ]
      };

      vi.mocked(useProjects).mockReturnValue({
        data: mockProjects,
        isLoading: false,
        isError: false,
      } as any);

      vi.mocked(useProjectTree).mockReturnValue({
        isLoading: false,
        data: { data: mockTree }
      } as any);

      render(<ProcessSelector open={true} onOpenChange={() => {}} onSelect={onSelect} />);

      // Navigate to L2
      await user.click(screen.getByText('Client A'));

      // Navigate to second process and select
      await user.keyboard('{ArrowDown}');
      await user.keyboard('{Enter}');

      // Should call onSelect with project code and process ID (number)
      expect(onSelect).toHaveBeenCalledWith('PA', '124');
    });

    it('should go back to L1 on Escape in L2', async () => {
      const user = userEvent.setup();
      const mockProjects = [
        { CodCli: '1', NomCliente: 'Client A', NomProy: 'Project Alpha', Proyecto: 'PA' },
      ];
      const mockTree = {
        cliente: { codCli: 1, cliente: 'C1', nomCliente: 'Client 1' },
        proyecto: { codCli: 1, proyecto: 1, nomProy: 'P1', cerrado: false, cmmi: false, esCM: false, esPET: false },
        disciplinas: [
          {
            idDisciplina: 10,
            nombre: 'Diseño',
            sinDisciplina: false,
            orden: 1,
            fases: [
              {
                fase: 20,
                nombre: 'Fase 1',
                cerrado: false,
                orden: 1,
                procesos: [
                  { proceso: 123, nombre: 'Proceso A' },
                ]
              }
            ]
          }
        ]
      };

      vi.mocked(useProjects).mockReturnValue({
        data: mockProjects,
        isLoading: false,
        isError: false,
      } as any);

      vi.mocked(useProjectTree).mockReturnValue({
        isLoading: false,
        data: { data: mockTree }
      } as any);

      render(<ProcessSelector open={true} onOpenChange={() => {}} onSelect={() => {}} />);

      // Go to L2
      await user.click(screen.getByText('Client A'));
      expect(screen.getByText(/Procesos para/)).toBeDefined();

      // Press Escape
      await user.keyboard('{Escape}');

      // Should go back to L1
      expect(screen.getByText('Cliente')).toBeDefined();
      expect(screen.queryByText(/Procesos para/)).toBeNull();
    });

    it('should close popup on Escape in L1 when no selection', async () => {
      const user = userEvent.setup();
      vi.mocked(useProjects).mockReturnValue({
        data: [],
        isLoading: false,
        isError: false,
      } as any);

      const onOpenChange = vi.fn();
      render(<ProcessSelector open={true} onOpenChange={onOpenChange} onSelect={() => {}} />);

      await user.keyboard('{Escape}');

      expect(onOpenChange).toHaveBeenCalledWith(false);
    });

    it('should handle ArrowUp at first row (no change)', async () => {
      const user = userEvent.setup();
      const mockProjects = [
        { CodCli: '1', NomCliente: 'Client A', NomProy: 'Project Alpha', Proyecto: 'PA' },
        { CodCli: '2', NomCliente: 'Client B', NomProy: 'Project Beta', Proyecto: 'PB' },
      ];
      vi.mocked(useProjects).mockReturnValue({
        data: mockProjects,
        isLoading: false,
        isError: false,
      } as any);

      render(<ProcessSelector open={true} onOpenChange={() => {}} onSelect={() => {}} />);

      // First row is already selected, press ArrowUp
      await user.keyboard('{ArrowUp}');

      // First row should still be selected
      const firstRow = screen.getByText('Client A').closest('tr');
      expect(firstRow?.getAttribute('data-state')).toBe('selected');
    });

    it('should navigate with arrow keys filtered by search', async () => {
      const user = userEvent.setup();
      const mockProjects = [
        { CodCli: '1', NomCliente: 'Client A', NomProy: 'Project Alpha', Proyecto: 'PA' },
        { CodCli: '2', NomCliente: 'Client B', NomProy: 'Project Beta', Proyecto: 'PB' },
      ];
      vi.mocked(useProjects).mockReturnValue({
        data: mockProjects,
        isLoading: false,
        isError: false,
      } as any);

      render(<ProcessSelector open={true} onOpenChange={() => {}} onSelect={() => {}} />);

      // Filter to show only Client A
      const searchInput = screen.getByPlaceholderText('Buscar proyectos...');
      await user.type(searchInput, 'alpha');

      // Only one row visible, first row is selected
      const firstRow = screen.getByText('Client A').closest('tr');
      expect(firstRow?.getAttribute('data-state')).toBe('selected');

      // ArrowDown when only one row - should stay
      await user.keyboard('{ArrowDown}');
      expect(screen.getByText('Client A')).toBeDefined();
    });
  });
});

describe('onCreateNew callback', () => {
  beforeEach(() => {
    vi.mocked(useProjects).mockReturnValue({
      data: [{ CodCli: '1', NomCliente: 'Client A', NomProy: 'Project Alpha', Proyecto: 'PA' }],
      isLoading: false,
      isError: false,
    } as any);

    vi.mocked(useProjectTree).mockReturnValue({
      isLoading: false,
      data: {
        data: {
          cliente: { codCli: 1, cliente: 'C1', nomCliente: 'Client 1' },
          proyecto: { codCli: 1, proyecto: 1, nomProy: 'P1', cerrado: false, cmmi: false, esCM: false, esPET: false },
          disciplinas: [
            {
              idDisciplina: 10,
              nombre: 'Diseño',
              sinDisciplina: false,
              orden: 1,
              fases: [
                { fase: 20, nombre: 'Fase 1', cerrado: false, orden: 1, procesos: [{ proceso: 123, nombre: 'Proceso A' }] }
              ]
            }
          ]
        }
      }
    } as any);
  });

  it('should render "Nueva tarea" button in processes view when onCreateNew is provided', () => {
    const onCreateNew = vi.fn();

    render(
      <ProcessSelector
        open={true}
        onOpenChange={() => {}}
        onSelect={() => {}}
        onCreateNew={onCreateNew}
        usuario="TESTUSER"
      />
    );

    // Navigate to processes view
    fireEvent.click(screen.getByText('Client A'));

    expect(screen.getByRole('button', { name: /Nueva tarea/i })).toBeInTheDocument();
  });

  it('should NOT render "Nueva tarea" button when onCreateNew is not provided', () => {
    render(
      <ProcessSelector
        open={true}
        onOpenChange={() => {}}
        onSelect={() => {}}
      />
    );

    // Navigate to processes view
    fireEvent.click(screen.getByText('Client A'));

    expect(screen.queryByRole('button', { name: /Nueva tarea/i })).not.toBeInTheDocument();
  });

  it('should NOT render "Nueva tarea" button in projects view even when onCreateNew is provided', () => {
    const onCreateNew = vi.fn();

    render(
      <ProcessSelector
        open={true}
        onOpenChange={() => {}}
        onSelect={() => {}}
        onCreateNew={onCreateNew}
        usuario="TESTUSER"
      />
    );

    // Stay in projects view (default)
    expect(screen.getByText('Cliente')).toBeDefined();
    expect(screen.queryByRole('button', { name: /Nueva tarea/i })).not.toBeInTheDocument();
  });

  it('should extract phases with correct format and deduplicate by ID', () => {
    // Override mock with tree that has duplicate phase IDs across disciplines
    const multiPhaseTree = {
      cliente: { codCli: 1, cliente: 'C1', nomCliente: 'Client 1' },
      proyecto: { codCli: 1, proyecto: 1, nomProy: 'P1', cerrado: false, cmmi: false, esCM: false, esPET: false },
      disciplinas: [
        {
          idDisciplina: 10,
          nombre: 'Diseño',
          sinDisciplina: false,
          orden: 1,
          fases: [
            { fase: 20, nombre: 'Fase 1', cerrado: false, orden: 1, procesos: [{ proceso: 123, nombre: 'Proceso A' }] },
            { fase: 21, nombre: 'Fase 2', cerrado: false, orden: 2, procesos: [{ proceso: 124, nombre: 'Proceso B' }] }
          ]
        },
        {
          idDisciplina: 11,
          nombre: 'Desarrollo',
          sinDisciplina: false,
          orden: 2,
          fases: [
            // Same fase ID 20 appears in another discipline (dedup)
            { fase: 20, nombre: 'Fase 1', cerrado: false, orden: 1, procesos: [{ proceso: 456, nombre: 'Proceso C' }] },
            { fase: 22, nombre: 'Fase 3', cerrado: false, orden: 2, procesos: [{ proceso: 457, nombre: 'Proceso D' }] }
          ]
        }
      ]
    };

    vi.mocked(useProjectTree).mockReturnValue({
      isLoading: false,
      data: { data: multiPhaseTree }
    } as any);

    const onCreateNew = vi.fn();

    render(
      <ProcessSelector
        open={true}
        onOpenChange={() => {}}
        onSelect={() => {}}
        onCreateNew={onCreateNew}
        usuario="TESTUSER"
      />
    );

    // Navigate to processes view
    fireEvent.click(screen.getByText('Client A'));

    // Click "Nueva tarea"
    const button = screen.getByRole('button', { name: /Nueva tarea/i });
    fireEvent.click(button);

    expect(onCreateNew).toHaveBeenCalledTimes(1);

    const { fases } = onCreateNew.mock.calls[0][0];

    // Should have 3 unique phases (deduplicated from 4)
    expect(fases).toHaveLength(3);

    // Phase 20 should use the FIRST discipline's label
    const fase20 = fases.find((f: { id: string }) => f.id === '20');
    expect(fase20).toBeDefined();
    expect(fase20.label).toBe('Diseño / Fase 1');

    // Phase 21 should be from Diseño
    const fase21 = fases.find((f: { id: string }) => f.id === '21');
    expect(fase21).toBeDefined();
    expect(fase21.label).toBe('Diseño / Fase 2');

    // Phase 22 should be from Desarrollo
    const fase22 = fases.find((f: { id: string }) => f.id === '22');
    expect(fase22).toBeDefined();
    expect(fase22.label).toBe('Desarrollo / Fase 3');
  });

  it('should call onCreateNew with fases, usuario, and projectInfo when Nueva tarea is clicked', async () => {
    const onCreateNew = vi.fn();

    render(
      <ProcessSelector
        open={true}
        onOpenChange={() => {}}
        onSelect={() => {}}
        onCreateNew={onCreateNew}
        usuario="TESTUSER"
      />
    );

    // Navigate to processes view
    fireEvent.click(screen.getByText('Client A'));

    // Click "Nueva tarea"
    const button = screen.getByRole('button', { name: /Nueva tarea/i });
    fireEvent.click(button);

    expect(onCreateNew).toHaveBeenCalledTimes(1);
    expect(onCreateNew).toHaveBeenCalledWith({
      fases: [{ id: '20', label: 'Diseño / Fase 1' }],
      usuario: 'TESTUSER',
      projectInfo: expect.objectContaining({
        CodCli: '1',
        NomCliente: 'Client A',
        NomProy: 'Project Alpha',
        Proyecto: 'PA',
      }),
    });
  });
});

describe('Keyboard UX del diálogo', () => {
  const projects = [
    { CodCli: '1', NomCliente: 'Client A', NomProy: 'Project Alpha', Proyecto: 'PA' },
    { CodCli: '2', NomCliente: 'Client B', NomProy: 'Project Beta', Proyecto: 'PB' },
  ];

  beforeEach(() => {
    vi.mocked(useProjects).mockReturnValue({ data: projects, isLoading: false, isError: false } as any);
    vi.mocked(useProjectTree).mockReturnValue({ isLoading: false } as any);
  });

  it('enfoca el buscador al abrir el diálogo', () => {
    render(<ProcessSelector open={true} onOpenChange={() => {}} onSelect={() => {}} />);

    expect(document.activeElement).toBe(screen.getByPlaceholderText('Buscar proyectos...'));
  });

  it('mantiene visible la fila activa al navegar', () => {
    const scrollSpy = vi.fn();
    Element.prototype.scrollIntoView = scrollSpy;

    try {
      render(<ProcessSelector open={true} onOpenChange={() => {}} onSelect={() => {}} />);

      scrollSpy.mockClear();
      fireEvent.keyDown(window, { key: 'ArrowDown' });

      expect(scrollSpy).toHaveBeenCalledWith({ block: 'nearest' });
    } finally {
      delete (Element.prototype as Partial<Element>).scrollIntoView;
    }
  });

  it('acota el índice activo cuando el filtro deja menos filas', async () => {
    const user = userEvent.setup();
    render(<ProcessSelector open={true} onOpenChange={() => {}} onSelect={() => {}} />);

    await user.keyboard('{ArrowDown}');
    expect(screen.getByText('Client B').closest('tr')?.getAttribute('data-state')).toBe('selected');

    // El filtro deja una sola fila: la activa nunca apunta fuera de la tabla.
    await user.type(screen.getByPlaceholderText('Buscar proyectos...'), 'beta');
    expect(screen.getByText('Client B').closest('tr')?.getAttribute('data-state')).toBe('selected');

    await user.keyboard('{ArrowDown}{ArrowUp}');
    expect(screen.getByText('Client B').closest('tr')?.getAttribute('data-state')).toBe('selected');
  });
});

export {};
