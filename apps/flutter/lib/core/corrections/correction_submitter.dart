import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'correction_models.dart';

/// Port that sends one correction to the owning domain's NestJS endpoint
/// (`POST /{aggregate}/{id}/corrections` with `Idempotency-Key` and body
/// `intent_id`).
///
/// An implementation MUST go through the authenticated NestJS transport
/// only: no direct Supabase call, and no queueing of an arbitrary HTTP
/// request for later replay. It answers online or reports
/// [CorrectionOutcomeKind.notSent] / [CorrectionOutcomeKind.indeterminate];
/// it never reports `committed` without the server's appended version.
abstract interface class CorrectionSubmitter {
  Future<CorrectionOutcome> submit(CorrectionRequest request);
}

/// Deny-by-default submitter: every domain correction endpoint is owned by
/// its feature and none is wired into the generated mobile client yet, so
/// the honest answer is the disabled-operation outcome without a request.
class DisabledCorrectionSubmitter implements CorrectionSubmitter {
  const DisabledCorrectionSubmitter();

  @override
  Future<CorrectionOutcome> submit(CorrectionRequest request) => Future.value(
        const CorrectionOutcome(
          CorrectionOutcomeKind.disabled,
          code: 'RELEASE.OPERATION.DISABLED',
        ),
      );
}

/// Submitter per aggregate. Domain features override this provider with
/// their adapter; the default refuses every aggregate.
final correctionSubmitterProvider =
    Provider.family<CorrectionSubmitter, CorrectionAggregate>(
  (ref, aggregate) => const DisabledCorrectionSubmitter(),
);
