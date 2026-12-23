import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface UnsavedChangesDialogProps {
  open: boolean;
  onStay: () => void;
  onDiscard: () => void;
}

export function UnsavedChangesDialog({
  open,
  onStay,
  onDiscard,
}: UnsavedChangesDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(nextOpen) => !nextOpen && onStay()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>¿Descartar cambios sin guardar?</DialogTitle>
          <DialogDescription>
            Hay cambios sin guardar en esta sección. Si continúas, se perderán.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={onStay}>
            Seguir editando
          </Button>
          <Button variant="destructive" onClick={onDiscard}>
            Descartar cambios
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
