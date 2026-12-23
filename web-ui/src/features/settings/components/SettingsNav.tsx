import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlarmClock,
  Archive,
  Bell,
  Clock,
  Database,
  Lightbulb,
  Palmtree,
  Search,
  Upload,
  User,
  type LucideIcon,
} from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { isEditableElement } from '@/lib/keyboard-utils';
import { searchSettings } from '../lib/settings-search';
import {
  SETTINGS_GROUPS,
  getSettingsSection,
  type SettingsSectionId,
} from '../lib/settings-sections';

const SECTION_ICONS: Record<SettingsSectionId, LucideIcon> = {
  preferencias: User,
  propuestas: Lightbulb,
  conexion: Database,
  horario: Clock,
  vacaciones: Palmtree,
  recordatorios: AlarmClock,
  notificaciones: Bell,
  importar: Upload,
  copias: Archive,
};

interface SettingsNavProps {
  activeSection: SettingsSectionId;
  onJump: (sectionId: SettingsSectionId, targetId: string) => void;
  onNavigate?: () => void;
  onSearchInteraction?: () => void;
}

export function SettingsNav({
  activeSection,
  onJump,
  onNavigate,
  onSearchInteraction,
}: SettingsNavProps) {
  const [query, setQuery] = useState('');
  const [resultsOpen, setResultsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const groups = useMemo(() => searchSettings(query), [query]);
  const flatItems = useMemo(
    () => groups.flatMap((group) => group.items.map((item) => ({ ...item, group }))),
    [groups],
  );

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.key === '/' &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        !isEditableElement(document.activeElement)
      ) {
        event.preventDefault();
        inputRef.current?.focus();
        return;
      }
      if (
        event.key === 'Escape' &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        !document.querySelector('[role="dialog"][data-state="open"], [cmdk-dialog]') &&
        (query !== '' || resultsOpen)
      ) {
        setQuery('');
        setResultsOpen(false);
        onSearchInteraction?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [query, resultsOpen, onSearchInteraction]);

  const changeQuery = (value: string) => {
    setQuery(value);
    setResultsOpen(value.trim() !== '');
    setActiveIndex(0);
    onSearchInteraction?.();
  };

  const activate = (item: (typeof flatItems)[number]) => {
    setResultsOpen(false);
    onJump(item.sectionId, item.targetId);
  };

  const handleInputKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      if (query !== '') {
        event.preventDefault();
        event.stopPropagation();
        setQuery('');
        setResultsOpen(false);
        onSearchInteraction?.();
      }
      return;
    }
    if (!resultsOpen || flatItems.length === 0) return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((index) => (index + 1) % flatItems.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((index) => (index - 1 + flatItems.length) % flatItems.length);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const chosen = flatItems[Math.min(activeIndex, flatItems.length - 1)];
      if (chosen) activate(chosen);
    }
  };

  const showResults = resultsOpen && query.trim() !== '';
  const activeOptionId =
    showResults && flatItems[activeIndex] ? `settings-search-option-${activeIndex}` : undefined;

  return (
    <nav aria-label="Secciones de Configuración" className="space-y-4">
      <div className="relative space-y-2">
        <Label htmlFor="settings-search" className="sr-only">
          Buscar ajustes
        </Label>
        <div className="relative">
          <Search
            className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            ref={inputRef}
            id="settings-search"
            type="text"
            role="combobox"
            aria-label="Buscar ajustes"
            aria-expanded={showResults}
            aria-controls="settings-search-results"
            aria-activedescendant={activeOptionId}
            aria-autocomplete="list"
            placeholder="Buscar ajustes…"
            value={query}
            onChange={(event) => changeQuery(event.target.value)}
            onKeyDown={handleInputKeyDown}
            className="pl-9 pr-9"
          />
          <kbd
            aria-hidden="true"
            className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded border border-border bg-muted px-1.5 text-[10px] font-medium text-muted-foreground"
          >
            /
          </kbd>
        </div>

        {showResults && (
          <div
            id="settings-search-results"
            role="listbox"
            aria-label="Resultados de búsqueda"
            className="absolute left-0 right-0 z-30 max-h-80 overflow-y-auto rounded-md border border-border bg-popover p-1 text-popover-foreground shadow-md"
          >
            {groups.length === 0 ? (
              <p role="status" className="px-2 py-3 text-sm text-muted-foreground">
                Sin resultados
              </p>
            ) : (
              groups.map((group) => {
                const headingId = `settings-search-group-${group.sectionId}`;
                return (
                  <div
                    key={group.sectionId}
                    role="group"
                    aria-labelledby={headingId}
                    className="py-1"
                  >
                    <div
                      id={headingId}
                      className="px-2 py-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground"
                    >
                      {group.sectionTitle}
                    </div>
                    {group.items.map((item) => {
                      const index = flatItems.findIndex((entry) => entry.id === item.id);
                      const selected = index === activeIndex;
                      return (
                        <button
                          key={item.id}
                          id={`settings-search-option-${index}`}
                          type="button"
                          role="option"
                          aria-selected={selected}
                          onMouseDown={(event) => event.preventDefault()}
                          onMouseEnter={() => setActiveIndex(index)}
                          onClick={() => activate(flatItems[index])}
                          className={`flex w-full items-center rounded-sm px-2 py-1.5 text-left text-sm transition-colors ${
                            selected ? 'bg-accent text-accent-foreground' : 'hover:bg-accent'
                          }`}
                        >
                          {item.label}
                        </button>
                      );
                    })}
                  </div>
                );
              })
            )}
          </div>
        )}
        <p aria-live="polite" className="sr-only">
          {showResults
            ? groups.length === 0
              ? 'Sin resultados'
              : `${flatItems.length} resultados`
            : ''}
        </p>
      </div>

      <div className="space-y-4">
        {SETTINGS_GROUPS.map((group) => {
          const headingId = `settings-group-${group.id}`;
          return (
            <div key={group.id} className="space-y-1">
              <h3
                id={headingId}
                className="px-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground"
              >
                {group.title}
              </h3>
              <ul aria-labelledby={headingId} className="space-y-0.5">
                {group.sections.map((sectionId) => {
                  const section = getSettingsSection(sectionId);
                  const Icon = SECTION_ICONS[sectionId];
                  const active = sectionId === activeSection;
                  return (
                    <li key={sectionId}>
                      <Link
                        to={`/settings?section=${sectionId}`}
                        aria-current={active ? 'page' : undefined}
                        onClick={(event) => {
                          if (!event.defaultPrevented) onNavigate?.();
                        }}
                        className={`flex items-center gap-2 rounded-md px-2 py-1.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                          active
                            ? 'bg-accent font-medium text-accent-foreground'
                            : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground'
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>{section.title}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </div>
    </nav>
  );
}
