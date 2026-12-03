import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

/** Un grupo de atajos: pares `[teclas, qué hacen]`. */
export interface ShortcutGroup {
  title: string;
  keys: Array<[string, string]>;
}

interface ShortcutsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  groups: ShortcutGroup[];
}

/**
 * Chuleta de atajos de una pantalla, la que abre `?`. Vive en shared para que
 * cada pantalla declare sólo sus grupos y todas se lean igual.
 */
export function ShortcutsDialog({ open, onOpenChange, title, groups }: ShortcutsDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            Funcionan cuando el foco no está en un campo de texto. Pulsa Esc para salir de un campo.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-6 sm:grid-cols-3">
          {groups.map((group) => (
            <div key={group.title}>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {group.title}
              </h3>
              <ul className="space-y-1.5">
                {group.keys.map(([keys, description]) => (
                  <li key={keys} className="flex items-baseline gap-2 text-sm">
                    <kbd className="shrink-0 rounded border bg-muted px-1.5 py-0.5 font-mono text-[11px]">
                      {keys}
                    </kbd>
                    <span className="text-muted-foreground">{description}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
