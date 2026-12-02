import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useProjects } from '@/features/projects/hooks/use-projects';
import { useProjectTree } from '@/features/projects/hooks/use-project-tree';
import type { ProjectTreeDisciplina, ProjectTreeFase, ProjectTreeProceso, ProjectTreeResponse } from '@/features/projects/types';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Loader2, AlertCircle, X } from 'lucide-react';
import type { Project } from '@/features/projects/types';
import {
  SHORTCUT_PRIORITY,
  registerShortcut,
} from '@/lib/keyboard/shortcutDispatcher';

export interface ProcessSelectorProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (projectCode: string, processName: string) => void;
  onCreateNew?: (data: { fases: Array<{ id: string; label: string }>; usuario: string; projectInfo?: Project }) => void;
  usuario?: string;
  value?: string;
}

/**
 * The `/projects-tree` endpoint returns `{ success, data: ProjectTreeResponse }`,
 * but `useProjectTree`'s declared response type nests `data` one level too deep.
 * Narrow with a runtime guard instead of trusting the (incorrect) declared type.
 */
function isProjectTreeResponse(value: unknown): value is ProjectTreeResponse {
  if (typeof value !== 'object' || value === null) return false;
  if (!('disciplinas' in value)) return false;
  return Array.isArray(value.disciplinas);
}

