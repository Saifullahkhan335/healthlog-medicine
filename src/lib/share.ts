/**
 * Turning a report into something shareable. Files are written to the cache
 * directory and handed to the OS share sheet — HealthLog never uploads them.
 */

import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

export type ShareResult = 'shared' | 'unavailable' | 'failed';

function writeCacheFile(filename: string, contents: string): File {
  const file = new File(Paths.cache, filename);
  if (file.exists) file.delete();
  file.create({ overwrite: true, intermediates: true });
  file.write(contents);
  return file;
}

async function share(uri: string, mimeType: string, uti: string, title: string): Promise<ShareResult> {
  if (!(await Sharing.isAvailableAsync())) return 'unavailable';
  await Sharing.shareAsync(uri, { mimeType, UTI: uti, dialogTitle: title });
  return 'shared';
}

/** Renders HTML to a PDF, names it, and opens the share sheet. */
export async function sharePdf(html: string, filename: string): Promise<ShareResult> {
  try {
    const { uri } = await Print.printToFileAsync({ html });
    const target = new File(Paths.cache, filename);
    if (target.exists) target.delete();
    new File(uri).move(target);
    return await share(target.uri, 'application/pdf', 'com.adobe.pdf', 'Share health summary');
  } catch (error) {
    console.warn('[HealthLog] PDF export failed', error);
    return 'failed';
  }
}

export async function shareCsv(csv: string, filename: string): Promise<ShareResult> {
  try {
    const file = writeCacheFile(filename, csv);
    return await share(
      file.uri,
      'text/csv',
      'public.comma-separated-values-text',
      'Export health data'
    );
  } catch (error) {
    console.warn('[HealthLog] CSV export failed', error);
    return 'failed';
  }
}

export async function shareJson(json: string, filename: string): Promise<ShareResult> {
  try {
    const file = writeCacheFile(filename, json);
    return await share(file.uri, 'application/json', 'public.json', 'Save a backup');
  } catch (error) {
    console.warn('[HealthLog] backup export failed', error);
    return 'failed';
  }
}

/** Sends the report straight to a printer or the system's "Save to Files". */
export async function printHtml(html: string): Promise<ShareResult> {
  try {
    await Print.printAsync({ html });
    return 'shared';
  } catch (error) {
    console.warn('[HealthLog] print failed', error);
    return 'failed';
  }
}
