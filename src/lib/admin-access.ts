import { isAdminRole } from "@/lib/roles";

type Actor = { role: string; banned?: boolean } | null;

/** allow: operator session. login: show the operator sign-in. not-found: a customer must not see the panel. */
export function adminRouteDecision(input: { admin: Actor; customer: Actor }): "allow" | "login" | "not-found" {
  if (input.admin && isAdminRole(input.admin.role) && !input.admin.banned) return "allow";
  if (input.customer && !isAdminRole(input.customer.role)) return "not-found";
  return "login";
}
