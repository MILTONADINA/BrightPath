import 'package:flutter/foundation.dart';

import '../data/asset_journeys_repository.dart';
import '../models/asset_handover_ack.dart';
import 'asset_providers.dart';

/// Screen-scoped recipient acknowledgement of one handover (US-58.2).
///
/// The intent id is fixed for the life of the session, so a retry after a
/// lost response sends the same acknowledgement and the server reconciles it
/// to the same handover identity instead of recording a second one.
/// Acknowledgement is online-only: it is not an allowlisted offline intent
/// (FR-013 admits scan intents only), so it is never queued.
class HandoverAckSession extends ChangeNotifier {
  HandoverAckSession({
    required this.handoverId,
    required this.scope,
    required this.repository,
    required String intentId,
  }) : _intentId = intentId;

  final String handoverId;
  final AssetActorScope scope;
  final AssetJourneysRepository repository;
  final String _intentId;

  HandoverAckStatus _status = HandoverAckStatus.awaiting;
  String? _code;

  HandoverAckStatus get status => _status;
  String? get code => _code;
  String get intentId => _intentId;

  /// True while the single "Acknowledge" action may be pressed.
  bool get canAcknowledge =>
      _status == HandoverAckStatus.awaiting ||
      _status == HandoverAckStatus.indeterminate ||
      _status == HandoverAckStatus.failed;

  Future<void> acknowledge() async {
    if (!canAcknowledge) return;
    _status = HandoverAckStatus.submitting;
    _code = null;
    notifyListeners();
    final outcome = await repository.acknowledgeHandover(
      handoverId: handoverId,
      organizationId: scope.organizationId,
      intentId: _intentId,
    );
    _status = outcome.status;
    _code = outcome.code;
    notifyListeners();
  }
}
