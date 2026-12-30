
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router';
import { api, saveSession } from './api';
import { Field, FormEnd, useSave } from './ui';

export default function Login() {
  const { register, handleSubmit } = useForm();
  const navigate = useNavigate();

  const { save, busy, error } = useSave(async (values) => {
    const { data } = await api.post('/login', values);
    saveSession(data);
    navigate(data.role === 'OWNER' ? '/' : '/scan', { replace: true });
  });

  return (
    <main className="login-page min-h-dvh md:grid md:grid-cols-2">

      {/* Brand section */}
      <section className="login-brand relative flex min-h-[280px] flex-col justify-between overflow-hidden p-8 text-white md:min-h-dvh md:p-14">

        <div className="relative z-10 flex items-center gap-3">
          <div className="brand-mark">
            S
          </div>
          <div>
            <p className="text-sm font-semibold tracking-[0.2em] uppercase">
              Swad Ambarsar
            </p>
            <p className="mt-0.5 text-xs tracking-wider text-white/60">
              A tradition of quality
            </p>
          </div>
        </div>

        {/* Decorative elements */}
        <div className="brand-decoration" aria-hidden="true">
          <div className="brand-circle brand-circle-one" />
          <div className="brand-circle brand-circle-two" />
          <div className="brand-pattern">✳</div>
        </div>

        <div className="relative z-10 mt-12 md:mt-0">
          <p className="mb-5 text-xs font-semibold tracking-[0.3em] text-[#d6bb83] uppercase">
            Welcome to Swad Ambarsar
          </p>

          <h1 className="max-w-lg text-4xl leading-[1.2] font-semibold tracking-tight md:text-6xl">
            Managing your
            <br />
            business with
            <br />
            <span className="brand-highlight">tradition & care.</span>
          </h1>

          <div className="mt-7 h-px w-16 bg-[#c5a66b]" />

          <p className="mt-5 max-w-sm text-sm leading-7 text-white/65 md:text-base">
            A smarter way to manage your store, inventory and daily operations.
          </p>
        </div>

        <p className="relative z-10 mt-12 text-xs tracking-wide text-white/45 md:mt-0">
          QUALITY • TRUST • TRADITION
        </p>
      </section>

      {/* Login section */}
      <section className="flex min-h-[560px] items-center justify-center bg-[#faf8f3] px-6 py-14 md:min-h-dvh md:px-12">

        <div className="w-full max-w-[400px]">

          <div className="mb-10">
            <p className="mb-3 text-xs font-semibold tracking-[0.22em] text-[#997c4c] uppercase">
              Account access
            </p>

            <h2 className="text-3xl font-semibold tracking-tight text-[#24372b] md:text-4xl">
              Welcome back
            </h2>

            <p className="mt-3 text-sm leading-6 text-[#77766e]">
              Please enter your credentials to access your account.
            </p>
          </div>

          <form onSubmit={handleSubmit(save)} className="space-y-6">

            <Field label="Username">
              <input
                className="input login-input"
                autoComplete="username"
                autoCapitalize="none"
                placeholder="Enter your username"
                required
                {...register('username')}
              />
            </Field>

            <Field label="Password">
              <input
                className="input login-input"
                type="password"
                autoComplete="current-password"
                placeholder="Enter your password"
                required
                {...register('password')}
              />
            </Field>

            <div className="pt-2">
              <FormEnd
                busy={busy}
                error={error}
                label="Sign in to your account"
              />
            </div>

          </form>

          <div className="mt-12 border-t border-[#e6e0d5] pt-6">
            <p className="text-center text-xs leading-6 text-[#99958a]">
              Secure access for authorised team members.
              <br />
              © Swad Ambarsar
            </p>
          </div>

        </div>
      </section>
    </main>
  );
}
