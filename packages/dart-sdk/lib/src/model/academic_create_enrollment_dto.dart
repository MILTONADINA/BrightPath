//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'academic_create_enrollment_dto.g.dart';

/// AcademicCreateEnrollmentDto
///
/// Properties:
/// * [studentId] - Student id
/// * [classId] - Class id the student is placed into
/// * [enrolledAt] - Enrollment timestamp (ISO-8601); defaults to now
/// * [isRepeat] - Whether this placement is a repeat year
/// * [isTransfer] - Whether this placement is a transfer
/// * [transferFromClassId] - Source class id when this placement is a transfer
/// * [house] - House / dormitory assignment
@BuiltValue()
abstract class AcademicCreateEnrollmentDto
    implements
        Built<AcademicCreateEnrollmentDto, AcademicCreateEnrollmentDtoBuilder> {
  /// Student id
  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  /// Class id the student is placed into
  @BuiltValueField(wireName: r'class_id')
  String get classId;

  /// Enrollment timestamp (ISO-8601); defaults to now
  @BuiltValueField(wireName: r'enrolled_at')
  String? get enrolledAt;

  /// Whether this placement is a repeat year
  @BuiltValueField(wireName: r'is_repeat')
  bool? get isRepeat;

  /// Whether this placement is a transfer
  @BuiltValueField(wireName: r'is_transfer')
  bool? get isTransfer;

  /// Source class id when this placement is a transfer
  @BuiltValueField(wireName: r'transfer_from_class_id')
  String? get transferFromClassId;

  /// House / dormitory assignment
  @BuiltValueField(wireName: r'house')
  String? get house;

  AcademicCreateEnrollmentDto._();

  factory AcademicCreateEnrollmentDto([
    void updates(AcademicCreateEnrollmentDtoBuilder b),
  ]) = _$AcademicCreateEnrollmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcademicCreateEnrollmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcademicCreateEnrollmentDto> get serializer =>
      _$AcademicCreateEnrollmentDtoSerializer();
}

class _$AcademicCreateEnrollmentDtoSerializer
    implements PrimitiveSerializer<AcademicCreateEnrollmentDto> {
  @override
  final Iterable<Type> types = const [
    AcademicCreateEnrollmentDto,
    _$AcademicCreateEnrollmentDto,
  ];

  @override
  final String wireName = r'AcademicCreateEnrollmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcademicCreateEnrollmentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'class_id';
    yield serializers.serialize(
      object.classId,
      specifiedType: const FullType(String),
    );
    if (object.enrolledAt != null) {
      yield r'enrolled_at';
      yield serializers.serialize(
        object.enrolledAt,
        specifiedType: const FullType(String),
      );
    }
    if (object.isRepeat != null) {
      yield r'is_repeat';
      yield serializers.serialize(
        object.isRepeat,
        specifiedType: const FullType(bool),
      );
    }
    if (object.isTransfer != null) {
      yield r'is_transfer';
      yield serializers.serialize(
        object.isTransfer,
        specifiedType: const FullType(bool),
      );
    }
    if (object.transferFromClassId != null) {
      yield r'transfer_from_class_id';
      yield serializers.serialize(
        object.transferFromClassId,
        specifiedType: const FullType(String),
      );
    }
    if (object.house != null) {
      yield r'house';
      yield serializers.serialize(
        object.house,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AcademicCreateEnrollmentDto object, {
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
    required AcademicCreateEnrollmentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'class_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.classId = valueDes;
          break;
        case r'enrolled_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.enrolledAt = valueDes;
          break;
        case r'is_repeat':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isRepeat = valueDes;
          break;
        case r'is_transfer':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isTransfer = valueDes;
          break;
        case r'transfer_from_class_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.transferFromClassId = valueDes;
          break;
        case r'house':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.house = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AcademicCreateEnrollmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcademicCreateEnrollmentDtoBuilder();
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
