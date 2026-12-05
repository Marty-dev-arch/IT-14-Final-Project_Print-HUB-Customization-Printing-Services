interface ThreePreviewPlaceholderProps {
  loading?: boolean;
}

export function ThreePreviewPlaceholder({ loading = false }: ThreePreviewPlaceholderProps) {
  return (
    <div className="interactive-three-placeholder" role={loading ? 'status' : undefined}>
      {loading && <span>Preparing interactive preview…</span>}
    </div>
  );
}
