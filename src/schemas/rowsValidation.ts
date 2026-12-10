import type {CustomValidator, Path, PathSegment} from 'sanity'

import type {RichTableType} from './richTable.object'

export const AT_LEAST_ONE_ROW_MESSAGE = 'A table must have at least one row.'

/** An array position: `{_key}` normally, or a numeric index for items without a `_key`. */
const isArraySegment = (segment: PathSegment | undefined): boolean =>
  typeof segment === 'number' ||
  (typeof segment === 'object' && segment !== null && '_key' in segment)

/**
 * Whether the table at `rowsPath` (the path to its `rows` array) is an array
 * member or a Portable Text block. Those exist only because an editor inserted
 * them, unlike an object field, which the Studio creates on every new document.
 */
const isInsertedTable = (rowsPath: Path | undefined): boolean =>
  Boolean(rowsPath && rowsPath.length >= 2 && isArraySegment(rowsPath[rowsPath.length - 2]))

/**
 * The plugin's own rule for the `rows` array: a table must have at least one
 * row, unless it is an untouched, optional object field.
 *
 * Every new document gets an object-field table automatically
 * (`{_type, hasColumnTitles: true, hasRowTitles: true}`, from the toggles'
 * `initialValue`), so an unconditional "at least one row" rule made such fields
 * impossible to leave empty, and a field's own `validation` cannot switch it off
 * (issue #46). The rule therefore applies when:
 * - the table is an array member or Portable Text block (an editor inserted it), or
 * - the table has been started: it has column headers, or a `rows` array that is
 *   now empty. An empty table with columns is never valid.
 */
export const atLeastOneRow: CustomValidator<RichTableType['rows']> = (rows, context) => {
  if (Array.isArray(rows) && rows.length > 0) return true

  const table = context.parent as Partial<RichTableType> | undefined
  const started = Array.isArray(rows) || (table?.columnHeaders?.length ?? 0) > 0

  return started || isInsertedTable(context.path) ? AT_LEAST_ONE_ROW_MESSAGE : true
}
