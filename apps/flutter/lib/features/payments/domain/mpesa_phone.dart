/// Canonicalizes common Kenyan national MSISDN input for Daraja.
///
/// The web payment surface accepts a leading zero or bare national number and
/// removes spaces. Native previously required an already-canonical `254...`
/// value, so the same parent and phone number were rejected on only one surface.
String? normalizeKenyanMpesaPhone(String? input) {
  var digits = (input ?? '').replaceAll(RegExp(r'[\s-]'), '');
  if (digits.startsWith('+')) digits = digits.substring(1);
  if (digits.startsWith('0')) {
    digits = '254${digits.substring(1)}';
  } else if (!digits.startsWith('254')) {
    digits = '254$digits';
  }
  return RegExp(r'^254[0-9]{9}$').hasMatch(digits) ? digits : null;
}
