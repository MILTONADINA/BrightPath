#!/usr/bin/env python3
"""
Generate comprehensive database schema JSON from migrations and types.ts
This creates a document that describes what the database should look like
for Lovable Cloud to sync their database.
"""

import json
import re
import os
from pathlib import Path
from typing import Dict, List, Any, Optional
from collections import defaultdict

def parse_types_file(types_path: str) -> Dict[str, Any]:
    """Parse types.ts to extract table definitions"""
    with open(types_path, 'r', encoding='utf-8') as f:
        content = f.read()

    schema = {
        'enums': {},
        'tables': {},
        'functions': {},
        'relationships': defaultdict(list)
    }

    # Extract Enums
    enum_match = re.search(r'Enums:\s*\{([^}]+)\}', content, re.DOTALL)
    if enum_match:
        enum_content = enum_match.group(1)
        # Parse enum definitions
        enum_pattern = r'(\w+):\s*"([^"]+)"(?:\s*\|\s*"([^"]+)")*'
        for match in re.finditer(r'(\w+):\s*((?:"[^"]+"(?:\s*\|\s*"[^"]+")*)|(?:\[[^\]]+\]))', enum_content):
            enum_name = match.group(1)
            enum_values = match.group(2)
            # Extract all values
            values = re.findall(r'"([^"]+)"', enum_values)
            schema['enums'][enum_name] = values

    # Extract table definitions from Types
    tables_match = re.search(r'Tables:\s*\{([^}]+)\}', content, re.DOTALL)
    if tables_match:
        # This is complex - we'll parse it differently
        pass

    return schema

def parse_migration_file(migration_path: str) -> Dict[str, Any]:
    """Parse a single migration file to extract schema information"""
    with open(migration_path, 'r', encoding='utf-8') as f:
        content = f.read()

    result = {
        'tables': {},
        'enums': {},
        'functions': [],
        'indexes': [],
        'policies': [],
        'triggers': []
    }

    # Extract CREATE TYPE / ENUM
    enum_pattern = r"CREATE\s+TYPE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:public\.)?(\w+)\s+AS\s+ENUM\s*\(([^)]+)\)"
    for match in re.finditer(enum_pattern, content, re.IGNORECASE):
        enum_name = match.group(1)
        enum_values_str = match.group(2)
        enum_values = [v.strip().strip("'\"") for v in re.findall(r"'([^']+)'", enum_values_str)]
        result['enums'][enum_name] = enum_values

    # Extract CREATE TABLE
    table_pattern = r"CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:public\.)?(\w+)\s*\(([^;]+)\)"
    for match in re.finditer(table_pattern, content, re.IGNORECASE | re.DOTALL):
        table_name = match.group(1)
        table_def = match.group(2)

        columns = []
        constraints = []

        # Parse columns
        lines = [l.strip() for l in table_def.split('\n') if l.strip() and not l.strip().startswith('--')]
        for line in lines:
            line = line.rstrip(',').strip()
            if not line:
                continue

            # Check if it's a constraint
            if any(keyword in line.upper() for keyword in ['PRIMARY KEY', 'FOREIGN KEY', 'UNIQUE', 'CHECK', 'CONSTRAINT']):
                constraints.append(line)
                continue

            # Parse column
            col_parts = line.split()
            if len(col_parts) >= 2:
                col_name = col_parts[0]
                col_type = col_parts[1]

                col_def = {
                    'name': col_name,
                    'type': col_type,
                    'nullable': True,
                    'default': None,
                    'constraints': []
                }

                # Check for NOT NULL
                if 'NOT NULL' in line.upper():
                    col_def['nullable'] = False

                # Check for DEFAULT
                default_match = re.search(r'DEFAULT\s+([^,\s]+)', line, re.IGNORECASE)
                if default_match:
                    col_def['default'] = default_match.group(1)

                # Check for PRIMARY KEY
                if 'PRIMARY KEY' in line.upper():
                    col_def['constraints'].append('PRIMARY KEY')

                # Check for REFERENCES (foreign key)
                ref_match = re.search(r'REFERENCES\s+([^(]+)\(([^)]+)\)', line, re.IGNORECASE)
                if ref_match:
                    col_def['references'] = {
                        'table': ref_match.group(1).strip(),
                        'column': ref_match.group(2).strip()
                    }

                columns.append(col_def)

        result['tables'][table_name] = {
            'columns': columns,
            'constraints': constraints
        }

    # Extract CREATE FUNCTION
    func_pattern = r"CREATE\s+(?:OR\s+REPLACE\s+)?FUNCTION\s+(?:public\.)?(\w+)\s*\(([^)]*)\)\s*RETURNS\s+([^\s]+)"
    for match in re.finditer(func_pattern, content, re.IGNORECASE | re.DOTALL):
        func_name = match.group(1)
        func_params = match.group(2)
        func_returns = match.group(3)
        result['functions'].append({
            'name': func_name,
            'parameters': func_params,
            'returns': func_returns
        })

    # Extract CREATE INDEX
    index_pattern = r"CREATE\s+(?:UNIQUE\s+)?INDEX\s+(?:IF\s+NOT\s+EXISTS\s+)?(\w+)\s+ON\s+(?:public\.)?(\w+)\s*\(([^)]+)\)"
    for match in re.finditer(index_pattern, content, re.IGNORECASE):
        index_name = match.group(1)
        table_name = match.group(2)
        columns = match.group(3)
        result['indexes'].append({
            'name': index_name,
            'table': table_name,
            'columns': columns
        })

    return result

def main():
    """Main function to generate schema JSON"""
    migrations_dir = Path('supabase/migrations')
    types_file = Path('src/integrations/supabase/types.ts')

    schema = {
        'version': '1.0',
        'description': 'Complete database schema expected by BrightPath/SchoolHub application',
        'enums': {},
        'tables': {},
        'functions': [],
        'indexes': [],
        'policies': [],
        'triggers': [],
        'sequences': []
    }

    # Parse all migration files
    if migrations_dir.exists():
        migration_files = sorted(migrations_dir.glob('*.sql'))
        print(f"Found {len(migration_files)} migration files")

        for migration_file in migration_files:
            print(f"Processing {migration_file.name}...")
            try:
                migration_data = parse_migration_file(str(migration_file))

                # Merge enums
                schema['enums'].update(migration_data['enums'])

                # Merge tables (later migrations may modify earlier ones)
                for table_name, table_def in migration_data['tables'].items():
                    if table_name not in schema['tables']:
                        schema['tables'][table_name] = table_def
                    else:
                        # Merge columns
                        existing_cols = {c['name']: c for c in schema['tables'][table_name]['columns']}
                        for col in table_def['columns']:
                            if col['name'] in existing_cols:
                                # Update existing column
                                existing_cols[col['name']].update(col)
                            else:
                                # Add new column
                                existing_cols[col['name']] = col
                        schema['tables'][table_name]['columns'] = list(existing_cols.values())
                        schema['tables'][table_name]['constraints'].extend(table_def['constraints'])

                # Merge functions
                schema['functions'].extend(migration_data['functions'])

                # Merge indexes
                schema['indexes'].extend(migration_data['indexes'])

            except Exception as e:
                print(f"Error processing {migration_file.name}: {e}")

    # Write output
    output_file = 'database_schema.json'
    with open(output_file, 'w', encoding='utf-8') as f:
        json.dump(schema, f, indent=2, ensure_ascii=False)

    print(f"\nSchema written to {output_file}")
    print(f"Found {len(schema['enums'])} enums, {len(schema['tables'])} tables, {len(schema['functions'])} functions")

if __name__ == '__main__':
    main()

