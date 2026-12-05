interface ThreePreviewPlaceholderProps {
  imageSrc: string;
  loading?: boolean;
}

export function ThreePreviewPlaceholder({ imageSrc, loading = false }: ThreePreviewPlaceholderProps) {
  return (
    <div className="interactive-three-placeholder" role={loading ? 'status' : undefined}>
      <img src={imageSrc} alt="" aria-hidden="true" />
      {loading && <span>Preparing interactive preview…</span>}
    </div>
  );
}
