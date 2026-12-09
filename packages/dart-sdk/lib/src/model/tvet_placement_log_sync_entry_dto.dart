//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_placement_log_sync_entry_dto.g.dart';

/// TvetPlacementLogSyncEntryDto
///
/// Properties:
/// * [clientEntryId] - Client-generated stable entry identity. Re-submitting the same identity with the same content returns the stored version; different content is PLACEMENT.SYNC.DIVERGENT
/// * [deviceId] - Opaque per-install device identity chosen by the client
/// * [deviceSeq] - Per-device monotonically increasing sequence. A value at or below the last accepted sequence for this device is PLACEMENT.SYNC.OUT_OF_ORDER
/// * [intentId] - Client intent identity for this submission (idempotency)
/// * [origin] - offline: authored without connectivity and replayed. Offline-origin acceptance is deny-by-default (capability placement.log.offline_accept) and its bounds are undecided (open question 4)
/// * [clientAuthoredAt] - Device clock time the learner authored the entry. A claim only: it never marks the entry verified
/// * [entryDate] - Entry date (claim)
/// * [activitiesDescription] - Activities performed (required)
/// * [skillsLearned] - Skills learned
/// * [hoursWorked] - Hours worked (claim)
/// * [weekNumber] - Week number
/// * [attachmentRefs] - Attachment references. Attachment intake is disabled (OWNER-FILE-001 keeps BP-FILE-* off): any non-empty list is refused with PLACEMENT.ATTACHMENT.INTAKE_DISABLED and nothing is written
@BuiltValue()
abstract class TvetPlacementLogSyncEntryDto
    implements
        Built<
          TvetPlacementLogSyncEntryDto,
          TvetPlacementLogSyncEntryDtoBuilder
        > {
  /// Client-generated stable entry identity. Re-submitting the same identity with the same content returns the stored version; different content is PLACEMENT.SYNC.DIVERGENT
  @BuiltValueField(wireName: r'client_entry_id')
  String get clientEntryId;

  /// Opaque per-install device identity chosen by the client
  @BuiltValueField(wireName: r'device_id')
  String get deviceId;

  /// Per-device monotonically increasing sequence. A value at or below the last accepted sequence for this device is PLACEMENT.SYNC.OUT_OF_ORDER
  @BuiltValueField(wireName: r'device_seq')
  num get deviceSeq;

  /// Client intent identity for this submission (idempotency)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// offline: authored without connectivity and replayed. Offline-origin acceptance is deny-by-default (capability placement.log.offline_accept) and its bounds are undecided (open question 4)
  @BuiltValueField(wireName: r'origin')
  TvetPlacementLogSyncEntryDtoOriginEnum get origin;
  // enum originEnum {  online,  offline,  };

  /// Device clock time the learner authored the entry. A claim only: it never marks the entry verified
  @BuiltValueField(wireName: r'client_authored_at')
  DateTime? get clientAuthoredAt;

  /// Entry date (claim)
  @BuiltValueField(wireName: r'entry_date')
  String get entryDate;

  /// Activities performed (required)
  @BuiltValueField(wireName: r'activities_description')
  String get activitiesDescription;

  /// Skills learned
  @BuiltValueField(wireName: r'skills_learned')
  String? get skillsLearned;

  /// Hours worked (claim)
  @BuiltValueField(wireName: r'hours_worked')
  num? get hoursWorked;

  /// Week number
  @BuiltValueField(wireName: r'week_number')
  num? get weekNumber;

  /// Attachment references. Attachment intake is disabled (OWNER-FILE-001 keeps BP-FILE-* off): any non-empty list is refused with PLACEMENT.ATTACHMENT.INTAKE_DISABLED and nothing is written
  @BuiltValueField(wireName: r'attachment_refs')
  BuiltList<String>? get attachmentRefs;

  TvetPlacementLogSyncEntryDto._();

  factory TvetPlacementLogSyncEntryDto([
    void updates(TvetPlacementLogSyncEntryDtoBuilder b),
  ]) = _$TvetPlacementLogSyncEntryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TvetPlacementLogSyncEntryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetPlacementLogSyncEntryDto> get serializer =>
      _$TvetPlacementLogSyncEntryDtoSerializer();
}

