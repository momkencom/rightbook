import type { NextRequest } from "next/server";
import { getSessionUser, SESSION_COOKIE } from "./session";

export async function getAuthenticatedRequestUser(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  return token ? getSessionUser(token) : null;
}
