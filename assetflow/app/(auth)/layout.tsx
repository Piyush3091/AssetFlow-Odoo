export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-paper px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <div className="asset-tag mx-auto w-fit mb-3">AF-0001</div>
          <h1 className="font-display text-2xl font-semibold text-ink">AssetFlow</h1>
          <p className="text-sm text-ink-muted mt-1">Enterprise Asset & Resource Management</p>
        </div>
        {children}
      </div>
    </div>
  );
}
