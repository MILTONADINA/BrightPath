//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/transcript_recognition_withheld_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'transcript_recognition_fields_response_dto.g.dart';

/// TranscriptRecognitionFieldsResponseDto
///
/// Properties:
/// * [published]
/// * [withheld]
/// * [issuerId]
/// * [schemaVersion]
@BuiltValue()
abstract class TranscriptRecognitionFieldsResponseDto
    implements
        Built<
          TranscriptRecognitionFieldsResponseDto,
          TranscriptRecognitionFieldsResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'published')
  BuiltList<String> get published;

  @BuiltValueField(wireName: r'withheld')
  BuiltList<TranscriptRecognitionWithheldResponseDto> get withheld;

  @BuiltValueField(wireName: r'issuer_id')
  String get issuerId;

  @BuiltValueField(wireName: r'schema_version')
  num? get schemaVersion;

  TranscriptRecognitionFieldsResponseDto._();

  factory TranscriptRecognitionFieldsResponseDto([
    void updates(TranscriptRecognitionFieldsResponseDtoBuilder b),
  ]) = _$TranscriptRecognitionFieldsResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TranscriptRecognitionFieldsResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TranscriptRecognitionFieldsResponseDto> get serializer =>
      _$TranscriptRecognitionFieldsResponseDtoSerializer();
}

class _$TranscriptRecognitionFieldsResponseDtoSerializer
    implements PrimitiveSerializer<TranscriptRecognitionFieldsResponseDto> {
  @override
  final Iterable<Type> types = const [
    TranscriptRecognitionFieldsResponseDto,
    _$TranscriptRecognitionFieldsResponseDto,
  ];

  @override
  final String wireName = r'TranscriptRecognitionFieldsResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TranscriptRecognitionFieldsResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'published';
    yield serializers.serialize(
      object.published,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'withheld';
    yield serializers.serialize(
      object.withheld,
      specifiedType: const FullType(BuiltList, [
        FullType(TranscriptRecognitionWithheldResponseDto),
      ]),
    );
    yield r'issuer_id';
    yield serializers.serialize(
      object.issuerId,
      specifiedType: const FullType(String),
    );
    yield r'schema_version';
    yield object.schemaVersion == null
        ? null
        : serializers.serialize(
            object.schemaVersion,
            specifiedType: const FullType.nullable(num),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    TranscriptRecognitionFieldsResponseDto object, {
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
    required TranscriptRecognitionFieldsResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'published':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.published.replace(valueDes);
          break;
        case r'withheld':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(TranscriptRecognitionWithheldResponseDto),
                    ]),
                  )
                  as BuiltList<TranscriptRecognitionWithheldResponseDto>;
          result.withheld.replace(valueDes);
          break;
        case r'issuer_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.issuerId = valueDes;
          break;
        case r'schema_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.schemaVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TranscriptRecognitionFieldsResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TranscriptRecognitionFieldsResponseDtoBuilder();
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
