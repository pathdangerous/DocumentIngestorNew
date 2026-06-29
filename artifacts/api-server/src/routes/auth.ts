import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, usersTable } from "@workspace/db";
import { LoginBody } from "@workspace/api-zod";
import {
  verifyPassword,
  signToken,
  setAuthCookie,
  clearAuthCookie,
  requireAuth,
  type Role,
} from "../lib/auth";
import { asyncHandler, parseBody } from "../lib/http";
import { recordAudit } from "../lib/audit";

const router: IRouter = Router();

router.post(
  "/auth/login",
  asyncHandler(async (req, res) => {
    const body = parseBody(LoginBody, req, res);
    if (!body) return;

    const [user] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.username, body.username.toLowerCase().trim()));

    if (!user || !verifyPassword(body.password, user.passwordHash)) {
      res.status(401).json({ error: "Invalid username or password" });
      return;
    }

    const payload = {
      sub: user.id,
      username: user.username,
      fullName: user.fullName,
      email: user.email,
      role: user.role as Role,
    };
    const token = signToken(payload);
    setAuthCookie(res, token);
    await recordAudit({ action: "login", entityType: "session", entityId: user.id, user: payload });

    res.json({
      id: user.id,
      username: user.username,
      fullName: user.fullName,
      email: user.email,
      role: user.role,
    });
  }),
);

router.get(
  "/auth/me",
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = req.user!;
    res.json({
      id: user.sub,
      username: user.username,
      fullName: user.fullName,
      email: user.email,
      role: user.role,
    });
  }),
);

router.post(
  "/auth/logout",
  requireAuth,
  asyncHandler(async (req, res) => {
    await recordAudit({ action: "logout", entityType: "session", entityId: req.user?.sub, user: req.user });
    clearAuthCookie(res);
    res.status(204).end();
  }),
);

export default router;
