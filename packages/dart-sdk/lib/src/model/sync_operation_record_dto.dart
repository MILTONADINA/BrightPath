//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/sync_operation_authority_tuple_dto.dart';
import 'package:brightpath_api/src/model/sync_push_record_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'sync_operation_record_dto.g.dart';

/// SyncOperationRecordDto
///
/// Properties:
/// * [operationId]
/// * [intentId] - Stable client intent identity (not a transport request id)
/// * [idempotencyKey] - Durable idempotency key bound to the intent
/// * [semanticDigest] - Lowercase sha256 hex of canonical JSON {operation_id, record_id, payload}
/// * [sequence]
/// * [dependencies] - Intent ids this operation depends on (max 100)
/// * [recordId] - Target record id (client-generated for upserts)
/// * [baseVersion] - Server updated_at the client authored against (FR-007). An update of an existing record without it is refused with SYNC.BASE_VERSION.REQUIRED; a newer server record refuses the operation with SYNC.BASE_VERSION.STALE before any write.
/// * [payload]
/// * [capturedAuthority] - FR-013 captured authority tuple; compared with current authority before any effect, never trusted for granting
@BuiltValue()
abstract class SyncOperationRecordDto
    implements Built<SyncOperationRecordDto, SyncOperationRecordDtoBuilder> {
  @BuiltValueField(wireName: r'operation_id')
  SyncOperationRecordDtoOperationIdEnum get operationId;
  // enum operationIdEnum {  attendance_records.upsert,  grades.upsert,  security_rounds.upsert,  attendance_records.delete,  grades.delete,  security_rounds.delete,  };

  /// Stable client intent identity (not a transport request id)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Durable idempotency key bound to the intent
  @BuiltValueField(wireName: r'idempotency_key')
  String get idempotencyKey;

  /// Lowercase sha256 hex of canonical JSON {operation_id, record_id, payload}
  @BuiltValueField(wireName: r'semantic_digest')
  String get semanticDigest;

  @BuiltValueField(wireName: r'sequence')
  num get sequence;

  /// Intent ids this operation depends on (max 100)
  @BuiltValueField(wireName: r'dependencies')
  BuiltList<String> get dependencies;

  /// Target record id (client-generated for upserts)
  @BuiltValueField(wireName: r'record_id')
  String get recordId;

  /// Server updated_at the client authored against (FR-007). An update of an existing record without it is refused with SYNC.BASE_VERSION.REQUIRED; a newer server record refuses the operation with SYNC.BASE_VERSION.STALE before any write.
  @BuiltValueField(wireName: r'base_version')
  DateTime? get baseVersion;

  @BuiltValueField(wireName: r'payload')
  SyncPushRecordDto? get payload;

  /// FR-013 captured authority tuple; compared with current authority before any effect, never trusted for granting
  @BuiltValueField(wireName: r'captured_authority')
  SyncOperationAuthorityTupleDto? get capturedAuthority;

  SyncOperationRecordDto._();

  factory SyncOperationRecordDto([
    void updates(SyncOperationRecordDtoBuilder b),
  ]) = _$SyncOperationRecordDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SyncOperationRecordDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SyncOperationRecordDto> get serializer =>
      _$SyncOperationRecordDtoSerializer();
}

