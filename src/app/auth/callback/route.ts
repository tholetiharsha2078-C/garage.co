import { createServerClient } from '@supabase/ssr';
import type { EmailOtpType } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { NextResponse, type NextRequest } from 'next/server';

function getSafeNextPath(
  rawNext: string | null,
  fallback = '/dashboard'
): string {
  if (!rawNext || !rawNext.startsWith('/') || rawNext.startsWith('//')) {
    return fallback;
  }
  return rawNext;
}

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get('code');
  const tokenHash = searchParams.get('token_hash');
  const otpType = searchParams.get('type') as EmailOtpType | null;
  const defaultNext = otpType === 'recovery' ? '/reset-password' : '/dashboard';
  const nextPath = getSafeNextPath(searchParams.get('next'), defaultNext);

  if (!code && !(tokenHash && otpType)) {
    console.error('[auth/callback] Missing code and token_hash parameters.');
    return NextResponse.redirect(`${origin}/forgot-password?error=expired`);
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    console.error('[auth/callback] Missing Supabase environment variables.');
    return NextResponse.redirect(`${origin}/forgot-password?error=expired`);
  }

  const cookieStore = await cookies();
  const redirectResponse = NextResponse.redirect(`${origin}${nextPath}`);

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) => {
          cookieStore.set(name, value, options);
          redirectResponse.cookies.set(name, value, options);
        });
      },
    },
  });

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      console.error(
        '[auth/callback] Code exchange failed:',
        error.message
      );
      return NextResponse.redirect(`${origin}/forgot-password?error=expired`);
    }
    return redirectResponse;
  }

  if (tokenHash && otpType) {
    const { error } = await supabase.auth.verifyOtp({
      type: otpType,
      token_hash: tokenHash,
    });
    if (error) {
      console.error(
        '[auth/callback] OTP verification failed:',
        error.message
      );
      return NextResponse.redirect(`${origin}/forgot-password?error=expired`);
    }
    return redirectResponse;
  }

  return NextResponse.redirect(`${origin}/forgot-password?error=expired`);
}
