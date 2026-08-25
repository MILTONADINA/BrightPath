//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'exit_enrollment_dto.g.dart';

/// ExitEnrollmentDto
///
/// Properties:
/// * [studentId]
/// * [classId]
/// * [exitReason] - Reason for exit / graduation
/// * [exitDate] - Exit date
@BuiltValue()
abstract class ExitEnrollmentDto
    implements Built<ExitEnrollmentDto, ExitEnrollmentDtoBuilder> {
  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'class_id')
  String get classId;

  /// Reason for exit / graduation
  @BuiltValueField(wireName: r'exit_reason')
  String get exitReason;

  /// Exit date
  @BuiltValueField(wireName: r'exit_date')
  String? get exitDate;

  ExitEnrollmentDto._();

  factory ExitEnrollmentDto([void updates(ExitEnrollmentDtoBuilder b)]) =
      _$ExitEnrollmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ExitEnrollmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ExitEnrollmentDto> get serializer =>
      _$ExitEnrollmentDtoSerializer();
}

class _$ExitEnrollmentDtoSerializer
    implements PrimitiveSerializer<ExitEnrollmentDto> {
  @override
  final Iterable<Type> types = const [ExitEnrollmentDto, _$ExitEnrollmentDto];

  @override
  final String wireName = r'ExitEnrollmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ExitEnrollmentDto object, {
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
    yield r'exit_reason';
    yield serializers.serialize(
      object.exitReason,
      specifiedType: const FullType(String),
    );
    if (object.exitDate != null) {
      yield r'exit_date';
      yield serializers.serialize(
        object.exitDate,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    ExitEnrollmentDto object, {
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
    required ExitEnrollmentDtoBuilder result,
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
        case r'exit_reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.exitReason = valueDes;
          break;
        case r'exit_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.exitDate = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ExitEnrollmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ExitEnrollmentDtoBuilder();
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
