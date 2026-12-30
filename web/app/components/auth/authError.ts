import type { TParams } from "@/app/lib/i18n/locale";
import type { MessageKey } from "@/app/lib/i18n/messages/en";

/**
 * What an auth screen keeps in state instead of a finished sentence, so a
 * message already on screen follows a language switch.
 */
export type AuthNotice = {
  /** Used as-is without `err`; otherwise only when nothing better is known. */
  key: MessageKey;
  params?: TParams;
  err?: any;
  /** Screen-specific wording for an error code. */
  codes?: Record<string, MessageKey>;
};

const CODE_KEYS: Record<string, MessageKey> = {
  bad_credentials: "auth.err.bad_credentials",
  email_taken: "auth.err.email_taken",
  username_taken: "auth.err.username_taken",
  bad_username: "auth.err.bad_username",
  use_google: "auth.err.use_google",
  unverified: "auth.err.unverified",
  token_expired: "auth.err.token_expired",
  token_invalid: "auth.err.token_invalid",
  token_mismatch: "auth.err.token_mismatch",
  throttled: "auth.err.throttled",
  mail_send_failed: "auth.err.mail_send_failed",
};

/** The API's `{ code, message, ... }`. ApiError.body is already unwrapped from
 *  FastAPI's `detail`; the wrapped form is accepted too. */
export function apiError(err: any): any {
  return err?.body?.error ?? err?.body?.detail?.error;
}

export function noticeText(
  notice: AuthNotice,
  t: (key: MessageKey, params?: TParams) => string,
): string {
  const { key, params, err, codes } = notice;
  if (!err) return t(key, params);
  const code = apiError(err)?.code;
  const known = code ? codes?.[code] ?? CODE_KEYS[code] : undefined;
  if (known) return t(known);
  return err.message || t(key, params);
}
