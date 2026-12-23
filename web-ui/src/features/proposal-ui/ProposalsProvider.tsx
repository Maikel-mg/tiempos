import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { wizardConfig } from '@/config/stores';
import { useTimeEntries } from '@/features/time-tracker/hooks/useTimeEntries';
import { useProposals } from '@/features/time-tracker/hooks/useProposals';
import type { TaskProposal } from '@/domain/proposals/task-proposal';
import { TaskProposalModal } from './components/TaskProposalModal';

interface ProposalsContextValue {
  proposals: TaskProposal[];
  proposalModalOpen: boolean;
  openProposals: () => void;
  setProposalModalOpen: (open: boolean) => void;
}

const ProposalsContext = createContext<ProposalsContextValue | null>(null);

/**
 * Capa global de Propuestas de Tarea: una sola instancia del modal y del cálculo
 * para toda la app, montada en el shell. Se alimenta de los Registros locales y
 * del umbral configurado, y se mantiene reactiva a la señal de cambios.
 */
export function ProposalsProvider({ children }: { children: ReactNode }) {
  const { entries, updateEntry } = useTimeEntries();
  const { proposalModalOpen, setProposalModalOpen, proposals, handleAcceptProposal } =
    useProposals({ entries, updateEntry });

  const value = useMemo<ProposalsContextValue>(
    () => ({
      proposals,
      proposalModalOpen,
      openProposals: () => setProposalModalOpen(true),
      setProposalModalOpen,
    }),
    [proposals, proposalModalOpen, setProposalModalOpen],
  );

  const wizard = wizardConfig.get();

  return (
    <ProposalsContext.Provider value={value}>
      {children}
      <TaskProposalModal
        open={proposalModalOpen}
        onOpenChange={setProposalModalOpen}
        proposals={proposals}
        onAccept={handleAcceptProposal}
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
