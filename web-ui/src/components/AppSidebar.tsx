import { NavLink } from "react-router-dom"
import {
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
} from "lucide-react"
import { ThemeToggle } from "@/components/ThemeToggle"
import { ProposalsNavItem } from "@/features/proposal-ui/components/ProposalsNavItem"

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

export function AppSidebar({ open }: { open: boolean }) {
  return (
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
                  <NavLink to={item.url} className="w-full" end={item.url === "/"}>
                    {({ isActive }) => (
                      <SidebarMenuButton isActive={isActive} tooltip={item.title}>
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
                  <NavLink to={item.url} className="w-full" end={item.url === "/settings"}>
                    {({ isActive }) => (
                      <SidebarMenuButton isActive={isActive} tooltip={item.title}>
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
  )
}
