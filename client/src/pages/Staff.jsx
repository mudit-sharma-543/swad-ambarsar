
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import {
  Plus,
  Users,
  UserCheck,
  UserX,
  KeyRound,
  ShieldCheck,
  Pencil,
  LockKeyhole,
} from 'lucide-react';

import { api, errorText } from '../api';

import {
  Button,
  Field,
  FormEnd,
  Modal,
  Note,
  Page,
  Panel,
  useLoad,
  useSave,
  useToast,
} from '../ui';

function SummaryCard({ label, value, description, icon: Icon }) {
  return (
    <div className="rounded-xl border border-line bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-soft">
          {label}
        </p>

        <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-paper text-forest">
          <Icon size={20} />
        </div>
      </div>

      <p className="mt-3 text-2xl font-bold text-ink">
        {value}
      </p>

      <p className="mt-1 text-xs text-soft">
        {description}
      </p>
    </div>
  );
}

function LoginBadge({ active }) {
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold ${
        active
          ? 'bg-green-50 text-green-700'
          : 'bg-red-50 text-red-700'
      }`}
    >
      <span
        className={`size-2 rounded-full ${
          active ? 'bg-green-600' : 'bg-red-600'
        }`}
      />

      {active ? 'Login allowed' : 'Login stopped'}
    </span>
  );
}

function StaffForm({ person, onDone, onClose }) {
  const { register, handleSubmit } = useForm();

  const { save, busy, error } = useSave(async (values) => {
    if (person.id) {
      await api.post(
        `/owner/staff/${person.id}/password`,
        values
      );
    } else {
      await api.post('/owner/staff', values);
    }

    onDone(
      person.id
        ? 'Password changed.'
        : 'Staff member added.'
    );
  });

  return (
    <Modal
      title={
        person.id
          ? `New password for ${person.name}`
          : 'Add staff member'
      }
      onClose={onClose}
    >
      <form
        onSubmit={handleSubmit(save)}
        className="space-y-4"
      >
        {!person.id && (
          <>
            <div className="mb-4 rounded-xl border border-line bg-paper p-4">
              <div className="flex items-center gap-3">
                <div className="flex size-10 items-center justify-center rounded-lg bg-white text-forest">
                  <Users size={20} />
                </div>

                <div>
                  <p className="font-semibold text-ink">
                    Staff account
                  </p>

                  <p className="mt-1 text-xs text-soft">
                    Create login credentials for a staff member.
                  </p>
                </div>
              </div>
            </div>

            <Field label="Full name">
              <input
                className="input"
                required
                maxLength={100}
                placeholder="Enter staff name"
                autoComplete="name"
                {...register('name')}
              />
            </Field>

            <Field label="Username">
              <input
                className="input"
                required
                maxLength={50}
                placeholder="Choose a username"
                autoCapitalize="none"
                autoComplete="off"
                {...register('username')}
              />
            </Field>
          </>
        )}

        {person.id && (
          <div className="rounded-xl border border-line bg-paper p-4">
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-lg bg-white text-forest">
                <KeyRound size={20} />
              </div>

              <div>
                <p className="font-semibold text-ink">
                  Change login password
                </p>

                <p className="mt-1 text-xs text-soft">
                  Set a new password for {person.name}.
                </p>
              </div>
            </div>
          </div>
        )}

        <Field
          label="Password"
          hint="At least 8 characters"
        >
          <input
            className="input"
            type="password"
            required
            minLength={8}
            maxLength={72}
            placeholder="Enter password"
            autoComplete="new-password"
            {...register('password')}
          />
        </Field>

        <FormEnd
          busy={busy}
          error={error}
          label={
            person.id
              ? 'Update password'
              : 'Create staff account'
          }
        />
      </form>
    </Modal>
  );
}

export default function Staff() {
  const { data, error, reload } = useLoad('/owner/staff');

  const [open, setOpen] = useState(null);

  const toast = useToast();

  const staff = data ?? [];

  const active = staff.filter((s) => s.active).length;

  const stopped = staff.filter((s) => !s.active).length;

  const toggle = async (s) => {
    if (
      s.active &&
      !window.confirm(
        `Stop ${s.name} from logging in?`
      )
    ) {
      return;
    }

    try {
      await api.patch(
        `/owner/staff/${s.id}`,
        { active: !s.active }
      );

      toast(
        s.active
          ? 'Login stopped.'
          : 'Login allowed.'
      );

      reload();
    } catch (e) {
      toast(errorText(e), true);
    }
  };

  const stats = [
    {
      label: 'Total staff',
      value: staff.length,
      description: 'Registered staff accounts',
      icon: Users,
    },
    {
      label: 'Active accounts',
      value: active,
      description: 'Login currently allowed',
      icon: UserCheck,
    },
    {
      label: 'Stopped accounts',
      value: stopped,
      description: 'Login currently disabled',
      icon: UserX,
    },
  ];

  return (
    <Page
      title="Staff"
      action={
        <Button onClick={() => setOpen({})}>
          <Plus size={18} />
          Add staff
        </Button>
      }
    >
      {/* Summary cards */}
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {stats.map((stat) => (
          <SummaryCard
            key={stat.label}
            {...stat}
          />
        ))}
      </div>

      {/* Staff records */}
      <Panel>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-4 sm:px-5">
          <div>
            <h3 className="font-semibold text-ink">
              Staff accounts
            </h3>

            <p className="mt-1 text-xs text-soft">
              Manage staff access and login credentials.
            </p>
          </div>

          <span className="rounded-lg bg-paper px-3 py-1.5 text-xs font-medium text-soft">
            {staff.length} members
          </span>
        </div>

        {!data ? (
          <Note>{error || 'Loading staff…'}</Note>
        ) : !staff.length ? (
          <div className="flex flex-col items-center justify-center px-4 py-12 text-center">
            <div className="mb-3 flex size-14 items-center justify-center rounded-xl bg-paper text-forest">
              <Users size={30} />
            </div>

            <p className="font-semibold text-ink">
              No staff members yet
            </p>

            <p className="mt-1 text-sm text-soft">
              Add a staff member to create their login account.
            </p>

            <Button
              className="mt-4"
              onClick={() => setOpen({})}
            >
              <Plus size={17} />
              Add staff
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table min-w-[750px]">
              <thead>
                <tr>
                  <th>Staff member</th>
                  <th>Username</th>
                  <th>Login status</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>

              <tbody>
                {staff.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <div className="flex items-center gap-3">
                        <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-paper font-semibold text-forest">
                          {s.name?.charAt(0)?.toUpperCase() || 'S'}
                        </div>

                        <div>
                          <p className="font-semibold text-ink">
                            {s.name}
                          </p>

                          <p className="mt-1 text-xs text-soft">
                            Staff account
                          </p>
                        </div>
                      </div>
                    </td>

                    <td>
                      <span className="font-medium text-ink">
                        @{s.username}
                      </span>
                    </td>

                    <td>
                      <LoginBadge active={s.active} />
                    </td>

                    <td>
                      <div className="flex flex-wrap justify-end gap-2">
                        <Button
                          kind="plain"
                          onClick={() => setOpen(s)}
                        >
                          <KeyRound size={15} />
                          New password
                        </Button>

                        <Button
                          kind="plain"
                          onClick={() => toggle(s)}
                        >
                          {s.active ? (
                            <>
                              <LockKeyhole size={15} />
                              Stop login
                            </>
                          ) : (
                            <>
                              <ShieldCheck size={15} />
                              Allow login
                            </>
                          )}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      {/* Add staff / Change password */}
      {open && (
        <StaffForm
          person={open}
          onClose={() => setOpen(null)}
          onDone={(message) => {
            setOpen(null);
            toast(message);
            reload();
          }}
        />
      )}
    </Page>
  );
}
