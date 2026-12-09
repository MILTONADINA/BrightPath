//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'saas_lifecycle_reactivation_dto.g.dart';

/// SaasLifecycleReactivationDto
///
/// Properties:
/// * [intentId] - Client intent id for idempotent replay
/// * [baseVersion] - Subscription version the caller last saw
/// * [newTermsRef] - Reference to the newly approved terms
/// * [startsAt] - Explicit start of the new term
/// * [endsAt] - Explicit end of the new term
/// * [planVersionId] - Plan version reference of the new terms
/// * [priceVersionId] - Price version reference of the new terms
/// * [currency] - ISO 4217 currency
/// * [amount] - Exact decimal amount as a string
@BuiltValue()
abstract class SaasLifecycleReactivationDto
    implements
        Built<
          SaasLifecycleReactivationDto,
          SaasLifecycleReactivationDtoBuilder
        > {
  /// Client intent id for idempotent replay
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Subscription version the caller last saw
  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  /// Reference to the newly approved terms
  @BuiltValueField(wireName: r'new_terms_ref')
  String get newTermsRef;

  /// Explicit start of the new term
  @BuiltValueField(wireName: r'starts_at')
  String get startsAt;

  /// Explicit end of the new term
  @BuiltValueField(wireName: r'ends_at')
  String get endsAt;

  /// Plan version reference of the new terms
  @BuiltValueField(wireName: r'plan_version_id')
  String get planVersionId;

  /// Price version reference of the new terms
  @BuiltValueField(wireName: r'price_version_id')
  String get priceVersionId;

  /// ISO 4217 currency
  @BuiltValueField(wireName: r'currency')
  String get currency;

  /// Exact decimal amount as a string
  @BuiltValueField(wireName: r'amount')
  String get amount;

  SaasLifecycleReactivationDto._();

  factory SaasLifecycleReactivationDto([
    void updates(SaasLifecycleReactivationDtoBuilder b),
  ]) = _$SaasLifecycleReactivationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SaasLifecycleReactivationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SaasLifecycleReactivationDto> get serializer =>
      _$SaasLifecycleReactivationDtoSerializer();
}

class _$SaasLifecycleReactivationDtoSerializer
    implements PrimitiveSerializer<SaasLifecycleReactivationDto> {
  @override
  final Iterable<Type> types = const [
    SaasLifecycleReactivationDto,
    _$SaasLifecycleReactivationDto,
  ];

  @override
  final String wireName = r'SaasLifecycleReactivationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SaasLifecycleReactivationDto object, {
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
    yield r'new_terms_ref';
    yield serializers.serialize(
      object.newTermsRef,
      specifiedType: const FullType(String),
    );
    yield r'starts_at';
    yield serializers.serialize(
      object.startsAt,
      specifiedType: const FullType(String),
    );
    yield r'ends_at';
    yield serializers.serialize(
      object.endsAt,
      specifiedType: const FullType(String),
    );
    yield r'plan_version_id';
    yield serializers.serialize(
      object.planVersionId,
      specifiedType: const FullType(String),
    );
    yield r'price_version_id';
    yield serializers.serialize(
      object.priceVersionId,
      specifiedType: const FullType(String),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'amount';
    yield serializers.serialize(
      object.amount,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SaasLifecycleReactivationDto object, {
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
    required SaasLifecycleReactivationDtoBuilder result,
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
        case r'new_terms_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.newTermsRef = valueDes;
          break;
        case r'starts_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.startsAt = valueDes;
          break;
        case r'ends_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.endsAt = valueDes;
          break;
        case r'plan_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.planVersionId = valueDes;
          break;
        case r'price_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.priceVersionId = valueDes;
          break;
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currency = valueDes;
          break;
        case r'amount':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.amount = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SaasLifecycleReactivationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SaasLifecycleReactivationDtoBuilder();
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
