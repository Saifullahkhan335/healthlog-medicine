/**
 * Web build: the OS share sheet and PDF renderer are not available, so files
 * download through the browser and the report prints from a new window.
 */

export type ShareResult = 'shared' | 'unavailable' | 'failed';

function download(contents: string, filename: string, mimeType: string): ShareResult {
  try {
    const blob = new Blob([contents], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
    return 'shared';
  } catch (error) {
    console.warn('[HealthLog] download failed', error);
    return 'failed';
  }
}

export async function sharePdf(html: string, _filename: string): Promise<ShareResult> {
  return printHtml(html);
}

export async function shareCsv(csv: string, filename: string): Promise<ShareResult> {
  return download(csv, filename, 'text/csv');
}

export async function shareJson(json: string, filename: string): Promise<ShareResult> {
  return download(json, filename, 'application/json');
}

export async function printHtml(html: string): Promise<ShareResult> {
  try {
    const frame = document.createElement('iframe');
    frame.style.position = 'fixed';
    frame.style.right = '0';
    frame.style.bottom = '0';
    frame.style.width = '0';
    frame.style.height = '0';
    frame.style.border = '0';
    document.body.appendChild(frame);

    const doc = frame.contentDocument;
    if (!doc) return 'failed';
    doc.open();
    doc.write(html);
    doc.close();

    frame.contentWindow?.focus();
    frame.contentWindow?.print();
    setTimeout(() => frame.remove(), 1000);
    return 'shared';
  } catch (error) {
    console.warn('[HealthLog] print failed', error);
    return 'failed';
  }
}
