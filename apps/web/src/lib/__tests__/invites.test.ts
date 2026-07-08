import { describe, expect, it } from "vitest";
import { isInviteExpired } from "@/lib/invites";
import type { Invite } from "@sitelog/core";

function makeInvite(expiresAt: Date): Invite {
  return {
    id: "inv1",
    orgId: "org1",
    email: "a@example.com",
    role: "staff",
    token: "tok",
    status: "pending",
    expiresAt,
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    createdBy: "u1",
  };
}

describe("isInviteExpired", () => {
  it("returns true once expiresAt is in the past", () => {
    expect(isInviteExpired(makeInvite(new Date(Date.now() - 1000)))).toBe(true);
  });

  it("returns false while expiresAt is in the future", () => {
    expect(isInviteExpired(makeInvite(new Date(Date.now() + 1000 * 60 * 60)))).toBe(false);
  });
});
