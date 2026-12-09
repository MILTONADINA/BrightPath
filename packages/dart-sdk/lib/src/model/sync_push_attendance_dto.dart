//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/sync_attendance_entry_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'sync_push_attendance_dto.g.dart';

/// SyncPushAttendanceDto
///
/// Properties:
/// * [id] - Client-generated record UUID
/// * [classId]
/// * [date] - Attendance date (YYYY-MM-DD)
/// * [status]
/// * [notes]
/// * [entries] - Per-student present/absent marks. Each is upserted into attendance_entries keyed on (record, student) so an offline submission round-trips the full roster — not just the parent record.
/// * [baseUpdatedAt] - Client's last-known server updated_at; when present, enables stale-write (409) conflict detection (ISO8601)
/// * [version]
@BuiltValue()
abstract class SyncPushAttendanceDto
    implements Built<SyncPushAttendanceDto, SyncPushAttendanceDtoBuilder> {
  /// Client-generated record UUID
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'class_id')
  String get classId;

  /// Attendance date (YYYY-MM-DD)
  @BuiltValueField(wireName: r'date')
  String get date;

  @BuiltValueField(wireName: r'status')
  SyncPushAttendanceDtoStatusEnum? get status;
  // enum statusEnum {  draft,  submitted,  approved,  };

  @BuiltValueField(wireName: r'notes')
  String? get notes;

  /// Per-student present/absent marks. Each is upserted into attendance_entries keyed on (record, student) so an offline submission round-trips the full roster — not just the parent record.
  @BuiltValueField(wireName: r'entries')
  BuiltList<SyncAttendanceEntryDto>? get entries;

  /// Client's last-known server updated_at; when present, enables stale-write (409) conflict detection (ISO8601)
  @BuiltValueField(wireName: r'_base_updated_at')
  String? get baseUpdatedAt;

  @BuiltValueField(wireName: r'_version')
  String? get version;

  SyncPushAttendanceDto._();

  factory SyncPushAttendanceDto([
    void updates(SyncPushAttendanceDtoBuilder b),
  ]) = _$SyncPushAttendanceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SyncPushAttendanceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SyncPushAttendanceDto> get serializer =>
      _$SyncPushAttendanceDtoSerializer();
}

class _$SyncPushAttendanceDtoSerializer
    implements PrimitiveSerializer<SyncPushAttendanceDto> {
  @override
  final Iterable<Type> types = const [
    SyncPushAttendanceDto,
    _$SyncPushAttendanceDto,
  ];

  @override
  final String wireName = r'SyncPushAttendanceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SyncPushAttendanceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'class_id';
    yield serializers.serialize(
      object.classId,
      specifiedType: const FullType(String),
    );
    yield r'date';
    yield serializers.serialize(
      object.date,
      specifiedType: const FullType(String),
    );
    if (object.status != null) {
      yield r'status';
      yield serializers.serialize(
        object.status,
        specifiedType: const FullType(SyncPushAttendanceDtoStatusEnum),
      );
    }
    if (object.notes != null) {
      yield r'notes';
      yield serializers.serialize(
        object.notes,
        specifiedType: const FullType(String),
      );
    }
    if (object.entries != null) {
      yield r'entries';
      yield serializers.serialize(
        object.entries,
        specifiedType: const FullType(BuiltList, [
          FullType(SyncAttendanceEntryDto),
        ]),
      );
    }
    if (object.baseUpdatedAt != null) {
      yield r'_base_updated_at';
      yield serializers.serialize(
        object.baseUpdatedAt,
        specifiedType: const FullType(String),
      );
    }
    if (object.version != null) {
      yield r'_version';
      yield serializers.serialize(
        object.version,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    SyncPushAttendanceDto object, {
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
    required SyncPushAttendanceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'class_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.classId = valueDes;
          break;
        case r'date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.date = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SyncPushAttendanceDtoStatusEnum,
                    ),
                  )
                  as SyncPushAttendanceDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'notes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.notes = valueDes;
          break;
        case r'entries':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(SyncAttendanceEntryDto),
                    ]),
                  )
                  as BuiltList<SyncAttendanceEntryDto>;
          result.entries.replace(valueDes);
          break;
        case r'_base_updated_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.baseUpdatedAt = valueDes;
          break;
        case r'_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.version = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SyncPushAttendanceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SyncPushAttendanceDtoBuilder();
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

class SyncPushAttendanceDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'draft')
  static const SyncPushAttendanceDtoStatusEnum draft =
      _$syncPushAttendanceDtoStatusEnum_draft;
  @BuiltValueEnumConst(wireName: r'submitted')
  static const SyncPushAttendanceDtoStatusEnum submitted =
      _$syncPushAttendanceDtoStatusEnum_submitted;
  @BuiltValueEnumConst(wireName: r'approved')
  static const SyncPushAttendanceDtoStatusEnum approved =
      _$syncPushAttendanceDtoStatusEnum_approved;

  static Serializer<SyncPushAttendanceDtoStatusEnum> get serializer =>
      _$syncPushAttendanceDtoStatusEnumSerializer;

  const SyncPushAttendanceDtoStatusEnum._(String name) : super(name);

  static BuiltSet<SyncPushAttendanceDtoStatusEnum> get values =>
      _$syncPushAttendanceDtoStatusEnumValues;
  static SyncPushAttendanceDtoStatusEnum valueOf(String name) =>
      _$syncPushAttendanceDtoStatusEnumValueOf(name);
}
