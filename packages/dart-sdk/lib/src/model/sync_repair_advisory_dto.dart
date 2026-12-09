//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'sync_repair_advisory_dto.g.dart';

/// SyncRepairAdvisoryDto
///
/// Properties:
/// * [intentId] - Stable client intent identity of this repair
/// * [idempotencyKey]
/// * [repairKind]
/// * [unsyncedCount] - Unsynced intents the client disclosed to the user before the reset
/// * [disclosedRpo] - The recovery point the client disclosed. The server records it; it never claims recovery of lost device bytes.
@BuiltValue()
abstract class SyncRepairAdvisoryDto
    implements Built<SyncRepairAdvisoryDto, SyncRepairAdvisoryDtoBuilder> {
  /// Stable client intent identity of this repair
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'idempotency_key')
  String get idempotencyKey;

  @BuiltValueField(wireName: r'repair_kind')
  SyncRepairAdvisoryDtoRepairKindEnum get repairKind;
  // enum repairKindEnum {  CORRUPTION,  KEY_LOSS,  MIGRATION_FAILURE,  LOGOUT_RESET,  CUSTODY_CHANGE,  USER_RESET,  };

  /// Unsynced intents the client disclosed to the user before the reset
  @BuiltValueField(wireName: r'unsynced_count')
  num get unsyncedCount;

  /// The recovery point the client disclosed. The server records it; it never claims recovery of lost device bytes.
  @BuiltValueField(wireName: r'disclosed_rpo')
  String get disclosedRpo;

  SyncRepairAdvisoryDto._();

  factory SyncRepairAdvisoryDto([
    void updates(SyncRepairAdvisoryDtoBuilder b),
  ]) = _$SyncRepairAdvisoryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SyncRepairAdvisoryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SyncRepairAdvisoryDto> get serializer =>
      _$SyncRepairAdvisoryDtoSerializer();
}

class _$SyncRepairAdvisoryDtoSerializer
    implements PrimitiveSerializer<SyncRepairAdvisoryDto> {
  @override
  final Iterable<Type> types = const [
    SyncRepairAdvisoryDto,
    _$SyncRepairAdvisoryDto,
  ];

  @override
  final String wireName = r'SyncRepairAdvisoryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SyncRepairAdvisoryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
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
    yield r'repair_kind';
    yield serializers.serialize(
      object.repairKind,
      specifiedType: const FullType(SyncRepairAdvisoryDtoRepairKindEnum),
    );
    yield r'unsynced_count';
    yield serializers.serialize(
      object.unsyncedCount,
      specifiedType: const FullType(num),
    );
    yield r'disclosed_rpo';
    yield serializers.serialize(
      object.disclosedRpo,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SyncRepairAdvisoryDto object, {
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
    required SyncRepairAdvisoryDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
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
        case r'repair_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SyncRepairAdvisoryDtoRepairKindEnum,
                    ),
                  )
                  as SyncRepairAdvisoryDtoRepairKindEnum;
          result.repairKind = valueDes;
          break;
        case r'unsynced_count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.unsyncedCount = valueDes;
          break;
        case r'disclosed_rpo':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.disclosedRpo = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SyncRepairAdvisoryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SyncRepairAdvisoryDtoBuilder();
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

class SyncRepairAdvisoryDtoRepairKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'CORRUPTION')
  static const SyncRepairAdvisoryDtoRepairKindEnum CORRUPTION =
      _$syncRepairAdvisoryDtoRepairKindEnum_CORRUPTION;
  @BuiltValueEnumConst(wireName: r'KEY_LOSS')
  static const SyncRepairAdvisoryDtoRepairKindEnum KEY_LOSS =
      _$syncRepairAdvisoryDtoRepairKindEnum_KEY_LOSS;
  @BuiltValueEnumConst(wireName: r'MIGRATION_FAILURE')
  static const SyncRepairAdvisoryDtoRepairKindEnum MIGRATION_FAILURE =
      _$syncRepairAdvisoryDtoRepairKindEnum_MIGRATION_FAILURE;
  @BuiltValueEnumConst(wireName: r'LOGOUT_RESET')
  static const SyncRepairAdvisoryDtoRepairKindEnum LOGOUT_RESET =
      _$syncRepairAdvisoryDtoRepairKindEnum_LOGOUT_RESET;
  @BuiltValueEnumConst(wireName: r'CUSTODY_CHANGE')
  static const SyncRepairAdvisoryDtoRepairKindEnum CUSTODY_CHANGE =
      _$syncRepairAdvisoryDtoRepairKindEnum_CUSTODY_CHANGE;
  @BuiltValueEnumConst(wireName: r'USER_RESET')
  static const SyncRepairAdvisoryDtoRepairKindEnum USER_RESET =
      _$syncRepairAdvisoryDtoRepairKindEnum_USER_RESET;

  static Serializer<SyncRepairAdvisoryDtoRepairKindEnum> get serializer =>
      _$syncRepairAdvisoryDtoRepairKindEnumSerializer;

  const SyncRepairAdvisoryDtoRepairKindEnum._(String name) : super(name);

  static BuiltSet<SyncRepairAdvisoryDtoRepairKindEnum> get values =>
      _$syncRepairAdvisoryDtoRepairKindEnumValues;
  static SyncRepairAdvisoryDtoRepairKindEnum valueOf(String name) =>
      _$syncRepairAdvisoryDtoRepairKindEnumValueOf(name);
}
