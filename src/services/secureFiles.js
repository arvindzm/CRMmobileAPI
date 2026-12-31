// Private uploads (associate KYC images, office-user photo / ID scan) are no longer public.
// They are loaded through GET /api/files/:area/:filename with the login token, and shown
// from an in-memory blob URL. Public files (plot maps, absolute or data: URLs) are unchanged.
import { useEffect, useState } from "react";
import api, { API_ORIGIN } from "./api";

const PRIVATE_RX = /^\/?uploads\/(kyc|users)\/([^/?#]+)$/i;

const stripOrigin = (raw) => {
  const val = String(raw || "").trim();
  if (val.startsWith(API_ORIGIN)) return val.slice(API_ORIGIN.length);
  return val;
};

/** "/uploads/kyc/x.png" (or the old absolute URL) -> "/files/kyc/x.png"; otherwise null. */
export const privateFileApiPath = (raw) => {
  const m = stripOrigin(raw).match(PRIVATE_RX);
  return m ? `/files/${m[1].toLowerCase()}/${encodeURIComponent(m[2])}` : null;
};

/** URL for a public file (unchanged behaviour). */
export const publicFileUrl = (raw) => {
  const val = String(raw || "").trim();
  if (!val) return "";
  if (/^(https?:|data:|blob:)/i.test(val)) return val;
  return `${API_ORIGIN}${val.startsWith("/") ? "" : "/"}${val}`;
};

/** Returns a displayable URL for any stored file path ("" while loading or if not allowed). */
export function useFileUrl(raw) {
  const apiPath = privateFileApiPath(raw);
  const [blobUrl, setBlobUrl] = useState("");

  useEffect(() => {
    if (!apiPath) return undefined;
    let revoked = false;
    let url = "";
    api
      .get(apiPath, { responseType: "blob" })
      .then((res) => {
        if (revoked) return;
        url = URL.createObjectURL(res.data);
        setBlobUrl(url);
      })
      .catch(() => {
        if (!revoked) setBlobUrl("");
      });
    return () => {
      revoked = true;
      setBlobUrl("");
      if (url) URL.revokeObjectURL(url);
    };
  }, [apiPath]);

  if (!raw) return "";
  return apiPath ? blobUrl : publicFileUrl(raw);
}

/** Opens a stored file in a new tab (private files are fetched with the login token first). */
export async function openStoredFile(raw) {
  const apiPath = privateFileApiPath(raw);
  if (!apiPath) {
    const url = publicFileUrl(raw);
    if (url) window.open(url, "_blank", "noopener,noreferrer");
    return;
  }
  const win = window.open("", "_blank");
  try {
    const res = await api.get(apiPath, { responseType: "blob" });
    const url = URL.createObjectURL(res.data);
    if (win) win.location.href = url;
    else window.open(url, "_blank");
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch {
    if (win) win.close();
    window.alert("You do not have access to this file, or it is no longer available.");
  }
}
