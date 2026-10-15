'use client';

import { FormEvent, useEffect, useState } from 'react';

type Org = { id: string; name: string; permissions: string[] };
type Variant = {
  id: string;
  sku: string;
  barcode: string | null;
  salePrice: string;
  currency: string;
};
type Product = {
  id: string;
  name: string;
  status: string;
  productType: string;
  baseUnitId: string;
  categoryId: string | null;
  variants: Variant[];
};
type Category = { id: string; name: string; slug: string };
type Unit = { id: string; name: string; symbol: string };
type Page<T> = { items: T[]; total: number };

function csrf() {
  const pair = document.cookie.split('; ').find((item) => item.startsWith('histock_csrf='));
  return pair ? decodeURIComponent(pair.slice(13)) : '';
}
async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`/api/v1/${path}`, {
    ...init,
    credentials: 'same-origin',
    cache: 'no-store',
    headers: {
      'content-type': 'application/json',
      ...(init.method && init.method !== 'GET'
        ? { 'x-csrf-token': csrf(), 'Idempotency-Key': `catalog-${crypto.randomUUID()}` }
        : {}),
      ...init.headers,
    },
  });
  const body = (await response.json()) as T & { error?: { message?: string } };
  if (!response.ok) throw new Error(body.error?.message ?? 'Catalog request failed');
  return body;
}

const input =
  'min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-ink-950';
const action =
  'min-h-11 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50';

