/**
 * ISP: a single-method interface, not bundled with unrelated concerns, so
 * adding a channel later (SMS, per ALR-6) is an addition, not a rewrite.
 */
export interface Notification {
  channel: 'email';
  to: string;
  subject: string;
  body: string;
}

export interface NotificationDispatcher {
  dispatch(notification: Notification): Promise<void>;
}
