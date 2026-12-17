import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

function redirectWithCookies(
  url: URL,
  sourceResponse: NextResponse
): NextResponse {
  const redirectResponse = NextResponse.redirect(url);
  sourceResponse.cookies.getAll().forEach((cookie) => {
    redirectResponse.cookies.set(cookie);
  });
  return redirectResponse;
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (
    pathname.startsWith('/api/public') ||
    pathname.startsWith('/api/cron') ||
    pathname === '/forgot-password' ||
    pathname.startsWith('/forgot-password/') ||
    pathname === '/reset-password' ||
    pathname.startsWith('/reset-password/') ||
    pathname.startsWith('/auth/callback')
  ) {
    return NextResponse.next({ request });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    return NextResponse.next({ request });
  }

  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
      },
    },
  });

  // Always validate the session on the server with getUser()
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const isDashboardRoute = pathname.startsWith('/dashboard');
  const isMechanicRoute = pathname.startsWith('/mechanic');
  const isOnboardingRoute = pathname.startsWith('/onboarding');
  const isAuthRoute = pathname === '/login' || pathname === '/signup';
  const isPasswordRecoveryRoute =
    pathname === '/forgot-password' ||
    pathname === '/reset-password' ||
    pathname.startsWith('/auth/callback');

  if (isPasswordRecoveryRoute) {
    return supabaseResponse;
  }

  // 1. Unauthenticated users visiting protected or onboarding routes -> /login
  if (!user && (isDashboardRoute || isMechanicRoute || isOnboardingRoute)) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = '/login';
    loginUrl.searchParams.set('next', pathname);
    return redirectWithCookies(loginUrl, supabaseResponse);
  }

  // 2. Authenticated users: inspect staff_users membership & role
  if (
    user &&
    (isDashboardRoute || isMechanicRoute || isOnboardingRoute || isAuthRoute)
  ) {
    const { data: staff, error: staffError } = await supabase
      .from('staff_users')
      .select('id, role, is_active')
      .eq('auth_user_id', user.id)
      .maybeSingle();

    if (staffError) {
      console.error('[proxy] Failed to query staff_users for user:', user.id, {
        code: staffError.code ?? null,
        message: staffError.message ?? null,
        details: staffError.details ?? null,
        hint: staffError.hint ?? null,
      });
      return supabaseResponse;
    }

    // Deactivated staff must be signed out to prevent /dashboard <-> /login redirect loops
    if (staff && !staff.is_active) {
      await supabase.auth.signOut();
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = '/login';
      loginUrl.search = '?error=inactive';
      return redirectWithCookies(loginUrl, supabaseResponse);
    }

    // Authenticated with NO staff_users row -> /onboarding (when visiting dashboard, mechanic, or auth)
    if (!staff) {
      if (isDashboardRoute || isMechanicRoute || isAuthRoute) {
        const onboardingUrl = request.nextUrl.clone();
        onboardingUrl.pathname = '/onboarding';
        onboardingUrl.search = '';
        return redirectWithCookies(onboardingUrl, supabaseResponse);
      }
      return supabaseResponse;
    }

    const homeByRole = staff.role === 'mechanic' ? '/mechanic' : '/dashboard';

    // Authenticated WITH staff_users row visiting /login, /signup, or /onboarding -> role home
    if (isAuthRoute || isOnboardingRoute) {
      const targetUrl = request.nextUrl.clone();
      targetUrl.pathname = homeByRole;
      targetUrl.search = '';
      return redirectWithCookies(targetUrl, supabaseResponse);
    }

    // Role guard: mechanic cannot access /dashboard/*
    if (staff.role === 'mechanic' && isDashboardRoute) {
      const mechanicUrl = request.nextUrl.clone();
      mechanicUrl.pathname = '/mechanic';
      mechanicUrl.search = '';
      return redirectWithCookies(mechanicUrl, supabaseResponse);
    }

    // Role guard: owner/billing cannot enter mechanic-only floor shell
    if (staff.role !== 'mechanic' && isMechanicRoute) {
      const dashboardUrl = request.nextUrl.clone();
      dashboardUrl.pathname = '/dashboard';
      dashboardUrl.search = '';
      return redirectWithCookies(dashboardUrl, supabaseResponse);
    }

    // Role guard: billing cannot access owner-only collections, settings, commissions, or activity logs
    if (
      staff.role === 'billing' &&
      (pathname === '/dashboard/collections' ||
        pathname.startsWith('/dashboard/collections/') ||
        pathname === '/dashboard/settings' ||
        pathname.startsWith('/dashboard/settings/') ||
        pathname === '/dashboard/tools/commissions' ||
        pathname.startsWith('/dashboard/tools/commissions/') ||
        pathname === '/dashboard/tools/activity-logs' ||
        pathname.startsWith('/dashboard/tools/activity-logs/'))
    ) {
      const dashboardUrl = request.nextUrl.clone();
      dashboardUrl.pathname = '/dashboard';
      dashboardUrl.search = '';
      return redirectWithCookies(dashboardUrl, supabaseResponse);
    }
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
  ],
};
