/* Test helper: the SAMPLE client sheet as the app reads it. Node only. */
import readXlsxFile, { readSheetNames } from 'read-excel-file/node';
import { readSheet, type Grid } from './sheet/grid';

export async function sampleFacts(path = 'samples/SAMPLE-client.xlsx') {
  const tabs: Record<string, Grid> = {};
  for (const name of await readSheetNames(path)) tabs[name] = (await readXlsxFile(path, { sheet: name })) as Grid;
  return readSheet(tabs);
}
