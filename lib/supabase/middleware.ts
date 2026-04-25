import { createServerClient } from "@supabase/ssr"
import { NextResponse, type NextRequest } from "next/server"

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          )
          supabaseResponse = NextResponse.next({
            request,
          })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  // Refresh the session
  const {
    data: { user },
  } = await supabase.auth.getUser()

  // Protected routes configuration
  const protectedRoutes = ["/admin"]
  const authRoutes = ["/login", "/signup"]
  const pathname = request.nextUrl.pathname

  // If trying to access protected route without being logged in
  if (protectedRoutes.some((route) => pathname.startsWith(route)) && !user) {
    const url = request.nextUrl.clone()
    url.pathname = "/login"
    url.searchParams.set("role", "admin")
    return NextResponse.redirect(url)
  }

  // If trying to access admin route but user is not an admin
  if (pathname.startsWith("/admin") && user) {
    const role = user.user_metadata?.role
    if (role !== "admin") {
      const url = request.nextUrl.clone()
      url.pathname = "/login"
      url.searchParams.set("error", "unauthorized")
      return NextResponse.redirect(url)
    }
  }

  // If logged in admin tries to access auth routes, redirect to dashboard
  if (authRoutes.includes(pathname) && user) {
    const role = user.user_metadata?.role
    if (role === "admin") {
      const url = request.nextUrl.clone()
      url.pathname = "/admin/dashboard"
      return NextResponse.redirect(url)
    }
  }

  return supabaseResponse
}
