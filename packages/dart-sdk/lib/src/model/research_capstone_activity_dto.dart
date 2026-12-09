//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'research_capstone_activity_dto.g.dart';

/// ResearchCapstoneActivityDto
///
/// Properties:
/// * [allowed]
/// * [code] - Why the activity is blocked; null when allowed
/// * [missing] - Required authorities not held
@BuiltValue()
abstract class ResearchCapstoneActivityDto
    implements
        Built<ResearchCapstoneActivityDto, ResearchCapstoneActivityDtoBuilder> {
  @BuiltValueField(wireName: r'allowed')
  bool get allowed;

  /// Why the activity is blocked; null when allowed
  @BuiltValueField(wireName: r'code')
  ResearchCapstoneActivityDtoCodeEnum? get code;
  // enum codeEnum {  RULE_NOT_CONFIGURED,  AUTHORITY_MISSING,  };

  /// Required authorities not held
  @BuiltValueField(wireName: r'missing')
  BuiltList<ResearchCapstoneActivityDtoMissingEnum> get missing;
  // enum missingEnum {  ethics,  safety,  privacy,  ip,  accessibility,  integrity,  };

  ResearchCapstoneActivityDto._();

  factory ResearchCapstoneActivityDto([
    void updates(ResearchCapstoneActivityDtoBuilder b),
  ]) = _$ResearchCapstoneActivityDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ResearchCapstoneActivityDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ResearchCapstoneActivityDto> get serializer =>
      _$ResearchCapstoneActivityDtoSerializer();
}

class _$ResearchCapstoneActivityDtoSerializer
    implements PrimitiveSerializer<ResearchCapstoneActivityDto> {
  @override
  final Iterable<Type> types = const [
    ResearchCapstoneActivityDto,
    _$ResearchCapstoneActivityDto,
  ];

  @override
  final String wireName = r'ResearchCapstoneActivityDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ResearchCapstoneActivityDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'allowed';
    yield serializers.serialize(
      object.allowed,
      specifiedType: const FullType(bool),
    );
    yield r'code';
    yield object.code == null
        ? null
        : serializers.serialize(
            object.code,
            specifiedType: const FullType.nullable(
              ResearchCapstoneActivityDtoCodeEnum,
            ),
          );
    yield r'missing';
    yield serializers.serialize(
      object.missing,
      specifiedType: const FullType(BuiltList, [
        FullType(ResearchCapstoneActivityDtoMissingEnum),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ResearchCapstoneActivityDto object, {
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
    required ResearchCapstoneActivityDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'allowed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.allowed = valueDes;
          break;
        case r'code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      ResearchCapstoneActivityDtoCodeEnum,
                    ),
                  )
                  as ResearchCapstoneActivityDtoCodeEnum?;
          if (valueDes == null) continue;
          result.code = valueDes;
          break;
        case r'missing':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(ResearchCapstoneActivityDtoMissingEnum),
                    ]),
                  )
                  as BuiltList<ResearchCapstoneActivityDtoMissingEnum>;
          result.missing.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ResearchCapstoneActivityDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ResearchCapstoneActivityDtoBuilder();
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

class ResearchCapstoneActivityDtoCodeEnum extends EnumClass {
  /// Why the activity is blocked; null when allowed
  @BuiltValueEnumConst(wireName: r'RULE_NOT_CONFIGURED')
  static const ResearchCapstoneActivityDtoCodeEnum RULE_NOT_CONFIGURED =
      _$researchCapstoneActivityDtoCodeEnum_RULE_NOT_CONFIGURED;

  /// Why the activity is blocked; null when allowed
  @BuiltValueEnumConst(wireName: r'AUTHORITY_MISSING')
  static const ResearchCapstoneActivityDtoCodeEnum AUTHORITY_MISSING =
      _$researchCapstoneActivityDtoCodeEnum_AUTHORITY_MISSING;

  static Serializer<ResearchCapstoneActivityDtoCodeEnum> get serializer =>
      _$researchCapstoneActivityDtoCodeEnumSerializer;

  const ResearchCapstoneActivityDtoCodeEnum._(String name) : super(name);

  static BuiltSet<ResearchCapstoneActivityDtoCodeEnum> get values =>
      _$researchCapstoneActivityDtoCodeEnumValues;
  static ResearchCapstoneActivityDtoCodeEnum valueOf(String name) =>
      _$researchCapstoneActivityDtoCodeEnumValueOf(name);
}

class ResearchCapstoneActivityDtoMissingEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ethics')
  static const ResearchCapstoneActivityDtoMissingEnum ethics =
      _$researchCapstoneActivityDtoMissingEnum_ethics;
  @BuiltValueEnumConst(wireName: r'safety')
  static const ResearchCapstoneActivityDtoMissingEnum safety =
      _$researchCapstoneActivityDtoMissingEnum_safety;
  @BuiltValueEnumConst(wireName: r'privacy')
  static const ResearchCapstoneActivityDtoMissingEnum privacy =
      _$researchCapstoneActivityDtoMissingEnum_privacy;
  @BuiltValueEnumConst(wireName: r'ip')
  static const ResearchCapstoneActivityDtoMissingEnum ip =
      _$researchCapstoneActivityDtoMissingEnum_ip;
  @BuiltValueEnumConst(wireName: r'accessibility')
  static const ResearchCapstoneActivityDtoMissingEnum accessibility =
      _$researchCapstoneActivityDtoMissingEnum_accessibility;
  @BuiltValueEnumConst(wireName: r'integrity')
  static const ResearchCapstoneActivityDtoMissingEnum integrity =
      _$researchCapstoneActivityDtoMissingEnum_integrity;

  static Serializer<ResearchCapstoneActivityDtoMissingEnum> get serializer =>
      _$researchCapstoneActivityDtoMissingEnumSerializer;

  const ResearchCapstoneActivityDtoMissingEnum._(String name) : super(name);

  static BuiltSet<ResearchCapstoneActivityDtoMissingEnum> get values =>
      _$researchCapstoneActivityDtoMissingEnumValues;
  static ResearchCapstoneActivityDtoMissingEnum valueOf(String name) =>
      _$researchCapstoneActivityDtoMissingEnumValueOf(name);
}
