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
    <main className="grid min-h-dvh md:grid-cols-2">
      <div className="flex items-end bg-forest p-8 text-white md:p-14">
        <p className="text-4xl leading-tight font-bold md:text-6xl">Swad<br />Ambarsar</p>
      </div>
      <form onSubmit={handleSubmit(save)} className="m-auto w-full max-w-sm space-y-4 p-6">
        <h1 className="text-2xl font-bold">Log in</h1>
        <Field label="Username">
          <input className="input" autoComplete="username" autoCapitalize="none" required {...register('username')} />
        </Field>
        <Field label="Password">
          <input className="input" type="password" autoComplete="current-password" required {...register('password')} />
        </Field>
        <FormEnd busy={busy} error={error} label="Log in" />
      </form>
    </main>
  );
}
