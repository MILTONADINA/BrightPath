/** One staged source as the list query reads it. */
export interface SourceRow {
  source_ref: string;
  source_version: number;
  author_id: string;
  event_type: string;
  schema_version: string;
  payload_contract_ref: string;
  allowed_fields: string[];
  data_classes: string[];
  max_payload_bytes: number;
  decision: string | null;
  published: boolean;
}