class _$SyncOperationRecordDtoSerializer
    implements PrimitiveSerializer<SyncOperationRecordDto> {
  @override
  final Iterable<Type> types = const [
    SyncOperationRecordDto,
    _$SyncOperationRecordDto,
  ];

  @override
  final String wireName = r'SyncOperationRecordDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SyncOperationRecordDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'operation_id';
    yield serializers.serialize(
      object.operationId,
      specifiedType: const FullType(SyncOperationRecordDtoOperationIdEnum),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'idempotency_key';
    yield serializers.serialize(
      object.idempotencyKey,
      specifiedType: const FullType(String),
    );
    yield r'semantic_digest';
    yield serializers.serialize(
      object.semanticDigest,
      specifiedType: const FullType(String),
    );
    yield r'sequence';
    yield serializers.serialize(
      object.sequence,
      specifiedType: const FullType(num),
    );
    yield r'dependencies';
    yield serializers.serialize(
      object.dependencies,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'record_id';
    yield serializers.serialize(
      object.recordId,
      specifiedType: const FullType(String),
    );
    if (object.baseVersion != null) {
      yield r'base_version';
      yield serializers.serialize(
        object.baseVersion,
        specifiedType: const FullType(DateTime),
      );
    }
    if (object.payload != null) {
      yield r'payload';
      yield serializers.serialize(
        object.payload,
        specifiedType: const FullType(SyncPushRecordDto),
      );
    }
    if (object.capturedAuthority != null) {
      yield r'captured_authority';
      yield serializers.serialize(
        object.capturedAuthority,
        specifiedType: const FullType.nullable(SyncOperationAuthorityTupleDto),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    SyncOperationRecordDto object, {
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
    required SyncOperationRecordDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'operation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SyncOperationRecordDtoOperationIdEnum,
                    ),
                  )
                  as SyncOperationRecordDtoOperationIdEnum;
          result.operationId = valueDes;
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
        case r'idempotency_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.idempotencyKey = valueDes;
          break;
        case r'semantic_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.semanticDigest = valueDes;
          break;
        case r'sequence':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.sequence = valueDes;
          break;
        case r'dependencies':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.dependencies.replace(valueDes);
          break;
        case r'record_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recordId = valueDes;
          break;
        case r'base_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.baseVersion = valueDes;
          break;
        case r'payload':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(SyncPushRecordDto),
                  )
                  as SyncPushRecordDto;
          result.payload.replace(valueDes);
          break;
        case r'captured_authority':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      SyncOperationAuthorityTupleDto,
                    ),
                  )
                  as SyncOperationAuthorityTupleDto?;
          if (valueDes == null) continue;
          result.capturedAuthority.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SyncOperationRecordDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SyncOperationRecordDtoBuilder();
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

class SyncOperationRecordDtoOperationIdEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'attendance_records.upsert')
  static const SyncOperationRecordDtoOperationIdEnum
  attendanceRecordsPeriodUpsert =
      _$syncOperationRecordDtoOperationIdEnum_attendanceRecordsPeriodUpsert;
  @BuiltValueEnumConst(wireName: r'grades.upsert')
  static const SyncOperationRecordDtoOperationIdEnum gradesPeriodUpsert =
      _$syncOperationRecordDtoOperationIdEnum_gradesPeriodUpsert;
  @BuiltValueEnumConst(wireName: r'security_rounds.upsert')
  static const SyncOperationRecordDtoOperationIdEnum
  securityRoundsPeriodUpsert =
      _$syncOperationRecordDtoOperationIdEnum_securityRoundsPeriodUpsert;
  @BuiltValueEnumConst(wireName: r'attendance_records.delete')
  static const SyncOperationRecordDtoOperationIdEnum
  attendanceRecordsPeriodDelete =
      _$syncOperationRecordDtoOperationIdEnum_attendanceRecordsPeriodDelete;
  @BuiltValueEnumConst(wireName: r'grades.delete')
  static const SyncOperationRecordDtoOperationIdEnum gradesPeriodDelete =
      _$syncOperationRecordDtoOperationIdEnum_gradesPeriodDelete;
  @BuiltValueEnumConst(wireName: r'security_rounds.delete')
  static const SyncOperationRecordDtoOperationIdEnum
  securityRoundsPeriodDelete =
      _$syncOperationRecordDtoOperationIdEnum_securityRoundsPeriodDelete;

  static Serializer<SyncOperationRecordDtoOperationIdEnum> get serializer =>
      _$syncOperationRecordDtoOperationIdEnumSerializer;

  const SyncOperationRecordDtoOperationIdEnum._(String name) : super(name);

  static BuiltSet<SyncOperationRecordDtoOperationIdEnum> get values =>
      _$syncOperationRecordDtoOperationIdEnumValues;
  static SyncOperationRecordDtoOperationIdEnum valueOf(String name) =>
      _$syncOperationRecordDtoOperationIdEnumValueOf(name);
}
