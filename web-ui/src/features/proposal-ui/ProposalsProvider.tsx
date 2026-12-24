import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useTimeEntries } from '@/features/time-tracker/hooks/useTimeEntries';
import { useProposals } from '@/features/time-tracker/hooks/useProposals';
import type { TaskProposal } from '@/domain/proposals/task-proposal';
import { TaskProposalModal } from './components/TaskProposalModal';
import { useProposalWizardConfig } from './hooks/useProposalWizardConfig';
import { useProposalsOpener } from './hooks/useProposalsOpener';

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
  const openProposals = useProposalsOpener(proposalModalOpen, setProposalModalOpen);
  const wizardConfig = useProposalWizardConfig();

  const value = useMemo<ProposalsContextValue>(
    () => ({
      proposals,
      loading,
      openProposals,
    }),
    [proposals, loading, openProposals],
  );

  return (
    <ProposalsContext.Provider value={value}>
      {children}
      <TaskProposalModal
        open={proposalModalOpen}
        onOpenChange={setProposalModalOpen}
        proposals={proposals}
        onAccept={handleAcceptProposal}
        loading={loading}
        config={wizardConfig}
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
