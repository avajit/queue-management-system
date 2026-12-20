export default function Skeleton({ height = 20, width = '100%' }) {
  return (
    <div
      className="skeleton"
      style={{ height: `${height}px`, width }}
      aria-hidden="true"
    />
  );
}
