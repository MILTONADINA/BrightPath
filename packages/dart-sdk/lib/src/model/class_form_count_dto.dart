//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'class_form_count_dto.g.dart';

/// ClassFormCountDto
///
/// Properties:
/// * [studentEnrollments]
@BuiltValue()
abstract class ClassFormCountDto
    implements Built<ClassFormCountDto, ClassFormCountDtoBuilder> {
  @BuiltValueField(wireName: r'student_enrollments')
  num get studentEnrollments;

  ClassFormCountDto._();

  factory ClassFormCountDto([void updates(ClassFormCountDtoBuilder b)]) =
      _$ClassFormCountDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ClassFormCountDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ClassFormCountDto> get serializer =>
      _$ClassFormCountDtoSerializer();
}

class _$ClassFormCountDtoSerializer
    implements PrimitiveSerializer<ClassFormCountDto> {
  @override
  final Iterable<Type> types = const [ClassFormCountDto, _$ClassFormCountDto];

  @override
  final String wireName = r'ClassFormCountDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ClassFormCountDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'student_enrollments';
    yield serializers.serialize(
      object.studentEnrollments,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ClassFormCountDto object, {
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
    required ClassFormCountDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'student_enrollments':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.studentEnrollments = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ClassFormCountDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ClassFormCountDtoBuilder();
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
