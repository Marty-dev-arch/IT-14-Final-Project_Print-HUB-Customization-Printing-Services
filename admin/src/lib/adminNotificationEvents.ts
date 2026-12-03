export const ADMIN_NOTIFICATION_COUNTS_CHANGED = 'rjhub:admin-notification-counts-changed';

export function notifyAdminNotificationCountsChanged(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(ADMIN_NOTIFICATION_COUNTS_CHANGED));
  }
}
