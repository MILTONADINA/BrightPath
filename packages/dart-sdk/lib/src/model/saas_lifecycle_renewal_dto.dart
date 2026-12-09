//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'saas_lifecycle_renewal_dto.g.dart';

/// SaasLifecycleRenewalDto
///
/// Properties:
/// * [intentId] - Client intent id for idempotent replay
/// * [baseVersion] - Subscription version the caller last saw
/// * [termNo] - Term number being created (previous + 1)
/// * [startsAt] - Explicit term start (ISO 8601 with offset)
/// * [endsAt] - Explicit term end (ISO 8601 with offset)
/// * [planVersionId] - Plan version reference fixed for this term
/// * [priceVersionId] - Price version reference fixed for this term
/// * [currency] - ISO 4217 currency
/// * [amount] - Exact decimal amount as a string
/// * [method] - Collection method named by the approved terms
@BuiltValue()
abstract class SaasLifecycleRenewalDto
    implements Built<SaasLifecycleRenewalDto, SaasLifecycleRenewalDtoBuilder> {
  /// Client intent id for idempotent replay
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Subscription version the caller last saw
  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  /// Term number being created (previous + 1)
  @BuiltValueField(wireName: r'term_no')
  num get termNo;

  /// Explicit term start (ISO 8601 with offset)
  @BuiltValueField(wireName: r'starts_at')
  String get startsAt;

  /// Explicit term end (ISO 8601 with offset)
  @BuiltValueField(wireName: r'ends_at')
  String get endsAt;

  /// Plan version reference fixed for this term
  @BuiltValueField(wireName: r'plan_version_id')
  String get planVersionId;

  /// Price version reference fixed for this term
  @BuiltValueField(wireName: r'price_version_id')
  String get priceVersionId;

  /// ISO 4217 currency
  @BuiltValueField(wireName: r'currency')
  String get currency;

  /// Exact decimal amount as a string
  @BuiltValueField(wireName: r'amount')
  String get amount;

  /// Collection method named by the approved terms
  @BuiltValueField(wireName: r'method')
  SaasLifecycleRenewalDtoMethodEnum get method;
  // enum methodEnum {  manual,  provider,  };

  SaasLifecycleRenewalDto._();

  factory SaasLifecycleRenewalDto([
    void updates(SaasLifecycleRenewalDtoBuilder b),
  ]) = _$SaasLifecycleRenewalDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SaasLifecycleRenewalDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SaasLifecycleRenewalDto> get serializer =>
      _$SaasLifecycleRenewalDtoSerializer();
}

class _$SaasLifecycleRenewalDtoSerializer
    implements PrimitiveSerializer<SaasLifecycleRenewalDto> {
  @override
  final Iterable<Type> types = const [
    SaasLifecycleRenewalDto,
    _$SaasLifecycleRenewalDto,
  ];

  @override
  final String wireName = r'SaasLifecycleRenewalDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SaasLifecycleRenewalDto object, {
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
    yield r'term_no';
    yield serializers.serialize(
      object.termNo,
      specifiedType: const FullType(num),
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
    yield r'method';
    yield serializers.serialize(
      object.method,
      specifiedType: const FullType(SaasLifecycleRenewalDtoMethodEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SaasLifecycleRenewalDto object, {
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
    required SaasLifecycleRenewalDtoBuilder result,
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
        case r'term_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.termNo = valueDes;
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
        case r'method':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SaasLifecycleRenewalDtoMethodEnum,
                    ),
                  )
                  as SaasLifecycleRenewalDtoMethodEnum;
          result.method = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SaasLifecycleRenewalDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SaasLifecycleRenewalDtoBuilder();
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

class SaasLifecycleRenewalDtoMethodEnum extends EnumClass {
  /// Collection method named by the approved terms
  @BuiltValueEnumConst(wireName: r'manual')
  static const SaasLifecycleRenewalDtoMethodEnum manual =
      _$saasLifecycleRenewalDtoMethodEnum_manual;

  /// Collection method named by the approved terms
  @BuiltValueEnumConst(wireName: r'provider')
  static const SaasLifecycleRenewalDtoMethodEnum provider =
      _$saasLifecycleRenewalDtoMethodEnum_provider;

  static Serializer<SaasLifecycleRenewalDtoMethodEnum> get serializer =>
      _$saasLifecycleRenewalDtoMethodEnumSerializer;

  const SaasLifecycleRenewalDtoMethodEnum._(String name) : super(name);

  static BuiltSet<SaasLifecycleRenewalDtoMethodEnum> get values =>
      _$saasLifecycleRenewalDtoMethodEnumValues;
  static SaasLifecycleRenewalDtoMethodEnum valueOf(String name) =>
      _$saasLifecycleRenewalDtoMethodEnumValueOf(name);
}
