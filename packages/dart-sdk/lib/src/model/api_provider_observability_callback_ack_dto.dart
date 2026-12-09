//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'api_provider_observability_callback_ack_dto.g.dart';

/// ApiProviderObservabilityCallbackAckDto
///
/// Properties:
/// * [received]
/// * [state]
/// * [result] - Retained idempotent result: allowlisted scalar fields only
@BuiltValue()
abstract class ApiProviderObservabilityCallbackAckDto
    implements
        Built<
          ApiProviderObservabilityCallbackAckDto,
          ApiProviderObservabilityCallbackAckDtoBuilder
        > {
  @BuiltValueField(wireName: r'received')
  bool get received;

  @BuiltValueField(wireName: r'state')
  ApiProviderObservabilityCallbackAckDtoStateEnum get state;
  // enum stateEnum {  RECEIVED,  APPLIED,  DUPLICATE,  CONFLICT,  RECONCILED,  REJECTED_LATE,  };

  /// Retained idempotent result: allowlisted scalar fields only
  @BuiltValueField(wireName: r'result')
  BuiltMap<String, JsonObject?> get result;

  ApiProviderObservabilityCallbackAckDto._();

  factory ApiProviderObservabilityCallbackAckDto([
    void updates(ApiProviderObservabilityCallbackAckDtoBuilder b),
  ]) = _$ApiProviderObservabilityCallbackAckDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ApiProviderObservabilityCallbackAckDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ApiProviderObservabilityCallbackAckDto> get serializer =>
      _$ApiProviderObservabilityCallbackAckDtoSerializer();
}

class _$ApiProviderObservabilityCallbackAckDtoSerializer
    implements PrimitiveSerializer<ApiProviderObservabilityCallbackAckDto> {
  @override
  final Iterable<Type> types = const [
    ApiProviderObservabilityCallbackAckDto,
    _$ApiProviderObservabilityCallbackAckDto,
  ];

  @override
  final String wireName = r'ApiProviderObservabilityCallbackAckDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ApiProviderObservabilityCallbackAckDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'received';
    yield serializers.serialize(
      object.received,
      specifiedType: const FullType(bool),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        ApiProviderObservabilityCallbackAckDtoStateEnum,
      ),
    );
    yield r'result';
    yield serializers.serialize(
      object.result,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType.nullable(JsonObject),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ApiProviderObservabilityCallbackAckDto object, {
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
    required ApiProviderObservabilityCallbackAckDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'received':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.received = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ApiProviderObservabilityCallbackAckDtoStateEnum,
                    ),
                  )
                  as ApiProviderObservabilityCallbackAckDtoStateEnum;
          result.state = valueDes;
          break;
        case r'result':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>;
          result.result.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ApiProviderObservabilityCallbackAckDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ApiProviderObservabilityCallbackAckDtoBuilder();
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

class ApiProviderObservabilityCallbackAckDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'RECEIVED')
  static const ApiProviderObservabilityCallbackAckDtoStateEnum RECEIVED =
      _$apiProviderObservabilityCallbackAckDtoStateEnum_RECEIVED;
  @BuiltValueEnumConst(wireName: r'APPLIED')
  static const ApiProviderObservabilityCallbackAckDtoStateEnum APPLIED =
      _$apiProviderObservabilityCallbackAckDtoStateEnum_APPLIED;
  @BuiltValueEnumConst(wireName: r'DUPLICATE')
  static const ApiProviderObservabilityCallbackAckDtoStateEnum DUPLICATE =
      _$apiProviderObservabilityCallbackAckDtoStateEnum_DUPLICATE;
  @BuiltValueEnumConst(wireName: r'CONFLICT')
  static const ApiProviderObservabilityCallbackAckDtoStateEnum CONFLICT =
      _$apiProviderObservabilityCallbackAckDtoStateEnum_CONFLICT;
  @BuiltValueEnumConst(wireName: r'RECONCILED')
  static const ApiProviderObservabilityCallbackAckDtoStateEnum RECONCILED =
      _$apiProviderObservabilityCallbackAckDtoStateEnum_RECONCILED;
  @BuiltValueEnumConst(wireName: r'REJECTED_LATE')
  static const ApiProviderObservabilityCallbackAckDtoStateEnum REJECTED_LATE =
      _$apiProviderObservabilityCallbackAckDtoStateEnum_REJECTED_LATE;

  static Serializer<ApiProviderObservabilityCallbackAckDtoStateEnum>
  get serializer => _$apiProviderObservabilityCallbackAckDtoStateEnumSerializer;

  const ApiProviderObservabilityCallbackAckDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<ApiProviderObservabilityCallbackAckDtoStateEnum> get values =>
      _$apiProviderObservabilityCallbackAckDtoStateEnumValues;
  static ApiProviderObservabilityCallbackAckDtoStateEnum valueOf(String name) =>
      _$apiProviderObservabilityCallbackAckDtoStateEnumValueOf(name);
}
