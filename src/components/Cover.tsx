// A photo when there is one, otherwise a plain box lid drawn from the title.
const COLORS = ["#c8303c", "#1d5fa7", "#1f7a52", "#3b2766", "#b85c14", "#0f6e74", "#8c2f5c", "#41526b"];

export function Cover({ title, url }: { title: string; url: string | null }) {
  if (url) return <img className="cover" src={url} alt="" />;
  const seed = [...title].reduce((sum, c) => sum + c.codePointAt(0)!, 0);
  const style = { "--box": COLORS[seed % COLORS.length], "--turn": `${seed % 90}deg` } as React.CSSProperties;
  return (
    <div className="cover" style={style} aria-hidden="true">
      <span>{title}</span>
    </div>
  );
}
