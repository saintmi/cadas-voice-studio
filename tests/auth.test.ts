import { afterEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { isAuthorizedStudioRequest } from "../lib/auth";

const previousToken = process.env.CADAS_AUTOMATION_TOKEN;
const previousPassword = process.env.STUDIO_ACCESS_PASSWORD;

afterEach(() => {
  if (previousToken === undefined) delete process.env.CADAS_AUTOMATION_TOKEN;
  else process.env.CADAS_AUTOMATION_TOKEN = previousToken;
  if (previousPassword === undefined) delete process.env.STUDIO_ACCESS_PASSWORD;
  else process.env.STUDIO_ACCESS_PASSWORD = previousPassword;
});

describe("studio request authentication", () => {
  it("accepts a valid machine token in the dedicated header", () => {
    process.env.CADAS_AUTOMATION_TOKEN = "a".repeat(40);
    expect(isAuthorizedStudioRequest(new NextRequest("https://studio.test/api/tts", {
      headers: { "x-cadas-automation-token": "a".repeat(40) }
    }))).toBe(true);
  });

  it("accepts a valid machine bearer token", () => {
    process.env.CADAS_AUTOMATION_TOKEN = "b".repeat(40);
    expect(isAuthorizedStudioRequest(new NextRequest("https://studio.test/api/tts", {
      headers: { authorization: "Bearer " + "b".repeat(40) }
    }))).toBe(true);
  });

  it("rejects missing, short, or incorrect machine tokens", () => {
    process.env.CADAS_AUTOMATION_TOKEN = "c".repeat(40);
    expect(isAuthorizedStudioRequest(new NextRequest("https://studio.test/api/tts"))).toBe(false);
    expect(isAuthorizedStudioRequest(new NextRequest("https://studio.test/api/tts", {
      headers: { "x-cadas-automation-token": "c".repeat(39) }
    }))).toBe(false);
    expect(isAuthorizedStudioRequest(new NextRequest("https://studio.test/api/tts", {
      headers: { "x-cadas-automation-token": "d".repeat(40) }
    }))).toBe(false);
  });

  it("keeps the existing operator password path", () => {
    delete process.env.CADAS_AUTOMATION_TOKEN;
    process.env.STUDIO_ACCESS_PASSWORD = "operator-password-long-enough";
    expect(isAuthorizedStudioRequest(new NextRequest("https://studio.test/api/status", {
      headers: { "x-studio-password": "operator-password-long-enough" }
    }))).toBe(true);
  });
});
