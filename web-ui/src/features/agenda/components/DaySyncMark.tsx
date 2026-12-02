import { Check, CircleDashed, CircleDot } from 'lucide-react';
import type { TimeEntry } from '@/features/time-tracker/types';

interface DaySyncMarkProps {
  entries: TimeEntry[];
  onSyncDay?: (ids: string[]) => void;
  /** Texto delante del recuento cuando el marcador lleva nombre, como en el período. */
  label?: string;
}

/**
 * Estado de sincronización de un día en la cabecera, igual en Calendario, Agenda
 * y Timeline: entero, a medias o nada, en un solo indicador. Con pendientes es
 * además el acceso a sincronizar el día; con todo sincronizado, solo informa.
 */
export function DaySyncMark({ entries, onSyncDay, label }: DaySyncMarkProps) {
  if (entries.length === 0) return null;

  const pending = entries.filter((entry) => !entry.synced);
  const syncable = pending.filter((entry) => entry.taskId > 0);
  const blocked = pending.length - syncable.length;
  const done = entries.length - pending.length;

  const { Icon, tone, title } =
    pending.length === 0
      ? {
          Icon: Check,
          tone: 'text-emerald-600 dark:text-emerald-400',
          title: `todo sincronizado (${entries.length})`,
        }
      : pending.length === entries.length
        ? {
            Icon: CircleDashed,
            tone: 'text-muted-foreground',
            title: `${entries.length} sin sincronizar`,
          }
        : {
            Icon: CircleDot,
            tone: 'text-amber-600 dark:text-amber-400',
            title: `${done} de ${entries.length} sincronizados · ${pending.length} pendientes`,
          };

  // La fecha en el DOM permite comprobar en los tests a qué día pertenece la marca.
  const dia = entries[0].date;
  const estado = blocked > 0 ? `${title} · ${blocked} con Tarea local (bloqueado)` : title;
  const className = `inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[11px] ${tone}`;
  const content = (
    <>
      <Icon className="h-3 w-3" aria-hidden="true" />
      {pending.length > 0 && <span>{label ? `${label} (${pending.length})` : pending.length}</span>}
    </>
  );

  if (pending.length === 0 || !onSyncDay) {
    return (
      <span role="img" aria-label={estado} title={estado} data-sync-mark={dia} className={className}>
        {content}
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={(event) => {
        event.stopPropagation();
        onSyncDay(syncable.map((entry) => entry.id));
      }}
      aria-label={estado}
      title={estado}
      data-sync-mark={dia}
      className={`${className} transition hover:bg-muted hover:text-foreground`}
    >
      {content}
    </button>
  );
}
