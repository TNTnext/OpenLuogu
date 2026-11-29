export function BackendNotice({ error }: { error: string | null }) {
  if (!error) return null;
  return (
    <div className="ol-notice ol-notice-error" role="status">
      {error}
    </div>
  );
}
