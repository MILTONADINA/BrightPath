//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'transcript_retrieval_email_notice_response_dto.g.dart';

/// TranscriptRetrievalEmailNoticeResponseDto
///
/// Properties:
/// * [subject]
/// * [body]
@BuiltValue()
abstract class TranscriptRetrievalEmailNoticeResponseDto
    implements
        Built<
          TranscriptRetrievalEmailNoticeResponseDto,
          TranscriptRetrievalEmailNoticeResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'subject')
  String get subject;

  @BuiltValueField(wireName: r'body')
  String get body;

  TranscriptRetrievalEmailNoticeResponseDto._();

  factory TranscriptRetrievalEmailNoticeResponseDto([
    void updates(TranscriptRetrievalEmailNoticeResponseDtoBuilder b),
  ]) = _$TranscriptRetrievalEmailNoticeResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TranscriptRetrievalEmailNoticeResponseDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TranscriptRetrievalEmailNoticeResponseDto> get serializer =>
      _$TranscriptRetrievalEmailNoticeResponseDtoSerializer();
}

class _$TranscriptRetrievalEmailNoticeResponseDtoSerializer
    implements PrimitiveSerializer<TranscriptRetrievalEmailNoticeResponseDto> {
  @override
  final Iterable<Type> types = const [
    TranscriptRetrievalEmailNoticeResponseDto,
    _$TranscriptRetrievalEmailNoticeResponseDto,
  ];

  @override
  final String wireName = r'TranscriptRetrievalEmailNoticeResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TranscriptRetrievalEmailNoticeResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'subject';
    yield serializers.serialize(
      object.subject,
      specifiedType: const FullType(String),
    );
    yield r'body';
    yield serializers.serialize(
      object.body,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TranscriptRetrievalEmailNoticeResponseDto object, {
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
    required TranscriptRetrievalEmailNoticeResponseDtoBuilder result,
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
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.subject = valueDes;
          break;
        case r'body':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.body = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TranscriptRetrievalEmailNoticeResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TranscriptRetrievalEmailNoticeResponseDtoBuilder();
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
