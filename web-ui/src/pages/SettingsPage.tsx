import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Menu, Settings } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import CopiasSection from '@/features/backup/CopiasSection';
import { ImportEntriesCard } from '@/features/time-tracker/components/ImportEntriesCard';
import { VacationsCard } from '@/features/work-calendar/components/VacationsCard';
import { DbConnectionSection } from '@/features/settings/components/DbConnectionSection';
import { NotificationsSection } from '@/features/settings/components/NotificationsSection';
import { ProposalConfigSection } from '@/features/settings/components/ProposalConfigSection';
import { RemindersSection } from '@/features/settings/components/RemindersSection';
import { ScheduleSection } from '@/features/settings/components/ScheduleSection';
import { SettingsNav } from '@/features/settings/components/SettingsNav';
import { UnsavedChangesDialog } from '@/features/settings/components/UnsavedChangesDialog';
import { WizardConfigSection } from '@/features/settings/components/WizardConfigSection';
import { useSettingsForms } from '@/features/settings/hooks/useSettingsForms';
import {
  getLastSettingsSection,
  getSettingsSection,
  resolveSettingsSection,
  setLastSettingsSection,
  type SettingsSectionId,
} from '@/features/settings/lib/settings-sections';
import { requestNavigation, setNavigationGuard } from '@/lib/navigation-guard';

