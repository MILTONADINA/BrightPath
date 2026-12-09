//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_quiz_key_write_ack_dto.g.dart';

/// LmsQuizKeyWriteAckDto
///
/// Properties:
/// * [questionId]
/// * [versionNo]
/// * [written]
@BuiltValue()
abstract class LmsQuizKeyWriteAckDto
    implements Built<LmsQuizKeyWriteAckDto, LmsQuizKeyWriteAckDtoBuilder> {
  @BuiltValueField(wireName: r'question_id')
  String get questionId;

  @BuiltValueField(wireName: r'version_no')
  int get versionNo;

  @BuiltValueField(wireName: r'written')
  bool get written;

  LmsQuizKeyWriteAckDto._();

  factory LmsQuizKeyWriteAckDto([
    void updates(LmsQuizKeyWriteAckDtoBuilder b),
  ]) = _$LmsQuizKeyWriteAckDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsQuizKeyWriteAckDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsQuizKeyWriteAckDto> get serializer =>
      _$LmsQuizKeyWriteAckDtoSerializer();
}

class _$LmsQuizKeyWriteAckDtoSerializer
    implements PrimitiveSerializer<LmsQuizKeyWriteAckDto> {
  @override
  final Iterable<Type> types = const [
    LmsQuizKeyWriteAckDto,
    _$LmsQuizKeyWriteAckDto,
  ];

  @override
  final String wireName = r'LmsQuizKeyWriteAckDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsQuizKeyWriteAckDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'question_id';
    yield serializers.serialize(
      object.questionId,
      specifiedType: const FullType(String),
    );
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(int),
    );
    yield r'written';
    yield serializers.serialize(
      object.written,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsQuizKeyWriteAckDto object, {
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
    required LmsQuizKeyWriteAckDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'question_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.questionId = valueDes;
          break;
        case r'version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.versionNo = valueDes;
          break;
        case r'written':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.written = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsQuizKeyWriteAckDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsQuizKeyWriteAckDtoBuilder();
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
