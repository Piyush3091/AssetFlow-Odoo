import { AssetForm } from '../_components/asset-form';

export default function NewAssetPage() {
  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="font-display text-xl font-semibold text-ink">Register Asset</h1>
        <p className="text-sm text-ink-muted">
          A sequential Asset Tag is generated automatically. The asset enters the system as Available.
        </p>
      </div>
      <AssetForm />
    </div>
  );
}
