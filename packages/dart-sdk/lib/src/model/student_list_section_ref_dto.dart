//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/student_list_class_ref_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'student_list_section_ref_dto.g.dart';

/// StudentListSectionRefDto
///
/// Properties:
/// * [id]
/// * [classes]
@BuiltValue()
abstract class StudentListSectionRefDto
    implements
        Built<StudentListSectionRefDto, StudentListSectionRefDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'classes')
  StudentListClassRefDto get classes;

  StudentListSectionRefDto._();

  factory StudentListSectionRefDto([
    void updates(StudentListSectionRefDtoBuilder b),
  ]) = _$StudentListSectionRefDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StudentListSectionRefDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StudentListSectionRefDto> get serializer =>
      _$StudentListSectionRefDtoSerializer();
}

class _$StudentListSectionRefDtoSerializer
    implements PrimitiveSerializer<StudentListSectionRefDto> {
  @override
  final Iterable<Type> types = const [
    StudentListSectionRefDto,
    _$StudentListSectionRefDto,
  ];

  @override
  final String wireName = r'StudentListSectionRefDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StudentListSectionRefDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'classes';
    yield serializers.serialize(
      object.classes,
      specifiedType: const FullType(StudentListClassRefDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StudentListSectionRefDto object, {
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
    required StudentListSectionRefDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'classes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(StudentListClassRefDto),
                  )
                  as StudentListClassRefDto;
          result.classes.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StudentListSectionRefDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StudentListSectionRefDtoBuilder();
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
