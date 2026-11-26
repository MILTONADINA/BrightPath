/// Feature 57 FR-026 (BP-OFFLINE-UNSUPPORTED-TRANSPORT-001): neither app
/// installation nor local caching may expose, and no product text may claim,
/// a transport the platform has not proven. Mirrors the backend
/// `UNPROVEN_TRANSPORTS` list.
enum UnprovenTransport {
  peerToPeerSync,
  predictivePrivateCaching,
  guaranteedBackgroundDelivery,
  lostByteRecovery,
}

// English and French claim shapes. Negated limits ("cannot be recovered",
// "sync when the app is open") deliberately do not match.
final Map<UnprovenTransport, List<RegExp>> _claimPatterns = {
  UnprovenTransport.peerToPeerSync: [
    RegExp(r'peer[\s-]*to[\s-]*peer|\bp2p\b', caseSensitive: false),
    RegExp(
      r'\b(nearby devices?|bluetooth|wi-?fi direct)\b[^.]{0,40}\bsync',
      caseSensitive: false,
    ),
    RegExp(r'pair[\s-]+à[\s-]+pair', caseSensitive: false),
  ],
  UnprovenTransport.predictivePrivateCaching: [
    RegExp(r'\bpredictive|\bprefetch|prédicti', caseSensitive: false),
    RegExp(
      r'\b(download|cache)s?\b[^.]{0,30}\bbefore you need',
      caseSensitive: false,
    ),
  ],
  UnprovenTransport.guaranteedBackgroundDelivery: [
    RegExp(
      r'guarantee\w*[^.]{0,40}\b(deliver|sync|sen[dt])'
      r'|background[^.]{0,40}\bguarantee',
      caseSensitive: false,
    ),
    RegExp(
      r'\b(always|will)\b[^.]{0,20}\b(deliver|sync|sen[dt])\w*[^.]{0,30}'
      r'\b(in the background|when the app is closed)',
      caseSensitive: false,
    ),
    RegExp(
      r'garanti\w*[^.]{0,40}(envoi|livraison|synchronis)'
      r'|(envoi|livraison|synchronis)\w*[^.]{0,40}garanti',
      caseSensitive: false,
    ),
  ],
  UnprovenTransport.lostByteRecovery: [
    RegExp(
      r'\b(recover|restore|retrieve)\w*\b[^.]{0,40}\b(lost|wiped|deleted)\b',
      caseSensitive: false,
    ),
    RegExp(
      r'\b(lost|wiped|deleted)\b[^.]{0,40}\b(can|will) be (recovered|restored)',
      caseSensitive: false,
    ),
    RegExp(r'récupér\w*[^.]{0,40}\b(perdu|supprim)', caseSensitive: false),
  ],
};

/// Every unproven transport [text] claims; empty when it claims none.
Set<UnprovenTransport> unprovenTransportClaimsIn(String text) => {
      for (final entry in _claimPatterns.entries)
        if (entry.value.any((pattern) => pattern.hasMatch(text))) entry.key,
    };

/// Product text claimed an unproven transport and was refused.
class UnprovenTransportClaimRefused implements Exception {
  const UnprovenTransportClaimRefused(this.claims);

  /// Message key (or source location) to the transports it claimed.
  final Map<String, Set<UnprovenTransport>> claims;

  @override
  String toString() => 'UnprovenTransportClaimRefused($claims)';
}

/// Refuses a product-text catalogue (message key to text) when any message
/// claims an unproven transport. Deny by default: one claim refuses it all.
void refuseUnprovenTransportClaims(Map<String, String> messages) {
  final claims = <String, Set<UnprovenTransport>>{
    for (final entry in messages.entries)
      if (unprovenTransportClaimsIn(entry.value).isNotEmpty)
        entry.key: unprovenTransportClaimsIn(entry.value),
  };
  if (claims.isNotEmpty) throw UnprovenTransportClaimRefused(claims);
}
