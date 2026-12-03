import { ShortcutsDialog, type ShortcutGroup } from '@/components/shared/ShortcutsDialog';

interface AgendaShortcutsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const GROUPS: ShortcutGroup[] = [
  {
    title: 'Período',
    keys: [
      ['← →', 'Día o semana anterior / siguiente'],
      ['T', 'Hoy'],
      ['W', 'Alterna día / semana'],
      ['F', 'Foco en el selector de fechas'],
      ['M', 'Marcajes del día en curso'],
    ],
  },
  {
    title: 'Vistas',
    keys: [
      ['V', 'Rota a la siguiente vista'],
      ['1 2 3', 'Calendario, Agenda, Timeline'],
      ['N', 'Nuevo Registro de tiempo al final del día'],
    ],
  },
  {
    title: 'Entradas del día',
    keys: [
      ['↑ ↓', 'Entrada anterior / siguiente'],
      ['Home End', 'Primera / última'],
      ['Esc', 'Quitar la selección'],
      ['E', 'Editar'],
      ['D', 'Duplicar'],
      ['R', 'Play'],
      ['G', 'Guardar (sincronizar)'],
      ['S', 'Dividir'],
      ['Supr', 'Eliminar'],
    ],
  },
];

/** Chuleta de atajos de la Agenda. */
export function AgendaShortcutsDialog({ open, onOpenChange }: AgendaShortcutsDialogProps) {
  return (
    <ShortcutsDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Atajos de la Agenda"
      groups={GROUPS}
    />
  );
}
