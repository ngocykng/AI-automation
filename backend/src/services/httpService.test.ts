import assert from "node:assert/strict";
import test from "node:test";
import { isBlockedAddress } from "./httpService.js";

test("does not block a public IPv4 address when IPv4-mapped IPv6 ranges are configured", () => {
    assert.equal(isBlockedAddress("157.185.183.4", 4), false);
});

test("blocks private and loopback IPv4 addresses", () => {
    assert.equal(isBlockedAddress("10.10.0.5", 4), true);
    assert.equal(isBlockedAddress("127.0.0.1", 4), true);
});

test("blocks loopback and unique-local IPv6 addresses", () => {
    assert.equal(isBlockedAddress("::1", 6), true);
    assert.equal(isBlockedAddress("fd12:3456::1", 6), true);
});
