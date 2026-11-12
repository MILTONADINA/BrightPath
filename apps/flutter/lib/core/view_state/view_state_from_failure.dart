/// Turns a failed request or an [AsyncValue] into a [ViewState] (feature 41
/// FR-005/FR-006). Classification is by the registered `code` only.
library;

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'outcome_from_code.dart';
import 'view_state.dart';

/// A read can be re-read safely; a mutation may carry a non-idempotent effect.
enum RequestKind { read, mutation }

/// Map [error] to a view state.
///
/// - coded answer: the outcome row for that code;
/// - unknown/missing code or no answer at all, on a read: [LoadFailed] with
///   retry (never [Empty], never a side state: a bare 503 is not "provider
///   degraded" and not "disabled");
/// - the same on a mutation: [Indeterminate] (it may have reached the
///   server), so the UI offers reconcile and never a repeat.
ViewState<T> viewStateFromFailure<T>(
  Object error, {
  required RequestKind kind,
}) {
  final code =
      error is DioException ? codeOfErrorBody(error.response?.data) : null;
  final outcome = outcomeFromCode(code);
  switch (outcome) {
    case UiOutcome.conflicted:
      return Conflicted<T>(code: code);
    case UiOutcome.indeterminate:
      return Indeterminate<T>(code: code);
    case null:
      return kind == RequestKind.read
          ? LoadFailed<T>(code: code)
          : Indeterminate<T>(code: code);
    case UiOutcome.unauthorized:
    case UiOutcome.revoked:
    case UiOutcome.disabled:
    case UiOutcome.unsupportedVersion:
    case UiOutcome.providerDegraded:
      return SideState<T>(outcome, code: code);
  }
}

/// Build the read state of a data view from a provider value.
///
/// [isEmpty] decides emptiness of a successful, complete read; [emptyCause]
/// is the truthful reason shown. [lastConfirmedAt] non-null means the data
/// came from the device cache, so it renders as [StaleOffline].
ViewState<T> viewStateFromAsync<T>(
  AsyncValue<T> value, {
  required String scope,
  required bool Function(T data) isEmpty,
  required String emptyCause,
  DateTime? Function(T data)? lastConfirmedAt,
  DateTime Function() now = DateTime.now,
}) {
  if (value.hasError && !value.isLoading) {
    return viewStateFromFailure<T>(value.error!, kind: RequestKind.read);
  }
  if (!value.hasValue) return Loading<T>();
  final data = value.requireValue;
  final cachedAt = lastConfirmedAt?.call(data);
  if (cachedAt != null) {
    return StaleOffline<T>(data, lastConfirmedAt: cachedAt);
  }
  if (isEmpty(data)) return Empty<T>(cause: emptyCause, scope: scope);
  return Current<T>(data, scope: scope, confirmedAt: now());
}
