//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'sync_conflict_resolution_dto.g.dart';

/// SyncConflictResolutionDto
///
/// Properties:
/// * [resolutionVersion] - The conflict version this resolution resolves (compare-and-set)
/// * [intentId] - Stable intent identity of this resolution
/// * [idempotencyKey] - Durable idempotency key bound to the resolution intent
/// * [action] - KEEP_SERVER retains the server version; APPLY_AUTHORED re-applies the authored version through the domain operation under current authority. Both versions stay retained either way; a resolution never publishes a grade.
@BuiltValue()
abstract class SyncConflictResolutionDto
    implements
        Built<SyncConflictResolutionDto, SyncConflictResolutionDtoBuilder> {
  /// The conflict version this resolution resolves (compare-and-set)
  @BuiltValueField(wireName: r'resolution_version')
  num get resolutionVersion;

  /// Stable intent identity of this resolution
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Durable idempotency key bound to the resolution intent
  @BuiltValueField(wireName: r'idempotency_key')
  String get idempotencyKey;

  /// KEEP_SERVER retains the server version; APPLY_AUTHORED re-applies the authored version through the domain operation under current authority. Both versions stay retained either way; a resolution never publishes a grade.
  @BuiltValueField(wireName: r'action')
  SyncConflictResolutionDtoActionEnum get action;
  // enum actionEnum {  KEEP_SERVER,  APPLY_AUTHORED,  };

  SyncConflictResolutionDto._();

  factory SyncConflictResolutionDto([
    void updates(SyncConflictResolutionDtoBuilder b),
  ]) = _$SyncConflictResolutionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SyncConflictResolutionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SyncConflictResolutionDto> get serializer =>
      _$SyncConflictResolutionDtoSerializer();
}

class _$SyncConflictResolutionDtoSerializer
    implements PrimitiveSerializer<SyncConflictResolutionDto> {
  @override
  final Iterable<Type> types = const [
    SyncConflictResolutionDto,
    _$SyncConflictResolutionDto,
  ];

  @override
  final String wireName = r'SyncConflictResolutionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SyncConflictResolutionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'resolution_version';
    yield serializers.serialize(
      object.resolutionVersion,
      specifiedType: const FullType(num),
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
    yield r'action';
    yield serializers.serialize(
      object.action,
      specifiedType: const FullType(SyncConflictResolutionDtoActionEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SyncConflictResolutionDto object, {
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
    required SyncConflictResolutionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'resolution_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.resolutionVersion = valueDes;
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
        case r'action':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SyncConflictResolutionDtoActionEnum,
                    ),
                  )
                  as SyncConflictResolutionDtoActionEnum;
          result.action = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SyncConflictResolutionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SyncConflictResolutionDtoBuilder();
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

class SyncConflictResolutionDtoActionEnum extends EnumClass {
  /// KEEP_SERVER retains the server version; APPLY_AUTHORED re-applies the authored version through the domain operation under current authority. Both versions stay retained either way; a resolution never publishes a grade.
  @BuiltValueEnumConst(wireName: r'KEEP_SERVER')
  static const SyncConflictResolutionDtoActionEnum KEEP_SERVER =
      _$syncConflictResolutionDtoActionEnum_KEEP_SERVER;

  /// KEEP_SERVER retains the server version; APPLY_AUTHORED re-applies the authored version through the domain operation under current authority. Both versions stay retained either way; a resolution never publishes a grade.
  @BuiltValueEnumConst(wireName: r'APPLY_AUTHORED')
  static const SyncConflictResolutionDtoActionEnum APPLY_AUTHORED =
      _$syncConflictResolutionDtoActionEnum_APPLY_AUTHORED;

  static Serializer<SyncConflictResolutionDtoActionEnum> get serializer =>
      _$syncConflictResolutionDtoActionEnumSerializer;

  const SyncConflictResolutionDtoActionEnum._(String name) : super(name);

  static BuiltSet<SyncConflictResolutionDtoActionEnum> get values =>
      _$syncConflictResolutionDtoActionEnumValues;
  static SyncConflictResolutionDtoActionEnum valueOf(String name) =>
      _$syncConflictResolutionDtoActionEnumValueOf(name);
}
