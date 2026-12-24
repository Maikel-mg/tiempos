import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { wizardConfig } from '@/config/stores';
import { useTimeEntries } from '@/features/time-tracker/hooks/useTimeEntries';
import { useProposals } from '@/features/time-tracker/hooks/useProposals';
import type { TaskProposal } from '@/domain/proposals/task-proposal';
import { TaskProposalModal } from './components/TaskProposalModal';

interface ProposalsContextValue {
  proposals: TaskProposal[];
  loading: boolean;
  openProposals: () => void;
}

const ProposalsContext = createContext<ProposalsContextValue | null>(null);

/**
 * Capa global de Propuestas de Tarea: una sola instancia del modal y del cálculo
 * para toda la app, montada en el shell. Se alimenta de los Registros locales y
 * del umbral configurado, y se mantiene reactiva a la señal de cambios.
 */
export function ProposalsProvider({ children }: { children: ReactNode }) {
  const { entries, updateEntry, loading } = useTimeEntries();
  const { proposalModalOpen, setProposalModalOpen, proposals, handleAcceptProposal } =
    useProposals({ entries, updateEntry });

  // El modal se abre desde varios controles: recuerda cuál para devolverle el foco.
  const openerRef = useRef<HTMLElement | null>(null);
  const openProposals = useCallback(() => {
    const active = document.activeElement;
    openerRef.current = active instanceof HTMLElement && active !== document.body ? active : null;
    setProposalModalOpen(true);
  }, [setProposalModalOpen]);

  useEffect(() => {
    if (proposalModalOpen) return;
    const opener = openerRef.current;
    if (!opener) return;
    openerRef.current = null;
    // Si el control que abrió ya no está en el documento (p. ej. la paleta),
    // el foco vuelve al acceso persistente de Propuestas.
    if (opener.isConnected) opener.focus();
    else document.querySelector<HTMLElement>('[data-proposals-access]')?.focus();
  }, [proposalModalOpen]);

  const value = useMemo<ProposalsContextValue>(
    () => ({
      proposals,
      loading,
      openProposals,
    }),
    [proposals, loading, openProposals],
  );

  const [wizard, setWizard] = useState(() => wizardConfig.get());

  // El modal vive fuera de Configuración: si allí cambia el asistente, se refresca.
  useEffect(() => wizardConfig.subscribe(setWizard), []);

  return (
    <ProposalsContext.Provider value={value}>
      {children}
      <TaskProposalModal
        open={proposalModalOpen}
        onOpenChange={setProposalModalOpen}
        proposals={proposals}
        onAccept={handleAcceptProposal}
        loading={loading}
        config={{
          usuario: wizard?.usuario ?? '',
          fase: wizard?.fase ?? '',
          tipoHora: wizard?.tipoHora ?? '11',
        }}
      />
    </ProposalsContext.Provider>
  );
}

export function useProposalsContext(): ProposalsContextValue {
  const context = useContext(ProposalsContext);
  if (!context) {
    throw new Error('useProposalsContext must be used within a ProposalsProvider');
  }
  return context;
}
