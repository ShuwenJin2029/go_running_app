export interface ImportIssue {
  /** 1-based data row number (header excluded). */
  row: number;
  message: string;
}

export interface ImportResult<T> {
  items: T[];
  skipped: ImportIssue[];
}
