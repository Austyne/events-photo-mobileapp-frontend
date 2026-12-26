import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

import UserService, { parseSession } from "../service/userService.ts";
import { createEventService } from "../service/eventService.ts";
import { uploadImageToSupabase } from "../service/supabaseService.ts";

const base = "https://recall.test/api";
const session = { username: "test-user", token: "test-token" };

beforeEach(() => {
  process.env.EXPO_PUBLIC_API_URL = base;
  process.env.EXPO_PUBLIC_SUPABASE_URL = "https://storage.test/";
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = "test-storage-key";
  process.env.EXPO_PUBLIC_SUPABASE_BUCKET = "test-photos";
});

test("login is public and only the session fields are retained", async (t) => {
  const request = t.mock.method(globalThis, "fetch", async () =>
    Response.json({ ...session, message: "Login successful" })
  );
  const log = t.mock.method(console, "log", () => {});
  const result = await UserService.loginUser({ username: "test-user", password: "example" });
  assert.deepEqual(result, session);
  const [url, options] = request.mock.calls[0].arguments;
  assert.equal(url, base + "/users/login");
  assert.equal(new Headers(options.headers).has("Authorization"), false);
  assert.equal(log.mock.callCount(), 0);
});

test("missing or malformed credentials cannot start a session", () => {
  for (const invalid of [null, {}, { token: "abc" }, { username: "user" },
    { ...session, token: "" }, { ...session, token: "abc\r\ndef" }]) {
    assert.throws(() => parseSession(invalid), /Invalid login session/);
  }
});

test("all event operations use the signed-in user and keep their request formats", async (t) => {
  const request = t.mock.method(globalThis, "fetch", async () => new Response());
  const api = createEventService(session, () => true, assert.fail);
  const event = { name: "Team #1" };
  const url = "https://images.test/team.jpg";
  await api.getEvents();
  await api.createEvent(event);
  await api.joinEvent(event.name);
  await api.savePicture(event.name, url);
  await api.deleteEvent(event.name);

  const actual = request.mock.calls.map(({ arguments: [target, init] }) => {
    const headers = new Headers(init.headers);
    assert.equal(headers.get("Authorization"), "Bearer test-token");
    assert.equal(headers.get("Content-Type"), target.endsWith("/join") ? "text/plain" : "application/json");
    return [init.method, target, init.body];
  });
  const events = base + "/events";
  const item = events + "/Team%20%231";
  assert.deepEqual(actual, [
    ["GET", events, undefined],
    ["POST", events, JSON.stringify(event)],
    ["POST", item + "/join", session.username],
    ["POST", item + "/add-picture", JSON.stringify({ url })],
    ["DELETE", item, undefined],
  ]);
});

test("local file and Supabase requests never receive the Recall token", async (t) => {
  const request = t.mock.method(globalThis, "fetch", async () => new Response("photo"));
  const file = "file:///test-image.jpg";
  const image = await uploadImageToSupabase(file, "Event");
  const api = createEventService(session, () => true, assert.fail);
  await api.savePicture("Event", image);

  const [local, storage, metadata] = request.mock.calls.map((call) => call.arguments);
  assert.deepEqual(local, [file]);
  const headers = new Headers(storage[1].headers);
  assert.ok(image.startsWith("https://storage.test/storage/v1/object/public/test-photos/"));
  assert.equal(headers.get("apikey"), "test-storage-key");
  assert.ok(headers.get("Authorization") === "Bearer " + headers.get("apikey"));
  assert.ok(headers.get("Authorization") !== "Bearer " + session.token);
  assert.equal(metadata[0], base + "/events/Event/add-picture");
  assert.equal(new Headers(metadata[1].headers).get("Authorization"), "Bearer test-token");
});

test("signed-out or replaced sessions cannot start requests", async (t) => {
  const request = t.mock.method(globalThis, "fetch", assert.fail);
  const anonymous = createEventService(null, () => true, assert.fail);
  await assert.rejects(anonymous.getEvents(), /sign in/i);
  const old = createEventService(session, () => false, assert.fail);
  await assert.rejects(old.savePicture("event", "unused"), /sign in/i);
  assert.equal(request.mock.callCount(), 0);
});

test("a 401 clears the active session once, even for concurrent requests", async (t) => {
  t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 401 }));
  let active = true;
  const clear = t.mock.fn(async () => { active = false; });
  const api = createEventService(session, () => active, clear);
  await Promise.all([
    assert.rejects(api.getEvents(), /sign in again/i),
    assert.rejects(api.joinEvent("Event"), /sign in again/i),
  ]);
  assert.equal(clear.mock.callCount(), 1);
});

test("an old request cannot sign out a newly logged-in account", async (t) => {
  let active = true;
  t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 401 }));
  const api = createEventService(session, () => active, assert.fail);
  const pending = api.getEvents();
  active = false;
  await assert.rejects(pending, /sign in again/i);
});

test("permission errors do not end the session", async (t) => {
  t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 403 }));
  const api = createEventService(session, () => true, assert.fail);
  assert.equal((await api.getEvents()).status, 403);
  await assert.rejects(api.savePicture("event", "unused"), /403/);
});


test("missing storage settings stop a photo upload before the file is read", async (t) => {
  delete process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  const request = t.mock.method(globalThis, "fetch", assert.fail);
  await assert.rejects(uploadImageToSupabase("file:///camera.jpg", "Event"), /Supabase Storage/);
  assert.equal(request.mock.callCount(), 0);
});
