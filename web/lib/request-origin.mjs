// Browsers supply Origin on terminal WebSocket upgrades. Reverse proxies must
// overwrite X-Forwarded-Host with the public host when rewriting Host.
export function hasMatchingOrigin(headers) {
  const origin = headers.origin;
  const authority = headers["x-forwarded-host"] ?? headers.host;
  if (
    typeof origin !== "string" ||
    typeof authority !== "string" ||
    !authority ||
    /[\s,/@\\?#]/.test(authority)
  ) return false;

  try {
    const browser = new URL(origin);
    if (
      !["http:", "https:"].includes(browser.protocol) ||
      browser.origin !== origin
    ) return false;

    // Use the browser's scheme to normalize default ports. HTTPS may terminate
    // at Brev while the connection to this server uses HTTP.
    const request = new URL(`${browser.protocol}//${authority}`);
    return browser.host === request.host;
  } catch {
    return false;
  }
}
