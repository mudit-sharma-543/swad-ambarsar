
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Plus, Trash2 } from 'lucide-react';
import { api, clean, errorText } from '../api';
import { Button, Field, FormEnd, Modal, Note, Page, Panel, useLoad, useSave, useToast } from '../ui';

// Turns the flat list into tree order, with depth and full path
export function treeOrder(categories, parentId = null, depth = 0, path = '') {
  return categories.filter((c) => c.parentId === parentId).flatMap((c) => {
    const fullPath = path ? `${path} / ${c.name}` : c.name;
    return [{ ...c, depth, path: fullPath }, ...treeOrder(categories, c.id, depth + 1, fullPath)];
  });
}

function CategoryForm({ item, onDone, onClose }) {
  const { register, handleSubmit } = useForm({ defaultValues: { name: item.id ? item.name : '' } });
  const { save, busy, error } = useSave(async ({ name }) => {
    if (item.id) await api.patch(`/owner/categories/${item.id}`, { name });
    else await api.post('/owner/categories', clean({ name, parentId: item.parentId }));
    onDone();
  });

  return (
    <Modal title={item.id ? 'Edit category' : item.parentName ? `Add inside ${item.parentName}` : 'Add category'} onClose={onClose}>
      <form onSubmit={handleSubmit(save)}>
        <Field label="Name">
          <input className="input" required maxLength={100} {...register('name')} />
        </Field>
        <FormEnd busy={busy} error={error} />
      </form>
    </Modal>
  );
}

export default function Categories() {
  const { data, error, reload } = useLoad('/owner/categories');
  const [editing, setEditing] = useState(null);
  const toast = useToast();

  const remove = async (c) => {
    if (!window.confirm(
      `Are you sure you want to permanently delete "${c.name}"?\n\nThis action cannot be undone.`
    )) return;

    try {
      await api.delete(`/owner/categories/${c.id}`);
      toast('Category deleted successfully.');
      reload();
    } catch (e) {
      toast(errorText(e), true);
    }
  };

  return (
    <Page title="Categories" action={
      <Button onClick={() => setEditing({})}>
        <Plus size={20} />Add category
      </Button>
    }>
      <Panel>
        {!data?.length ? (
          <Note>{error || (data ? 'Add your first category, such as Dry Fruits.' : 'Loading…')}</Note>
        ) : (
          <table className="table">
            <tbody>
              {treeOrder(data).map((c) => (
                <tr key={c.id}>
                  <td
                    style={{ paddingLeft: 16 + c.depth * 28 }}
                    className={c.depth ? '' : 'font-semibold'}
                  >
                    {c.name}
                  </td>
                  <td className="num space-x-2">
                    <Button
                      kind="plain"
                      onClick={() => setEditing({ parentId: c.id, parentName: c.name })}
                    >
                      Add inside
                    </Button>

                    <Button kind="plain" onClick={() => setEditing(c)}>
                      Edit
                    </Button>

                    <Button kind="danger" onClick={() => remove(c)}>
                      <Trash2 size={16} />
                      Delete
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Panel>

      {editing && (
        <CategoryForm
          item={editing}
          onClose={() => setEditing(null)}
          onDone={() => {
            setEditing(null);
            toast('Category saved.');
            reload();
          }}
        />
      )}
    </Page>
  );
}
