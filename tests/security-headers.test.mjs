import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import { test } from "node:test";

test("geolocation and other sensitive browser permissions are completely blocked", async () => {
  const config = await readFile(new URL("../next.config.js", import.meta.url), "utf8");
  assert.match(config, /geolocation=\(\)/);
  assert.doesNotMatch(config, /geolocation=\(self\)/);
  assert.match(config, /camera=\(\), microphone=\(\)/);
});

test("geolocation tracker, APIs, and privacy policy disclosure are removed", async () => {
  const layout = await readFile(new URL("../app/layout.tsx", import.meta.url), "utf8");
  const terms = await readFile(new URL("../app/terms/page.tsx", import.meta.url), "utf8");
  const adminUsersRoute = await readFile(new URL("../app/api/admin/users/route.ts", import.meta.url), "utf8");

  assert.doesNotMatch(layout, /GeolocationVisitTracker/);
  assert.doesNotMatch(terms, /OCHA|COD-AB|latitude|longitude|إحداثيات/i);
  assert.doesNotMatch(adminUsersRoute, /member_location_checks|location_check/);

  await assert.rejects(
    () => access(new URL("../components/GeolocationVisitTracker.tsx", import.meta.url))
  );
  await assert.rejects(
    () => access(new URL("../app/api/location/check/route.ts", import.meta.url))
  );
  await assert.rejects(
    () => access(new URL("../app/api/admin/users/location/route.ts", import.meta.url))
  );
});
