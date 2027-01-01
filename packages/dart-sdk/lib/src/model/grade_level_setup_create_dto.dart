//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'grade_level_setup_create_dto.g.dart';

/// GradeLevelSetupCreateDto
///
/// Properties:
/// * [intentId]
/// * [organizationId]
/// * [name]
/// * [code]
/// * [level]
/// * [educationLevel]
@BuiltValue()
abstract class GradeLevelSetupCreateDto
    implements
        Built<GradeLevelSetupCreateDto, GradeLevelSetupCreateDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'code')
  String get code;

  @BuiltValueField(wireName: r'level')
  num get level;

  @BuiltValueField(wireName: r'education_level')
  String get educationLevel;

  GradeLevelSetupCreateDto._();

  factory GradeLevelSetupCreateDto(
          [void updates(GradeLevelSetupCreateDtoBuilder b)]) =
      _$GradeLevelSetupCreateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GradeLevelSetupCreateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GradeLevelSetupCreateDto> get serializer =>
      _$GradeLevelSetupCreateDtoSerializer();
}

class _$GradeLevelSetupCreateDtoSerializer
    implements PrimitiveSerializer<GradeLevelSetupCreateDto> {
  @override
  final Iterable<Type> types = const [
    GradeLevelSetupCreateDto,
    _$GradeLevelSetupCreateDto
  ];

  @override
  final String wireName = r'GradeLevelSetupCreateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GradeLevelSetupCreateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'code';
    yield serializers.serialize(
      object.code,
      specifiedType: const FullType(String),
    );
    yield r'level';
    yield serializers.serialize(
      object.level,
      specifiedType: const FullType(num),
    );
    yield r'education_level';
    yield serializers.serialize(
      object.educationLevel,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    GradeLevelSetupCreateDto object, {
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
    required GradeLevelSetupCreateDtoBuilder result,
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
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        case r'name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.name = valueDes;
          break;
        case r'code':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.code = valueDes;
          break;
        case r'level':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.level = valueDes;
          break;
        case r'education_level':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.educationLevel = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  GradeLevelSetupCreateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GradeLevelSetupCreateDtoBuilder();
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
