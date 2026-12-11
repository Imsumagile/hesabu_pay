import { NextRequest, NextResponse } from "next/server";
import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";
import { SESSION_COOKIE_NAME } from "./lib/auth/config";
import { verifySessionJwt } from "./lib/auth/jwt";
import { ADMIN_SESSION_COOKIE_NAME } from "./lib/admin/config";
import { verifyAdminSessionJwt } from "./lib/admin/jwt";

const handleI18nRouting = createMiddleware(routing);

function stripLocalePrefix(pathname: string): {
  locale: "sw" | "en";
  barePath: string;
} {
  if (pathname === "/en" || pathname.startsWith("/en/")) {
    return {
      locale: "en",
      barePath: pathname === "/en" ? "/" : pathname.slice(3),
    };
  }
  if (pathname === "/sw" || pathname.startsWith("/sw/")) {
    return {
      locale: "sw",
      barePath: pathname === "/sw" ? "/" : pathname.slice(3),
    };
  }
  return {
    locale: "sw",
    barePath: pathname,
  };
}

export default async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname === "/administrator" || pathname.startsWith("/administrator/")) {
    const rawAdminCookie = request.cookies.get(ADMIN_SESSION_COOKIE_NAME)?.value;
    const adminSession = rawAdminCookie
      ? await verifyAdminSessionJwt(rawAdminCookie)
      : null;

    const isAdminLogin = pathname === "/administrator/login";

    if (!isAdminLogin && !adminSession) {
      const loginUrl = new URL("/administrator/login", request.url);
      if (rawAdminCookie) {
        loginUrl.searchParams.set("reason", "expired");
      }
      const redirectResponse = NextResponse.redirect(loginUrl);
      redirectResponse.headers.set("Cache-Control", "no-store, private");
      redirectResponse.headers.set("X-Robots-Tag", "noindex, nofollow");
      if (rawAdminCookie) {
        redirectResponse.cookies.set(ADMIN_SESSION_COOKIE_NAME, "", {
          httpOnly: true,
          secure: process.env.NODE_ENV === "production",
          sameSite: "lax",
          path: "/",
          maxAge: 0,
          expires: new Date(0),
        });
      }
      return redirectResponse;
    }

    if (isAdminLogin && adminSession) {
      const homeUrl = new URL("/administrator", request.url);
      const redirectResponse = NextResponse.redirect(homeUrl);
      redirectResponse.headers.set("Cache-Control", "no-store, private");
      redirectResponse.headers.set("X-Robots-Tag", "noindex, nofollow");
      return redirectResponse;
    }

    const response = NextResponse.next();
    response.headers.set("Cache-Control", "no-store, private");
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
    return response;
  }

  const { locale, barePath } = stripLocalePrefix(pathname);

  const isDashboardRoute = barePath === "/app" || barePath.startsWith("/app/");

  if (isDashboardRoute) {
    const rawCookie = request.cookies.get(SESSION_COOKIE_NAME)?.value;
    const session = rawCookie ? await verifySessionJwt(rawCookie) : null;

    if (!session) {
      const loginPath = locale === "en" ? "/en/login" : "/login";
      const loginUrl = new URL(loginPath, request.url);
      if (rawCookie) {
        loginUrl.searchParams.set("reason", "expired");
      }
      const redirectResponse = NextResponse.redirect(loginUrl);
      if (rawCookie) {
        redirectResponse.cookies.set(SESSION_COOKIE_NAME, "", {
          httpOnly: true,
          secure: process.env.NODE_ENV === "production",
          sameSite: "lax",
          path: "/",
          maxAge: 0,
          expires: new Date(0),
        });
      }
      return redirectResponse;
    }
  }

  return handleI18nRouting(request);
}

export const config = {
  matcher: ["/((?!api|_next|_vercel|.*\\..*).*)"],
};
