export const AUTH_COOKIE = 'st_session';
export const SESSION_MAX_AGE_SECONDS = 8 * 60 * 60;

const cookieSecurity = () => (process.env.NODE_ENV === 'production' ? '; Secure' : '');

export const serializeSessionCookie = (token: string) =>
  `${AUTH_COOKIE}=${encodeURIComponent(token)}; Max-Age=${SESSION_MAX_AGE_SECONDS}; Path=/api; HttpOnly; SameSite=Lax${cookieSecurity()}`;

export const clearSessionCookie = () =>
  `${AUTH_COOKIE}=; Max-Age=0; Path=/api; HttpOnly; SameSite=Lax${cookieSecurity()}`;

export const readSessionCookie = (cookieHeader?: string) => {
  if (!cookieHeader) return undefined;
  const pair = cookieHeader
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${AUTH_COOKIE}=`));
  if (!pair) return undefined;
  try {
    return decodeURIComponent(pair.slice(AUTH_COOKIE.length + 1));
  } catch {
    return undefined;
  }
};
