//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'grades_create_enrollment_dto.g.dart';

/// GradesCreateEnrollmentDto
///
/// Properties:
/// * [courseId] - Course to enrol the student in
/// * [termId] - Semester/term to enrol under (validated against the tenant)
@BuiltValue()
abstract class GradesCreateEnrollmentDto
    implements
        Built<GradesCreateEnrollmentDto, GradesCreateEnrollmentDtoBuilder> {
  /// Course to enrol the student in
  @BuiltValueField(wireName: r'courseId')
  String get courseId;

  /// Semester/term to enrol under (validated against the tenant)
  @BuiltValueField(wireName: r'termId')
  String? get termId;

  GradesCreateEnrollmentDto._();

  factory GradesCreateEnrollmentDto([
    void updates(GradesCreateEnrollmentDtoBuilder b),
  ]) = _$GradesCreateEnrollmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GradesCreateEnrollmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GradesCreateEnrollmentDto> get serializer =>
      _$GradesCreateEnrollmentDtoSerializer();
}

class _$GradesCreateEnrollmentDtoSerializer
    implements PrimitiveSerializer<GradesCreateEnrollmentDto> {
  @override
  final Iterable<Type> types = const [
    GradesCreateEnrollmentDto,
    _$GradesCreateEnrollmentDto,
  ];

  @override
  final String wireName = r'GradesCreateEnrollmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GradesCreateEnrollmentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'courseId';
    yield serializers.serialize(
      object.courseId,
      specifiedType: const FullType(String),
    );
    if (object.termId != null) {
      yield r'termId';
      yield serializers.serialize(
        object.termId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    GradesCreateEnrollmentDto object, {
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
    required GradesCreateEnrollmentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'courseId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.courseId = valueDes;
          break;
        case r'termId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.termId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  GradesCreateEnrollmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GradesCreateEnrollmentDtoBuilder();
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