export function CatalogManager() {
  const [orgs, setOrgs] = useState<Org[]>([]);
  const [orgId, setOrgId] = useState('');
  const [products, setProducts] = useState<Page<Product>>({ items: [], total: 0 });
  const [categories, setCategories] = useState<Category[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [offset, setOffset] = useState(0);
  const [section, setSection] = useState<'products' | 'categories'>('products');
  const [editing, setEditing] = useState<Product | 'new' | null>(null);
  const [selected, setSelected] = useState<Product | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const org = orgs.find((item) => item.id === orgId);
  const can = (permission: string) => org?.permissions.includes(permission) ?? false;
  const base = `organizations/${orgId}`;

  useEffect(() => {
    let live = true;
    api<{ items: Org[] }>('organizations')
      .then((data) => {
        if (live) {
          setOrgs(data.items);
          setOrgId(data.items[0]?.id ?? '');
        }
      })
      .catch((cause: Error) => {
        if (live) setError(cause.message);
      });
    return () => {
      live = false;
    };
  }, []);
  useEffect(() => {
    if (!orgId) return;
    let live = true;
    Promise.all([
      api<Page<Product>>(
        `organizations/${orgId}/products?offset=${offset}&limit=25&${new URLSearchParams({ q: query, ...(status ? { status } : {}) })}`,
      ),
      api<{ items: Category[] }>(`organizations/${orgId}/categories`),
      api<{ items: Unit[] }>(`organizations/${orgId}/units`),
    ])
      .then(([p, c, u]) => {
        if (live) {
          setProducts(p);
          setCategories(c.items);
          setUnits(u.items);
          setError('');
        }
      })
      .catch((cause: Error) => {
        if (live) setError(cause.message);
      });
    return () => {
      live = false;
    };
  }, [orgId, offset, query, status]);
  async function refresh() {
    if (!orgId) return;
    const [p, c] = await Promise.all([
      api<Page<Product>>(
        `${base}/products?offset=${offset}&limit=25&${new URLSearchParams({ q: query, ...(status ? { status } : {}) })}`,
      ),
      api<{ items: Category[] }>(`${base}/categories`),
    ]);
    setProducts(p);
    setCategories(c.items);
  }
  async function mutate(task: () => Promise<unknown>) {
    setBusy(true);
    setError('');
    try {
      await task();
      await refresh();
      setEditing(null);
      setSelected(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Request failed');
    } finally {
      setBusy(false);
    }
  }

  async function saveProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const body: Record<string, unknown> = {
      name: String(fields.get('name')).trim(),
      productType: String(fields.get('productType')),
      status: String(fields.get('status')),
      baseUnitId: String(fields.get('baseUnitId')),
      categoryId: fields.get('categoryId') || null,
      trackInventory: fields.get('productType') !== 'SERVICE',
    };
    if (editing === 'new')
      body.variant = {
        name: 'Default',
        sku: String(fields.get('sku')).trim(),
        barcode: fields.get('barcode') || null,
        salePrice: String(fields.get('salePrice')),
        referenceCost: String(fields.get('referenceCost')),
      };
    await mutate(() =>
      api(`${base}/products${editing === 'new' ? '' : `/${editing?.id}`}`, {
        method: editing === 'new' ? 'POST' : 'PATCH',
        body: JSON.stringify(body),
      }),
    );
  }
  async function addCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    await mutate(() =>
      api(`${base}/categories`, {
        method: 'POST',
        body: JSON.stringify({
          name: String(fields.get('name')).trim(),
          slug: String(fields.get('slug')).trim(),
          parentId: fields.get('parentId') || undefined,
        }),
      }),
    );
    event.currentTarget.reset();
  }

  return (
    <main className="space-y-6">
      <div>
        <p className="text-sm font-semibold text-emerald-700">Catalog</p>
        <h1 className="text-3xl font-bold text-ink-950">Products</h1>
        <p className="text-sm text-ink-500">Manage catalog records without changing stock.</p>
      </div>
      {error && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}
      <label className="block max-w-md text-sm font-medium">
        Organization
        <select
          className={`${input} mt-2`}
          value={orgId}
          onChange={(event) => {
            setOrgId(event.target.value);
            setOffset(0);
            setEditing(null);
            setSelected(null);
          }}
        >
          {orgs.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
      </label>
      {orgId && (
        <>
          <div className="flex gap-2">
            <button type="button" className={action} onClick={() => setSection('products')}>
              Products
            </button>
            <button type="button" className={action} onClick={() => setSection('categories')}>
              Categories
            </button>
          </div>
          {section === 'products' && (
            <section className="space-y-4">
              <div className="flex flex-wrap gap-3">
                <input
                  aria-label="Search products"
                  className={`${input} max-w-sm`}
                  placeholder="Search name, SKU or barcode"
                  value={query}
                  onChange={(event) => {
                    setQuery(event.target.value);
                    setOffset(0);
                  }}
                />
                <select
                  aria-label="Product status"
                  className={`${input} max-w-44`}
                  value={status}
                  onChange={(event) => {
                    setStatus(event.target.value);
                    setOffset(0);
                  }}
                >
                  <option value="">Active and draft</option>
                  <option value="ACTIVE">Active</option>
                  <option value="DRAFT">Draft</option>
                  <option value="ARCHIVED">Archived</option>
                </select>
                {can('products.create') && (
                  <button type="button" className={action} onClick={() => setEditing('new')}>
                    Add product
                  </button>
                )}
              </div>
              <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50">
                    <tr>
                      <th className="p-3">Name</th>
                      <th className="p-3">SKU</th>
                      <th className="p-3">Price</th>
                      <th className="p-3">Status</th>
                      <th className="p-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {products.items.map((item) => (
                      <tr key={item.id} className="border-t border-slate-100">
                        <td className="p-3 font-semibold">{item.name}</td>
                        <td className="p-3">{item.variants[0]?.sku ?? '—'}</td>
                        <td className="p-3">
                          {item.variants[0]?.salePrice ?? '—'} {item.variants[0]?.currency}
                        </td>
                        <td className="p-3">{item.status}</td>
                        <td className="space-x-2 p-3">
                          <button type="button" onClick={() => setSelected(item)}>
                            Details
                          </button>
                          {can('products.update') && (
                            <button type="button" onClick={() => setEditing(item)}>
                              Edit
                            </button>
                          )}
                          {item.status !== 'ARCHIVED' && can('products.delete') && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                mutate(() =>
                                  api(`${base}/products/${item.id}`, { method: 'DELETE' }),
                                )
                              }
                            >
                              Archive
                            </button>
                          )}
                          {item.status === 'ARCHIVED' && can('products.update') && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                mutate(() =>
                                  api(`${base}/products/${item.id}/restore`, { method: 'POST' }),
                                )
                              }
                            >
                              Restore
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {products.items.length === 0 && (
                  <p className="p-6 text-sm text-ink-500">No products found.</p>
                )}
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  disabled={offset === 0}
                  onClick={() => setOffset(Math.max(0, offset - 25))}
                >
                  Previous
                </button>
                <span>{products.total} products</span>
                <button
                  type="button"
                  disabled={offset + 25 >= products.total}
                  onClick={() => setOffset(offset + 25)}
                >
                  Next
                </button>
              </div>
            </section>
          )}
          {section === 'categories' && (
            <section className="space-y-4">
              {can('categories.manage') && (
                <form
                  onSubmit={addCategory}
                  className="grid gap-3 rounded-2xl border bg-white p-4 md:grid-cols-4"
                >
                  <input name="name" required className={input} placeholder="Category name" />
                  <input
                    name="slug"
                    required
                    pattern="[a-z0-9]+(-[a-z0-9]+)*"
                    className={input}
                    placeholder="category-slug"
                  />
                  <select name="parentId" className={input}>
                    <option value="">Root category</option>
                    {categories.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                  <button disabled={busy} className={action}>
                    Create category
                  </button>
                </form>
              )}
              <div className="rounded-2xl border bg-white">
                {categories.map((item) => (
                  <div key={item.id} className="flex justify-between border-b p-3">
                    <span>
                      {item.name} <small className="text-ink-500">{item.slug}</small>
                    </span>
                    {can('categories.manage') && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          mutate(() => api(`${base}/categories/${item.id}`, { method: 'DELETE' }))
                        }
                      >
                        Archive
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}
          {selected && (
            <section className="rounded-2xl border bg-white p-5">
              <div className="flex justify-between">
                <h2 className="text-xl font-semibold">{selected.name}</h2>
                <button type="button" onClick={() => setSelected(null)}>
                  Close
                </button>
              </div>
              <p>
                {selected.status} · {selected.productType}
              </p>
              {selected.variants.map((item) => (
                <p key={item.id}>
                  SKU {item.sku} · Barcode {item.barcode ?? '—'} · {item.salePrice} {item.currency}
                </p>
              ))}
            </section>
          )}
          {editing && (
            <section className="rounded-2xl border bg-white p-5">
              <h2 className="mb-4 text-xl font-semibold">
                {editing === 'new' ? 'Create product' : 'Edit product'}
              </h2>
              <form onSubmit={saveProduct} className="grid gap-3 md:grid-cols-2">
                <label>
                  Name
                  <input
                    name="name"
                    required
                    maxLength={200}
                    defaultValue={editing === 'new' ? '' : editing.name}
                    className={input}
                  />
                </label>
                <label>
                  Type
                  <select
                    name="productType"
                    defaultValue={editing === 'new' ? 'SIMPLE' : editing.productType}
                    className={input}
                  >
                    <option>SIMPLE</option>
                    <option>VARIABLE</option>
                    <option>SERVICE</option>
                  </select>
                </label>
                <label>
                  Status
                  <select
                    name="status"
                    defaultValue={editing === 'new' ? 'DRAFT' : editing.status}
                    className={input}
                  >
                    <option>DRAFT</option>
                    <option>ACTIVE</option>
                  </select>
                </label>
                <label>
                  Unit
                  <select
                    name="baseUnitId"
                    defaultValue={editing === 'new' ? units[0]?.id : editing.baseUnitId}
                    className={input}
                  >
                    {units.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name} ({item.symbol})
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Category
                  <select
                    name="categoryId"
                    defaultValue={editing === 'new' ? '' : (editing.categoryId ?? '')}
                    className={input}
                  >
                    <option value="">None</option>
                    {categories.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                </label>
                {editing === 'new' && (
                  <>
                    <label>
                      SKU
                      <input name="sku" required className={input} />
                    </label>
                    <label>
                      Barcode
                      <input name="barcode" className={input} />
                    </label>
                    <label>
                      Sale price
                      <input
                        name="salePrice"
                        required
                        pattern="[0-9]+(\.[0-9]{1,3})?"
                        defaultValue="0.000"
                        className={input}
                      />
                    </label>
                    <label>
                      Reference cost
                      <input
                        name="referenceCost"
                        required
                        pattern="[0-9]+(\.[0-9]{1,3})?"
                        defaultValue="0.000"
                        className={input}
                      />
                    </label>
                  </>
                )}
                <div className="flex gap-2">
                  <button disabled={busy} className={action}>
                    Save
                  </button>
                  <button type="button" onClick={() => setEditing(null)}>
                    Cancel
                  </button>
                </div>
              </form>
            </section>
          )}
        </>
      )}
    </main>
  );
}
