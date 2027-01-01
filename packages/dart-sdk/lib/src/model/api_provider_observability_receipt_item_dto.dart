//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'api_provider_observability_receipt_item_dto.g.dart';

/// ApiProviderObservabilityReceiptItemDto
///
/// Properties:
/// * [id]
/// * [providerOperation]
/// * [environment]
/// * [state]
/// * [receivedAt]
@BuiltValue()
abstract class ApiProviderObservabilityReceiptItemDto
    implements
        Built<ApiProviderObservabilityReceiptItemDto,
            ApiProviderObservabilityReceiptItemDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'provider_operation')
  String get providerOperation;

  @BuiltValueField(wireName: r'environment')
  ApiProviderObservabilityReceiptItemDtoEnvironmentEnum get environment;
  // enum environmentEnum {  sandbox,  production,  };

  @BuiltValueField(wireName: r'state')
  ApiProviderObservabilityReceiptItemDtoStateEnum get state;
  // enum stateEnum {  RECEIVED,  APPLIED,  DUPLICATE,  CONFLICT,  RECONCILED,  REJECTED_LATE,  };

  @BuiltValueField(wireName: r'received_at')
  DateTime get receivedAt;

  ApiProviderObservabilityReceiptItemDto._();

  factory ApiProviderObservabilityReceiptItemDto(
          [void updates(ApiProviderObservabilityReceiptItemDtoBuilder b)]) =
      _$ApiProviderObservabilityReceiptItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ApiProviderObservabilityReceiptItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ApiProviderObservabilityReceiptItemDto> get serializer =>
      _$ApiProviderObservabilityReceiptItemDtoSerializer();
}

class _$ApiProviderObservabilityReceiptItemDtoSerializer
    implements PrimitiveSerializer<ApiProviderObservabilityReceiptItemDto> {
  @override
  final Iterable<Type> types = const [
    ApiProviderObservabilityReceiptItemDto,
    _$ApiProviderObservabilityReceiptItemDto
  ];

  @override
  final String wireName = r'ApiProviderObservabilityReceiptItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ApiProviderObservabilityReceiptItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'provider_operation';
    yield serializers.serialize(
      object.providerOperation,
      specifiedType: const FullType(String),
    );
    yield r'environment';
    yield serializers.serialize(
      object.environment,
      specifiedType:
          const FullType(ApiProviderObservabilityReceiptItemDtoEnvironmentEnum),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType:
          const FullType(ApiProviderObservabilityReceiptItemDtoStateEnum),
    );
    yield r'received_at';
    yield serializers.serialize(
      object.receivedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ApiProviderObservabilityReceiptItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required ApiProviderObservabilityReceiptItemDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'provider_operation':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.providerOperation = valueDes;
          break;
        case r'environment':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                ApiProviderObservabilityReceiptItemDtoEnvironmentEnum),
          ) as ApiProviderObservabilityReceiptItemDtoEnvironmentEnum;
          result.environment = valueDes;
          break;
        case r'state':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(ApiProviderObservabilityReceiptItemDtoStateEnum),
          ) as ApiProviderObservabilityReceiptItemDtoStateEnum;
          result.state = valueDes;
          break;
        case r'received_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.receivedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ApiProviderObservabilityReceiptItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ApiProviderObservabilityReceiptItemDtoBuilder();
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

class ApiProviderObservabilityReceiptItemDtoEnvironmentEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'sandbox')
  static const ApiProviderObservabilityReceiptItemDtoEnvironmentEnum sandbox =
      _$apiProviderObservabilityReceiptItemDtoEnvironmentEnum_sandbox;
  @BuiltValueEnumConst(wireName: r'production')
  static const ApiProviderObservabilityReceiptItemDtoEnvironmentEnum
      production =
      _$apiProviderObservabilityReceiptItemDtoEnvironmentEnum_production;

  static Serializer<ApiProviderObservabilityReceiptItemDtoEnvironmentEnum>
      get serializer =>
          _$apiProviderObservabilityReceiptItemDtoEnvironmentEnumSerializer;

  const ApiProviderObservabilityReceiptItemDtoEnvironmentEnum._(String name)
      : super(name);

  static BuiltSet<ApiProviderObservabilityReceiptItemDtoEnvironmentEnum>
      get values =>
          _$apiProviderObservabilityReceiptItemDtoEnvironmentEnumValues;
  static ApiProviderObservabilityReceiptItemDtoEnvironmentEnum valueOf(
          String name) =>
      _$apiProviderObservabilityReceiptItemDtoEnvironmentEnumValueOf(name);
}

class ApiProviderObservabilityReceiptItemDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'RECEIVED')
  static const ApiProviderObservabilityReceiptItemDtoStateEnum RECEIVED =
      _$apiProviderObservabilityReceiptItemDtoStateEnum_RECEIVED;
  @BuiltValueEnumConst(wireName: r'APPLIED')
  static const ApiProviderObservabilityReceiptItemDtoStateEnum APPLIED =
      _$apiProviderObservabilityReceiptItemDtoStateEnum_APPLIED;
  @BuiltValueEnumConst(wireName: r'DUPLICATE')
  static const ApiProviderObservabilityReceiptItemDtoStateEnum DUPLICATE =
      _$apiProviderObservabilityReceiptItemDtoStateEnum_DUPLICATE;
  @BuiltValueEnumConst(wireName: r'CONFLICT')
  static const ApiProviderObservabilityReceiptItemDtoStateEnum CONFLICT =
      _$apiProviderObservabilityReceiptItemDtoStateEnum_CONFLICT;
  @BuiltValueEnumConst(wireName: r'RECONCILED')
  static const ApiProviderObservabilityReceiptItemDtoStateEnum RECONCILED =
      _$apiProviderObservabilityReceiptItemDtoStateEnum_RECONCILED;
  @BuiltValueEnumConst(wireName: r'REJECTED_LATE')
  static const ApiProviderObservabilityReceiptItemDtoStateEnum REJECTED_LATE =
      _$apiProviderObservabilityReceiptItemDtoStateEnum_REJECTED_LATE;

  static Serializer<ApiProviderObservabilityReceiptItemDtoStateEnum>
      get serializer =>
          _$apiProviderObservabilityReceiptItemDtoStateEnumSerializer;

  const ApiProviderObservabilityReceiptItemDtoStateEnum._(String name)
      : super(name);

  static BuiltSet<ApiProviderObservabilityReceiptItemDtoStateEnum> get values =>
      _$apiProviderObservabilityReceiptItemDtoStateEnumValues;
  static ApiProviderObservabilityReceiptItemDtoStateEnum valueOf(String name) =>
      _$apiProviderObservabilityReceiptItemDtoStateEnumValueOf(name);
}
