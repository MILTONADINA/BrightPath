//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'api_provider_observability_receipt_dto.g.dart';

/// ApiProviderObservabilityReceiptDto
///
/// Properties:
/// * [id]
/// * [providerOperation]
/// * [contractVersion]
/// * [environment]
/// * [state]
/// * [receivedAt]
/// * [duplicateCount]
/// * [version]
/// * [retainedResult]
/// * [organizationId]
/// * [openReconciliations] - Open reconciliation records for this receipt
@BuiltValue()
abstract class ApiProviderObservabilityReceiptDto
    implements
        Built<
          ApiProviderObservabilityReceiptDto,
          ApiProviderObservabilityReceiptDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'provider_operation')
  String get providerOperation;

  @BuiltValueField(wireName: r'contract_version')
  num get contractVersion;

  @BuiltValueField(wireName: r'environment')
  ApiProviderObservabilityReceiptDtoEnvironmentEnum get environment;
  // enum environmentEnum {  sandbox,  production,  };

  @BuiltValueField(wireName: r'state')
  ApiProviderObservabilityReceiptDtoStateEnum get state;
  // enum stateEnum {  RECEIVED,  APPLIED,  DUPLICATE,  CONFLICT,  RECONCILED,  REJECTED_LATE,  };

  @BuiltValueField(wireName: r'received_at')
  String get receivedAt;

  @BuiltValueField(wireName: r'duplicate_count')
  num get duplicateCount;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'retained_result')
  BuiltMap<String, JsonObject?> get retainedResult;

  @BuiltValueField(wireName: r'organization_id')
  String? get organizationId;

  /// Open reconciliation records for this receipt
  @BuiltValueField(wireName: r'open_reconciliations')
  num get openReconciliations;

  ApiProviderObservabilityReceiptDto._();

  factory ApiProviderObservabilityReceiptDto([
    void updates(ApiProviderObservabilityReceiptDtoBuilder b),
  ]) = _$ApiProviderObservabilityReceiptDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ApiProviderObservabilityReceiptDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ApiProviderObservabilityReceiptDto> get serializer =>
      _$ApiProviderObservabilityReceiptDtoSerializer();
}

class _$ApiProviderObservabilityReceiptDtoSerializer
    implements PrimitiveSerializer<ApiProviderObservabilityReceiptDto> {
  @override
  final Iterable<Type> types = const [
    ApiProviderObservabilityReceiptDto,
    _$ApiProviderObservabilityReceiptDto,
  ];

  @override
  final String wireName = r'ApiProviderObservabilityReceiptDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ApiProviderObservabilityReceiptDto object, {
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
    yield r'contract_version';
    yield serializers.serialize(
      object.contractVersion,
      specifiedType: const FullType(num),
    );
    yield r'environment';
    yield serializers.serialize(
      object.environment,
      specifiedType: const FullType(
        ApiProviderObservabilityReceiptDtoEnvironmentEnum,
      ),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        ApiProviderObservabilityReceiptDtoStateEnum,
      ),
    );
    yield r'received_at';
    yield serializers.serialize(
      object.receivedAt,
      specifiedType: const FullType(String),
    );
    yield r'duplicate_count';
    yield serializers.serialize(
      object.duplicateCount,
      specifiedType: const FullType(num),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'retained_result';
    yield serializers.serialize(
      object.retainedResult,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType.nullable(JsonObject),
      ]),
    );
    if (object.organizationId != null) {
      yield r'organization_id';
      yield serializers.serialize(
        object.organizationId,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'open_reconciliations';
    yield serializers.serialize(
      object.openReconciliations,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ApiProviderObservabilityReceiptDto object, {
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
    required ApiProviderObservabilityReceiptDtoBuilder result,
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
        case r'provider_operation':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.providerOperation = valueDes;
          break;
        case r'contract_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.contractVersion = valueDes;
          break;
        case r'environment':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ApiProviderObservabilityReceiptDtoEnvironmentEnum,
                    ),
                  )
                  as ApiProviderObservabilityReceiptDtoEnvironmentEnum;
          result.environment = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ApiProviderObservabilityReceiptDtoStateEnum,
                    ),
                  )
                  as ApiProviderObservabilityReceiptDtoStateEnum;
          result.state = valueDes;
          break;
        case r'received_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.receivedAt = valueDes;
          break;
        case r'duplicate_count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.duplicateCount = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'retained_result':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>;
          result.retainedResult.replace(valueDes);
          break;
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.organizationId = valueDes;
          break;
        case r'open_reconciliations':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.openReconciliations = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ApiProviderObservabilityReceiptDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ApiProviderObservabilityReceiptDtoBuilder();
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

