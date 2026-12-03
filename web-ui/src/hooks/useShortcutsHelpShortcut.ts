import { useEffect, useRef } from 'react';
import { shouldInterceptTableKeys } from '@/lib/keyboard-utils';
import { SHORTCUT_PRIORITY, bareKey, registerShortcut } from '@/lib/keyboard/shortcutDispatcher';

/**
 * `?` abre la chuleta de atajos de la pantalla, igual que en la Agenda. La
 * registra cada pantalla con su propio diálogo: el despachador sólo admite una.
 */
export function useShortcutsHelpShortcut(onShow: () => void) {
  const showRef = useRef(onShow);
  showRef.current = onShow;

  useEffect(() => {
    return registerShortcut({
      id: 'shortcuts.help',
      priority: SHORTCUT_PRIORITY.table,
      when: () => shouldInterceptTableKeys(),
      match: bareKey('?'),
      run: () => showRef.current(),
    });
  }, []);
}
