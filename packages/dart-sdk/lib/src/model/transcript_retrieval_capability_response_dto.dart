//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/transcript_retrieval_email_notice_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'transcript_retrieval_capability_response_dto.g.dart';

/// TranscriptRetrievalCapabilityResponseDto
///
/// Properties:
/// * [replayed]
/// * [capability] - The capability token; null on a replayed mint
/// * [expiresAt]
/// * [emailNotice] - Present only on a fresh mint
@BuiltValue()
abstract class TranscriptRetrievalCapabilityResponseDto
    implements
        Built<
          TranscriptRetrievalCapabilityResponseDto,
          TranscriptRetrievalCapabilityResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  /// The capability token; null on a replayed mint
  @BuiltValueField(wireName: r'capability')
  String? get capability;

  @BuiltValueField(wireName: r'expires_at')
  DateTime get expiresAt;

  /// Present only on a fresh mint
  @BuiltValueField(wireName: r'email_notice')
  TranscriptRetrievalEmailNoticeResponseDto? get emailNotice;

  TranscriptRetrievalCapabilityResponseDto._();

  factory TranscriptRetrievalCapabilityResponseDto([
    void updates(TranscriptRetrievalCapabilityResponseDtoBuilder b),
  ]) = _$TranscriptRetrievalCapabilityResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TranscriptRetrievalCapabilityResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TranscriptRetrievalCapabilityResponseDto> get serializer =>
      _$TranscriptRetrievalCapabilityResponseDtoSerializer();
}

class _$TranscriptRetrievalCapabilityResponseDtoSerializer
    implements PrimitiveSerializer<TranscriptRetrievalCapabilityResponseDto> {
  @override
  final Iterable<Type> types = const [
    TranscriptRetrievalCapabilityResponseDto,
    _$TranscriptRetrievalCapabilityResponseDto,
  ];

  @override
  final String wireName = r'TranscriptRetrievalCapabilityResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TranscriptRetrievalCapabilityResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
    );
    yield r'capability';
    yield object.capability == null
        ? null
        : serializers.serialize(
            object.capability,
            specifiedType: const FullType.nullable(String),
          );
    yield r'expires_at';
    yield serializers.serialize(
      object.expiresAt,
      specifiedType: const FullType(DateTime),
    );
    if (object.emailNotice != null) {
      yield r'email_notice';
      yield serializers.serialize(
        object.emailNotice,
        specifiedType: const FullType(
          TranscriptRetrievalEmailNoticeResponseDto,
        ),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    TranscriptRetrievalCapabilityResponseDto object, {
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
    required TranscriptRetrievalCapabilityResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'replayed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.replayed = valueDes;
          break;
        case r'capability':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.capability = valueDes;
          break;
        case r'expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.expiresAt = valueDes;
          break;
        case r'email_notice':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TranscriptRetrievalEmailNoticeResponseDto,
                    ),
                  )
                  as TranscriptRetrievalEmailNoticeResponseDto;
          result.emailNotice.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TranscriptRetrievalCapabilityResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TranscriptRetrievalCapabilityResponseDtoBuilder();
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
