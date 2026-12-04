import { LoginForm } from "./login-form";

export const metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-lg font-bold text-white">
            D
          </div>
          <div className="text-center">
            <h1 className="text-lg font-semibold">Devlogicx CRM</h1>
            <p className="mt-1 text-sm text-muted">Sign in to your workspace</p>
          </div>
        </div>
        <LoginForm />
      </div>
    </div>
  );
}