export function SettingsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const forms = useSettingsForms();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState<{ proceed: () => void } | null>(null);
  const [focusRequest, setFocusRequest] = useState<{
    key: number;
    sectionId: SettingsSectionId;
    targetId: string;
  } | null>(null);
  const focusKeyRef = useRef(0);
  const highlightedRef = useRef<HTMLElement | null>(null);

  const rawSection = searchParams.get('section');
  const activeSection = resolveSettingsSection(rawSection, getLastSettingsSection());
  const activeTitle = getSettingsSection(activeSection).title;
  const currentUrl = location.pathname + location.search + location.hash;
  const isDirty = forms.isDirtyFor(activeSection);

  const clearHighlight = useCallback(() => {
    const element = highlightedRef.current;
    if (element) {
      element.classList.remove('settings-target-highlight');
      element.removeAttribute('data-highlighted');
    }
    highlightedRef.current = null;
  }, []);

  const requestFocus = useCallback((sectionId: SettingsSectionId, targetId: string) => {
    focusKeyRef.current += 1;
    setFocusRequest({ key: focusKeyRef.current, sectionId, targetId });
  }, []);

  // Normaliza la URL (sección inválida o ausente) y recuerda la última visitada.
  useEffect(() => {
    if (rawSection !== activeSection) {
      setSearchParams({ section: activeSection }, { replace: true });
    }
    setLastSettingsSection(activeSection);
  }, [rawSection, activeSection, setSearchParams]);

  // Al cambiar de sección se limpia el resaltado anterior antes de aplicar el nuevo.
  useEffect(() => () => clearHighlight(), [clearHighlight]);

  useEffect(() => {
    clearHighlight();
  }, [activeSection, clearHighlight]);

  // Salta al control buscado cuando su sección ya está montada y lo resalta.
  useEffect(() => {
    if (!focusRequest || focusRequest.sectionId !== activeSection) return;
    const element = document.getElementById(focusRequest.targetId);
    setFocusRequest(null);
    if (!element) return;
    clearHighlight();
    if (!element.matches('a[href], button, input, select, textarea, [tabindex]')) {
      element.setAttribute('tabindex', '-1');
    }
    element.focus({ preventScroll: true });
    if (typeof element.scrollIntoView === 'function') {
      element.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
    element.classList.add('settings-target-highlight');
    element.setAttribute('data-highlighted', 'true');
    highlightedRef.current = element;
  }, [focusRequest, activeSection, clearHighlight]);

  // Con cambios sin guardar: confirmación al navegar (anclas, paleta, atajos,
  // Atrás/Adelante y cierre/recarga de pestaña).
  useEffect(() => {
    if (!isDirty) return;
    return setNavigationGuard((target, proceed) => {
      if (target === currentUrl) {
        proceed();
        return;
      }
      setPendingAction({ proceed });
    });
  }, [isDirty, currentUrl]);

  useEffect(() => {
    if (!isDirty) return;
    const handleAnchorClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }
      const target = (event.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!target) return;
      if (target.target && target.target !== '_self') return;
      if (target.hasAttribute('download')) return;
      const url = new URL(target.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      const destination = url.pathname + url.search + url.hash;
      if (destination === currentUrl) return;
      event.preventDefault();
      requestNavigation(destination, () => navigate(destination));
    };
    document.addEventListener('click', handleAnchorClick, true);
    return () => document.removeEventListener('click', handleAnchorClick, true);
  }, [isDirty, currentUrl, navigate]);

  useEffect(() => {
    if (!isDirty) return;
    const currentState = window.history.state;
    const handlePopState = () => {
      const destination =
        window.location.pathname + window.location.search + window.location.hash;
      if (destination === currentUrl) return;
      window.history.replaceState(currentState, '', currentUrl);
      window.dispatchEvent(new PopStateEvent('popstate', { state: currentState }));
      setPendingAction({ proceed: () => navigate(destination) });
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [isDirty, currentUrl, navigate]);

  useEffect(() => {
    if (!isDirty) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  const handleDiscard = () => {
    const action = pendingAction;
    forms.discardDraft(activeSection);
    setPendingAction(null);
    action?.proceed();
  };

  const handleJump = (sectionId: SettingsSectionId, targetId: string) => {
    setDrawerOpen(false);
    if (sectionId === activeSection) {
      requestFocus(sectionId, targetId);
      return;
    }
    const target = `/settings?section=${sectionId}`;
    requestNavigation(target, () => {
      clearHighlight();
      requestFocus(sectionId, targetId);
      navigate(target);
    });
  };

  const renderSection = () => {
    switch (activeSection) {
      case 'preferencias':
        return (
          <WizardConfigSection
            wizardCfg={forms.wizardCfg}
            onWizardChange={forms.setWizardCfg}
            onSave={forms.handleWizardSave}
            onReset={forms.handleWizardReset}
          />
        );
      case 'propuestas':
        return (
          <ProposalConfigSection
            proposalCfg={forms.proposalCfg}
            onProposalChange={forms.setProposalCfg}
            onSave={forms.handleProposalSave}
            onReset={forms.handleProposalReset}
          />
        );
      case 'conexion':
        return (
          <DbConnectionSection
            config={forms.config}
            onConfigChange={forms.setConfig}
            showPassword={forms.showPassword}
            onToggleShowPassword={() => forms.setShowPassword(!forms.showPassword)}
            testMutation={forms.testMutation}
            onTest={() => void forms.handleTest()}
            onSave={forms.handleSave}
            onReset={forms.handleReset}
          />
        );
      case 'horario':
        return (
          <ScheduleSection
            scheduleCfg={forms.scheduleCfg}
            onScheduleChange={forms.setScheduleCfg}
            onSave={forms.handleScheduleSave}
            onReset={forms.handleScheduleReset}
          />
        );
      case 'vacaciones':
        return <VacationsCard />;
      case 'recordatorios':
        return (
          <RemindersSection
            reminderCfg={forms.reminderCfg}
            onReminderChange={forms.setReminderCfg}
            onSave={forms.handleRemindersSave}
            onReset={forms.handleRemindersReset}
          />
        );
      case 'notificaciones':
        return <NotificationsSection />;
      case 'importar':
        return <ImportEntriesCard />;
      case 'copias':
        return <CopiasSection />;
    }
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8">
      <h1 className="text-2xl font-bold mb-6 flex items-center gap-2">
        <Settings className="w-6 h-6" />
        Configuración
      </h1>

      <div className="lg:hidden mb-4">
        <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
          <SheetTrigger asChild>
            <Button variant="outline" className="w-full justify-between">
              <span className="flex items-center gap-2">
                <Menu className="h-4 w-4" aria-hidden="true" />
                Secciones
              </span>
              <span className="text-sm text-muted-foreground">{activeTitle}</span>
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-80 p-0">
            <SheetHeader className="p-4 pb-2 text-left">
              <SheetTitle>Secciones</SheetTitle>
              <SheetDescription>Elige una sección de Configuración.</SheetDescription>
            </SheetHeader>
            <div className="overflow-y-auto px-4 pb-4" style={{ maxHeight: 'calc(100vh - 6rem)' }}>
              {drawerOpen && (
                <SettingsNav
                  activeSection={activeSection}
                  onJump={handleJump}
                  onNavigate={() => setDrawerOpen(false)}
                  onSearchInteraction={clearHighlight}
                />
              )}
            </div>
          </SheetContent>
        </Sheet>
      </div>

      <div className="grid gap-6 lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-8">
        {!drawerOpen && (
          <aside className="hidden lg:block">
            <div className="sticky top-6">
              <SettingsNav
                activeSection={activeSection}
                onJump={handleJump}
                onSearchInteraction={clearHighlight}
              />
            </div>
          </aside>
        )}

        <div className="min-w-0 space-y-4">
          <nav
            aria-label="Migas de pan"
            className="flex items-center gap-2 text-sm text-muted-foreground"
          >
            <Link to="/settings" className="transition-colors hover:text-foreground">
              Configuración
            </Link>
            <span aria-hidden="true">/</span>
            <span aria-current="page" className="font-medium text-foreground">
              {activeTitle}
            </span>
          </nav>
          <section
            id={`settings-section-${activeSection}`}
            aria-label={activeTitle}
            tabIndex={-1}
            onPointerDown={clearHighlight}
            onKeyDown={clearHighlight}
          >
            {renderSection()}
          </section>
        </div>
      </div>

      <UnsavedChangesDialog
        open={pendingAction !== null}
        onStay={() => setPendingAction(null)}
        onDiscard={handleDiscard}
      />
    </div>
  );
}
