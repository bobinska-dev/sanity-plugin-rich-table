import {
  createSchema,
  defineArrayMember,
  defineField,
  defineType,
  type SanityClient,
  validateDocument,
} from 'sanity'
import {describe, expect, it} from 'vitest'

import {richTablePlugin, richTableRules} from '../..'
import {AT_LEAST_ONE_ROW_MESSAGE} from '../../schemas/rowsValidation'

/**
 * Issue #46: a `richTable` used as an optional object field must be allowed to
 * stay empty, while tables that were started, and tables an editor inserted into
 * an array or Portable Text, still need at least one row.
 */
const pluginTypes = (richTablePlugin({} as any).schema?.types ?? []) as any[]

const buildSchema = (tableField: Record<string, unknown> = {}) =>
  createSchema({
    name: 'test',
    types: [
      ...pluginTypes,
      defineType({
        name: 'doc',
        type: 'document',
        fields: [
          defineField({name: 'table', type: 'richTable', ...tableField}),
          defineField({
            name: 'tables',
            type: 'array',
            of: [defineArrayMember({name: 'tableItem', type: 'richTable'})],
          }),
          defineField({
            name: 'pageBuilder',
            type: 'array',
            of: [
              defineArrayMember({
                name: 'section',
                type: 'object',
                fields: [
                  defineField({name: 'tableContent', type: 'richTable'}),
                  defineField({
                    name: 'nestedTables',
                    type: 'array',
                    of: [defineArrayMember({name: 'nestedTable', type: 'richTable'})],
                  }),
                ],
              }),
            ],
          }),
          defineField({
            name: 'body',
            type: 'array',
            of: [defineArrayMember({type: 'block'}), defineArrayMember({type: 'richTableBlock'})],
          }),
        ],
      }),
    ],
  })

const getClient = (() => ({})) as unknown as (opts: {apiVersion: string}) => SanityClient

/** Validates a draft and returns its error messages. */
const errorsFor = async (
  fields: Record<string, unknown>,
  tableField: Record<string, unknown> = {},
): Promise<string[]> => {
  const markers = await validateDocument({
    document: {_id: 'drafts.doc', _type: 'doc', ...fields},
    workspace: {
      schema: buildSchema(tableField),
      getClient,
      // Built-in rule messages are i18n keys; echo the key back.
      i18n: {t: (key: string) => key, loadNamespaces: async () => undefined},
    },
  } as unknown as Parameters<typeof validateDocument>[0])
  return markers.filter((m) => m.level === 'error').map((m) => m.message)
}

// What the Studio writes for an untouched object-field table on a new document
// (the title toggles' `initialValue: true`).
const untouched = {_type: 'richTable', hasColumnTitles: true, hasRowTitles: true}
const column = {_type: 'columnHeader', _key: 'c1', cellIndex: 0}
const row = {_type: 'row', _key: 'r1'}

describe('optional object-field table (issue #46)', () => {
  it('accepts a document with no table at all', async () => {
    expect(await errorsFor({})).toEqual([])
  })

  it('accepts an untouched table', async () => {
    expect(await errorsFor({table: untouched})).toEqual([])
  })

  it('accepts an untouched table with richTableRules().minRows(0)', async () => {
    expect(await errorsFor({table: untouched}, {validation: richTableRules().minRows(0)})).toEqual(
      [],
    )
  })

  it('still lets a field require rows with richTableRules().minRows(1)', async () => {
    expect(await errorsFor({table: untouched}, {validation: richTableRules().minRows(1)})).toEqual([
      'The table must have at least 1 row.',
    ])
  })

  it('accepts an untouched table field inside an array item', async () => {
    expect(
      await errorsFor({pageBuilder: [{_type: 'section', _key: 's1', tableContent: untouched}]}),
    ).toEqual([])
  })

  it('accepts a table with rows', async () => {
    expect(await errorsFor({table: {...untouched, columnHeaders: [column], rows: [row]}})).toEqual(
      [],
    )
  })
})

describe('tables that still need at least one row', () => {
  it('rejects a started table: columns but no rows', async () => {
    expect(await errorsFor({table: {...untouched, columnHeaders: [column]}})).toEqual([
      AT_LEAST_ONE_ROW_MESSAGE,
    ])
  })

  it('rejects a started table: an empty rows array', async () => {
    expect(await errorsFor({table: {...untouched, rows: []}})).toEqual([AT_LEAST_ONE_ROW_MESSAGE])
  })

  it('rejects an empty table inserted into an array', async () => {
    expect(await errorsFor({tables: [{_type: 'tableItem', _key: 't1'}]})).toEqual([
      AT_LEAST_ONE_ROW_MESSAGE,
    ])
  })

  it('rejects an empty table block inserted into Portable Text', async () => {
    expect(await errorsFor({body: [{_type: 'richTableBlock', _key: 'b1'}]})).toEqual([
      AT_LEAST_ONE_ROW_MESSAGE,
    ])
  })

  it('rejects an empty table inserted into an array nested in an array item', async () => {
    expect(
      await errorsFor({
        pageBuilder: [
          {_type: 'section', _key: 's1', nestedTables: [{_type: 'nestedTable', _key: 'n1'}]},
        ],
      }),
    ).toEqual([AT_LEAST_ONE_ROW_MESSAGE])
  })

  it('rejects an empty table inserted into an array without a _key (API-written data)', async () => {
    const messages = await errorsFor({tables: [{_type: 'tableItem'}]})
    expect(messages).toContain(AT_LEAST_ONE_ROW_MESSAGE)
  })

  it('accepts inserted tables once they have rows', async () => {
    const filled = {columnHeaders: [column], rows: [row]}
    expect(
      await errorsFor({
        tables: [{_type: 'tableItem', _key: 't1', ...filled}],
        body: [{_type: 'richTableBlock', _key: 'b1', ...filled}],
      }),
    ).toEqual([])
  })
})
