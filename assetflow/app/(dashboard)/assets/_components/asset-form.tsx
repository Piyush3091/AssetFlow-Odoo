'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';

interface Category {
  id: string;
  name: string;
}

interface Department {
  id: string;
  name: string;
}

const CONDITIONS = ['NEW', 'GOOD', 'FAIR', 'POOR', 'DAMAGED'];

export function AssetForm() {
  const router = useRouter();
  const [categories, setCategories] = useState<Category[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loadingOptions, setLoadingOptions] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    name: '',
    categoryId: '',
    serialNumber: '',
    acquisitionDate: '',
    acquisitionCost: '',
    condition: 'GOOD',
    location: '',
    photoUrl: '',
    documentUrls: '',
    isBookable: false,
    departmentId: '',
  });

  useEffect(() => {
    async function load() {
      const [catRes, deptRes] = await Promise.all([fetch('/api/categories'), fetch('/api/departments')]);
      const catData = await catRes.json();
      const deptData = await deptRes.json();
      setCategories(catData.categories ?? []);
      setDepartments((deptData.departments ?? []).filter((d: { status: string }) => d.status === 'ACTIVE'));
      setLoadingOptions(false);
    }
    load();
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);

    const res = await fetch('/api/assets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: form.name,
        categoryId: form.categoryId,
        serialNumber: form.serialNumber || undefined,
        acquisitionDate: form.acquisitionDate || undefined,
        acquisitionCost: form.acquisitionCost || undefined,
        condition: form.condition,
        location: form.location || undefined,
        photoUrl: form.photoUrl || undefined,
        documentUrls: form.documentUrls
          ? form.documentUrls.split(',').map((u) => u.trim()).filter(Boolean)
          : [],
        isBookable: form.isBookable,
        departmentId: form.departmentId || null,
      }),
    });
    const data = await res.json();
    setSaving(false);

    if (!res.ok) {
      setError(data.error ?? 'Something went wrong');
      return;
    }

    router.push(`/assets/${data.asset.id}`);
  }

  if (loadingOptions) {
    return <p className="text-sm text-ink-muted">Loading form…</p>;
  }

  if (categories.length === 0) {
    return (
      <Card>
        <CardContent>
          <p className="text-sm text-ink-muted">
            No asset categories exist yet. Create one in{' '}
            <a href="/org-setup" className="text-brand font-medium">Organization Setup</a> before registering assets.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="name">Name</Label>
              <Input
                id="name"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder='e.g. MacBook Pro 14"'
              />
            </div>
            <div>
              <Label htmlFor="category">Category</Label>
              <Select
                id="category"
                required
                value={form.categoryId}
                onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
              >
                <option value="">Select a category</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="serial">Serial Number (optional)</Label>
              <Input
                id="serial"
                value={form.serialNumber}
                onChange={(e) => setForm({ ...form, serialNumber: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="condition">Condition</Label>
              <Select
                id="condition"
                value={form.condition}
                onChange={(e) => setForm({ ...form, condition: e.target.value })}
              >
                {CONDITIONS.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="acqDate">Acquisition Date (optional)</Label>
              <Input
                id="acqDate"
                type="date"
                value={form.acquisitionDate}
                onChange={(e) => setForm({ ...form, acquisitionDate: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="acqCost">Acquisition Cost (optional, reporting only)</Label>
              <Input
                id="acqCost"
                type="number"
                min="0"
                step="0.01"
                value={form.acquisitionCost}
                onChange={(e) => setForm({ ...form, acquisitionCost: e.target.value })}
                placeholder="0.00"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="location">Location (optional)</Label>
              <Input
                id="location"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                placeholder="e.g. Engineering Floor 2"
              />
            </div>
            <div>
              <Label htmlFor="department">Department (optional)</Label>
              <Select
                id="department"
                value={form.departmentId}
                onChange={(e) => setForm({ ...form, departmentId: e.target.value })}
              >
                <option value="">Unassigned</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="photoUrl">Photo URL (optional)</Label>
              <Input
                id="photoUrl"
                value={form.photoUrl}
                onChange={(e) => setForm({ ...form, photoUrl: e.target.value })}
                placeholder="https://…"
              />
            </div>
            <div>
              <Label htmlFor="docUrls">Document URLs (optional, comma-separated)</Label>
              <Input
                id="docUrls"
                value={form.documentUrls}
                onChange={(e) => setForm({ ...form, documentUrls: e.target.value })}
                placeholder="https://…, https://…"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm text-ink">
            <input
              type="checkbox"
              checked={form.isBookable}
              onChange={(e) => setForm({ ...form, isBookable: e.target.checked })}
              className="rounded border-border"
            />
            Shared / bookable resource (e.g. a meeting room or pool vehicle)
          </label>

          {error && <p className="text-xs text-status-lost">{error}</p>}

          <div className="flex gap-2">
            <Button type="submit" disabled={saving}>
              {saving ? 'Registering…' : 'Register Asset'}
            </Button>
            <Button type="button" variant="secondary" onClick={() => router.push('/assets')}>
              Cancel
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
