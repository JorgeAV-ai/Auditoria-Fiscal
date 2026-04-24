type LoadingBlockProps = {
  title: string;
  message: string;
  onRetry?: () => void;
};

export function LoadingBlock({ title, message, onRetry }: LoadingBlockProps) {
  return (
    <section aria-live="polite">
      <h2>{title}</h2>
      <p>{message}</p>
      {onRetry ? (
        <button type="button" onClick={onRetry}>
          Reintentar
        </button>
      ) : null}
    </section>
  );
}
