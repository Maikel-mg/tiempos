import { useState, useEffect } from "react"
import { NavLink } from "react-router-dom"
import {
  SidebarProvider,
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarTrigger,
  SidebarGroup,
  SidebarGroupContent,
} from "@/components/ui/sidebar"
import {
  CalendarDays,
  CalendarRange,
  LayoutDashboard,
  Timer,
  Clock,
  FolderOpen,
  Settings,
  ListTodo,
  Lightbulb,
} from "lucide-react"
import { ThemeToggle } from "@/components/ThemeToggle"
import { uiConfig } from "@/config/stores"
import { cn } from "@/lib/utils"
import { CommandPaletteProvider } from "@/components/CommandPaletteContext"
import { CommandActionsProvider } from "@/components/CommandActionsContext"
import { CommandPalette } from "@/components/CommandPalette"
import { useGlobalShortcuts } from "@/hooks/useGlobalShortcuts"
import { useLiveTabTitle } from "@/hooks/useLiveTabTitle"
import { WorkReminder } from "@/components/WorkReminder"
import { ProposalsProvider, useProposalsContext } from "@/features/proposal-ui/ProposalsProvider"

const mainNavItems = [
  {
    title: "Agenda",
    url: "/",
    icon: CalendarRange,
  },
  {
    title: "Dashboard",
    url: "/dashboard",
    icon: LayoutDashboard,
  },
  {
    title: "Mi TimeTracker",
    url: "/time-tracker",
    icon: Clock,
  },
  {
    title: "Proyectos",
    url: "/projects",
    icon: FolderOpen,
  },
  {
    title: "Mis Tareas",
    url: "/my-tasks",
    icon: ListTodo,
  },
  {
    title: "Calendario laboral",
    url: "/calendario-laboral",
    icon: CalendarDays,
  },
]

const settingsNavItems = [
  {
    title: "Configuración",
    url: "/settings",
    icon: Settings,
  },
]

function ProposalsNavItem() {
  const { proposals, loading, openProposals } = useProposalsContext()
  const count = proposals.length
  const label = loading
    ? 'Propuestas, cargando'
    : `Propuestas, ${count} ${count === 1 ? 'pendiente' : 'pendientes'}`

  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        onClick={openProposals}
        tooltip="Propuestas"
        aria-label={label}
        data-proposals-access="true"
        className={cn('relative', !loading && count === 0 && 'opacity-60')}
      >
        <Lightbulb />
        <span>Propuestas</span>
        {!loading && count > 0 && (
          <span
            aria-hidden="true"
            className="ml-auto rounded-full bg-amber-500 px-1.5 text-[10px] font-semibold leading-4 text-white group-data-[collapsible=icon]:absolute group-data-[collapsible=icon]:right-0.5 group-data-[collapsible=icon]:top-0.5 group-data-[collapsible=icon]:ml-0 group-data-[collapsible=icon]:px-1 group-data-[collapsible=icon]:text-[9px]"
          >
            {count}
          </span>
        )}
      </SidebarMenuButton>
    </SidebarMenuItem>
  )
}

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
            <Sidebar collapsible="icon" className="border-r border-border/50">
            <SidebarHeader>
              {open ? (
                <div className="flex items-center justify-between gap-2 p-2">
                  <div className="flex items-center gap-1">
                    <Timer className="w-5 h-5 text-primary" />
                    <div className="flex flex-col">
                      <span className="font-bold text-sm">Chronos</span>
                      <span className="text-xs text-muted-foreground">Time Tracker</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <SidebarTrigger className="h-5 w-5 p-1" />
                    <ThemeToggle className="!h-7 !w-7" />
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-1 p-1">
                  <Timer className="w-5 h-5 text-primary" />
                  <SidebarTrigger className="h-5 w-5 p-1" />
                  <ThemeToggle className="!h-7 !w-7" />
                </div>
              )}
            </SidebarHeader>
              <SidebarContent>
                <SidebarGroup>
                  <SidebarGroupContent>
                    <SidebarMenu>
                      {mainNavItems.map((item) => (
                        <SidebarMenuItem key={item.url}>
                          <NavLink
                            to={item.url}
                            className="w-full"
                            end={item.url === "/"}
                          >
                            {({ isActive }) => (
                              <SidebarMenuButton
                                isActive={isActive}
                                tooltip={item.title}
                              >
                                <item.icon />
                                <span>{item.title}</span>
                              </SidebarMenuButton>
                            )}
                          </NavLink>
                        </SidebarMenuItem>
                      ))}
                    </SidebarMenu>
                  </SidebarGroupContent>
                </SidebarGroup>
                <SidebarGroup className="mt-auto">
                  <SidebarGroupContent>
                    <SidebarMenu>
                      <ProposalsNavItem />
                      {/* Vacaciones (ítem 3): acceso rápido va aquí, entre Propuestas y Configuración. */}
                      {settingsNavItems.map((item) => (
                        <SidebarMenuItem key={item.url}>
                          <NavLink
                            to={item.url}
                            className="w-full"
                            end={item.url === "/settings"}
                          >
                            {({ isActive }) => (
                              <SidebarMenuButton
                                isActive={isActive}
                                tooltip={item.title}
                              >
                                <item.icon />
                                <span>{item.title}</span>
                              </SidebarMenuButton>
                            )}
                          </NavLink>
                        </SidebarMenuItem>
                      ))}
                    </SidebarMenu>
                  </SidebarGroupContent>
                </SidebarGroup>
              </SidebarContent>
            </Sidebar>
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
