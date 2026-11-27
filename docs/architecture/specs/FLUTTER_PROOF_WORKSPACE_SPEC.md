# Flutter proof workspace contract

Normative refinement of INV-VERIFY-046. This contract is not a completion claim.
The existing installed Flutter loader is the compatibility reference; admission
deliberately supports a finite subset and refuses unsupported inputs.

## Configuration admission and projection

1. Independently derive the repository, installed SDK and pub-cache namespaces.
   These three roots must be real, disjoint directories. A configuration cannot
   grant access to another namespace. Workspace packages may nest within the
   repository; overlapping package roots are not themselves an error.
2. Select the first package config walking from the independently derived
   package cwd up through the repository root, irrespective of pubspecs.
   Capture literal config and sibling graph bytes/identities, and each lower
   candidate's absence with the nearest real ancestor's identity. Recompute
   selection to detect insertion, removal or replacement. Do not inherit an
   external ancestor configuration or create a nearer config during staging.
3. Resolve rootUri against the config directory. Treat the resulting root as
   a directory even without a trailing slash; resolve packageUri against it.
   Omitted or empty packageUri means the root, not lib/. Its resolved directory
   must be at or below its own package root.
4. Admit only local file or relative URIs with no authority, query, fragment,
   control character, backslash, malformed percent encoding, invalid UTF-8, or
   encoded separator/NUL. Relative `../` roots and encoded spaces are supported.
   Package roots must exist within the three namespaces. A packageUri directory
   may be absent below its own existing root (asset-only packages legitimately
   have no lib/); bind its absence and nearest real ancestor identity, recheck
   it, and preserve that absence during staging. A missing source root refuses.
   This initial projection supports only real directory chains below the admitted
   roots: symlinked configuration targets refuse until literal alias relocation
   is implemented and proved. No silently dereferenced dependency aliases.
5. Require version 2 JSON, a nonempty package array, unique identifier-shaped
   package names, and distinct resolved package roots. Retain package ordering,
   names, language versions and other metadata. Duplicate JSON keys refuse.
6. Derive private namespace paths as `workspace`, `sdk`, and `pub_cache` beneath
   a builder-owned root disjoint from every original namespace. Relocate only
   rootUri and present packageUri fields by resolved directory mapping; optional
   top-level flutterRoot/pubCache must identify the admitted corresponding root
   and are relocated too. Preserve every other JSON value. Bind original bytes,
   original real-directory identities, exact mapping, and transformed bytes.
   A supplied transformed document is accepted only by exact recomputation,
   never merely because its references remain within some private directory.

## Execution boundary (required, not yet integrated)

The canonical command here is the host VM/flutter-tester `flutter test` path,
not a device-selected integration run. Device/app shipping verification remains
separately required; host proof qualification does not substitute for it.

Every proof role needs a fresh owned workspace and private admitted SDK. Copy
only admitted source inputs, with no hard links to writable originals. Import
no ambient compiler kernel, hooks-runner, native-asset, generated registrant or
test cache. Bind all additional loader configs, including SDK configuration and
test-config include closure; refuse unadmitted settings/output escapes.

Derive permitted SDK startup writes individually from the pinned producer;
never exempt all of bin/cache. Pub dependency sources remain immutable. Bind
source-to-execution identity and exact reviewed mutation separately; normalize
report origins only through this independently derived mapping. Pre/post child
checks must detect all non-permitted source or dependency changes.

Terminate the child process group before sealing. A copied directory or staged
manifest is not evidence. Interrupted or substituted staging is retained as
failed unsealed residue and cannot resume as a proof workspace. A completed
retained execution tree requires its own validated identity/content seal.
Existing evidence cleanup rules are not weakened by this contract.

### Initial host loader admission (required before launch)

The first supported host proof path admits absent test YAML and executable
test-config hooks, not arbitrary configuration. Bind and preserve absence of
the global test YAML, process-cwd `dart_test.yaml`, and every candidate in the
native nearest `flutter_test_config.dart` search. That search checks each
directory's config before stopping at its pubspec. Fix the global test-config
location to a private guaranteed-absent path; omitting HOME alone is insufficient
because this installed loader otherwise checks relative `null/.dart_test.yaml`.
Refuse present unsupported test configs before launch; never delete them to
manufacture an admitted input. This limits proof tooling, not product scope.

Record nearer pubspec absences as well as hook absences so the search stop and
process package cannot silently change. Bind the real stop-manifest bytes and
all searched directory identities. A private projection must reproduce the
same relative search shape, package and stop-manifest bytes; its inode bindings
are separate. Derive `.brightpath-proof-global-test.yaml` directly beneath the
fresh owner-private root as the explicit `DART_TEST_CONFIG` value and require
that exact path to remain absent, including absence of dangling aliases.

