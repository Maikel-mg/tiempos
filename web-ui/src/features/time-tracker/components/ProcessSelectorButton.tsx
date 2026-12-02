import { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { ChevronDown, Search, RefreshCw } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { useProcessCache } from '../hooks/useProcessCache';
import type { Proceso } from '../types';

const MY_DEPARTMENT_ID = 5;

interface ProcessSelectorButtonProps {
  value: Proceso | null;
  onChange: (task: Proceso | null) => void;
  className?: string;
  disabled?: boolean;
}

/**
 * Selector de procesos con popover que muestra:
 * - Búsqueda por nombre, fase, proyecto o cliente
 * - Lista completa de procesos desde el hook useProcessCache
 * - Botón de refresh
 */
export function ProcessSelectorButton({
  value,
  onChange,
  className,
  disabled,
}: ProcessSelectorButtonProps) {
  const { processes, loading, error, refresh } = useProcessCache();
  const [open, setOpen] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showAllDepartments, setShowAllDepartments] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const activeOptionRef = useRef<HTMLButtonElement | null>(null);

  // Filter processes: department first, then search text
  const filteredProcesses = useMemo(() => {
    let result = processes;
    if (!showAllDepartments) {
      result = result.filter((p) => p.departamentoId === MY_DEPARTMENT_ID);
    }
    if (searchText) {
      const lower = searchText.toLowerCase();
      result = result.filter(p =>
        p.nombre.toLowerCase().includes(lower) ||
        (p.faseNombre ?? '').toLowerCase().includes(lower) ||
        (p.proyectoNombre ?? '').toLowerCase().includes(lower) ||
        (p.clienteNombre ?? '').toLowerCase().includes(lower)
      );
    }
    return result;
  }, [processes, searchText, showAllDepartments]);

  // Handle process selection
  const handleSelect = useCallback((process: Proceso) => {
    onChange(process);
    setOpen(false);
    setSearchText('');
  }, [onChange]);

  // La fila activa vuelve arriba cuando cambia el filtro.
  useEffect(() => {
    setActiveIndex(0);
  }, [filteredProcesses]);

  // La fila activa siempre queda visible dentro de la lista con scroll.
  useEffect(() => {
    const option = activeOptionRef.current;
    if (option && typeof option.scrollIntoView === 'function') {
      option.scrollIntoView({ block: 'nearest' });
    }
  }, [activeIndex]);

  /**
   * Patrón combobox: el foco se queda en el buscador y las flechas mueven la
   * fila activa; Enter la elige. Sin esto había que tabular por cada proceso.
   */
  const handleListKeys = useCallback((event: React.KeyboardEvent) => {
    const count = filteredProcesses.length;
    if (count === 0) return;

    if (event.key === 'Enter') {
      event.preventDefault();
      handleSelect(filteredProcesses[Math.min(activeIndex, count - 1)]);
      return;
    }

    const last = count - 1;
    let next: number | null = null;
    if (event.key === 'ArrowDown') next = activeIndex + 1;
    else if (event.key === 'ArrowUp') next = activeIndex - 1;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = last;

    if (next === null) return;
    event.preventDefault();
    setActiveIndex(Math.min(Math.max(next, 0), last));
  }, [filteredProcesses, activeIndex, handleSelect]);

  // Handle refresh
  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      await refresh();
    } finally {
      setIsRefreshing(false);
    }
  }, [refresh]);

  // Handle open/close
  const handleOpenChange = useCallback((isOpen: boolean) => {
    if (disabled) return;
    setOpen(isOpen);
    if (!isOpen) {
      setSearchText('');
    }
  }, [disabled]);

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className={`justify-between ${className}`}
          disabled={disabled}
        >
          {value ? (
            <span className="truncate">{value.nombre}</span>
          ) : (
            <span className="text-muted-foreground">Seleccionar proceso...</span>
          )}
          <ChevronDown className="w-4 h-4 ml-2 flex-shrink-0" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[480px] p-0" align="start">
        {/* Header with department filter and refresh */}
        <div className="flex items-center justify-between p-2 border-b">
          <div className="flex items-center gap-2 px-2">
            <Switch
              id="dept-filter-popover"
              checked={showAllDepartments}
              onCheckedChange={setShowAllDepartments}
              className="scale-75 origin-left"
            />
            <label htmlFor="dept-filter-popover" className="text-xs text-muted-foreground cursor-pointer whitespace-nowrap">
              {showAllDepartments ? 'Todos' : 'Mi dpto'}
            </label>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={handleRefresh}
            disabled={isRefreshing}
            title="Actualizar lista"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
          </Button>
        </div>

        {/* Search input */}
        <div className="p-2 border-b">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Buscar por nombre, fase, proyecto o cliente..."
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              onKeyDown={handleListKeys}
              className="pl-10"
              autoFocus
              role="combobox"
              aria-expanded
              aria-autocomplete="list"
              aria-controls="process-listbox"
              aria-activedescendant={
                filteredProcesses.length > 0
                  ? `process-option-${filteredProcesses[Math.min(activeIndex, filteredProcesses.length - 1)].proceso}`
                  : undefined
              }
            />
          </div>
        </div>

        <div
          id="process-listbox"
          role="listbox"
          aria-label="Procesos"
          className="max-h-[320px] overflow-y-auto"
          onKeyDown={handleListKeys}
        >
          {loading ? (
            <p className="p-4 text-sm text-muted-foreground text-center">Cargando...</p>
          ) : error ? (
            <p className="p-4 text-sm text-destructive text-center">{error}</p>
          ) : filteredProcesses.length === 0 ? (
            <p className="p-4 text-sm text-muted-foreground text-center">
              {searchText ? 'No se encontraron procesos' : 'No hay procesos disponibles'}
            </p>
          ) : (
            filteredProcesses.map((process, index) => (
              <button
                key={process.proceso}
                id={`process-option-${process.proceso}`}
                type="button"
                role="option"
                aria-selected={index === activeIndex}
                tabIndex={-1}
                ref={index === activeIndex ? activeOptionRef : undefined}
                className={`w-full px-3 py-2 text-left hover:bg-muted transition-colors flex flex-col gap-0.5 ${
                  index === activeIndex ? 'bg-muted' : ''
                }`}
                onClick={() => handleSelect(process)}
              >
                <span className="font-medium truncate">{process.nombre}</span>
                <span className="text-xs text-muted-foreground">
                  ID: {process.proceso}
                  {process.faseNombre && ` · ${process.faseNombre}`}
                  {process.proyectoNombre && ` · ${process.proyectoNombre}`}
                  {process.clienteNombre && ` · ${process.clienteNombre}`}
                  {process.pendiente && ' · pendiente (aún no existe en la BD)'}
                </span>
              </button>
            ))
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
