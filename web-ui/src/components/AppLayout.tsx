import { useState, useEffect } from "react"
import { SidebarProvider } from "@/components/ui/sidebar"
import { AppSidebar } from "@/components/AppSidebar"
import { uiConfig } from "@/config/stores"
import { CommandPaletteProvider } from "@/components/CommandPaletteContext"
import { CommandActionsProvider } from "@/components/CommandActionsContext"
import { CommandPalette } from "@/components/CommandPalette"
import { useGlobalShortcuts } from "@/hooks/useGlobalShortcuts"
import { useLiveTabTitle } from "@/hooks/useLiveTabTitle"
import { WorkReminder } from "@/components/WorkReminder"
import { ProposalsProvider } from "@/features/proposal-ui/ProposalsProvider"

function GlobalShortcuts() {
  useGlobalShortcuts();
  return null;
}

function LiveTabTitle() {
  useLiveTabTitle();
  return null;
}

export function AppLayout({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(() => {
    const config = uiConfig.get();
    return config?.sidebarOpen ?? true;
  })

  useEffect(() => {
    uiConfig.set({ sidebarOpen: open });
  }, [open])

  return (
    <CommandPaletteProvider>
      <CommandActionsProvider>
        <ProposalsProvider>
          <SidebarProvider open={open} onOpenChange={setOpen}>
            <div className="min-h-screen flex flex-grow">
              <AppSidebar open={open} />
              <main className="flex-1 min-w-0 bg-background font-sans">
                {children}
              </main>
            </div>
          </SidebarProvider>
          <CommandPalette />
          <GlobalShortcuts />
          <LiveTabTitle />
          <WorkReminder />
        </ProposalsProvider>
      </CommandActionsProvider>
    </CommandPaletteProvider>
  )
}
