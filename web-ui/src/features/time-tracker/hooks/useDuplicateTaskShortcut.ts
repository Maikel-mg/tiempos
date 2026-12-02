import { useEffect, useRef } from 'react';
import { shouldInterceptTableKeys } from '@/lib/keyboard-utils';
import { SHORTCUT_PRIORITY, bareKey, registerShortcut } from '@/lib/keyboard/shortcutDispatcher';

interface UseDuplicateTaskShortcutParams<T> {
  activeItem: T | null;
  onDuplicate: (item: T) => void;
  isEnabled?: boolean;
}

/**
 * `D` sobre la tarea activa la abre como plantilla: el alta se rellena con su
 * nombre y su fase, y sólo se inserta al guardar. Mismo atajo que duplicar un
 * Registro de tiempo en la Agenda.
 */
export function useDuplicateTaskShortcut<T>({
  activeItem,
  onDuplicate,
  isEnabled = true,
}: UseDuplicateTaskShortcutParams<T>) {
  const itemRef = useRef(activeItem);
  itemRef.current = activeItem;
  const duplicateRef = useRef(onDuplicate);
  duplicateRef.current = onDuplicate;
  const enabledRef = useRef(isEnabled);
  enabledRef.current = isEnabled;

  useEffect(() => {
    return registerShortcut({
      id: 'mis-tareas.duplicar',
      priority: SHORTCUT_PRIORITY.table,
      when: () => enabledRef.current && itemRef.current !== null && shouldInterceptTableKeys(),
      match: bareKey('d'),
      run: () => {
        const item = itemRef.current;
        if (item) duplicateRef.current(item);
      },
    });
  }, []);
}
