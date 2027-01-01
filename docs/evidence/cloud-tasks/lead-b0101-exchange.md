# b0101 exchange: Data exchange: connections, schema versions, identifier mappings (J193 J194 J195)

> Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b0101-RULES.md`. They and this brief win over every older rule.
> Base: the newest origin/dev.
> Deliver ONE new branch `feature/cloud-b0101-exchange`. Report `docs/evidence/cloud-reports/b0101-exchange-report.json`.
> No question is open. What the feature specification says wins; where it is silent, refuse by default and write PROVISIONAL.

Earlier work, sources to read from, never to merge:
- origin/feature/build-connectors-join-20261231 at e57d6aa57f: writers without routes; COPY ONLY

## The task
1. J194: one operator drafts a schema version, another publishes it; versions are append-only. Duty names exchange.schema.draft and exchange.schema.approve, by signed roster entry plus live operator grant.
2. J193: a school's holder of the integrations grant asks for a connection; an operator with duty exchange.connection.review confirms it; no address, key or password is stored in the record: only the name of the secret entry. Without a configured account the connection says "not configured" and sends nothing.
3. J195: mapping of a school's own identifiers to the partner's for a published schema; a mapping is checked for doubles both ways; a learner's national number is never shown in a list.
4. Operator and school screens; the ready connectors piece (J196, J197, J201) is not your base: use dev's operator screens.

Before you build an item, look for its table, route and screen on your base: what is there and right stays; build only what is missing, and say in the report what was there.

AC1. For each item a test walks the whole way from an empty school: a person who holds only the stored grant opens it from the menu, drafts, another person publishes, and the place that uses the record obeys it.
AC2. For each write the four faults of the rules are tested, red before the change.
Commit and push after every finished item, so that a stop loses nothing.
