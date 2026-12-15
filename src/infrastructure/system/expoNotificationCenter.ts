import * as Notifications from 'expo-notifications';

import type { NotificationCenter } from './NotificationCenter';
import { AFFIRMATION_ID, kindOf, LETTER_ID, OPENS_AFFIRMATION, OPENS_LETTER } from './notificationKinds';

/** The phone's own notifications, as the reminders, the affirmation and the letter need them. */
export function expoNotificationCenter(): NotificationCenter {
  /*
   * Without a handler iOS shows nothing while the app is on screen, and the
   * person who just set a reminder two minutes ahead to see it work is
   * exactly the person looking at the app when it fires. Banner only, no
   * sound: they are already in the journal.
   */
  Notifications.setNotificationHandler({
    handleNotification: () =>
      Promise.resolve({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: false,
        shouldSetBadge: false,
      }),
  });

  return {
    /*
     * Asked for only when there is something to deliver. Requesting
     * permission at launch, before the person has asked to be reminded of
     * anything, is how an app teaches someone to say no to it.
     */
    async granted() {
      const existing = await Notifications.getPermissionsAsync();

      if (existing.granted) {
        return true;
      }

      if (!existing.canAskAgain) {
        return false;
      }

      return (await Notifications.requestPermissionsAsync()).granted;
    },
    async cancel(kind) {
      const pending = await Notifications.getAllScheduledNotificationsAsync();

      for (const request of pending) {
        if (kindOf(request.identifier) === kind) {
          await Notifications.cancelScheduledNotificationAsync(request.identifier);
        }
      }
    },
    async scheduleAt(date, text) {
      await Notifications.scheduleNotificationAsync({
        content: { title: text.title, body: text.body },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date },
      });
    },
    async scheduleAffirmation(date, text) {
      await Notifications.scheduleNotificationAsync({
        identifier: `${AFFIRMATION_ID}-${date.getTime()}`,
        content: { title: text.title, body: text.body, data: OPENS_AFFIRMATION },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date },
      });
    },
    async scheduleLetter(date, text) {
      await Notifications.scheduleNotificationAsync({
        identifier: `${LETTER_ID}-${date.getTime()}`,
        content: { title: text.title, body: text.body, data: OPENS_LETTER },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date },
      });
    },
  };
}
