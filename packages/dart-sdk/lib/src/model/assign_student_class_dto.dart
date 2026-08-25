//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'assign_student_class_dto.g.dart';

/// AssignStudentClassDto
///
/// Properties:
/// * [classId] - Class identifier
@BuiltValue()
abstract class AssignStudentClassDto
    implements Built<AssignStudentClassDto, AssignStudentClassDtoBuilder> {
  /// Class identifier
  @BuiltValueField(wireName: r'class_id')
  String get classId;

  AssignStudentClassDto._();

  factory AssignStudentClassDto([
    void updates(AssignStudentClassDtoBuilder b),
  ]) = _$AssignStudentClassDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssignStudentClassDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssignStudentClassDto> get serializer =>
      _$AssignStudentClassDtoSerializer();
}

class _$AssignStudentClassDtoSerializer
    implements PrimitiveSerializer<AssignStudentClassDto> {
  @override
  final Iterable<Type> types = const [
    AssignStudentClassDto,
    _$AssignStudentClassDto,
  ];

  @override
  final String wireName = r'AssignStudentClassDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssignStudentClassDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'class_id';
    yield serializers.serialize(
      object.classId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssignStudentClassDto object, {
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
    required AssignStudentClassDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'class_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.classId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssignStudentClassDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssignStudentClassDtoBuilder();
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
