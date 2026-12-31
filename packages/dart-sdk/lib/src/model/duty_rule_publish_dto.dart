//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'duty_rule_publish_dto.g.dart';

/// DutyRulePublishDto
///
/// Properties:
/// * [intentId]
/// * [effectiveFrom] - A past or absent instant takes effect at publication
@BuiltValue()
abstract class DutyRulePublishDto
    implements Built<DutyRulePublishDto, DutyRulePublishDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// A past or absent instant takes effect at publication
  @BuiltValueField(wireName: r'effective_from')
  DateTime? get effectiveFrom;

  DutyRulePublishDto._();

  factory DutyRulePublishDto([void updates(DutyRulePublishDtoBuilder b)]) =
      _$DutyRulePublishDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DutyRulePublishDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DutyRulePublishDto> get serializer =>
      _$DutyRulePublishDtoSerializer();
}

class _$DutyRulePublishDtoSerializer
    implements PrimitiveSerializer<DutyRulePublishDto> {
  @override
  final Iterable<Type> types = const [DutyRulePublishDto, _$DutyRulePublishDto];

  @override
  final String wireName = r'DutyRulePublishDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DutyRulePublishDto object, {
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
  }

  @override
  Object serialize(
    Serializers serializers,
    DutyRulePublishDto object, {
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
    required DutyRulePublishDtoBuilder result,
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DutyRulePublishDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DutyRulePublishDtoBuilder();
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
