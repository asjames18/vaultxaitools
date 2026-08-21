import { createResendClient } from '@/lib/external-services';

export const FROM_EMAIL = 'Melanated In Tech <team@melanatedintech.com>';
export const TEAM_EMAIL = 'team@melanatedintech.com';

/**
 * Creates the email client only when a route needs to send a message.
 * This keeps route modules safe to import during production builds.
 */
export function getResendClient() {
  return createResendClient();
}
