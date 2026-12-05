interface ThreePreviewPlaceholderProps {
  loading?: boolean;
  error?: boolean;
}

export function ThreePreviewPlaceholder({ loading = false, error = false }: ThreePreviewPlaceholderProps) {
  return (
    <div className={`interactive-three-placeholder${error ? ' is-error' : ''}`} role={error ? 'alert' : loading ? 'status' : undefined}>
      {error ? (
        <div className="interactive-three-placeholder__message">
          <span>Preview couldn’t load. Reload the page to try again.</span>
          <button type="button" onClick={() => window.location.reload()}>Reload preview</button>
        </div>
      ) : loading ? (
        <span>Preparing interactive preview…</span>
      ) : null}
    </div>
  );
}
