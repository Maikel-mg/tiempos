import { Lightbulb } from 'lucide-react';
import { SidebarMenuButton, SidebarMenuItem } from '@/components/ui/sidebar';
import { cn } from '@/lib/utils';
import { useProposalsContext } from '../ProposalsProvider';

/** Acceso fijo a Propuestas en el grupo inferior de la barra lateral. */
export function ProposalsNavItem() {
  const { proposals, loading, openProposals } = useProposalsContext();
  const count = proposals.length;
  const label = loading
    ? 'Propuestas'
    : `Propuestas, ${count} ${count === 1 ? 'pendiente' : 'pendientes'}`;

  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        onClick={openProposals}
        tooltip="Propuestas"
        aria-label={label}
        data-proposals-access="true"
        className={cn('relative', !loading && count === 0 && 'opacity-60', count > 0 && 'pr-7')}
      >
        <Lightbulb />
        {!loading && count > 0 && (
          <span
            aria-hidden="true"
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-amber-500 px-1.5 text-[10px] font-semibold leading-4 text-white group-data-[collapsible=icon]:right-0.5 group-data-[collapsible=icon]:top-0.5 group-data-[collapsible=icon]:translate-y-0 group-data-[collapsible=icon]:px-1 group-data-[collapsible=icon]:text-[9px]"
          >
            {count}
          </span>
        )}
        <span>Propuestas</span>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}
