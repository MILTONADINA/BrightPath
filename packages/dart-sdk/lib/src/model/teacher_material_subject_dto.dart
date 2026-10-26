//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'teacher_material_subject_dto.g.dart';

/// TeacherMaterialSubjectDto
///
/// Properties:
/// * [name]
@BuiltValue()
abstract class TeacherMaterialSubjectDto
    implements
        Built<TeacherMaterialSubjectDto, TeacherMaterialSubjectDtoBuilder> {
  @BuiltValueField(wireName: r'name')
  String get name;

  TeacherMaterialSubjectDto._();

  factory TeacherMaterialSubjectDto([
    void updates(TeacherMaterialSubjectDtoBuilder b),
  ]) = _$TeacherMaterialSubjectDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TeacherMaterialSubjectDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TeacherMaterialSubjectDto> get serializer =>
      _$TeacherMaterialSubjectDtoSerializer();
}

class _$TeacherMaterialSubjectDtoSerializer
    implements PrimitiveSerializer<TeacherMaterialSubjectDto> {
  @override
  final Iterable<Type> types = const [
    TeacherMaterialSubjectDto,
    _$TeacherMaterialSubjectDto,
  ];

  @override
  final String wireName = r'TeacherMaterialSubjectDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TeacherMaterialSubjectDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TeacherMaterialSubjectDto object, {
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
    required TeacherMaterialSubjectDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.name = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TeacherMaterialSubjectDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TeacherMaterialSubjectDtoBuilder();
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
