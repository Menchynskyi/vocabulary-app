import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

const isProtectedRoute = createRouteMatcher([
  "/edit-card(.*)",
  "/stats",
  "/context(.*)",
]);

export default clerkMiddleware(async (auth, req) => {
  if (!isProtectedRoute(req)) return;

  // protect() rewrites signed-out server actions to the 404 page, which does
  // not own the action and cannot handle it. Answer them directly instead.
  const { userId } = await auth();
  if (!userId && req.headers.has("next-action")) {
    return new NextResponse(null, { status: 401 });
  }

  await auth.protect();
});

export const config = {
  matcher: [
    // Everything except Next.js internals and static files
    "/((?!_next|.*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)$).*)",
    "/(api|trpc)(.*)",
  ],
};
