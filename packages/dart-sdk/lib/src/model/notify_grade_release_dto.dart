//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'notify_grade_release_dto.g.dart';

/// NotifyGradeReleaseDto
///
/// Properties:
/// * [assessmentId] - Assessment ID
/// * [assessmentName] - Assessment name
/// * [courseName] - Course/subject name
/// * [className] - Class name
@BuiltValue()
abstract class NotifyGradeReleaseDto
    implements Built<NotifyGradeReleaseDto, NotifyGradeReleaseDtoBuilder> {
  /// Assessment ID
  @BuiltValueField(wireName: r'assessmentId')
  String get assessmentId;

  /// Assessment name
  @BuiltValueField(wireName: r'assessmentName')
  String get assessmentName;

  /// Course/subject name
  @BuiltValueField(wireName: r'courseName')
  String get courseName;

  /// Class name
  @BuiltValueField(wireName: r'className')
  String get className;

  NotifyGradeReleaseDto._();

  factory NotifyGradeReleaseDto([
    void updates(NotifyGradeReleaseDtoBuilder b),
  ]) = _$NotifyGradeReleaseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(NotifyGradeReleaseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<NotifyGradeReleaseDto> get serializer =>
      _$NotifyGradeReleaseDtoSerializer();
}

class _$NotifyGradeReleaseDtoSerializer
    implements PrimitiveSerializer<NotifyGradeReleaseDto> {
  @override
  final Iterable<Type> types = const [
    NotifyGradeReleaseDto,
    _$NotifyGradeReleaseDto,
  ];

  @override
  final String wireName = r'NotifyGradeReleaseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    NotifyGradeReleaseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'assessmentId';
    yield serializers.serialize(
      object.assessmentId,
      specifiedType: const FullType(String),
    );
    yield r'assessmentName';
    yield serializers.serialize(
      object.assessmentName,
      specifiedType: const FullType(String),
    );
    yield r'courseName';
    yield serializers.serialize(
      object.courseName,
      specifiedType: const FullType(String),
    );
    yield r'className';
    yield serializers.serialize(
      object.className,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    NotifyGradeReleaseDto object, {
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
    required NotifyGradeReleaseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'assessmentId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assessmentId = valueDes;
          break;
        case r'assessmentName':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assessmentName = valueDes;
          break;
        case r'courseName':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.courseName = valueDes;
          break;
        case r'className':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.className = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  NotifyGradeReleaseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = NotifyGradeReleaseDtoBuilder();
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
