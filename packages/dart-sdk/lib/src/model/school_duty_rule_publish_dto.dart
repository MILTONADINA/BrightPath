//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'school_duty_rule_publish_dto.g.dart';

/// SchoolDutyRulePublishDto
///
/// Properties:
/// * [intentId]
/// * [effectiveFrom] - A past or absent instant takes effect at publication
/// * [organizationId]
@BuiltValue()
abstract class SchoolDutyRulePublishDto
    implements
        Built<SchoolDutyRulePublishDto, SchoolDutyRulePublishDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// A past or absent instant takes effect at publication
  @BuiltValueField(wireName: r'effective_from')
  DateTime? get effectiveFrom;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  SchoolDutyRulePublishDto._();

  factory SchoolDutyRulePublishDto(
          [void updates(SchoolDutyRulePublishDtoBuilder b)]) =
      _$SchoolDutyRulePublishDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SchoolDutyRulePublishDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SchoolDutyRulePublishDto> get serializer =>
      _$SchoolDutyRulePublishDtoSerializer();
}

class _$SchoolDutyRulePublishDtoSerializer
    implements PrimitiveSerializer<SchoolDutyRulePublishDto> {
  @override
  final Iterable<Type> types = const [
    SchoolDutyRulePublishDto,
    _$SchoolDutyRulePublishDto
  ];

  @override
  final String wireName = r'SchoolDutyRulePublishDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SchoolDutyRulePublishDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    if (object.effectiveFrom != null) {
      yield r'effective_from';
      yield serializers.serialize(
        object.effectiveFrom,
        specifiedType: const FullType(DateTime),
      );
    }
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SchoolDutyRulePublishDto object, {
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
    required SchoolDutyRulePublishDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'effective_from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.effectiveFrom = valueDes;
          break;
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SchoolDutyRulePublishDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SchoolDutyRulePublishDtoBuilder();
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
