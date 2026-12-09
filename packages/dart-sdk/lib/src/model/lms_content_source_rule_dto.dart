//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_content_source_rule_dto.g.dart';

/// LmsContentSourceRuleDto
///
/// Properties:
/// * [materialType]
/// * [allowedSources]
@BuiltValue()
abstract class LmsContentSourceRuleDto
    implements Built<LmsContentSourceRuleDto, LmsContentSourceRuleDtoBuilder> {
  @BuiltValueField(wireName: r'material_type')
  String get materialType;

  @BuiltValueField(wireName: r'allowed_sources')
  BuiltList<LmsContentSourceRuleDtoAllowedSourcesEnum> get allowedSources;
  // enum allowedSourcesEnum {  object,  external,  };

  LmsContentSourceRuleDto._();

  factory LmsContentSourceRuleDto([
    void updates(LmsContentSourceRuleDtoBuilder b),
  ]) = _$LmsContentSourceRuleDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsContentSourceRuleDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsContentSourceRuleDto> get serializer =>
      _$LmsContentSourceRuleDtoSerializer();
}

class _$LmsContentSourceRuleDtoSerializer
    implements PrimitiveSerializer<LmsContentSourceRuleDto> {
  @override
  final Iterable<Type> types = const [
    LmsContentSourceRuleDto,
    _$LmsContentSourceRuleDto,
  ];

  @override
  final String wireName = r'LmsContentSourceRuleDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsContentSourceRuleDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'material_type';
    yield serializers.serialize(
      object.materialType,
      specifiedType: const FullType(String),
    );
    yield r'allowed_sources';
    yield serializers.serialize(
      object.allowedSources,
      specifiedType: const FullType(BuiltList, [
        FullType(LmsContentSourceRuleDtoAllowedSourcesEnum),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsContentSourceRuleDto object, {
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
    required LmsContentSourceRuleDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'material_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.materialType = valueDes;
          break;
        case r'allowed_sources':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(LmsContentSourceRuleDtoAllowedSourcesEnum),
                    ]),
                  )
                  as BuiltList<LmsContentSourceRuleDtoAllowedSourcesEnum>;
          result.allowedSources.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsContentSourceRuleDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsContentSourceRuleDtoBuilder();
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

class LmsContentSourceRuleDtoAllowedSourcesEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'object')
  static const LmsContentSourceRuleDtoAllowedSourcesEnum object =
      _$lmsContentSourceRuleDtoAllowedSourcesEnum_object;
  @BuiltValueEnumConst(wireName: r'external')
  static const LmsContentSourceRuleDtoAllowedSourcesEnum external_ =
      _$lmsContentSourceRuleDtoAllowedSourcesEnum_external_;

  static Serializer<LmsContentSourceRuleDtoAllowedSourcesEnum> get serializer =>
      _$lmsContentSourceRuleDtoAllowedSourcesEnumSerializer;

  const LmsContentSourceRuleDtoAllowedSourcesEnum._(String name) : super(name);

  static BuiltSet<LmsContentSourceRuleDtoAllowedSourcesEnum> get values =>
      _$lmsContentSourceRuleDtoAllowedSourcesEnumValues;
  static LmsContentSourceRuleDtoAllowedSourcesEnum valueOf(String name) =>
      _$lmsContentSourceRuleDtoAllowedSourcesEnumValueOf(name);
}
