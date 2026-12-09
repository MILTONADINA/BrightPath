//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'bulk_plan_dto.g.dart';

/// BulkPlanDto
///
/// Properties:
/// * [tenantIds] - Tenant ids to target
/// * [tier] - Target subscription tier
@BuiltValue()
abstract class BulkPlanDto implements Built<BulkPlanDto, BulkPlanDtoBuilder> {
  /// Tenant ids to target
  @BuiltValueField(wireName: r'tenantIds')
  BuiltList<String> get tenantIds;

  /// Target subscription tier
  @BuiltValueField(wireName: r'tier')
  BulkPlanDtoTierEnum get tier;
  // enum tierEnum {  trial,  starter,  basic,  professional,  enterprise,  };

  BulkPlanDto._();

  factory BulkPlanDto([void updates(BulkPlanDtoBuilder b)]) = _$BulkPlanDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BulkPlanDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BulkPlanDto> get serializer => _$BulkPlanDtoSerializer();
}

class _$BulkPlanDtoSerializer implements PrimitiveSerializer<BulkPlanDto> {
  @override
  final Iterable<Type> types = const [BulkPlanDto, _$BulkPlanDto];

  @override
  final String wireName = r'BulkPlanDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BulkPlanDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'tenantIds';
    yield serializers.serialize(
      object.tenantIds,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'tier';
    yield serializers.serialize(
      object.tier,
      specifiedType: const FullType(BulkPlanDtoTierEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    BulkPlanDto object, {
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
    required BulkPlanDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'tenantIds':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.tenantIds.replace(valueDes);
          break;
        case r'tier':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BulkPlanDtoTierEnum),
                  )
                  as BulkPlanDtoTierEnum;
          result.tier = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BulkPlanDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BulkPlanDtoBuilder();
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

class BulkPlanDtoTierEnum extends EnumClass {
  /// Target subscription tier
  @BuiltValueEnumConst(wireName: r'trial')
  static const BulkPlanDtoTierEnum trial = _$bulkPlanDtoTierEnum_trial;

  /// Target subscription tier
  @BuiltValueEnumConst(wireName: r'starter')
  static const BulkPlanDtoTierEnum starter = _$bulkPlanDtoTierEnum_starter;

  /// Target subscription tier
  @BuiltValueEnumConst(wireName: r'basic')
  static const BulkPlanDtoTierEnum basic = _$bulkPlanDtoTierEnum_basic;

  /// Target subscription tier
  @BuiltValueEnumConst(wireName: r'professional')
  static const BulkPlanDtoTierEnum professional =
      _$bulkPlanDtoTierEnum_professional;

  /// Target subscription tier
  @BuiltValueEnumConst(wireName: r'enterprise')
  static const BulkPlanDtoTierEnum enterprise =
      _$bulkPlanDtoTierEnum_enterprise;

  static Serializer<BulkPlanDtoTierEnum> get serializer =>
      _$bulkPlanDtoTierEnumSerializer;

  const BulkPlanDtoTierEnum._(String name) : super(name);

  static BuiltSet<BulkPlanDtoTierEnum> get values =>
      _$bulkPlanDtoTierEnumValues;
  static BulkPlanDtoTierEnum valueOf(String name) =>
      _$bulkPlanDtoTierEnumValueOf(name);
}
