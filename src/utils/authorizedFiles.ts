export async function downloadAuthorizedFile(
  fileId: string,
  fallbackFilename: string,
  authToken: string | null
): Promise<{ ok: boolean; error?: string }> {
  try {
    const headers: Record<string, string> = {};
    if (authToken) {
      headers.Authorization = `Bearer ${authToken}`;
    }
    const res = await fetch(`/api/files/${encodeURIComponent(fileId)}/download`, {
      credentials: 'include',
      headers,
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => null);
      return {
        ok: false,
        error: errData?.error || `Download failed with status ${res.status}.`,
      };
    }

    const blob = await res.blob();
    const blobUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = fallbackFilename || 'tequnora-deliverable';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(blobUrl), 10_000);
    return { ok: true };
  } catch {
    return { ok: false, error: 'Network error downloading file. Please try again.' };
  }
}

export async function fetchAuthorizedPreviewUrl(
  fileId: string,
  authToken: string | null
): Promise<{ ok: boolean; url?: string; mimeType?: string; error?: string }> {
  try {
    const headers: Record<string, string> = {};
    if (authToken) {
      headers.Authorization = `Bearer ${authToken}`;
    }
    const res = await fetch(`/api/files/${encodeURIComponent(fileId)}/preview`, {
      credentials: 'include',
      headers,
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => null);
      return {
        ok: false,
        error: errData?.error || `Preview unavailable (status ${res.status}).`,
      };
    }
    const mimeType = res.headers.get('content-type') || '';
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    return { ok: true, url, mimeType };
  } catch {
    return { ok: false, error: 'Network error loading file preview.' };
  }
}
