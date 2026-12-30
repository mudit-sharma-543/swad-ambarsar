import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Plus } from 'lucide-react';
import { api, errorText } from '../api';
import { Button, Field, FormEnd, Modal, Note, Page, Panel, useLoad, useSave, useToast } from '../ui';

function StaffForm({ person, onDone, onClose }) {
  const { register, handleSubmit } = useForm();
  const { save, busy, error } = useSave(async (values) => {
    if (person.id) await api.post(`/owner/staff/${person.id}/password`, values);
    else await api.post('/owner/staff', values);
    onDone(person.id ? 'Password changed.' : 'Staff member added.');
  });
  return (
    <Modal title={person.id ? `New password for ${person.name}` : 'Add staff'} onClose={onClose}>
      <form onSubmit={handleSubmit(save)} className="space-y-4">
        {!person.id && (
          <>
            <Field label="Name"><input className="input" required maxLength={100} {...register('name')} /></Field>
            <Field label="Username"><input className="input" required maxLength={50} autoCapitalize="none" autoComplete="off" {...register('username')} /></Field>
          </>
        )}
        <Field label="Password" hint="At least 8 characters"><input className="input" type="password" required minLength={8} maxLength={72} autoComplete="new-password" {...register('password')} /></Field>
        <FormEnd busy={busy} error={error} />
      </form>
    </Modal>
  );
}

export default function Staff() {
  const { data, error, reload } = useLoad('/owner/staff');
  const [open, setOpen] = useState(null);
  const toast = useToast();
  const toggle = async (s) => {
    if (s.active && !window.confirm(`Stop ${s.name} from logging in?`)) return;
    try {
      await api.patch(`/owner/staff/${s.id}`, { active: !s.active });
      toast(s.active ? 'Login stopped.' : 'Login allowed.');
      reload();
    } catch (e) { toast(errorText(e), true); }
  };
  return (
    <Page title="Staff" action={<Button onClick={() => setOpen({})}><Plus size={20} />Add staff</Button>}>
      <Panel>
        {!data?.length ? <Note>{error || (data ? 'No staff added yet.' : 'Loading…')}</Note> : (
          <table className="table">
            <thead><tr><th>Name</th><th>Username</th><th>Login</th><th /></tr></thead>
            <tbody>{data.map((s) => (
              <tr key={s.id}>
                <td className="font-semibold">{s.name}</td><td>{s.username}</td><td>{s.active ? 'Allowed' : 'Stopped'}</td>
                <td className="num space-x-2">
                  <Button kind="plain" onClick={() => setOpen(s)}>New password</Button>
                  <Button kind="plain" onClick={() => toggle(s)}>{s.active ? 'Stop login' : 'Allow login'}</Button>
                </td>
              </tr>
            ))}</tbody>
          </table>
        )}
      </Panel>
      {open && <StaffForm person={open} onClose={() => setOpen(null)} onDone={(m) => { setOpen(null); toast(m); reload(); }} />}
    </Page>
  );
}
