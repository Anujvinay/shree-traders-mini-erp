export const errorText = (error: unknown) => {
  if (typeof error === 'object' && error !== null && 'data' in error) {
    const data = (error as { data?: { message?: string } }).data;
    return data?.message || 'Request failed';
  }
  return error instanceof Error ? error.message : 'Request failed';
};

export const money = (value: number | undefined) =>
  `${String.fromCodePoint(0x20b9)}${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
