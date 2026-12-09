//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_policy_version_dto.g.dart';

/// AssetPolicyVersionDto
///
/// Properties:
/// * [intentId] - Stable operation id
/// * [organizationId] - School leaf the policy is for
/// * [measureUnit]
/// * [valuationCurrency] - ISO-4217 valuation currency
/// * [maintenanceRule]
/// * [dataClass]
/// * [accountingPolicyRef] - Reference to the school-supplied accounting-policy version
/// * [accountingPolicyVersionId] - FR-002: the accounting-policy version (same school, same accountingPolicyRef) this class policy uses
/// * [effectiveFrom]
/// * [effectiveTo] - Exclusive end
@BuiltValue()
abstract class AssetPolicyVersionDto
    implements Built<AssetPolicyVersionDto, AssetPolicyVersionDtoBuilder> {
  /// Stable operation id
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// School leaf the policy is for
  @BuiltValueField(wireName: r'organizationId')
  String get organizationId;

  @BuiltValueField(wireName: r'measureUnit')
  String get measureUnit;

  /// ISO-4217 valuation currency
  @BuiltValueField(wireName: r'valuationCurrency')
  String get valuationCurrency;

  @BuiltValueField(wireName: r'maintenanceRule')
  String get maintenanceRule;

  @BuiltValueField(wireName: r'dataClass')
  String get dataClass;

  /// Reference to the school-supplied accounting-policy version
  @BuiltValueField(wireName: r'accountingPolicyRef')
  String get accountingPolicyRef;

  /// FR-002: the accounting-policy version (same school, same accountingPolicyRef) this class policy uses
  @BuiltValueField(wireName: r'accountingPolicyVersionId')
  String? get accountingPolicyVersionId;

  @BuiltValueField(wireName: r'effectiveFrom')
  String get effectiveFrom;

  /// Exclusive end
  @BuiltValueField(wireName: r'effectiveTo')
  String? get effectiveTo;

  AssetPolicyVersionDto._();

  factory AssetPolicyVersionDto([
    void updates(AssetPolicyVersionDtoBuilder b),
  ]) = _$AssetPolicyVersionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetPolicyVersionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetPolicyVersionDto> get serializer =>
      _$AssetPolicyVersionDtoSerializer();
}

class _$AssetPolicyVersionDtoSerializer
    implements PrimitiveSerializer<AssetPolicyVersionDto> {
  @override
  final Iterable<Type> types = const [
    AssetPolicyVersionDto,
    _$AssetPolicyVersionDto,
  ];

  @override
  final String wireName = r'AssetPolicyVersionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetPolicyVersionDto object, {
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
    yield r'measureUnit';
    yield serializers.serialize(
      object.measureUnit,
      specifiedType: const FullType(String),
    );
    yield r'valuationCurrency';
    yield serializers.serialize(
      object.valuationCurrency,
      specifiedType: const FullType(String),
    );
    yield r'maintenanceRule';
    yield serializers.serialize(
      object.maintenanceRule,
      specifiedType: const FullType(String),
    );
    yield r'dataClass';
    yield serializers.serialize(
      object.dataClass,
      specifiedType: const FullType(String),
    );
    yield r'accountingPolicyRef';
    yield serializers.serialize(
      object.accountingPolicyRef,
      specifiedType: const FullType(String),
    );
    if (object.accountingPolicyVersionId != null) {
      yield r'accountingPolicyVersionId';
      yield serializers.serialize(
        object.accountingPolicyVersionId,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'effectiveFrom';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(String),
    );
    if (object.effectiveTo != null) {
      yield r'effectiveTo';
      yield serializers.serialize(
        object.effectiveTo,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetPolicyVersionDto object, {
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
    required AssetPolicyVersionDtoBuilder result,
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
        case r'measureUnit':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.measureUnit = valueDes;
          break;
        case r'valuationCurrency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.valuationCurrency = valueDes;
          break;
        case r'maintenanceRule':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.maintenanceRule = valueDes;
          break;
        case r'dataClass':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.dataClass = valueDes;
          break;
        case r'accountingPolicyRef':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.accountingPolicyRef = valueDes;
          break;
        case r'accountingPolicyVersionId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.accountingPolicyVersionId = valueDes;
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
                    specifiedType: const FullType(String),
                  )
                  as String;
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
  AssetPolicyVersionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetPolicyVersionDtoBuilder();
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
