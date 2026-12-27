import type { Page } from '../types/index.js';

export const MAX_EXPORT_ROWS = 10_000;
export const loadExcelExport = () => import('./excelExport.js');

export async function fetchAllPages<T>(
  fetchPage: (page: number, limit: number) => Promise<Page<T>>,
): Promise<T[]> {
  const limit = 100;
  const first = await fetchPage(1, limit);
  if (first.total > MAX_EXPORT_ROWS) {
    throw new Error(
      `Export is limited to ${MAX_EXPORT_ROWS.toLocaleString('en-IN')} records. Refine your filters.`,
    );
  }
  const rows = [...first.data];
  for (let page = 2; rows.length < first.total; page += 1) {
    const next = await fetchPage(page, limit);
    rows.push(...next.data);
  }
  return rows.slice(0, first.total);
}