Recheck original and projected context plus the private global absence. Bracket
these cross-phase checks with transient metadata of every searched original
and private directory; compare both stop-file metadata bindings after all
potentially lengthy recaptures. A nested insertion does not modify the private
root's timestamps, and an in-place stop-file edit does not modify its parent.
Config-boundary results remain non-qualified until complete runtime admission
and the actual execution consumer enforce them.

Future YAML support requires native-equivalent parsing, exact contained include
closure, bounded recursion/cycle detection and a closed field allowlist.
Nested configuration includes matter too. No regex-only substitute. Arbitrary
`file_reporters` output paths, custom frame folding and unsupported execution/
retry/skip/platform/conditional overrides cannot alter the proof contract.

Validate asset, font and shader input references and emitted bundle entry keys
from every participating package's pubspec, including dev dependencies. Resolve
them against their mapped package roots and require contained input and output
paths; relative traversal is not automatically safe. Initially refuse executable
asset transformers and unsupported custom shader inputs until their own command
and include boundaries are admitted. Copying their source does not admit them.

Preserve the canonical `--no-pub` command. The pinned host path does not call
localization generation merely because pubspec has `generate: true`; retain
ignored l10n YAML, ARBs and existing generated Dart source. Missing/stale generated
source must fail its applicable check, not trigger an implicit pub/generation
repair. Device builds and explicitly authorized localization generation have
separate path/output/formatter admission requirements.

### Pubspec YAML reader diagnostic

Use the installed Flutter-selected `package:yaml` parser rather than assuming
a different YAML implementation has equivalent syntax and scalar semantics.
A fixed builder-owned reader receives bounded captured UTF-8 YAML over stdin;
it never opens artifact-selected input paths. Bound document count, conversion
depth, expanded node count and output size. Preserve JSON-representable scalar
types and string mapping keys; refuse unsupported keys, nonfinite numbers,
cycles or other unrepresentable nodes rather than coercing them.

The reader needs an independently pinned package map and resolved parser-source
closure, plus a conservative admitted Dart VM/compiler runtime, not just one
executable hash. Run diagnostics from a fresh owned copy with an exact command
and empty-by-default environment. Bypass Flutter's shell wrapper and explicitly
disable DartDev for the chosen SDK launcher; native dispatch evidence is still
required. No inherited compiler, pub, application or test configuration flags.
Bind the fixed reader, input bytes, output, argv and environment. Verify original
and private inputs remain unchanged and no unexpected private entries appear.

Parser syntax success is not asset-schema validation or a qualifying Flutter
execution. Diagnostic pre/post checks do not claim an OS sandbox or prove the
absence of every unobserved external read/write. The actual consumer must still
enforce asset input/output containment and the full runtime boundary.

### Catalogued-input copying

The internal copy primitive consumes independently selected inputs; its input
list is not, by itself, evidence of complete loader coverage. It has no public
CLI or artifact-authored exclusion list. Only later integration with the full
derived inventory may establish that coverage.

Every call allocates a new unpredictable, owner-private directory through a
previously admitted parent. It never resumes an existing directory. Original
namespace roots and the staging parent must be disjoint. Each source file's
literal identity, bytes, size, mode and timestamps are captured before copying;
the retained source descriptor and original pathname are checked after copying.
Reads are bounded by the admitted remaining byte count plus one sentinel byte;
growth refuses before excess bytes are written, never after an unbounded EOF
copy. No repeated-growth input may cause unlimited private storage consumption.
Destination files are exclusively created through retained directory handles,
are single-linked new inodes, and retain the source executable mode and mtime.
Warm SDK manifest-versus-lock ordering must not change merely due to copy order.

Only independently derived package-config projections may substitute copied
bytes at this layer. All other destination bytes equal the original catalogue.
Preserve declared empty directories. Verify the exact destination entry set,
types, bytes, file identities, permissions and mtime; reject extra files,
missing files, identity substitution, unadmitted aliases and special nodes. Revalidate
all original source bindings and projection inputs before returning a staged
input result. A result is an INPUT-STAGING check, not a completed execution
seal, runtime receipt or approval to run a partially inventoried toolchain.
Retain every created directory's original owner-private mode/owner and inode,
including empty directories and the root. Bracket the final destination
validation with transient full directory metadata so an entry inserted during
later file rehashes cannot escape the exact entry-set check.

Failure or interruption must not delete or modify original input paths, resume
partial work, or mark a staging result complete. Retain the uniquely owned
partial directory as unsealed residue. Regular-file copying refuses symlink
input. Separately catalogued SDK aliases follow the staging-only policy below;
they do not relax publication-tree validation.

### Staged aliases

Derive alias edges from the admitted reachable graph, retaining original
literal link text, identity and resolved real target. An opt-in graph entry
export must preserve the default graph binding and match its entry count/digest.
Refuse missing/external/special targets and symlink-resolution loops. Ordinary
directory/dependency traversal cycles are finite graph edges, not automatically
resolution loops; deduplicate real targets without losing those edges.

