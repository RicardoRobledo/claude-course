import { describe, test, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

// Mock server-only (no-op in tests)
vi.mock("server-only", () => ({}));

// Mock cookies store
const mockCookieStore = {
  get: vi.fn(),
  set: vi.fn(),
  delete: vi.fn(),
};

vi.mock("next/headers", () => ({
  cookies: vi.fn(() => Promise.resolve(mockCookieStore)),
}));

// Mock jose - create chainable SignJWT mock
const mockSign = vi.fn().mockResolvedValue("mock-jwt-token");
const mockSignJWT = vi.fn().mockImplementation(() => ({
  setProtectedHeader: vi.fn().mockReturnThis(),
  setExpirationTime: vi.fn().mockReturnThis(),
  setIssuedAt: vi.fn().mockReturnThis(),
  sign: mockSign,
}));

const mockJwtVerify = vi.fn();

vi.mock("jose", () => ({
  SignJWT: mockSignJWT,
  jwtVerify: mockJwtVerify,
}));

// Import after mocks
const { createSession, getSession, deleteSession, verifySession } = await import(
  "@/lib/auth"
);

describe("auth", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("createSession", () => {
    test("sets auth cookie with correct options", async () => {
      await createSession("user-123", "test@example.com");

      expect(mockCookieStore.set).toHaveBeenCalledWith(
        "auth-token",
        "mock-jwt-token",
        expect.objectContaining({
          httpOnly: true,
          sameSite: "lax",
          path: "/",
        })
      );
    });

    test("creates SignJWT with session payload", async () => {
      await createSession("user-123", "test@example.com");

      expect(mockSignJWT).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: "user-123",
          email: "test@example.com",
        })
      );
    });

    test("sets 7 day expiration", async () => {
      await createSession("user-123", "test@example.com");

      const [, , options] = mockCookieStore.set.mock.calls[0];
      const expiresDate = new Date(options.expires);
      const now = new Date();
      const daysDiff = (expiresDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24);

      expect(daysDiff).toBeCloseTo(7, 0);
    });
  });

  describe("getSession", () => {
    test("returns null when no cookie exists", async () => {
      mockCookieStore.get.mockReturnValue(undefined);

      const session = await getSession();

      expect(session).toBeNull();
    });

    test("returns null for invalid token", async () => {
      mockCookieStore.get.mockReturnValue({ value: "invalid-token" });
      mockJwtVerify.mockRejectedValue(new Error("Invalid token"));

      const session = await getSession();

      expect(session).toBeNull();
    });

    test("returns session payload for valid token", async () => {
      mockCookieStore.get.mockReturnValue({ value: "valid-token" });
      mockJwtVerify.mockResolvedValue({
        payload: { userId: "user-456", email: "valid@example.com" },
      });

      const session = await getSession();

      expect(session).toMatchObject({
        userId: "user-456",
        email: "valid@example.com",
      });
    });
  });

  describe("deleteSession", () => {
    test("deletes auth cookie", async () => {
      await deleteSession();

      expect(mockCookieStore.delete).toHaveBeenCalledWith("auth-token");
    });
  });

  describe("verifySession", () => {
    test("returns null when no cookie in request", async () => {
      const request = new NextRequest("http://localhost:3000/api/test");

      const session = await verifySession(request);

      expect(session).toBeNull();
    });

    test("returns null for invalid token in request", async () => {
      const request = new NextRequest("http://localhost:3000/api/test", {
        headers: { cookie: "auth-token=invalid-token" },
      });
      mockJwtVerify.mockRejectedValue(new Error("Invalid token"));

      const session = await verifySession(request);

      expect(session).toBeNull();
    });

    test("returns session for valid token in request", async () => {
      const request = new NextRequest("http://localhost:3000/api/test", {
        headers: { cookie: "auth-token=valid-token" },
      });
      mockJwtVerify.mockResolvedValue({
        payload: { userId: "user-789", email: "middleware@example.com" },
      });

      const session = await verifySession(request);

      expect(session).toMatchObject({
        userId: "user-789",
        email: "middleware@example.com",
      });
    });
  });
});
