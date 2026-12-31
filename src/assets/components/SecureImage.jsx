import { useState } from "react";
import { useFileUrl } from "../../services/secureFiles";

/** <img> that works for both private and public stored paths; shows `fallback` while
 * loading, when access is refused, or when the image cannot be displayed. */
export default function SecureImage({ src, fallback = null, onError, ...props }) {
  const url = useFileUrl(src);
  const [failedUrl, setFailedUrl] = useState("");
  if (!url || failedUrl === url) return fallback;
  return (
    <img
      src={url}
      {...props}
      onError={(e) => {
        setFailedUrl(url);
        if (onError) onError(e);
      }}
    />
  );
}

