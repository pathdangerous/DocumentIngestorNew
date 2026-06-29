import { useGetCurrentUser } from "@workspace/api-client-react";
import type { AuthUser, AuthUserRole } from "@workspace/api-client-react";

export type Role = AuthUserRole;

export interface Permissions {
  user: AuthUser | undefined;
  role: Role | undefined;
  isAdmin: boolean;
  isAnalyst: boolean;
  isReviewer: boolean;
  canManageEntities: boolean;
  canRunIngestion: boolean;
  canActOnContent: boolean;
  canManageExceptions: boolean;
  canReview: boolean;
  canEditSettings: boolean;
}

export function usePermissions(): Permissions {
  const { data: user } = useGetCurrentUser();
  const role = user?.role;
  const isAdmin = role === "administrator";
  const isAnalyst = role === "analyst";
  const isReviewer = role === "reviewer";

  return {
    user,
    role,
    isAdmin,
    isAnalyst,
    isReviewer,
    canManageEntities: isAdmin || isAnalyst,
    canRunIngestion: isAdmin || isAnalyst,
    canActOnContent: isAdmin || isAnalyst,
    canManageExceptions: isAdmin || isAnalyst,
    canReview: isAdmin || isReviewer,
    canEditSettings: isAdmin,
  };
}

export const ROLE_DENIED_MESSAGE: Record<keyof Omit<Permissions, "user" | "role" | "isAdmin" | "isAnalyst" | "isReviewer">, string> = {
  canManageEntities: "Requires administrator or analyst role",
  canRunIngestion: "Requires administrator or analyst role",
  canActOnContent: "Requires administrator or analyst role",
  canManageExceptions: "Requires administrator or analyst role",
  canReview: "Requires administrator or reviewer role",
  canEditSettings: "Requires administrator role",
};
