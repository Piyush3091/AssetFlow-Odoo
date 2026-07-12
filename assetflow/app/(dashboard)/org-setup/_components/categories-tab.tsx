'use client';

import { useEffect, useState, useCallback } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface Category {
  id: string;
  name: string;
  description: string | null;
  customFields: Record<string, unknown> | null;
  _count: { assets: number };
}

export function CategoriesTab() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: '', description: '', customFieldKey: '', customFieldValue: '' });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch('/api/categories');
    const data = await res.json();
    setCategories(data.categories ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);

    const customFields =
      form.customFieldKey.trim() && form.customFieldValue.trim()
        ? { [form.customFieldKey.trim()]: form.customFieldValue.trim() }
        : undefined;

    const res = await fetch('/api/categories', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: form.name,
        description: form.description || undefined,
        customFields,
      }),
    });
    const data = await res.json();
    setSaving(false);

    if (!res.ok) {
      setError(data.error ?? 'Something went wrong');
      return;
    }

    setForm({ name: '', description: '', customFieldKey: '', customFieldValue: '' });
    setShowForm(false);
    load();
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button size="sm" onClick={() => setShowForm((s) => !s)}>
          {showForm ? 'Cancel' : 'New Category'}
        </Button>
      </div>

      {showForm && (
        <Card>
          <CardContent>
            <form onSubmit={handleCreate} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="cat-name">Name</Label>
                  <Input
                    id="cat-name"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g. Electronics"
                  />
                </div>
                <div>
                  <Label htmlFor="cat-desc">Description (optional)</Label>
                  <Input
                    id="cat-desc"
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    placeholder="Short description"
                  />
                </div>
              </div>

              <div>
                <Label>Custom field (optional — e.g. warrantyPeriodMonths / 24)</Label>
                <div className="grid grid-cols-2 gap-4">
                  <Input
                    placeholder="Field name"
                    value={form.customFieldKey}
                    onChange={(e) => setForm({ ...form, customFieldKey: e.target.value })}
                  />
                  <Input
                    placeholder="Default value"
                    value={form.customFieldValue}
                    onChange={(e) => setForm({ ...form, customFieldValue: e.target.value })}
                  />
                </div>
              </div>

              {error && <p className="text-xs text-status-lost">{error}</p>}
              <Button type="submit" size="sm" disabled={saving}>
                {saving ? 'Creating…' : 'Create Category'}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        {loading && <p className="text-sm text-ink-muted">Loading…</p>}
        {!loading && categories.length === 0 && (
          <p className="text-sm text-ink-muted">No categories yet.</p>
        )}
        {categories.map((c) => (
          <Card key={c.id}>
            <CardContent>
              <p className="font-medium text-ink">{c.name}</p>
              {c.description && <p className="text-xs text-ink-muted mt-1">{c.description}</p>}
              {c.customFields && Object.keys(c.customFields).length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1">
                  {Object.entries(c.customFields).map(([k, v]) => (
                    <span key={k} className="asset-tag !bg-brand-light !text-brand text-[10px]">
                      {k}: {String(v)}
                    </span>
                  ))}
                </div>
              )}
              <p className="text-xs text-ink-faint mt-2">{c._count.assets} asset(s)</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
