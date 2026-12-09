//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'publish_fine_policy_dto.g.dart';

/// PublishFinePolicyDto
///
/// Properties:
/// * [organizationId] - School the policy governs
/// * [currency] - ISO 4217 currency
/// * [maxAmountPerSource] - Headroom cap per source (decimal string, 2 places)
/// * [appealWindowDays] - Appeal window in days
/// * [lateAppealRule] - What happens to an appeal filed after the window
/// * [intentId] - Client intent ID (FR-003)
@BuiltValue()
abstract class PublishFinePolicyDto
    implements Built<PublishFinePolicyDto, PublishFinePolicyDtoBuilder> {
  /// School the policy governs
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// ISO 4217 currency
  @BuiltValueField(wireName: r'currency')
  String get currency;

  /// Headroom cap per source (decimal string, 2 places)
  @BuiltValueField(wireName: r'max_amount_per_source')
  String get maxAmountPerSource;

  /// Appeal window in days
  @BuiltValueField(wireName: r'appeal_window_days')
  num get appealWindowDays;

  /// What happens to an appeal filed after the window
  @BuiltValueField(wireName: r'late_appeal_rule')
  PublishFinePolicyDtoLateAppealRuleEnum get lateAppealRule;
  // enum lateAppealRuleEnum {  refuse,  review,  };

  /// Client intent ID (FR-003)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  PublishFinePolicyDto._();

  factory PublishFinePolicyDto([void updates(PublishFinePolicyDtoBuilder b)]) =
      _$PublishFinePolicyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PublishFinePolicyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PublishFinePolicyDto> get serializer =>
      _$PublishFinePolicyDtoSerializer();
}

class _$PublishFinePolicyDtoSerializer
    implements PrimitiveSerializer<PublishFinePolicyDto> {
  @override
  final Iterable<Type> types = const [
    PublishFinePolicyDto,
    _$PublishFinePolicyDto,
  ];

  @override
  final String wireName = r'PublishFinePolicyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PublishFinePolicyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'max_amount_per_source';
    yield serializers.serialize(
      object.maxAmountPerSource,
      specifiedType: const FullType(String),
    );
    yield r'appeal_window_days';
    yield serializers.serialize(
      object.appealWindowDays,
      specifiedType: const FullType(num),
    );
    yield r'late_appeal_rule';
    yield serializers.serialize(
      object.lateAppealRule,
      specifiedType: const FullType(PublishFinePolicyDtoLateAppealRuleEnum),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PublishFinePolicyDto object, {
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
    required PublishFinePolicyDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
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
        case r'max_amount_per_source':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.maxAmountPerSource = valueDes;
          break;
        case r'appeal_window_days':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.appealWindowDays = valueDes;
          break;
        case r'late_appeal_rule':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PublishFinePolicyDtoLateAppealRuleEnum,
                    ),
                  )
                  as PublishFinePolicyDtoLateAppealRuleEnum;
          result.lateAppealRule = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PublishFinePolicyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PublishFinePolicyDtoBuilder();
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

class PublishFinePolicyDtoLateAppealRuleEnum extends EnumClass {
  /// What happens to an appeal filed after the window
  @BuiltValueEnumConst(wireName: r'refuse')
  static const PublishFinePolicyDtoLateAppealRuleEnum refuse =
      _$publishFinePolicyDtoLateAppealRuleEnum_refuse;

  /// What happens to an appeal filed after the window
  @BuiltValueEnumConst(wireName: r'review')
  static const PublishFinePolicyDtoLateAppealRuleEnum review =
      _$publishFinePolicyDtoLateAppealRuleEnum_review;

  static Serializer<PublishFinePolicyDtoLateAppealRuleEnum> get serializer =>
      _$publishFinePolicyDtoLateAppealRuleEnumSerializer;

  const PublishFinePolicyDtoLateAppealRuleEnum._(String name) : super(name);

  static BuiltSet<PublishFinePolicyDtoLateAppealRuleEnum> get values =>
      _$publishFinePolicyDtoLateAppealRuleEnumValues;
  static PublishFinePolicyDtoLateAppealRuleEnum valueOf(String name) =>
      _$publishFinePolicyDtoLateAppealRuleEnumValueOf(name);
}
