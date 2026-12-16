export type JsonValue = null | boolean | number | string | JsonValue[] | { [name: string]: JsonValue };
export type RowKey = Record<string, string | number>;

export interface Options {
  /** Path to the list in both inputs. Defaults to a top-level array. */
  rows?: string;
  /** One or more record-relative field paths. Defaults to "id". */
  key?: string | readonly string[];
  /** Record-relative properties to omit from both sides. */
  ignore?: string | readonly string[];
}

export interface Change {
  path: string;
  /** Absent if the property was added. */
  before?: JsonValue;
  /** Absent if the property was removed. */
  after?: JsonValue;
}

export interface Comparison {
  different: boolean;
  key: string[];
  ignore: string[];
  counts: {
    before: number; after: number; added: number;
    removed: number; changed: number; unchanged: number;
  };
  added: RowKey[];
  removed: RowKey[];
  changed: Array<{ key: RowKey; changes: Change[] }>;
}

/** Compare plain JSON inputs without modifying either argument. */
export function compareJson(before: unknown, after: unknown, options?: Options): Comparison;
