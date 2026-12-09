//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_video_lessons_join_dto.g.dart';

/// LmsVideoLessonsJoinDto
///
/// Properties:
/// * [intentId] - Client intent id for this one join request.
@BuiltValue()
abstract class LmsVideoLessonsJoinDto
    implements Built<LmsVideoLessonsJoinDto, LmsVideoLessonsJoinDtoBuilder> {
  /// Client intent id for this one join request.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  LmsVideoLessonsJoinDto._();

  factory LmsVideoLessonsJoinDto([
    void updates(LmsVideoLessonsJoinDtoBuilder b),
  ]) = _$LmsVideoLessonsJoinDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsVideoLessonsJoinDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsVideoLessonsJoinDto> get serializer =>
      _$LmsVideoLessonsJoinDtoSerializer();
}

class _$LmsVideoLessonsJoinDtoSerializer
    implements PrimitiveSerializer<LmsVideoLessonsJoinDto> {
  @override
  final Iterable<Type> types = const [
    LmsVideoLessonsJoinDto,
    _$LmsVideoLessonsJoinDto,
  ];

  @override
  final String wireName = r'LmsVideoLessonsJoinDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsVideoLessonsJoinDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsVideoLessonsJoinDto object, {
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
    required LmsVideoLessonsJoinDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsVideoLessonsJoinDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsVideoLessonsJoinDtoBuilder();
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
