//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'student_list_class_ref_dto.g.dart';

/// StudentListClassRefDto
///
/// Properties:
/// * [id]
/// * [name]
@BuiltValue()
abstract class StudentListClassRefDto
    implements Built<StudentListClassRefDto, StudentListClassRefDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'name')
  String get name;

  StudentListClassRefDto._();

  factory StudentListClassRefDto([
    void updates(StudentListClassRefDtoBuilder b),
  ]) = _$StudentListClassRefDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StudentListClassRefDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StudentListClassRefDto> get serializer =>
      _$StudentListClassRefDtoSerializer();
}

class _$StudentListClassRefDtoSerializer
    implements PrimitiveSerializer<StudentListClassRefDto> {
  @override
  final Iterable<Type> types = const [
    StudentListClassRefDto,
    _$StudentListClassRefDto,
  ];

  @override
  final String wireName = r'StudentListClassRefDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StudentListClassRefDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StudentListClassRefDto object, {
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
    required StudentListClassRefDtoBuilder result,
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
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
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
  StudentListClassRefDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StudentListClassRefDtoBuilder();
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
