import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { LoginSchema, type LoginInput } from '@documind/contracts';
import { Eye, EyeOff } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { ApiClientError } from '../../lib/api-client';
import { useAuth } from '../../lib/auth-context';
import { useToast } from '../../lib/toast-context';
import { authApi } from '../../services/api';
import { AuthSplitShell } from './AuthSplitShell';

export function LoginPage() {
  const { setAuthSession } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(LoginSchema),
  });

  const onSubmit = async (data: LoginInput) => {
    try {
      const auth = await authApi.login(data);
      setAuthSession(auth);
      addToast({ type: 'success', title: 'Signed in successfully' });
      navigate('/app');
    } catch (err) {
      const msg = err instanceof ApiClientError ? err.message : 'Unable to sign in';
      setError('root', { message: msg });
    }
  };

  return (
    <AuthSplitShell
      title="Welcome back"
      subtitle="Sign in to continue to your workspace"
      activeTab="login"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-5" noValidate>
        {errors.root && (
          <div className="border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
            {errors.root.message}
          </div>
        )}

        <div>
          <label htmlFor="email" className="block text-xs font-semibold text-[#0B0F19]">
            Work Email
          </label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            {...register('email')}
            className="mt-1.5 w-full rounded-none border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-sm text-[#0B0F19] focus:border-[#0B0F19] focus:outline-none"
            placeholder="you@company.com"
          />
          {errors.email && <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>}
        </div>

        <div>
          <label htmlFor="password" className="block text-xs font-semibold text-[#0B0F19]">
            Password
          </label>
          <div className="relative mt-1.5">
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              {...register('password')}
              className="w-full rounded-none border border-[#CBD5E1] bg-white py-2.5 pl-3.5 pr-10 text-sm text-[#0B0F19] focus:border-[#0B0F19] focus:outline-none"
              placeholder="Enter your password"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#64748B] hover:text-[#0B0F19]"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {errors.password && (
            <p className="mt-1.5 text-xs text-rose-600">{errors.password.message}</p>
          )}
        </div>

        <Button type="submit" loading={isSubmitting} className="w-full rounded-none py-3 text-sm font-medium">
          Sign In
        </Button>
      </form>
    </AuthSplitShell>
  );
}