class _$TvetPlacementLogSyncEntryDtoSerializer
    implements PrimitiveSerializer<TvetPlacementLogSyncEntryDto> {
  @override
  final Iterable<Type> types = const [
    TvetPlacementLogSyncEntryDto,
    _$TvetPlacementLogSyncEntryDto,
  ];

  @override
  final String wireName = r'TvetPlacementLogSyncEntryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetPlacementLogSyncEntryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'client_entry_id';
    yield serializers.serialize(
      object.clientEntryId,
      specifiedType: const FullType(String),
    );
    yield r'device_id';
    yield serializers.serialize(
      object.deviceId,
      specifiedType: const FullType(String),
    );
    yield r'device_seq';
    yield serializers.serialize(
      object.deviceSeq,
      specifiedType: const FullType(num),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'origin';
    yield serializers.serialize(
      object.origin,
      specifiedType: const FullType(TvetPlacementLogSyncEntryDtoOriginEnum),
    );
    if (object.clientAuthoredAt != null) {
      yield r'client_authored_at';
      yield serializers.serialize(
        object.clientAuthoredAt,
        specifiedType: const FullType.nullable(DateTime),
      );
    }
    yield r'entry_date';
    yield serializers.serialize(
      object.entryDate,
      specifiedType: const FullType(String),
    );
    yield r'activities_description';
    yield serializers.serialize(
      object.activitiesDescription,
      specifiedType: const FullType(String),
    );
    if (object.skillsLearned != null) {
      yield r'skills_learned';
      yield serializers.serialize(
        object.skillsLearned,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.hoursWorked != null) {
      yield r'hours_worked';
      yield serializers.serialize(
        object.hoursWorked,
        specifiedType: const FullType.nullable(num),
      );
    }
    if (object.weekNumber != null) {
      yield r'week_number';
      yield serializers.serialize(
        object.weekNumber,
        specifiedType: const FullType.nullable(num),
      );
    }
    if (object.attachmentRefs != null) {
      yield r'attachment_refs';
      yield serializers.serialize(
        object.attachmentRefs,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    TvetPlacementLogSyncEntryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required TvetPlacementLogSyncEntryDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'client_entry_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.clientEntryId = valueDes;
          break;
        case r'device_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.deviceId = valueDes;
          break;
        case r'device_seq':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.deviceSeq = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'origin':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TvetPlacementLogSyncEntryDtoOriginEnum,
                    ),
                  )
                  as TvetPlacementLogSyncEntryDtoOriginEnum;
          result.origin = valueDes;
          break;
        case r'client_authored_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.clientAuthoredAt = valueDes;
          break;
        case r'entry_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.entryDate = valueDes;
          break;
        case r'activities_description':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.activitiesDescription = valueDes;
          break;
        case r'skills_learned':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.skillsLearned = valueDes;
          break;
        case r'hours_worked':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.hoursWorked = valueDes;
          break;
        case r'week_number':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.weekNumber = valueDes;
          break;
        case r'attachment_refs':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.attachmentRefs.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TvetPlacementLogSyncEntryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TvetPlacementLogSyncEntryDtoBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}

class TvetPlacementLogSyncEntryDtoOriginEnum extends EnumClass {
  /// offline: authored without connectivity and replayed. Offline-origin acceptance is deny-by-default (capability placement.log.offline_accept) and its bounds are undecided (open question 4)
  @BuiltValueEnumConst(wireName: r'online')
  static const TvetPlacementLogSyncEntryDtoOriginEnum online =
      _$tvetPlacementLogSyncEntryDtoOriginEnum_online;

  /// offline: authored without connectivity and replayed. Offline-origin acceptance is deny-by-default (capability placement.log.offline_accept) and its bounds are undecided (open question 4)
  @BuiltValueEnumConst(wireName: r'offline')
  static const TvetPlacementLogSyncEntryDtoOriginEnum offline =
      _$tvetPlacementLogSyncEntryDtoOriginEnum_offline;

  static Serializer<TvetPlacementLogSyncEntryDtoOriginEnum> get serializer =>
      _$tvetPlacementLogSyncEntryDtoOriginEnumSerializer;

  const TvetPlacementLogSyncEntryDtoOriginEnum._(String name) : super(name);

  static BuiltSet<TvetPlacementLogSyncEntryDtoOriginEnum> get values =>
      _$tvetPlacementLogSyncEntryDtoOriginEnumValues;
  static TvetPlacementLogSyncEntryDtoOriginEnum valueOf(String name) =>
      _$tvetPlacementLogSyncEntryDtoOriginEnumValueOf(name);
}
