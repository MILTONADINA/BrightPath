//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'course_offering_lecturer_dto.g.dart';

/// CourseOfferingLecturerDto
///
/// Properties:
/// * [id]
/// * [displayName] - Privacy-minimal lecturer display identity
@BuiltValue()
abstract class CourseOfferingLecturerDto
    implements
        Built<CourseOfferingLecturerDto, CourseOfferingLecturerDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  /// Privacy-minimal lecturer display identity
  @BuiltValueField(wireName: r'display_name')
  String get displayName;

  CourseOfferingLecturerDto._();

  factory CourseOfferingLecturerDto([
    void updates(CourseOfferingLecturerDtoBuilder b),
  ]) = _$CourseOfferingLecturerDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CourseOfferingLecturerDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CourseOfferingLecturerDto> get serializer =>
      _$CourseOfferingLecturerDtoSerializer();
}

class _$CourseOfferingLecturerDtoSerializer
    implements PrimitiveSerializer<CourseOfferingLecturerDto> {
  @override
  final Iterable<Type> types = const [
    CourseOfferingLecturerDto,
    _$CourseOfferingLecturerDto,
  ];

  @override
  final String wireName = r'CourseOfferingLecturerDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CourseOfferingLecturerDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'display_name';
    yield serializers.serialize(
      object.displayName,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CourseOfferingLecturerDto object, {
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
    required CourseOfferingLecturerDtoBuilder result,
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
        case r'display_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.displayName = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CourseOfferingLecturerDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CourseOfferingLecturerDtoBuilder();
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
