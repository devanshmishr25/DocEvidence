import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { RegisterSchema, type RegisterInput } from '@documind/contracts';
import { Eye, EyeOff } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { ApiClientError } from '../../lib/api-client';
import { useAuth } from '../../lib/auth-context';
import { useToast } from '../../lib/toast-context';
import { authApi } from '../../services/api';
import { AuthSplitShell } from './AuthSplitShell';

export function RegisterPage() {
  const { setAuthSession } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RegisterInput>({
    resolver: zodResolver(RegisterSchema),
  });

  const onSubmit = async (data: RegisterInput) => {
    try {
      const auth = await authApi.register(data);
      setAuthSession(auth);
      addToast({ type: 'success', title: 'Account created' });
      navigate('/app');
    } catch (err) {
      const msg = err instanceof ApiClientError ? err.message : 'Registration failed';
      setError('root', { message: msg });
    }
  };

  return (
    <AuthSplitShell
      title="Create your account"
      subtitle="Set up your workspace to start processing invoices"
      activeTab="register"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
        {errors.root && (
          <div className="border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
            {errors.root.message}
          </div>
        )}

        <div>
          <label htmlFor="fullName" className="block text-xs font-semibold text-[#0B0F19]">
            Full Name
          </label>
          <input
            id="fullName"
            type="text"
            {...register('fullName')}
            className="mt-1.5 w-full rounded-none border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-sm text-[#0B0F19] focus:border-[#0B0F19] focus:outline-none"
            placeholder="Priya Sharma"
          />
          {errors.fullName && (
            <p className="mt-1 text-xs text-rose-600">{errors.fullName.message}</p>
          )}
        </div>

        <div>
          <label htmlFor="email" className="block text-xs font-semibold text-[#0B0F19]">
            Work Email
          </label>
          <input
            id="email"
            type="email"
            {...register('email')}
            className="mt-1.5 w-full rounded-none border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-sm text-[#0B0F19] focus:border-[#0B0F19] focus:outline-none"
            placeholder="priya@company.com"
          />
          {errors.email && <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>}
        </div>

        <div>
          <label htmlFor="organizationName" className="block text-xs font-semibold text-[#0B0F19]">
            Organization Name (optional)
          </label>
          <input
            id="organizationName"
            type="text"
            {...register('organizationName')}
            className="mt-1.5 w-full rounded-none border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-sm text-[#0B0F19] focus:border-[#0B0F19] focus:outline-none"
            placeholder="Acme Finance Pvt Ltd"
          />
        </div>

        <div>
          <label htmlFor="password" className="block text-xs font-semibold text-[#0B0F19]">
            Password
          </label>
          <div className="relative mt-1.5">
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              {...register('password')}
              className="w-full rounded-none border border-[#CBD5E1] bg-white py-2.5 pl-3.5 pr-10 text-sm text-[#0B0F19] focus:border-[#0B0F19] focus:outline-none"
              placeholder="Min 8 chars, upper/lower/number"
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
            <p className="mt-1 text-xs text-rose-600">{errors.password.message}</p>
          )}
        </div>

        <Button type="submit" loading={isSubmitting} className="w-full rounded-none py-3 text-sm font-medium">
          Create Account
        </Button>
      </form>
    </AuthSplitShell>
  );
}
