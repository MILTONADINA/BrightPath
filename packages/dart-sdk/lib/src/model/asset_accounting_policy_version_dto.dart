//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_accounting_policy_version_dto.g.dart';

/// AssetAccountingPolicyVersionDto
///
/// Properties:
/// * [intentId] - Stable operation id
/// * [organizationId] - School leaf the policy is for
/// * [policyRef] - The policy name class policies reference (accountingPolicyRef)
/// * [method] - Opaque method code; no vocabulary is approved yet
/// * [rate] - Exact decimal string
/// * [usefulLifeMonths]
/// * [rounding] - Opaque rounding code
/// * [currency] - ISO-4217 currency
/// * [effectiveFrom]
/// * [effectiveTo] - Exclusive end
@BuiltValue()
abstract class AssetAccountingPolicyVersionDto
    implements
        Built<
          AssetAccountingPolicyVersionDto,
          AssetAccountingPolicyVersionDtoBuilder
        > {
  /// Stable operation id
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// School leaf the policy is for
  @BuiltValueField(wireName: r'organizationId')
  String get organizationId;

  /// The policy name class policies reference (accountingPolicyRef)
  @BuiltValueField(wireName: r'policyRef')
  String get policyRef;

  /// Opaque method code; no vocabulary is approved yet
  @BuiltValueField(wireName: r'method')
  String get method;

  /// Exact decimal string
  @BuiltValueField(wireName: r'rate')
  String get rate;

  @BuiltValueField(wireName: r'usefulLifeMonths')
  num get usefulLifeMonths;

  /// Opaque rounding code
  @BuiltValueField(wireName: r'rounding')
  String get rounding;

  /// ISO-4217 currency
  @BuiltValueField(wireName: r'currency')
  String get currency;

  @BuiltValueField(wireName: r'effectiveFrom')
  String get effectiveFrom;

  /// Exclusive end
  @BuiltValueField(wireName: r'effectiveTo')
  String? get effectiveTo;

  AssetAccountingPolicyVersionDto._();

  factory AssetAccountingPolicyVersionDto([
    void updates(AssetAccountingPolicyVersionDtoBuilder b),
  ]) = _$AssetAccountingPolicyVersionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetAccountingPolicyVersionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetAccountingPolicyVersionDto> get serializer =>
      _$AssetAccountingPolicyVersionDtoSerializer();
}

class _$AssetAccountingPolicyVersionDtoSerializer
    implements PrimitiveSerializer<AssetAccountingPolicyVersionDto> {
  @override
  final Iterable<Type> types = const [
    AssetAccountingPolicyVersionDto,
    _$AssetAccountingPolicyVersionDto,
  ];

  @override
  final String wireName = r'AssetAccountingPolicyVersionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetAccountingPolicyVersionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'organizationId';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'policyRef';
    yield serializers.serialize(
      object.policyRef,
      specifiedType: const FullType(String),
    );
    yield r'method';
    yield serializers.serialize(
      object.method,
      specifiedType: const FullType(String),
    );
    yield r'rate';
    yield serializers.serialize(
      object.rate,
      specifiedType: const FullType(String),
    );
    yield r'usefulLifeMonths';
    yield serializers.serialize(
      object.usefulLifeMonths,
      specifiedType: const FullType(num),
    );
    yield r'rounding';
    yield serializers.serialize(
      object.rounding,
      specifiedType: const FullType(String),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'effectiveFrom';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(String),
    );
    if (object.effectiveTo != null) {
      yield r'effectiveTo';
      yield serializers.serialize(
        object.effectiveTo,
        specifiedType: const FullType.nullable(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetAccountingPolicyVersionDto object, {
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
    required AssetAccountingPolicyVersionDtoBuilder result,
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
        case r'organizationId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'policyRef':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.policyRef = valueDes;
          break;
        case r'method':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.method = valueDes;
          break;
        case r'rate':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.rate = valueDes;
          break;
        case r'usefulLifeMonths':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.usefulLifeMonths = valueDes;
          break;
        case r'rounding':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.rounding = valueDes;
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
        case r'effectiveFrom':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.effectiveFrom = valueDes;
          break;
        case r'effectiveTo':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.effectiveTo = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetAccountingPolicyVersionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetAccountingPolicyVersionDtoBuilder();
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
