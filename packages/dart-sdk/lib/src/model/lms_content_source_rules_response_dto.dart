//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/lms_content_source_rule_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_content_source_rules_response_dto.g.dart';

/// LmsContentSourceRulesResponseDto
///
/// Properties:
/// * [rules]
@BuiltValue()
abstract class LmsContentSourceRulesResponseDto
    implements
        Built<
          LmsContentSourceRulesResponseDto,
          LmsContentSourceRulesResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'rules')
  BuiltList<LmsContentSourceRuleDto> get rules;

  LmsContentSourceRulesResponseDto._();

  factory LmsContentSourceRulesResponseDto([
    void updates(LmsContentSourceRulesResponseDtoBuilder b),
  ]) = _$LmsContentSourceRulesResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsContentSourceRulesResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsContentSourceRulesResponseDto> get serializer =>
      _$LmsContentSourceRulesResponseDtoSerializer();
}

class _$LmsContentSourceRulesResponseDtoSerializer
    implements PrimitiveSerializer<LmsContentSourceRulesResponseDto> {
  @override
  final Iterable<Type> types = const [
    LmsContentSourceRulesResponseDto,
    _$LmsContentSourceRulesResponseDto,
  ];

  @override
  final String wireName = r'LmsContentSourceRulesResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsContentSourceRulesResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'rules';
    yield serializers.serialize(
      object.rules,
      specifiedType: const FullType(BuiltList, [
        FullType(LmsContentSourceRuleDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsContentSourceRulesResponseDto object, {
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
    required LmsContentSourceRulesResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'rules':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(LmsContentSourceRuleDto),
                    ]),
                  )
                  as BuiltList<LmsContentSourceRuleDto>;
          result.rules.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsContentSourceRulesResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsContentSourceRulesResponseDtoBuilder();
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