Copy each canonical real target once. Every directory alias's enumerated
reachable subtree must belong to the input catalogue; an empty target shell
does not satisfy coverage. Seed discovered intermediate aliases until target
subtree enumeration reaches a fixed point; refuse if it does not converge
within 128 expansion passes. Recording an intermediate directory link while
resolving one file does not prove its other descendants were captured.
Alias-parent chains must be real, admitted paths.
Map the resolved real target through the trusted private namespace mapping and
derive a relative private link to it. Record both the original literal edge and
the derived private edge. This deterministic projection can flatten an alias
chain; native loader compatibility remains required and is not inferred from
successful file resolution alone.

Create each private link exclusively through its admitted parent handle. Its
identity must be fresh and single-linked. Revalidate source edges after copying
and private link text/identities/resolved targets inside final staging checks.
Enumerate physical entries without recursively expanding alias spellings; reject
extra/missing links and target substitutions. Creation uses retained parent
identity checks. After population, the existing transient directory metadata
bracket covers final destination validation, including later alias checks.
Use a staging-specific exact-entry validator: the general publication-tree
validator continues refusing symlinks. Alias tests do not prove a complete SDK
inventory, successful Flutter execution or permission to consume shared inputs.

### Inventory constraints

The initial inventory selector derives the process package and first selected
workspace map/graph, plus the installed SDK's explicit Flutter-tools map/graph.
Both maps use the existing strict URI admission. Their union determines
workspace/dependency package roots; each requires a real pubspec. The whole
admitted SDK namespace is retained, including required ignored tool/cache/Git
inputs. Global pub executable caches are not selected merely because the pub
namespace exists. Reject a map that uses a whole source namespace as a package.

Scan complete selected package payloads with literal directory handles,
including ignored source. Exclude only these package-root-relative workspace
outputs: `.dart_tool` except the selected map/graph files, `build`, `coverage`,
`.git`, `.flutter-plugins`, `.flutter-plugins-dependencies`, legacy `.packages`,
Android `.gradle`/`.kotlin`/`.cxx` and app build/.cxx, iOS Pods/.symlinks and
Flutter ephemeral/generated environment files. Runtime output names nested in
authored source are not excluded. Dependency-package `.dart_tool` is excluded;
a dependency's root build directory is explicitly unclassified and refuses
until a reviewed source/output disposition exists. SDK bin/cache is never
removed by these package rules.

Do not import workspace root `.env`/`.env.*` deployment environments (retain
`.env.example`), Android local/key properties or signing keystores. These
exclusions are versioned code policy, not caller/artifact-provided globs.
Selected config/graph files are added at their original placement even when
their parent .dart_tool is otherwise reserved. An ancestor workspace config
does not authorize copying unrelated repository files.
Retain the selected config owner's pubspec and any present lock/override files,
even when an ancestor workspace owns the config but is not a mapped package.
Bind absent optional lock/override files and recheck their absence. A nested
mapped package cannot reopen an ancestor package's reserved output boundary;
refuse that selection rather than resetting exclusions at the nested root.

Bind the complete admitted file bytes/identities, real directory identities,
literal alias edges and exact physical entry set. Detect insertion/substitution
during scanning and recheck all admitted entries and directory metadata.
After the final byte and configuration checks, compare all file and alias
metadata again; an in-place edit after that file's own hash must refuse even
when it leaves parent directory metadata unchanged.
Ignored cache payload changes must not change source membership. Alias target
coverage must be complete inside the selected inputs; no silent unreviewed
package expansion. Recompute the inventory around subsequent staging.

The selector returns an explicitly non-qualified inventory candidate. It is
not launch authority: additional loader/include/configuration admission, warm
SDK/Git guards, permitted writes and actual native evidence are still required.
An inventory candidate cannot be relabeled a qualifying proof receipt.

Do not select source exclusively from Git or ignore rules. Required generated
`.g.dart`/`.freezed.dart` source may be ignored; copy complete admitted package
source, tests, integration-test helpers and assets. Include platform source
files read by host tests, but not Pods, ephemeral builds or signing secrets.
Dependencies may supply fonts, shaders, native/hook source and dev-dependency
assets, not only lib/. Excluding ambient generated caches is not permission to
exclude those source inputs. The selected package maps/graphs and dependency
pubspecs drive host Dart plugin registration; any omission of ambient
`.flutter-plugins-dependencies` must be proved on that host path and must not
be applied to device tooling by inference.

## Required evidence

Focused admission tests cover ancestor/leaf selection, nearer insertion,
directory identity substitution, native URI resolution cases, metadata and
ordering preservation, namespace/URI escapes, and a substituted transformed
dependency. Full qualification additionally requires native fresh four-role
execution and final-consumer replay, poisoned-cache independence, cross-role
state exclusion, permitted versus forbidden SDK writes, and interruption.
