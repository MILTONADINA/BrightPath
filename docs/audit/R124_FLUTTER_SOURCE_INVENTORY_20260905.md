# R124 Flutter source-inventory candidate

Component progress under INV-VERIFY-046 / REVIEW-0905-09. This is not a
qualified Flutter execution, CLOSED finding, clean sweep or release approval.
The full 54-country, all-institution, all-workflow shipping scope is unchanged.

## Implemented boundary

`_flutter_source_inventory` derives the process package, first workspace
package map/graph and the installed Flutter-tools map/graph. Their strictly
resolved union selects complete workspace and pub-cache package payloads; the
SDK namespace is retained whole, including its required cache artifacts and
literal aliases. Global pub executable caches do not become source merely
because their namespace is admitted.

Package-root-relative workspace output exclusions retain ignored generated
source and authored nested `lib/build` directories. Selected dependency
`.dart_tool` caches are excluded. A dependency root `build` remains an explicit
source/output ambiguity and refuses. Workspace deployment/signing inputs are
excluded by fixed code policy, not caller-provided globs. Selected maps/graphs
retain their placement despite their otherwise excluded `.dart_tool` parent.

Independent review identified and the implementation corrected:

1. Ancestor config-owner manifests were not included when the workspace owner
   was not itself a mapped package. Its pubspec and present lock/overrides are
   now included without copying unrelated repository files. Optional absence
   is bound and rechecked.
2. A nested mapped package could reset exclusions and reopen a containing
   package's cache directory. Selected nested roots now refuse when they cross
   any containing selected package's reserved boundary.
3. An in-place edit after a file's own final hash could escape directory
   metadata checks. Final file/alias metadata checks now follow all lengthy
   byte and configuration checks, then directory metadata is rechecked.

The inventory binds file bytes/identities, physical directory membership and
alias edges. Alias target payloads must already belong to the selected roots;
an alias cannot implicitly add an unreviewed dependency. The return kind is
explicitly `FLUTTER_SOURCE_INVENTORY_CANDIDATE`, with qualification still
`REQUIRES_LOADER_CONFIGURATION_AND_NATIVE_VERIFICATION`.

## Component verification

Focused fixtures exercise generated source, platform files, dependency assets,
SDK cache retention, exact output exclusions, ancestor inputs, optional input
insertion, nested cache-package bypasses, unclassified dependency builds,
unselected alias targets, late directory insertion and file substitution.

A fixture feeds the derived file/directory/alias/config lists into the existing
stager, checks projected app and SDK maps, independent file inodes, exact
non-config bytes and excluded caches, and recomputes the original inventory.
It does not launch Flutter.

Four causal guard mutations remove only owner-manifest capture, nested-root
admission, post-hash metadata checking or optional-absence revalidation. Their
target regressions fail at the intended assertion, with no fixture errors.
The absence test's first draft expected a higher-level error message; the
existing lower-level literal-directory check already refused the appeared
file. Its expected message was corrected and guard removal independently
confirmed the refusal's causal origin.

`protocol_admission_review_v2` independently rereviewed the three corrections
and original five focused tests and found no concrete residual defect in that
bounded scope. This was read-only source review, not test execution or runtime
approval. Later staging, optional-absence and mutation tests are author-run.

Focused aggregate **33 methods PASS in 2.878s**, no skips/errors; session 92075
terminated with exit 0. It comprises the prior 25 methods listed by
`R124_FLUTTER_SDK_ALIASES_20260905.md` plus all eight
`ResealContractTests.test_flutter_source_inventory_*` methods. Executed by
`PYTHONDONTWRITEBYTECODE=1 python3 -B` with `unittest.TextTestRunner(verbosity=2)`
in the external bundle; the harness asserts the selected count is exactly 33.
Log `/tmp/brightpath-r124-pending-proof.MeXvL0/flutter-inventory-focused-20260905.log`,
SHA `daab7706913f5834c0d7c43fc5bb7d905183c08015a72f06b3f91d0b5e16d823`.

The first installed-payload test terminated with exit 1 after 284.166s. The
inventory and stager returned, but the test then asserted a generated source
under `core/offline` instead of its actual `core/database` location. This is a
test-fixture failure, not an accepted native-input PASS. The test was corrected
and now checks the original fixture path before doing the expensive inventory.
Its source was edited while that first process still held the older loaded
test, so traceback source display does not match that process's loaded line;
the original log is retained, not treated as evidence for the final test bytes.
Log `flutter-native-inventory-staging-20260905.log`, SHA
`f93ea1d95ed5959f81a962cffac27f68b3f956c1c8d04502db4630b23d0e0950` in the same
temporary evidence directory.

