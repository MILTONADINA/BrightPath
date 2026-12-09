//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'transcript_minimized_subject_response_dto.g.dart';

/// TranscriptMinimizedSubjectResponseDto
///
/// Properties:
/// * [subject]
/// * [code]
/// * [percentage] - Percentage rounded half-up to 2 places
/// * [grade]
@BuiltValue()
abstract class TranscriptMinimizedSubjectResponseDto
    implements
        Built<
          TranscriptMinimizedSubjectResponseDto,
          TranscriptMinimizedSubjectResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'subject')
  String? get subject;

  @BuiltValueField(wireName: r'code')
  String? get code;

  /// Percentage rounded half-up to 2 places
  @BuiltValueField(wireName: r'percentage')
  num get percentage;

  @BuiltValueField(wireName: r'grade')
  String get grade;

  TranscriptMinimizedSubjectResponseDto._();

  factory TranscriptMinimizedSubjectResponseDto([
    void updates(TranscriptMinimizedSubjectResponseDtoBuilder b),
  ]) = _$TranscriptMinimizedSubjectResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TranscriptMinimizedSubjectResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TranscriptMinimizedSubjectResponseDto> get serializer =>
      _$TranscriptMinimizedSubjectResponseDtoSerializer();
}

class _$TranscriptMinimizedSubjectResponseDtoSerializer
    implements PrimitiveSerializer<TranscriptMinimizedSubjectResponseDto> {
  @override
  final Iterable<Type> types = const [
    TranscriptMinimizedSubjectResponseDto,
    _$TranscriptMinimizedSubjectResponseDto,
  ];

  @override
  final String wireName = r'TranscriptMinimizedSubjectResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TranscriptMinimizedSubjectResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.subject != null) {
      yield r'subject';
      yield serializers.serialize(
        object.subject,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.code != null) {
      yield r'code';
      yield serializers.serialize(
        object.code,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'percentage';
    yield serializers.serialize(
      object.percentage,
      specifiedType: const FullType(num),
    );
    yield r'grade';
    yield serializers.serialize(
      object.grade,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TranscriptMinimizedSubjectResponseDto object, {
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
    required TranscriptMinimizedSubjectResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'subject':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.subject = valueDes;
          break;
        case r'code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.code = valueDes;
          break;
        case r'percentage':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.percentage = valueDes;
          break;
        case r'grade':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.grade = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TranscriptMinimizedSubjectResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TranscriptMinimizedSubjectResponseDtoBuilder();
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
