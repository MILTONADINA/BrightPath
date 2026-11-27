import 'package:brightpath_mobile_api/brightpath_mobile_api.dart';

/// Minimal, non-authoritative change hint returned by the NestJS event feed.
class DurableEventHint {
  const DurableEventHint({
    required this.id,
    required this.type,
    required this.entityType,
    required this.entityId,
    required this.payload,
    required this.occurredAt,
  });

  final String id;
  final EventFeedItemDtoTypeEnum type;
  final String entityType;
  final String entityId;
  final Map<String, dynamic> payload;
  final DateTime occurredAt;

  factory DurableEventHint.fromDto(EventFeedItemDto dto) {
    if (dto.id.isEmpty || dto.entityType.isEmpty || dto.entityId.isEmpty) {
      throw const FormatException('Malformed durable event hint');
    }
    return DurableEventHint(
      id: dto.id,
      type: dto.type,
      entityType: dto.entityType,
      entityId: dto.entityId,
      payload: Map<String, dynamic>.unmodifiable({
        for (final entry in dto.payload.entries) entry.key: entry.value?.value,
      }),
      occurredAt: dto.occurredAt,
    );
  }
}

/// One bounded page from `GET /api/v1/events`.
class DurableEventPage {
  const DurableEventPage({
    required this.events,
    required this.nextCursor,
    required this.hasMore,
    required this.resyncRequired,
    required this.retryAfter,
  });

  static final RegExp _cursorPattern = RegExp(r'^[A-Za-z0-9_-]{1,512}$');

  final List<DurableEventHint> events;
  final String nextCursor;
  final bool hasMore;
  final bool resyncRequired;
  final Duration retryAfter;

  factory DurableEventPage.fromDto(EventFeedResponseDto dto) {
    final retryAfterMs = dto.retryAfterMs;
    if (dto.events.length > 100 ||
        !_cursorPattern.hasMatch(dto.nextCursor) ||
        !retryAfterMs.isFinite ||
        retryAfterMs != retryAfterMs.roundToDouble() ||
        retryAfterMs < 1000 ||
        retryAfterMs > 30000 ||
        (dto.resyncRequired && dto.events.isNotEmpty)) {
      throw const FormatException('Malformed durable event page');
    }
    return DurableEventPage(
      events: dto.events.map(DurableEventHint.fromDto).toList(growable: false),
      nextCursor: dto.nextCursor,
      hasMore: dto.hasMore,
      resyncRequired: dto.resyncRequired,
      retryAfter: Duration(milliseconds: retryAfterMs.toInt()),
    );
  }
}