export function ProcessSelector({ open, onOpenChange, onSelect, onCreateNew, usuario }: ProcessSelectorProps) {
  const [view, setView] = useState<'projects' | 'processes'>('projects');
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [projectSearchTerm, setProjectSearchTerm] = useState('');
  const [processSearchTerm, setProcessSearchTerm] = useState('');
  const [projectSelectedIndex, setProjectSelectedIndex] = useState(0);
  const [processSelectedIndex, setProcessSelectedIndex] = useState(0);
  const projectSearchRef = useRef<HTMLInputElement | null>(null);
  const processSearchRef = useRef<HTMLInputElement | null>(null);
  const activeRowRef = useRef<HTMLTableRowElement | null>(null);
  
  const queryResult = useProjects(usuario ? { usured: usuario } : undefined);
  const projects = (queryResult.data as Project[] | undefined) ?? [];
  const isLoadingProjects = queryResult.isLoading;
  const isErrorProjects = queryResult.isError;

  // Debug logging in development
  if (process.env.NODE_ENV === 'development') {
    console.log('ProcessSelector projects:', projects);
  }

  const { data: treeResponse, isLoading: isLoadingTree, isError: isErrorTree, error: treeError } = useProjectTree({
    codCli: selectedProject?.CodCli || '',
    proyecto: selectedProject?.Proyecto || ''
  });

  // Extract the actual tree data from the response wrapper
  const rawTree = treeResponse?.data;
  const projectTree = isProjectTreeResponse(rawTree)
    ? rawTree
    : { disciplinas: [] as ProjectTreeDisciplina[] };

   const phases = useMemo(() => {
    const disciplinas = projectTree?.disciplinas;
    if (!disciplinas) return [];

    const seen = new Set<string>();
    const result: Array<{ id: string; label: string }> = [];

    disciplinas.forEach((disciplina: ProjectTreeDisciplina) => {
      disciplina.fases.forEach((fase: ProjectTreeFase) => {
        const id = fase.fase.toString();
        if (!seen.has(id)) {
          seen.add(id);
          result.push({
            id,
            label: `${disciplina.nombre} / ${fase.nombre}`
          });
        }
      });
    });

    return result;
  }, [projectTree]);

   const flattenedProcesses = useMemo(() => {
    const disciplinas = projectTree?.disciplinas;
    if (!disciplinas) return [];
     
    const flat: Array<{ id: number; nombre: string; ruta: string }> = [];
     
    disciplinas.forEach((disciplina: ProjectTreeDisciplina) => {
      disciplina.fases.forEach((fase: ProjectTreeFase) => {
        fase.procesos.forEach((proceso: ProjectTreeProceso) => {
          flat.push({
            id: proceso.proceso,
            nombre: proceso.nombre,
            ruta: `${disciplina.nombre} / ${fase.nombre}`
          });
        });
      });
    });
     
    return flat;
  }, [projectTree]);

   const filteredProjects = useMemo(() => {
     if (!projectSearchTerm.trim()) return projects;
     const term = projectSearchTerm.toLowerCase();
     return projects.filter(p =>
       p?.NomProy?.toLowerCase().includes(term) ||
       p?.Proyecto?.toString().toLowerCase().includes(term)
     );
   }, [projects, projectSearchTerm]);

   const filteredProcesses = useMemo(() => {
     if (!processSearchTerm.trim()) return flattenedProcesses;
     const term = processSearchTerm.toLowerCase();
     return flattenedProcesses.filter(proc =>
       proc.id.toString().includes(term) ||
       proc.nombre.toLowerCase().includes(term) ||
       proc.ruta.toLowerCase().includes(term)
     );
   }, [flattenedProcesses, processSearchTerm]);

  const handleEscape = useCallback(() => {
    if (view === 'processes') {
      setView('projects');
      setSelectedProject(null);
    } else {
      onOpenChange(false);
    }
  }, [view, onOpenChange]);

  // Los índices se acotan a la lista visible: si el filtro o la carga dejan
  // menos filas, la selección no puede quedar apuntando fuera de la tabla.
  const activeProjectIndex = Math.min(projectSelectedIndex, Math.max(0, filteredProjects.length - 1));
  const activeProcessIndex = Math.min(processSelectedIndex, Math.max(0, filteredProcesses.length - 1));

  // El buscador de la vista visible recibe el foco: se puede escribir sin ratón.
  useEffect(() => {
    if (!open) return;
    const input = view === 'projects' ? projectSearchRef.current : processSearchRef.current;
    input?.focus();
  }, [open, view]);

  // La fila activa siempre visible dentro del ScrollArea.
  useEffect(() => {
    const row = activeRowRef.current;
    if (row && typeof row.scrollIntoView === 'function') {
      row.scrollIntoView({ block: 'nearest' });
    }
  }, [view, activeProjectIndex, activeProcessIndex]);

  // Reset view when opening
   useEffect(() => {
     if (open) {
       setView('projects');
       setSelectedProject(null);
       setProjectSearchTerm('');
       setProcessSearchTerm('');
       setProjectSelectedIndex(0);
       setProcessSelectedIndex(0);
     }
   }, [open]);

   // When changing views, clear the search term of the view being left
   useEffect(() => {
     if (view === 'processes') {
       // Going from L1 to L2 - clear L1 search
       setProjectSearchTerm('');
     } else {
       // Going from L2 to L1 - clear L2 search
       setProcessSearchTerm('');
     }
   }, [view]);

   // Reset project selection index when filter changes
   useEffect(() => {
     setProjectSelectedIndex(0);
   }, [projectSearchTerm]);

   // Reset process selection index when filter changes
   useEffect(() => {
     setProcessSelectedIndex(0);
   }, [processSearchTerm]);

   const handleProjectClick = (project: Project, _index?: number) => {
     setSelectedProject(project);
     setView('processes');
     setProcessSelectedIndex(0);
   };

    const handleProcessSelect = useCallback((proc: { id: number; nombre: string; ruta: string }) => {
      if (selectedProject) {
        onSelect(selectedProject.Proyecto, proc.id.toString());
      }
    }, [selectedProject, onSelect]);

  // Keyboard navigation handler, registered in the central dispatcher.
  // The dialog scope wins over the table underneath it.
  useEffect(() => {
    if (!open) return;

    const isSearchInput = (event: KeyboardEvent) =>
      event.target instanceof HTMLInputElement;

    return registerShortcut({
      id: 'process-selector',
      priority: SHORTCUT_PRIORITY.dialog,
      match: (event) => {
        return (
          event.key === 'ArrowDown' ||
          event.key === 'ArrowUp' ||
          event.key === 'Enter' ||
          event.key === 'Escape'
        );
      },
      run: (event) => {
        // Escape inside a search input clears it (with confirmation) or closes
        // the dialog when the input is empty. Arrow keys and Enter still drive
        // the list navigation while the input keeps focus.
        if (isSearchInput(event) && event.key === 'Escape') {
          const input = event.target as HTMLInputElement;

          if (input.value) {
            if (window.confirm('¿Limpiar valor?')) {
              if (input.id === 'project-search') {
                setProjectSearchTerm('');
              } else if (input.id === 'process-search') {
                setProcessSearchTerm('');
              }
            }
          } else {
            handleEscape();
          }
          return;
        }

        if (event.key === 'ArrowDown') {
          if (view === 'projects') {
            setProjectSelectedIndex(Math.min(activeProjectIndex + 1, Math.max(0, filteredProjects.length - 1)));
          } else {
            setProcessSelectedIndex(Math.min(activeProcessIndex + 1, Math.max(0, filteredProcesses.length - 1)));
          }
        } else if (event.key === 'ArrowUp') {
          if (view === 'projects') {
            setProjectSelectedIndex(Math.max(activeProjectIndex - 1, 0));
          } else {
            setProcessSelectedIndex(Math.max(activeProcessIndex - 1, 0));
          }
        } else if (event.key === 'Enter') {
          if (view === 'projects' && filteredProjects.length > 0) {
            const project = filteredProjects[activeProjectIndex];
            setSelectedProject(project);
            setView('processes');
            setProcessSelectedIndex(0);
          } else if (view === 'processes' && filteredProcesses.length > 0) {
            const proc = filteredProcesses[activeProcessIndex];
            handleProcessSelect(proc);
          }
        } else if (event.key === 'Escape') {
          handleEscape();
        }
      },
    });
  }, [open, view, filteredProjects, filteredProcesses, activeProjectIndex, activeProcessIndex, handleProcessSelect, handleEscape]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl" onEscapeKeyDown={(event) => event.preventDefault()}>
        <DialogHeader>
          <DialogTitle>Seleccionar ID de Tarea</DialogTitle>
        </DialogHeader>

        <div className="py-4">
          {view === 'projects' ? (
            <div className="space-y-4">
              {isLoadingProjects ? (
                <div className="flex items-center justify-center p-8">
                  <Loader2 className="w-6 h-6 animate-spin mr-2" />
                  <span>Cargando proyectos...</span>
                </div>
              ) : isErrorProjects ? (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertTitle>Error al cargar proyectos</AlertTitle>
                  <AlertDescription>
                    No se pudieron cargar los proyectos. Verifique su configuración de base de datos.
                  </AlertDescription>
                 </Alert>
               ) : (
                 <>
                    <div className="flex items-center gap-2">
                      <Input
                        id="project-search"
                        ref={projectSearchRef}
                        placeholder="Buscar proyectos..."
                        value={projectSearchTerm}
                        onChange={(e) => setProjectSearchTerm(e.target.value)}
                        aria-label="Buscar proyectos por nombre o código"
                        className="max-w-sm"
                      />
                      {projectSearchTerm && (
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => {
                            if (window.confirm('¿Limpiar valor?')) {
                              setProjectSearchTerm('');
                            }
                          }}
                          aria-label="Limpiar búsqueda de proyectos"
                          className="opacity-0 focus:opacity-100 hover:opacity-100"
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                   <ScrollArea className="h-[400px] border rounded-lg">
                     <Table>
                       <TableHeader className="sticky top-0 bg-background z-10">
                         <TableRow>
                           <TableHead>Cliente</TableHead>
                           <TableHead>Proyecto</TableHead>
                           <TableHead>Código</TableHead>
                      </TableRow>
                    </TableHeader>
                      <TableBody>
                        {filteredProjects.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={3} className="text-center py-8 text-muted-foreground">
                              No se encontraron proyectos
                            </TableCell>
                          </TableRow>
                        ) : (
                          filteredProjects.map((project: Project, idx: number) => (
                            <TableRow
                              key={`${project.CodCli}-${project.Proyecto}`}
                              className="cursor-pointer hover:bg-muted/50"
                              data-state={idx === activeProjectIndex ? 'selected' : undefined}
                              ref={idx === activeProjectIndex ? activeRowRef : undefined}
                              onClick={() => handleProjectClick(project, idx)}
                            >
                              <TableCell>{project.NomCliente}</TableCell>
                              <TableCell>{project.NomProy}</TableCell>
                              <TableCell>{project.Proyecto}</TableCell>
                            </TableRow>
                          ))
                        )}
                      </TableBody>
                   </Table>
                 </ScrollArea>
                 </>
               )}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-medium text-sm text-muted-foreground">
                  Procesos para: {selectedProject?.NomProy}
                </h3>
                <button 
                  onClick={() => {
                    setView('projects');
                    setSelectedProject(null);
                  }}
                  className="text-sm text-primary hover:underline"
                >
                  Volver a proyectos
                </button>
              </div>

              {isLoadingTree ? (
                <div className="flex items-center justify-center p-8">
                  <Loader2 className="w-6 h-6 animate-spin mr-2" />
                  <span>Cargando procesos...</span>
                </div>
              ) : isErrorTree ? (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertTitle>Error al cargar los procesos</AlertTitle>
                  <AlertDescription>
                    {treeError instanceof Error ? treeError.message : String(treeError)}
                  </AlertDescription>
                </Alert>
               ) : (
                 <>
                    <div className="flex items-center gap-2">
                      <Input
                        id="process-search"
                        ref={processSearchRef}
                        placeholder="Buscar procesos..."
                        value={processSearchTerm}
                        onChange={(e) => setProcessSearchTerm(e.target.value)}
                        aria-label="Buscar procesos por ID, nombre o ruta"
                        className="max-w-sm"
                      />
                      {processSearchTerm && (
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => {
                            if (window.confirm('¿Limpiar valor?')) {
                              setProcessSearchTerm('');
                            }
                          }}
                          aria-label="Limpiar búsqueda de procesos"
                          className="opacity-0 focus:opacity-100 hover:opacity-100"
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      )}
                      {onCreateNew && (
                        <Button
                          variant="outline"
                          onClick={() => onCreateNew({ fases: phases, usuario: usuario || '', projectInfo: selectedProject || undefined })}
                        >
                          Nueva tarea
                        </Button>
                      )}
                    </div>
                   <ScrollArea className="h-[400px] border rounded-lg">
                     <Table>
                       <TableHeader className="sticky top-0 bg-background z-10">
                         <TableRow>
                           <TableHead className="w-[80px]">ID</TableHead>
                           <TableHead>Proceso</TableHead>
                           <TableHead>Ruta</TableHead>
                      </TableRow>
                    </TableHeader>
                      <TableBody>
                        {filteredProcesses.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={3} className="text-center py-8 text-muted-foreground">
                              No se encontraron procesos
                            </TableCell>
                          </TableRow>
                        ) : (
                          filteredProcesses.map((proc, idx: number) => (
                            <TableRow
                              key={proc.id}
                              className="cursor-pointer hover:bg-muted/50"
                              data-state={idx === activeProcessIndex ? 'selected' : undefined}
                              ref={idx === activeProcessIndex ? activeRowRef : undefined}
                              onClick={() => {
                                setProcessSelectedIndex(idx);
                                handleProcessSelect(proc);
                              }}
                            >
                              <TableCell className="font-mono text-xs">{proc.id}</TableCell>
                              <TableCell>{proc.nombre}</TableCell>
                              <TableCell className="text-muted-foreground text-xs">{proc.ruta}</TableCell>
                            </TableRow>
                          ))
                        )}
                      </TableBody>
                   </Table>
                 </ScrollArea>
                 </>
               )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
