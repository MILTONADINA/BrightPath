//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'api_provider_observability_reconcile_dto.g.dart';

/// ApiProviderObservabilityReconcileDto
///
/// Properties:
/// * [intentId] - Client intent id (idempotency)
/// * [baseVersion] - Receipt version the operator reviewed
/// * [outcome]
/// * [reason]
@BuiltValue()
abstract class ApiProviderObservabilityReconcileDto
    implements
        Built<
          ApiProviderObservabilityReconcileDto,
          ApiProviderObservabilityReconcileDtoBuilder
        > {
  /// Client intent id (idempotency)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Receipt version the operator reviewed
  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  @BuiltValueField(wireName: r'outcome')
  ApiProviderObservabilityReconcileDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  RECONCILED,  REJECTED_LATE,  };

  @BuiltValueField(wireName: r'reason')
  String get reason;

  ApiProviderObservabilityReconcileDto._();

  factory ApiProviderObservabilityReconcileDto([
    void updates(ApiProviderObservabilityReconcileDtoBuilder b),
  ]) = _$ApiProviderObservabilityReconcileDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ApiProviderObservabilityReconcileDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ApiProviderObservabilityReconcileDto> get serializer =>
      _$ApiProviderObservabilityReconcileDtoSerializer();
}

class _$ApiProviderObservabilityReconcileDtoSerializer
    implements PrimitiveSerializer<ApiProviderObservabilityReconcileDto> {
  @override
  final Iterable<Type> types = const [
    ApiProviderObservabilityReconcileDto,
    _$ApiProviderObservabilityReconcileDto,
  ];

  @override
  final String wireName = r'ApiProviderObservabilityReconcileDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ApiProviderObservabilityReconcileDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(
        ApiProviderObservabilityReconcileDtoOutcomeEnum,
      ),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ApiProviderObservabilityReconcileDto object, {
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
    required ApiProviderObservabilityReconcileDtoBuilder result,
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
        case r'base_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersion = valueDes;
          break;
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ApiProviderObservabilityReconcileDtoOutcomeEnum,
                    ),
                  )
                  as ApiProviderObservabilityReconcileDtoOutcomeEnum;
          result.outcome = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ApiProviderObservabilityReconcileDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ApiProviderObservabilityReconcileDtoBuilder();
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

class ApiProviderObservabilityReconcileDtoOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'RECONCILED')
  static const ApiProviderObservabilityReconcileDtoOutcomeEnum RECONCILED =
      _$apiProviderObservabilityReconcileDtoOutcomeEnum_RECONCILED;
  @BuiltValueEnumConst(wireName: r'REJECTED_LATE')
  static const ApiProviderObservabilityReconcileDtoOutcomeEnum REJECTED_LATE =
      _$apiProviderObservabilityReconcileDtoOutcomeEnum_REJECTED_LATE;

  static Serializer<ApiProviderObservabilityReconcileDtoOutcomeEnum>
  get serializer => _$apiProviderObservabilityReconcileDtoOutcomeEnumSerializer;

  const ApiProviderObservabilityReconcileDtoOutcomeEnum._(String name)
    : super(name);

  static BuiltSet<ApiProviderObservabilityReconcileDtoOutcomeEnum> get values =>
      _$apiProviderObservabilityReconcileDtoOutcomeEnumValues;
  static ApiProviderObservabilityReconcileDtoOutcomeEnum valueOf(String name) =>
      _$apiProviderObservabilityReconcileDtoOutcomeEnumValueOf(name);
}
