/// Form-level validators for the clinic-visit form.
///
/// Extracted from clinic_visit_form_screen.dart to keep that widget under the
/// Flutter lib line limit, and so the temperature bound can be unit-tested in
/// isolation.
library;

import '../../../shared/utils/localized_decimal.dart';

/// Inclusive clinical temperature range (°C) the backend accepts.
///
/// Mirrors `@Min(25) @Max(45)` on `SyncPushClinicVisitDto.temperature`
/// (backend/src/sync/dto/sync-push-clinic.dto.ts). Keeping the client guard in
/// lock-step with the DTO means a value that passes the form can never form an
/// offline sync op that 400s on every replay and is silently evicted — which
/// would lose the medical record after the nurse was told the visit saved.
const double kMinClinicTemperatureC = 25.0;
const double kMaxClinicTemperatureC = 45.0;

/// Validates the optional clinic-visit temperature input.
///
/// Returns `null` (valid) when the field is empty — temperature is optional —
/// or holds a number inside [kMinClinicTemperatureC]..[kMaxClinicTemperatureC].
/// Returns an error string for non-numeric or out-of-range input so the form
/// blocks save before an out-of-bounds reading (e.g. a Fahrenheit 98.6 or a
/// 370 typo for 37.0) can be queued offline.
String? validateClinicTemperature(
  String? value, {
  String invalidNumberMessage = 'Enter a number (°C)',
  String rangeMessage = 'Temperature must be between 25 and 45 °C',
}) {
  final text = value?.trim() ?? '';
  if (text.isEmpty) return null; // optional
  final parsed = parseLocalizedDecimal(text);
  if (parsed == null) return invalidNumberMessage;
  if (parsed < kMinClinicTemperatureC || parsed > kMaxClinicTemperatureC) {
    return rangeMessage;
  }
  if ((parsed * 10).roundToDouble() != parsed * 10) {
    return 'Use at most one decimal place';
  }
  return null;
}
