import { useEffect, useMemo, useState } from 'react';
import { wizardConfig } from '@/config/stores';

/**
 * Configuración del asistente que usa el modal de Propuestas. Vive suscrita
 * porque el modal se monta fuera de Configuración y debe reflejar sus cambios.
 */
export function useProposalWizardConfig() {
  const [wizard, setWizard] = useState(() => wizardConfig.get());

  useEffect(() => wizardConfig.subscribe(setWizard), []);

  return useMemo(
    () => ({
      usuario: wizard?.usuario ?? '',
      fase: wizard?.fase ?? '',
      tipoHora: wizard?.tipoHora ?? '11',
    }),
    [wizard],
  );
}
