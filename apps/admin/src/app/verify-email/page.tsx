import { EmailVerification } from '@/components/auth/email-verification';

export default function VerifyEmailPage() {
  return (
    <main className="grid min-h-screen place-items-center bg-mint-50 px-5 py-12">
      <EmailVerification />
    </main>
  );
}
