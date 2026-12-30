import { NextRequest, NextResponse } from "next/server";
import { hasInitialAdministrator } from "@/lib/auth/initial-setup";

export async function proxy(request: NextRequest) {
  if (request.nextUrl.pathname === "/setup") return NextResponse.next();

  try {
    if (!(await hasInitialAdministrator())) {
      return NextResponse.redirect(new URL("/setup", request.url));
    }
  } catch {
    // Let the destination surface its normal database error; never redirect on an unknown state.
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api/|_next/static|_next/image|favicon.ico|setup).*)"],
};
