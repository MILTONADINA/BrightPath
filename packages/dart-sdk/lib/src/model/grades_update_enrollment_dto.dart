//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'grades_update_enrollment_dto.g.dart';

/// GradesUpdateEnrollmentDto
///
/// Properties:
/// * [grade] - Letter grade, e.g. \"A\"
/// * [gradePoints] - Grade points (not persisted; derived)
@BuiltValue()
abstract class GradesUpdateEnrollmentDto
    implements
        Built<GradesUpdateEnrollmentDto, GradesUpdateEnrollmentDtoBuilder> {
  /// Letter grade, e.g. \"A\"
  @BuiltValueField(wireName: r'grade')
  String? get grade;

  /// Grade points (not persisted; derived)
  @BuiltValueField(wireName: r'gradePoints')
  num? get gradePoints;

  GradesUpdateEnrollmentDto._();

  factory GradesUpdateEnrollmentDto([
    void updates(GradesUpdateEnrollmentDtoBuilder b),
  ]) = _$GradesUpdateEnrollmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GradesUpdateEnrollmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GradesUpdateEnrollmentDto> get serializer =>
      _$GradesUpdateEnrollmentDtoSerializer();
}

class _$GradesUpdateEnrollmentDtoSerializer
    implements PrimitiveSerializer<GradesUpdateEnrollmentDto> {
  @override
  final Iterable<Type> types = const [
    GradesUpdateEnrollmentDto,
    _$GradesUpdateEnrollmentDto,
  ];

  @override
  final String wireName = r'GradesUpdateEnrollmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GradesUpdateEnrollmentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.grade != null) {
      yield r'grade';
      yield serializers.serialize(
        object.grade,
        specifiedType: const FullType(String),
      );
    }
    if (object.gradePoints != null) {
      yield r'gradePoints';
      yield serializers.serialize(
        object.gradePoints,
        specifiedType: const FullType(num),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    GradesUpdateEnrollmentDto object, {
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
    required GradesUpdateEnrollmentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'grade':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.grade = valueDes;
          break;
        case r'gradePoints':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.gradePoints = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  GradesUpdateEnrollmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GradesUpdateEnrollmentDtoBuilder();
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
