import assert from "node:assert/strict";
import test from "node:test";
import { hasMatchingOrigin } from "../web/lib/request-origin.mjs";

const cases = [
  ["local development", { origin: "http://localhost:3000", host: "localhost:3000" }, true],
  ["custom port", { origin: "https://lab.example:8443", host: "lab.example:8443" }, true],
  ["TLS termination with preserved host", { origin: "https://lab.example", host: "lab.example" }, true],
  ["proxy rewrites internal host", { origin: "https://lab.example", host: "127.0.0.1:3000", "x-forwarded-host": "lab.example" }, true],
  ["proxy preserves external port", { origin: "https://lab.example:8443", host: "localhost:3000", "x-forwarded-host": "lab.example:8443" }, true],
  ["default HTTPS port", { origin: "https://lab.example", host: "lab.example:443" }, true],
  ["default HTTP port", { origin: "http://lab.example", host: "lab.example:80" }, true],
  ["IPv6 loopback", { origin: "http://[::1]:3000", host: "[::1]:3000" }, true],
  ["hostname case normalization", { origin: "https://lab.example", host: "LAB.EXAMPLE" }, true],
  ["unrelated website", { origin: "https://evil.example", host: "lab.example" }, false],
  ["hostname suffix attack", { origin: "https://lab.example.evil.example", host: "lab.example" }, false],
  ["different port", { origin: "https://lab.example:8443", host: "lab.example" }, false],
  ["proxy host takes precedence", { origin: "http://localhost:3000", host: "localhost:3000", "x-forwarded-host": "lab.example" }, false],
  ["proxy does not bypass origin check", { origin: "https://evil.example", host: "localhost:3000", "x-forwarded-host": "lab.example" }, false],
  ["no Origin", { host: "lab.example" }, false],
  ["opaque Origin", { origin: "null", host: "lab.example" }, false],
  ["missing request host", { origin: "https://lab.example" }, false],
  ["empty forwarded host", { origin: "https://lab.example", host: "lab.example", "x-forwarded-host": "" }, false],
  ["ambiguous proxy chain", { origin: "https://lab.example", host: "localhost:3000", "x-forwarded-host": "lab.example, internal.example" }, false],
  ["invalid port", { origin: "https://lab.example", host: "lab.example:invalid" }, false],
  ["Origin containing path", { origin: "https://lab.example/path", host: "lab.example" }, false],
  ["Origin containing credentials", { origin: "https://user@lab.example", host: "lab.example" }, false],
  ["non-HTTP Origin", { origin: "ftp://lab.example", host: "lab.example" }, false],
  ["duplicate Origin headers", { origin: ["https://lab.example", "https://evil.example"], host: "lab.example" }, false],
  ["duplicate forwarded headers", { origin: "https://lab.example", "x-forwarded-host": ["lab.example"] }, false],
];
for (const [name, headers, expected] of cases) {
  test(name, () => assert.equal(hasMatchingOrigin(headers), expected));
}
for (const host of ["lab.example/", "user@lab.example", "lab.example?query", "lab.example#hash", "lab.example\\path", " lab.example", "lab.example\n"]) {
  test(`reject malformed authority ${JSON.stringify(host)}`, () => {
    assert.equal(hasMatchingOrigin({ origin: "https://lab.example", host }), false);
  });
}
