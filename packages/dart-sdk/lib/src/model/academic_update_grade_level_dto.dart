//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'academic_update_grade_level_dto.g.dart';

/// AcademicUpdateGradeLevelDto
///
/// Properties:
/// * [organizationId] - Organization ID
/// * [name] - Grade level name
/// * [code] - Grade level code
/// * [level] - Numeric level
/// * [educationLevel] - Education level
/// * [isActive] - Whether the grade level is active
@BuiltValue()
abstract class AcademicUpdateGradeLevelDto
    implements
        Built<AcademicUpdateGradeLevelDto, AcademicUpdateGradeLevelDtoBuilder> {
  /// Organization ID
  @BuiltValueField(wireName: r'organization_id')
  String? get organizationId;

  /// Grade level name
  @BuiltValueField(wireName: r'name')
  String? get name;

  /// Grade level code
  @BuiltValueField(wireName: r'code')
  String? get code;

  /// Numeric level
  @BuiltValueField(wireName: r'level')
  num? get level;

  /// Education level
  @BuiltValueField(wireName: r'education_level')
  String? get educationLevel;

  /// Whether the grade level is active
  @BuiltValueField(wireName: r'is_active')
  bool? get isActive;

  AcademicUpdateGradeLevelDto._();

  factory AcademicUpdateGradeLevelDto([
    void updates(AcademicUpdateGradeLevelDtoBuilder b),
  ]) = _$AcademicUpdateGradeLevelDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcademicUpdateGradeLevelDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcademicUpdateGradeLevelDto> get serializer =>
      _$AcademicUpdateGradeLevelDtoSerializer();
}

class _$AcademicUpdateGradeLevelDtoSerializer
    implements PrimitiveSerializer<AcademicUpdateGradeLevelDto> {
  @override
  final Iterable<Type> types = const [
    AcademicUpdateGradeLevelDto,
    _$AcademicUpdateGradeLevelDto,
  ];

  @override
  final String wireName = r'AcademicUpdateGradeLevelDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcademicUpdateGradeLevelDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.organizationId != null) {
      yield r'organization_id';
      yield serializers.serialize(
        object.organizationId,
        specifiedType: const FullType(String),
      );
    }
    if (object.name != null) {
      yield r'name';
      yield serializers.serialize(
        object.name,
        specifiedType: const FullType(String),
      );
    }
    if (object.code != null) {
      yield r'code';
      yield serializers.serialize(
        object.code,
        specifiedType: const FullType(String),
      );
    }
    if (object.level != null) {
      yield r'level';
      yield serializers.serialize(
        object.level,
        specifiedType: const FullType(num),
      );
    }
    if (object.educationLevel != null) {
      yield r'education_level';
      yield serializers.serialize(
        object.educationLevel,
        specifiedType: const FullType(String),
      );
    }
    if (object.isActive != null) {
      yield r'is_active';
      yield serializers.serialize(
        object.isActive,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AcademicUpdateGradeLevelDto object, {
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
    required AcademicUpdateGradeLevelDtoBuilder result,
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
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        case r'code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.code = valueDes;
          break;
        case r'level':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.level = valueDes;
          break;
        case r'education_level':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.educationLevel = valueDes;
          break;
        case r'is_active':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isActive = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AcademicUpdateGradeLevelDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcademicUpdateGradeLevelDtoBuilder();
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
