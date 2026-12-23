"use client";

// Photos, rulebooks, videos and notes of a saved item. Each action saves immediately.
import { useState, type FormEvent, type ReactNode } from "react";
import { useCanEdit } from "@/components/Auth";
import { Cover } from "@/components/Cover";
import { IconButton } from "@/components/IconButton";
import { api, type LinkKind } from "@/lib/api-client";
import { VIDEO_LABELS } from "@/lib/labels";
import { VIDEO_TYPES, type ItemDetail } from "@/lib/types";

type Reload = () => Promise<void>;

function useAction(reload: Reload) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function run(action: () => Promise<unknown>) {
    setError("");
    setBusy(true);
    try {
      await action();
      await reload();
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  const alert = error && (
    <p className="error" role="alert">
      {error}
    </p>
  );
  return { run, busy, alert };
}

function Editor({
  submitLabel,
  busy,
  onSave,
  onCancel,
  children,
}: {
  submitLabel: string;
  busy: boolean;
  onSave: (form: FormData) => Promise<boolean>;
  onCancel: () => void;
  children: ReactNode;
}) {
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (await onSave(new FormData(event.currentTarget))) onCancel();
  }
  return (
    <form className="editor" onSubmit={submit}>
      {children}
      <div className="actions wide">
        <button className="button" type="submit" disabled={busy}>
          {submitLabel}
        </button>
        <button className="button secondary" type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}

interface Entry {
  id: number;
}

/** A titled list whose entries can be added, edited and deleted. */
function Collectable<T extends Entry>({
  item,
  kind,
  heading,
  noun,
  empty,
  entries,
  reload,
  show,
  fields,
}: {
  item: ItemDetail;
  kind: LinkKind;
  heading: string;
  noun: string;
  empty: string;
  entries: T[];
  reload: Reload;
  show: (entry: T) => ReactNode;
  fields: (entry?: T) => ReactNode;
}) {
  const { run, busy, alert } = useAction(reload);
  const [editing, setEditing] = useState<number | "new" | null>(null);
  const data = (form: FormData) => Object.fromEntries(form);
  const canEdit = useCanEdit();
  if (!canEdit && entries.length === 0) return null;

  return (
    <section className="section">
      <header>
        <h2>{heading}</h2>
        {canEdit && (
          <IconButton icon="add" label={`Add ${noun}`} onClick={() => setEditing("new")} />
        )}
      </header>
      {alert}
      {entries.length === 0 && editing !== "new" && <p className="muted">{empty}</p>}
      <ul className="list">
        {entries.map((entry) =>
          editing === entry.id ? (
            <li key={entry.id}>
              <Editor
                submitLabel={`Save ${noun}`}
                busy={busy}
                onCancel={() => setEditing(null)}
                onSave={(form) => run(() => api.updateLink(item.id, kind, entry.id, data(form)))}
              >
                {fields(entry)}
              </Editor>
            </li>
          ) : (
            <li className="row" key={entry.id}>
              <div className="body">{show(entry)}</div>
              {canEdit && (
                <div className="actions">
                  <button className="button secondary small" type="button" onClick={() => setEditing(entry.id)}>
                    Edit
                  </button>
                  <button
                    className="button danger small"
                    type="button"
                    disabled={busy}
                    onClick={() => confirm(`Delete this ${noun}?`) && run(() => api.removeLink(item.id, kind, entry.id))}
                  >
                    Delete
                  </button>
                </div>
              )}
            </li>
          ),
        )}
      </ul>
      {editing === "new" && (
        <Editor
          submitLabel={`Save ${noun}`}
          busy={busy}
          onCancel={() => setEditing(null)}
          onSave={(form) => run(() => api.addLink(item.id, kind, data(form)))}
        >
          {fields()}
        </Editor>
      )}
    </section>
  );
}

const external = { target: "_blank", rel: "noopener noreferrer" } as const;

export function Notes({ item, reload }: { item: ItemDetail; reload: Reload }) {
  return (
    <Collectable
      item={item}
      kind="notes"
      heading="Notes"
      noun="note"
      empty="No notes yet. Record house rules, missing pieces or how the last game went."
      entries={item.notes}
      reload={reload}
      show={(n) => (
        <>
          <p className="note">{n.body}</p>
          <small>
            {new Date(n.createdAt).toLocaleDateString(undefined, { dateStyle: "medium" })}
            {n.updatedAt.slice(0, 19) !== n.createdAt.slice(0, 19) && ", edited"}
          </small>
        </>
      )}
      fields={(n) => (
        <label className="wide">
          Note
          <textarea name="body" rows={4} maxLength={10000} required autoFocus defaultValue={n?.body} />
        </label>
      )}
    />
  );
}

export function Rulebooks({ item, reload }: { item: ItemDetail; reload: Reload }) {
  return (
    <Collectable
      item={item}
      kind="rulebooks"
      heading="Rulebooks"
      noun="rulebook"
      empty="No rulebook linked yet."
      entries={item.rulebooks}
      reload={reload}
      show={(r) => (
        <>
          <a href={r.url} {...external}>
            {r.label}
          </a>
          {r.language && <small>{r.language}</small>}
        </>
      )}
      fields={(r) => (
        <>
          <label>
            Name
            <input name="label" required maxLength={200} autoFocus defaultValue={r?.label} />
          </label>
          <label>
            Link
            <input name="url" type="url" required defaultValue={r?.url} />
          </label>
          <label>
            Language
            <input name="language" maxLength={50} defaultValue={r?.language ?? ""} />
          </label>
        </>
      )}
    />
  );
}

export function Videos({ item, reload }: { item: ItemDetail; reload: Reload }) {
  // Grouped by type: tutorials first, then gameplay, reviews and the rest.
  const sorted = [...item.videos].sort((a, b) => VIDEO_TYPES.indexOf(a.type) - VIDEO_TYPES.indexOf(b.type));
  return (
    <Collectable
      item={item}
      kind="videos"
      heading="Videos"
      noun="video"
      empty="No videos linked yet. Add a tutorial or a playthrough."
      entries={sorted}
      reload={reload}
      show={(v) => (
        <>
          <a href={v.url} {...external}>
            {v.title}
          </a>
          <small>{VIDEO_LABELS[v.type]}</small>
        </>
      )}
      fields={(v) => (
        <>
          <label>
            Title
            <input name="title" required maxLength={200} autoFocus defaultValue={v?.title} />
          </label>
          <label>
            Link
            <input name="url" type="url" required defaultValue={v?.url} />
          </label>
          <label>
            Type
            <select name="type" defaultValue={v?.type ?? "tutorial"}>
              {VIDEO_TYPES.map((t) => (
                <option key={t} value={t}>
                  {VIDEO_LABELS[t]}
                </option>
              ))}
            </select>
          </label>
        </>
      )}
    />
  );
}

export function Gallery({ item, reload }: { item: ItemDetail; reload: Reload }) {
  const { run, busy, alert } = useAction(reload);
  const canEdit = useCanEdit();
  const [chosen, setChosen] = useState<number | null>(null);
  const [mode, setMode] = useState<"add" | "caption" | null>(null);
  // Touch screens have no hover, so a tap on the picture shows and hides the buttons.
  const [tapped, setTapped] = useState(false);
  const cover = item.photos.find((p) => p.isCover);
  const shown = item.photos.find((p) => p.id === chosen) ?? cover;

  async function add(form: FormData) {
    const file = form.get("file") as File;
    const url = String(form.get("url") ?? "").trim();
    const caption = String(form.get("caption") ?? "");
    const isCover = form.get("isCover") === "on";
    return run(async () => {
      if (file.size) {
        const upload = new FormData();
        upload.set("file", file);
        upload.set("caption", caption);
        if (isCover) upload.set("isCover", "true");
        await api.uploadPhoto(item.id, upload);
      } else if (url) {
        await api.addPhotoUrl(item.id, { url, caption, isCover });
      } else {
        throw new Error("Choose a file or paste an image link.");
      }
      setChosen(null);
    });
  }

  return (
    <div className="gallery">
      <div className={tapped ? "photo tapped" : "photo"}>
        <div onClick={() => setTapped(!tapped)}>
  {shown ? <img className="cover" src={shown.url} alt={shown.caption ?? item.title} /> : <Cover title={item.title} url={null} />}
        </div>
        {canEdit && (
          <div className="photo-actions">
            <IconButton icon="add" label={cover ? "Add photo" : "Add cover image"} onClick={() => setMode("add")} />
            {shown && (
              <>
                {!shown.isCover && <IconButton icon="star" label="Make cover" disabled={busy} onClick={() => run(() => api.setCover(item.id, shown.id))} />}
                <IconButton icon="pencil" label="Edit caption" onClick={() => setMode("caption")} />
                <IconButton
                  icon="trash"
                  label="Delete photo"
                  disabled={busy}
                  onClick={() => confirm("Delete this photo?") && run(() => api.removePhoto(item.id, shown.id))}
                />
              </>
            )}
          </div>
        )}
      </div>
      {shown?.caption && <div>{shown.caption}</div>}
      {item.photos.length > 1 && (
        <div className="thumbs">
          {item.photos.map((p, i) => (
            <button key={p.id} type="button" aria-pressed={p.id === shown?.id} onClick={() => setChosen(p.id)}>
              <img src={p.url} alt={p.caption ?? `Photo ${i + 1}`} />
            </button>
          ))}
        </div>
      )}
      {alert}
      {mode === "add" && (
        <Editor submitLabel="Save photo" busy={busy} onSave={add} onCancel={() => setMode(null)}>
          <label className="wide">
            Image file
            <input name="file" type="file" accept="image/jpeg,image/png,image/webp,image/gif" />
          </label>
          <label className="wide">
            Or image link
            <input name="url" type="url" />
          </label>
          <label className="wide">
            Caption
            <input name="caption" maxLength={200} />
          </label>
          <label className="check wide">
            <span className="actions">
              <input name="isCover" type="checkbox" defaultChecked /> Use as cover
            </span>
          </label>
        </Editor>
      )}
      {mode === "caption" && shown && (
        <Editor
          key={shown.id}
          submitLabel="Save caption"
          busy={busy}
          onCancel={() => setMode(null)}
          onSave={(form) => run(() => api.setCaption(item.id, shown.id, String(form.get("caption") ?? "")))}
        >
          <label className="wide">
            Caption
            <input name="caption" maxLength={200} autoFocus defaultValue={shown.caption ?? ""} />
          </label>
        </Editor>
      )}
    </div>
  );
}
