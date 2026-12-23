export function PotatoLoader() {
  return (
    <div className="loader" role="status">
      <img src="/icon.svg" alt="" width={56} height={56} />
      <span className="visually-hidden">Loading</span>
    </div>
  );
}
