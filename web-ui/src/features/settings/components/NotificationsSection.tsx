import { Bell } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useNotificationPermission } from '@/hooks/useNotificationPermission';
import { showReminderNotification } from '@/lib/notifications';

export function NotificationsSection() {
  const notifications = useNotificationPermission();

  const handleNotificationsEnable = () => {
    void notifications.request();
  };

  const handleNotificationsTest = async () => {
    const shown = await showReminderNotification({
      title: 'Prueba de recordatorio',
      body: 'Si ves esto, los avisos del timer van a llegar aunque la app esté de fondo.',
      tag: 'timer-test',
    });

    if (shown) {
      toast.success('Notificación enviada', {
        description: 'Debería aparecerte ahora, aunque esta pestaña esté de fondo.',
      });
      return;
    }

    toast.error('No se pudo enviar', {
      description: 'Revisá el permiso de notificaciones de este sitio.',
    });
  };

  const notificationsStatus = (() => {
    switch (notifications.support) {
      case 'granted':
        return { label: 'Concedidas', hint: 'Los recordatorios llegan aunque la app esté de fondo.' };
      case 'denied':
        return {
          label: 'Bloqueadas',
          hint: 'Desbloquealas desde el candado de la barra de direcciones y recargá la página.',
        };
      case 'default':
        return {
          label: 'Sin pedir',
          hint: 'Con la app de fondo un toast no se ve: hace falta el permiso para que el aviso te llegue.',
        };
      default:
        return { label: 'No soportadas', hint: 'Este navegador no expone la API de notificaciones.' };
    }
  })();

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Bell className="w-5 h-5" />
          Notificaciones
        </CardTitle>
        <CardDescription>
          Con la app de fondo un aviso dentro de la página no se ve. Para que el recordatorio te
          llegue igual hace falta el permiso del navegador.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_auto] md:items-start md:gap-6">
          <div className="space-y-1">
            <div id="notification-status" tabIndex={-1} className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">Estado:</span>
              <span className="text-sm font-medium">{notificationsStatus.label}</span>
            </div>
            <p className="text-sm text-muted-foreground">{notificationsStatus.hint}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              id="notifications-enable-button"
              variant="outline"
              onClick={handleNotificationsEnable}
              disabled={
                notifications.support === 'granted' || notifications.support === 'unsupported'
              }
            >
              Activar notificaciones
            </Button>
            <Button
              id="notifications-test-button"
              variant="ghost"
              onClick={() => void handleNotificationsTest()}
              disabled={notifications.support !== 'granted'}
            >
              Enviar de prueba
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