class ApiProviderObservabilityReceiptDtoEnvironmentEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'sandbox')
  static const ApiProviderObservabilityReceiptDtoEnvironmentEnum sandbox =
      _$apiProviderObservabilityReceiptDtoEnvironmentEnum_sandbox;
  @BuiltValueEnumConst(wireName: r'production')
  static const ApiProviderObservabilityReceiptDtoEnvironmentEnum production =
      _$apiProviderObservabilityReceiptDtoEnvironmentEnum_production;

  static Serializer<ApiProviderObservabilityReceiptDtoEnvironmentEnum>
  get serializer =>
      _$apiProviderObservabilityReceiptDtoEnvironmentEnumSerializer;

  const ApiProviderObservabilityReceiptDtoEnvironmentEnum._(String name)
    : super(name);

  static BuiltSet<ApiProviderObservabilityReceiptDtoEnvironmentEnum>
  get values => _$apiProviderObservabilityReceiptDtoEnvironmentEnumValues;
  static ApiProviderObservabilityReceiptDtoEnvironmentEnum valueOf(
    String name,
  ) => _$apiProviderObservabilityReceiptDtoEnvironmentEnumValueOf(name);
}

class ApiProviderObservabilityReceiptDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'RECEIVED')
  static const ApiProviderObservabilityReceiptDtoStateEnum RECEIVED =
      _$apiProviderObservabilityReceiptDtoStateEnum_RECEIVED;
  @BuiltValueEnumConst(wireName: r'APPLIED')
  static const ApiProviderObservabilityReceiptDtoStateEnum APPLIED =
      _$apiProviderObservabilityReceiptDtoStateEnum_APPLIED;
  @BuiltValueEnumConst(wireName: r'DUPLICATE')
  static const ApiProviderObservabilityReceiptDtoStateEnum DUPLICATE =
      _$apiProviderObservabilityReceiptDtoStateEnum_DUPLICATE;
  @BuiltValueEnumConst(wireName: r'CONFLICT')
  static const ApiProviderObservabilityReceiptDtoStateEnum CONFLICT =
      _$apiProviderObservabilityReceiptDtoStateEnum_CONFLICT;
  @BuiltValueEnumConst(wireName: r'RECONCILED')
  static const ApiProviderObservabilityReceiptDtoStateEnum RECONCILED =
      _$apiProviderObservabilityReceiptDtoStateEnum_RECONCILED;
  @BuiltValueEnumConst(wireName: r'REJECTED_LATE')
  static const ApiProviderObservabilityReceiptDtoStateEnum REJECTED_LATE =
      _$apiProviderObservabilityReceiptDtoStateEnum_REJECTED_LATE;

  static Serializer<ApiProviderObservabilityReceiptDtoStateEnum>
  get serializer => _$apiProviderObservabilityReceiptDtoStateEnumSerializer;

  const ApiProviderObservabilityReceiptDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<ApiProviderObservabilityReceiptDtoStateEnum> get values =>
      _$apiProviderObservabilityReceiptDtoStateEnumValues;
  static ApiProviderObservabilityReceiptDtoStateEnum valueOf(String name) =>
      _$apiProviderObservabilityReceiptDtoStateEnumValueOf(name);
}
