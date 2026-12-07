import { redirect } from 'next/navigation';
import { createClient } from '@/utils/supabase/server';
import { OnboardingForm } from '@/components/onboarding/onboarding-form';

export default async function OnboardingPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const { data: staff, error: staffError } = await supabase
    .from('staff_users')
    .select('id, role')
    .eq('auth_user_id', user.id)
    .maybeSingle();

  if (staffError) {
    console.error(
      '[onboarding] Failed to query staff_users for user:',
      user.id,
      {
        code: staffError.code ?? null,
        message: staffError.message ?? null,
        details: staffError.details ?? null,
        hint: staffError.hint ?? null,
      }
    );
  }

  if (staff) {
    redirect(staff.role === 'mechanic' ? '/mechanic' : '/dashboard');
  }

  return <OnboardingForm userEmail={user.email ?? null} />;
}
