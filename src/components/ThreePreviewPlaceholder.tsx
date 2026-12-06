interface ThreePreviewPlaceholderProps {
  loading?: boolean;
  error?: boolean;
}

export function ThreePreviewPlaceholder({ loading = false, error = false }: ThreePreviewPlaceholderProps) {
  return <div
    className={`interactive-three-placeholder${loading ? ' is-loading' : ''}${error ? ' is-error' : ''}`}
    role={error ? 'alert' : undefined}
    aria-busy={loading}
  >
    {error && <div className="interactive-three-placeholder__message">
      <span>Preview couldn’t load. Reload the page to try again.</span>
      <button type="button" onClick={() => window.location.reload()}>Reload preview</button>
    </div>}
  </div>;
}
