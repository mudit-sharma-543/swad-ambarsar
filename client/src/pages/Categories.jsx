
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import {
  Plus,
  Trash2,
  FolderTree,
  Folder,
  Layers3,
  ChevronRight,
  Pencil,
  PackagePlus,
} from 'lucide-react';

import { api, clean, errorText } from '../api';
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

// Turns the flat list into tree order, with depth and full path
export function treeOrder(
  categories,
  parentId = null,
  depth = 0,
  path = ''
) {
  return categories
    .filter((c) => c.parentId === parentId)
    .flatMap((c) => {
      const fullPath = path ? `${path} / ${c.name}` : c.name;

      return [
        { ...c, depth, path: fullPath },
        ...treeOrder(categories, c.id, depth + 1, fullPath),
      ];
    });
}

function CategoryForm({ item, onDone, onClose }) {
  const { register, handleSubmit } = useForm({
    defaultValues: {
      name: item.id ? item.name : '',
    },
  });

  const { save, busy, error } = useSave(async ({ name }) => {
    if (item.id) {
      await api.patch(`/owner/categories/${item.id}`, { name });
    } else {
      await api.post(
        '/owner/categories',
        clean({
          name,
          parentId: item.parentId,
        })
      );
    }

    onDone();
  });

  return (
    <Modal
      title={
        item.id
          ? 'Edit category'
          : item.parentName
            ? `Add inside ${item.parentName}`
            : 'Add category'
      }
      onClose={onClose}
    >
      <form onSubmit={handleSubmit(save)}>
        <Field
          label="Category name"
          hint="Choose a clear name that is easy to identify."
        >
          <input
            className="input"
            required
            maxLength={100}
            placeholder="Enter category name"
            {...register('name')}
          />
        </Field>

        <FormEnd
          busy={busy}
          error={error}
          label={item.id ? 'Save changes' : 'Create category'}
        />
      </form>
    </Modal>
  );
}

function CategoryRow({ category, onAdd, onEdit, onDelete }) {
  const isChild = category.depth > 0;

  return (
    <div
      className="group flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-4 last:border-b-0 hover:bg-paper/60 sm:px-5"
      style={{
        paddingLeft: `calc(20px + ${category.depth} * 28px)`,
      }}
    >
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <div
          className={`flex size-10 shrink-0 items-center justify-center rounded-lg ${
            isChild
              ? 'bg-paper text-soft'
              : 'bg-[#edf3ed] text-forest'
          }`}
        >
          {isChild ? (
            <Folder size={19} />
          ) : (
            <FolderTree size={20} />
          )}
        </div>

        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p
              className={`break-words ${
                isChild
                  ? 'font-medium text-ink'
                  : 'font-semibold text-ink'
              }`}
            >
              {category.name}
            </p>

            {isChild && (
              <span className="rounded-md bg-paper px-2 py-0.5 text-[11px] font-medium text-soft">
                Subcategory
              </span>
            )}
          </div>

          {isChild && (
            <p className="mt-1 break-words text-xs text-soft">
              {category.path}
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button
          kind="plain"
          onClick={() => onAdd(category)}
        >
          <Plus size={15} />
          <span>Add inside</span>
        </Button>

        <Button
          kind="plain"
          onClick={() => onEdit(category)}
        >
          <Pencil size={15} />
          Edit
        </Button>

        <Button
          kind="danger"
          onClick={() => onDelete(category)}
        >
          <Trash2 size={15} />
          Delete
        </Button>
      </div>
    </div>
  );
}

export default function Categories() {
  const { data, error, reload } = useLoad('/owner/categories');

  const [editing, setEditing] = useState(null);

  const toast = useToast();

  const categories = data ?? [];
  const orderedCategories = treeOrder(categories);

  const rootCategories = categories.filter(
    (category) => category.parentId === null
  ).length;

  const subCategories = categories.length - rootCategories;

  const remove = async (category) => {
    if (
      !window.confirm(
        `Are you sure you want to permanently delete "${category.name}"?\n\nThis action cannot be undone.`
      )
    ) {
      return;
    }

    try {
      await api.delete(`/owner/categories/${category.id}`);

      toast('Category deleted successfully.');
      reload();
    } catch (e) {
      toast(errorText(e), true);
    }
  };

  const saveDone = () => {
    setEditing(null);
    toast('Category saved.');
    reload();
  };

  const stats = [
    {
      label: 'Total categories',
      value: categories.length,
      description: 'All categories and subcategories',
      icon: FolderTree,
    },
    {
      label: 'Main categories',
      value: rootCategories,
      description: 'Top-level categories',
      icon: Folder,
    },
    {
      label: 'Subcategories',
      value: subCategories,
      description: 'Categories nested inside others',
      icon: Layers3,
    },
  ];

  return (
    <Page
      title="Categories"
      action={
        <Button onClick={() => setEditing({})}>
          <Plus size={18} />
          Add category
        </Button>
      }
    >
      {/* Summary cards */}
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <div
              key={stat.label}
              className="rounded-xl border border-line bg-white p-4 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-soft">
                  {stat.label}
                </p>

                <div className="flex size-10 items-center justify-center rounded-lg bg-paper text-forest">
                  <Icon size={20} />
                </div>
              </div>

              <p className="mt-3 text-2xl font-bold text-ink">
                {stat.value}
              </p>

              <p className="mt-1 text-xs text-soft">
                {stat.description}
              </p>
            </div>
          );
        })}
      </div>

      {/* Category list */}
      <Panel>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-4 sm:px-5">
          <div>
            <h3 className="font-semibold text-ink">
              Category structure
            </h3>

            <p className="mt-1 text-sm text-soft">
              Organise products into main categories and subcategories.
            </p>
          </div>

          <span className="rounded-lg bg-paper px-3 py-1.5 text-xs font-medium text-soft">
            {categories.length} total
          </span>
        </div>

        {!data ? (
          <Note>{error || 'Loading categories…'}</Note>
        ) : !categories.length ? (
          <div className="flex flex-col items-center justify-center px-4 py-12 text-center">
            <div className="mb-3 flex size-14 items-center justify-center rounded-xl bg-paper text-forest">
              <FolderTree size={28} />
            </div>

            <p className="font-semibold text-ink">
              No categories yet
            </p>

            <p className="mt-1 max-w-sm text-sm text-soft">
              Create your first category to start organising your products.
            </p>

            <Button
              className="mt-4"
              onClick={() => setEditing({})}
            >
              <Plus size={17} />
              Create first category
            </Button>
          </div>
        ) : (
          <>
            <div className="hidden items-center justify-between border-b border-line bg-paper/60 px-5 py-3 text-xs font-semibold uppercase tracking-wide text-soft sm:flex">
              <span>Category name</span>
              <span>Actions</span>
            </div>

            <div>
              {orderedCategories.map((category) => (
                <CategoryRow
                  key={category.id}
                  category={category}
                  onAdd={(parent) =>
                    setEditing({
                      parentId: parent.id,
                      parentName: parent.name,
                    })
                  }
                  onEdit={(item) => setEditing(item)}
                  onDelete={remove}
                />
              ))}
            </div>
          </>
        )}
      </Panel>

      {/* Category form */}
      {editing && (
        <CategoryForm
          item={editing}
          onClose={() => setEditing(null)}
          onDone={saveDone}
        />
      )}
    </Page>
  );
}
