import * as Notifications from 'expo-notifications';

import type { INotificationTaps, NotificationTapHandlers } from '../../domain/ports/INotificationTaps';
import { opensOf } from './notificationKinds';

/**
 * A tap while the app runs arrives as an event; the tap that launched it has
 * already happened by the time anything listens, and waits as the last
 * response. Both open what was tapped, and each response once: it is
 * cleared when read, and a second report of the same tap is recognised by
 * its date.
 */
export class ExpoNotificationTaps implements INotificationTaps {
  private handled: number | null = null;

  listen(handlers: NotificationTapHandlers): () => void {
    const take = (response: Notifications.NotificationResponse | null): void => {
      const opens = response === null ? null : opensOf(response.notification.request.content.data);

      if (response === null || opens === null) {
        return;
      }

      if (response.notification.date === this.handled) {
        return;
      }

      this.handled = response.notification.date;
      void Notifications.clearLastNotificationResponseAsync().catch(() => undefined);
      handlers[opens]();
    };
    const subscription = Notifications.addNotificationResponseReceivedListener(take);

    void Notifications.getLastNotificationResponseAsync()
      .then(take)
      .catch(() => undefined);

    return () => {
      subscription.remove();
    };
  }
}
