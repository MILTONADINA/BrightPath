import { MeiliSearch } from 'meilisearch';

interface SearchIndexDefinition {
  uid: string;
  searchableAttributes: string[];
  filterableAttributes: string[];
}

const INDEX_ALREADY_EXISTS = 'index_already_exists';

function isExistingIndexError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const code = (error as Error & { code?: string }).code;
  return (
    code === INDEX_ALREADY_EXISTS ||
    error.message.includes(INDEX_ALREADY_EXISTS)
  );
}

async function waitForTask(
  client: MeiliSearch,
  task: { taskUid?: number },
): Promise<void> {
  if (typeof task.taskUid === 'number') {
    await client.tasks.waitForTask(task.taskUid);
  }
}

async function ensureIndex(
  client: MeiliSearch,
  definition: SearchIndexDefinition,
): Promise<void> {
  try {
    await waitForTask(
      client,
      await client.createIndex(definition.uid, { primaryKey: 'id' }),
    );
  } catch (error) {
    if (!isExistingIndexError(error)) throw error;
  }

  const index = client.index(definition.uid);
  await waitForTask(
    client,
    await index.updateSearchableAttributes(definition.searchableAttributes),
  );
  await waitForTask(
    client,
    await index.updateFilterableAttributes(definition.filterableAttributes),
  );
}

export async function initializeSearchIndexes(
  client: MeiliSearch,
  indexes: { STUDENTS: string; STAFF: string; DOCUMENTS: string },
): Promise<void> {
  const definitions: SearchIndexDefinition[] = [
    {
      uid: indexes.STUDENTS,
      searchableAttributes: [
        'first_name',
        'last_name',
        'admission_number',
        'email',
      ],
      filterableAttributes: [
        'tenant_id',
        'organization_id',
        'current_status',
        'grade_level',
      ],
    },
    {
      uid: indexes.STAFF,
      searchableAttributes: [
        'first_name',
        'last_name',
        'email',
        'staff_number',
        'job_title',
      ],
      filterableAttributes: [
        'tenant_id',
        'organization_id',
        'employment_status',
        'department_id',
      ],
    },
    {
      uid: indexes.DOCUMENTS,
      searchableAttributes: ['title', 'description', 'file_name', 'content'],
      filterableAttributes: [
        'tenant_id',
        'organization_id',
        'document_type',
        'category',
      ],
    },
  ];

  for (const definition of definitions) {
    await ensureIndex(client, definition);
  }
}
