//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'api_replay_intent_status_dto.g.dart';

/// ApiReplayIntentStatusDto
///
/// Properties:
/// * [intentId]
/// * [state]
/// * [effectId]
/// * [catalogueOperationId]
@BuiltValue()
abstract class ApiReplayIntentStatusDto
    implements
        Built<ApiReplayIntentStatusDto, ApiReplayIntentStatusDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'state')
  ApiReplayIntentStatusDtoStateEnum get state;
  // enum stateEnum {  PENDING,  COMPLETED,  INDETERMINATE,  RECONCILED,  RESERVED,  CONFIRMED,  FAILED,  };

  @BuiltValueField(wireName: r'effect_id')
  String? get effectId;

  @BuiltValueField(wireName: r'catalogue_operation_id')
  String get catalogueOperationId;

  ApiReplayIntentStatusDto._();

  factory ApiReplayIntentStatusDto([
    void updates(ApiReplayIntentStatusDtoBuilder b),
  ]) = _$ApiReplayIntentStatusDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ApiReplayIntentStatusDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ApiReplayIntentStatusDto> get serializer =>
      _$ApiReplayIntentStatusDtoSerializer();
}

class _$ApiReplayIntentStatusDtoSerializer
    implements PrimitiveSerializer<ApiReplayIntentStatusDto> {
  @override
  final Iterable<Type> types = const [
    ApiReplayIntentStatusDto,
    _$ApiReplayIntentStatusDto,
  ];

  @override
  final String wireName = r'ApiReplayIntentStatusDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ApiReplayIntentStatusDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(ApiReplayIntentStatusDtoStateEnum),
    );
    if (object.effectId != null) {
      yield r'effect_id';
      yield serializers.serialize(
        object.effectId,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'catalogue_operation_id';
    yield serializers.serialize(
      object.catalogueOperationId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ApiReplayIntentStatusDto object, {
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
    required ApiReplayIntentStatusDtoBuilder result,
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
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ApiReplayIntentStatusDtoStateEnum,
                    ),
                  )
                  as ApiReplayIntentStatusDtoStateEnum;
          result.state = valueDes;
          break;
        case r'effect_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.effectId = valueDes;
          break;
        case r'catalogue_operation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.catalogueOperationId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ApiReplayIntentStatusDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ApiReplayIntentStatusDtoBuilder();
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

class ApiReplayIntentStatusDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PENDING')
  static const ApiReplayIntentStatusDtoStateEnum PENDING =
      _$apiReplayIntentStatusDtoStateEnum_PENDING;
  @BuiltValueEnumConst(wireName: r'COMPLETED')
  static const ApiReplayIntentStatusDtoStateEnum COMPLETED =
      _$apiReplayIntentStatusDtoStateEnum_COMPLETED;
  @BuiltValueEnumConst(wireName: r'INDETERMINATE')
  static const ApiReplayIntentStatusDtoStateEnum INDETERMINATE =
      _$apiReplayIntentStatusDtoStateEnum_INDETERMINATE;
  @BuiltValueEnumConst(wireName: r'RECONCILED')
  static const ApiReplayIntentStatusDtoStateEnum RECONCILED =
      _$apiReplayIntentStatusDtoStateEnum_RECONCILED;
  @BuiltValueEnumConst(wireName: r'RESERVED')
  static const ApiReplayIntentStatusDtoStateEnum RESERVED =
      _$apiReplayIntentStatusDtoStateEnum_RESERVED;
  @BuiltValueEnumConst(wireName: r'CONFIRMED')
  static const ApiReplayIntentStatusDtoStateEnum CONFIRMED =
      _$apiReplayIntentStatusDtoStateEnum_CONFIRMED;
  @BuiltValueEnumConst(wireName: r'FAILED')
  static const ApiReplayIntentStatusDtoStateEnum FAILED =
      _$apiReplayIntentStatusDtoStateEnum_FAILED;

  static Serializer<ApiReplayIntentStatusDtoStateEnum> get serializer =>
      _$apiReplayIntentStatusDtoStateEnumSerializer;

  const ApiReplayIntentStatusDtoStateEnum._(String name) : super(name);

  static BuiltSet<ApiReplayIntentStatusDtoStateEnum> get values =>
      _$apiReplayIntentStatusDtoStateEnumValues;
  static ApiReplayIntentStatusDtoStateEnum valueOf(String name) =>
      _$apiReplayIntentStatusDtoStateEnumValueOf(name);
}
