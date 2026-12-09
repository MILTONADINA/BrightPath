//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/transcript_issuance_transition_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'transcript_issuance_response_dto.g.dart';

/// TranscriptIssuanceResponseDto
///
/// Properties:
/// * [id] - Issuance id: the record, capability and download routes take it
/// * [requestId]
/// * [issuanceNo]
/// * [issuerId]
/// * [schemaVersion]
/// * [sourceProjectionId]
/// * [sourceContentAddress]
/// * [artifactDigest]
/// * [algorithm]
/// * [keyVersion]
/// * [signature] - Detached signature over the exact bytes, base64
/// * [transitions]
/// * [supersedes]
/// * [issuedAt]
/// * [retrievalExpiresAt]
@BuiltValue()
abstract class TranscriptIssuanceResponseDto
    implements
        Built<
          TranscriptIssuanceResponseDto,
          TranscriptIssuanceResponseDtoBuilder
        > {
  /// Issuance id: the record, capability and download routes take it
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'request_id')
  String get requestId;

  @BuiltValueField(wireName: r'issuance_no')
  int get issuanceNo;

  @BuiltValueField(wireName: r'issuer_id')
  String get issuerId;

  @BuiltValueField(wireName: r'schema_version')
  int get schemaVersion;

  @BuiltValueField(wireName: r'source_projection_id')
  String get sourceProjectionId;

  @BuiltValueField(wireName: r'source_content_address')
  String get sourceContentAddress;

  @BuiltValueField(wireName: r'artifact_digest')
  String get artifactDigest;

  @BuiltValueField(wireName: r'algorithm')
  String get algorithm;

  @BuiltValueField(wireName: r'key_version')
  int get keyVersion;

  /// Detached signature over the exact bytes, base64
  @BuiltValueField(wireName: r'signature')
  String get signature;

  @BuiltValueField(wireName: r'transitions')
  BuiltList<TranscriptIssuanceTransitionDto> get transitions;

  @BuiltValueField(wireName: r'supersedes')
  String? get supersedes;

  @BuiltValueField(wireName: r'issued_at')
  DateTime get issuedAt;

  @BuiltValueField(wireName: r'retrieval_expires_at')
  DateTime get retrievalExpiresAt;

  TranscriptIssuanceResponseDto._();

  factory TranscriptIssuanceResponseDto([
    void updates(TranscriptIssuanceResponseDtoBuilder b),
  ]) = _$TranscriptIssuanceResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TranscriptIssuanceResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TranscriptIssuanceResponseDto> get serializer =>
      _$TranscriptIssuanceResponseDtoSerializer();
}

class _$TranscriptIssuanceResponseDtoSerializer
    implements PrimitiveSerializer<TranscriptIssuanceResponseDto> {
  @override
  final Iterable<Type> types = const [
    TranscriptIssuanceResponseDto,
    _$TranscriptIssuanceResponseDto,
  ];

  @override
  final String wireName = r'TranscriptIssuanceResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TranscriptIssuanceResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'request_id';
    yield serializers.serialize(
      object.requestId,
      specifiedType: const FullType(String),
    );
    yield r'issuance_no';
    yield serializers.serialize(
      object.issuanceNo,
      specifiedType: const FullType(int),
    );
    yield r'issuer_id';
    yield serializers.serialize(
      object.issuerId,
      specifiedType: const FullType(String),
    );
    yield r'schema_version';
    yield serializers.serialize(
      object.schemaVersion,
      specifiedType: const FullType(int),
    );
    yield r'source_projection_id';
    yield serializers.serialize(
      object.sourceProjectionId,
      specifiedType: const FullType(String),
    );
    yield r'source_content_address';
    yield serializers.serialize(
      object.sourceContentAddress,
      specifiedType: const FullType(String),
    );
    yield r'artifact_digest';
    yield serializers.serialize(
      object.artifactDigest,
      specifiedType: const FullType(String),
    );
    yield r'algorithm';
    yield serializers.serialize(
      object.algorithm,
      specifiedType: const FullType(String),
    );
    yield r'key_version';
    yield serializers.serialize(
      object.keyVersion,
      specifiedType: const FullType(int),
    );
    yield r'signature';
    yield serializers.serialize(
      object.signature,
      specifiedType: const FullType(String),
    );
    yield r'transitions';
    yield serializers.serialize(
      object.transitions,
      specifiedType: const FullType(BuiltList, [
        FullType(TranscriptIssuanceTransitionDto),
      ]),
    );
    yield r'supersedes';
    yield object.supersedes == null
        ? null
        : serializers.serialize(
            object.supersedes,
            specifiedType: const FullType.nullable(String),
          );
    yield r'issued_at';
    yield serializers.serialize(
      object.issuedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'retrieval_expires_at';
    yield serializers.serialize(
      object.retrievalExpiresAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TranscriptIssuanceResponseDto object, {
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
    required TranscriptIssuanceResponseDtoBuilder result,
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
        case r'request_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.requestId = valueDes;
          break;
        case r'issuance_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.issuanceNo = valueDes;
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
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.schemaVersion = valueDes;
          break;
        case r'source_projection_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sourceProjectionId = valueDes;
          break;
        case r'source_content_address':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sourceContentAddress = valueDes;
          break;
        case r'artifact_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.artifactDigest = valueDes;
          break;
        case r'algorithm':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.algorithm = valueDes;
          break;
        case r'key_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.keyVersion = valueDes;
          break;
        case r'signature':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.signature = valueDes;
          break;
        case r'transitions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(TranscriptIssuanceTransitionDto),
                    ]),
                  )
                  as BuiltList<TranscriptIssuanceTransitionDto>;
          result.transitions.replace(valueDes);
          break;
        case r'supersedes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.supersedes = valueDes;
          break;
        case r'issued_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.issuedAt = valueDes;
          break;
        case r'retrieval_expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.retrievalExpiresAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TranscriptIssuanceResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TranscriptIssuanceResponseDtoBuilder();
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
