/* Read an .xlsx copy of the client sheet in the browser (for a sheet downloaded from Drive, or the SAMPLE). */
import readXlsxFile, { readSheetNames } from 'read-excel-file';
import type { Grid } from './grid';

export async function gridsFromXlsx(file: Blob): Promise<Record<string, Grid>> {
  const names = await readSheetNames(file);
  const out: Record<string, Grid> = {};
  for (const name of names) out[name] = (await readXlsxFile(file, { sheet: name })) as Grid;
  return out;
}
