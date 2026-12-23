import type { NewCover } from "@/components/ItemForm";
import { api } from "./api-client";

/** Adds the cover chosen on the form, once the game it belongs to exists. */
export async function saveCover(id: number, cover: NewCover): Promise<void> {
  if (!cover) return;
  if ("file" in cover) {
    const upload = new FormData();
    upload.set("file", cover.file);
    upload.set("isCover", "true");
    await api.uploadPhoto(id, upload);
  } else {
    await api.addPhotoUrl(id, { url: cover.url, isCover: true });
  }
}