Fresh final installed-payload test **PASS in 450.062s**, no skips/errors;
session 62522 terminated with exit 0. Command:
`PYTHONDONTWRITEBYTECODE=1 python3 -B -m unittest -v test_reseal_builder.ResealContractTests.test_flutter_installed_inventory_stages_complete_selected_payloads`
from the external bundle. Log
`flutter-native-inventory-staging-final-20260905.log`, SHA
`e5cc8d50673fc7270b3661967970e0c324dbacfc819a6e8d44b28724b0bc1e98` in the same
temporary evidence directory.

The real candidate selected **256 packages, 53,596 physical entries, 43,779
files, 17 aliases and 4,491,411,443 file bytes**. The stager copied the complete
derived file/directory/alias/config lists and returned
`FLUTTER_CATALOGUED_INPUT_STAGING`. The test checked generated database source,
SDK snapshot and excluded application caches, then recomputed the full original
inventory and required exact equality. The test-owned temporary copy was
cleaned up by its fixture. **No Flutter process was executed**; this is real
installed-input copying evidence, not native loader or execution qualification.

Source identifiers for this component, not an approved protocol manifest:

| Member | SHA-256 |
| --- | --- |
| README.md | 1d2fd9f652c4fb06d3df0bf29c743b4beae9e433f276c399f575e943096d8283 |
| reseal_builder.py | c4c64d705df287ef02d789752f8cdfbae93058ab5a749b81bb9256cdc355774e |
| test_reseal_builder.py | 27c2285177cc83ab4d7129f895f858e9274b2eeda343df0e684094afda60fde0 |
| dispatch_reinspection.py | 8d598fdd01e86419d3abfcd9b1f887901dd5bae7eeb080a74dcaff3df3f44c2e |

## Still required

Independent read-only next-boundary review by `protocol_proof_review_v2`
identified configuration-driven reads/writes, not a need to broaden package
enumeration. The initial supported host contract now records these constraints:

- `test_core-0.6.17/lib/src/executable.dart:26–35,102–113` selects global test
  YAML from `DART_TEST_CONFIG` or `$HOME/.dart_test.yaml`, and local cwd
  `dart_test.yaml`. Absent HOME produces relative `null/.dart_test.yaml`.
  `runner/configuration/load.dart:103–125` recursively resolves includes against
  the containing document, including supported nested configurations.
- `runner/configuration/load.dart:290–315` and `runner.dart:86–100` permit
  arbitrary `file_reporters` output paths that can create/truncate files. Machine
  reporting does not clear this configuration. Frame folding and execution
  overrides can invalidate proof assumptions. Initial admission will bind and
  preserve explicit absence instead of implementing arbitrary test YAML.
- Flutter-tools `lib/src/test/test_config.dart:17–36` selects the nearest
  `flutter_test_config.dart`, checking it before that directory's pubspec stop.
  It is executable via `testExecutable`, so its searched absences also matter.
- Flutter-tools `commands/test.dart:786–810` builds dev-dependency assets.
  `asset.dart:1332–1352` and `bundle_builder.dart:180–181` do not establish full
  containment for relative input/output traversal. Pubspec asset/font/shader
  paths and emitted keys require independent admission. Asset transformers
  execute further Dart commands (`build_system/tools/asset_transformer.dart:113–133`).

The review's initial filename search missed ignored `apps/flutter/l10n.yaml`.
Follow-up explicitly included ignored inputs and traced the installed route:
`--no-pub` disables pub (`flutter_command.dart:244,1957–1963`), host asset build
uses `AssetBundle`, and `test/test_compiler.dart:182–194,234–242` directly uses
`ResidentCompiler.recompile`. It does not invoke the KernelSnapshot localization
generation dependency. The actual YAML, seven ARBs and eight generated
`app_localizations*.dart` files remain copied inputs. `generate: true` is not
itself a host-proof refusal or permission to regenerate. This is source-trace
evidence, not runtime observation. Future generation requires contained paths
and separately admitted `dart format`, which defaults on in that generator.

Additional loader settings and YAML include closure, warm-SDK/Git guards,
explicit permitted startup writes, native host plugin-registration evidence,
reviewed private source mutations, source-to-report mapping, process-group
interruption and final-consumer verification remain required. Successful input
copying alone never qualifies a proof process. No complete protocol-bundle,
central backend/CI/S7, zero-anchor or repeat run is claimed by this component.
