//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/transcript_issuance_verification_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'transcript_issuance_record_response_dto.g.dart';

/// TranscriptIssuanceRecordResponseDto
///
/// Properties:
/// * [id]
/// * [requestId]
/// * [issuanceNo]
/// * [issuerId]
/// * [schemaVersion]
/// * [issuedAt]
/// * [artifactDigest]
/// * [supersedes]
/// * [supersededBy]
/// * [verification]
@BuiltValue()
abstract class TranscriptIssuanceRecordResponseDto
    implements
        Built<
          TranscriptIssuanceRecordResponseDto,
          TranscriptIssuanceRecordResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'request_id')
  String get requestId;

  @BuiltValueField(wireName: r'issuance_no')
  num get issuanceNo;

  @BuiltValueField(wireName: r'issuer_id')
  String get issuerId;

  @BuiltValueField(wireName: r'schema_version')
  num get schemaVersion;

  @BuiltValueField(wireName: r'issued_at')
  DateTime get issuedAt;

  @BuiltValueField(wireName: r'artifact_digest')
  String get artifactDigest;

  @BuiltValueField(wireName: r'supersedes')
  String? get supersedes;

  @BuiltValueField(wireName: r'superseded_by')
  String? get supersededBy;

  @BuiltValueField(wireName: r'verification')
  TranscriptIssuanceVerificationResponseDto get verification;

  TranscriptIssuanceRecordResponseDto._();

  factory TranscriptIssuanceRecordResponseDto([
    void updates(TranscriptIssuanceRecordResponseDtoBuilder b),
  ]) = _$TranscriptIssuanceRecordResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TranscriptIssuanceRecordResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TranscriptIssuanceRecordResponseDto> get serializer =>
      _$TranscriptIssuanceRecordResponseDtoSerializer();
}

class _$TranscriptIssuanceRecordResponseDtoSerializer
    implements PrimitiveSerializer<TranscriptIssuanceRecordResponseDto> {
  @override
  final Iterable<Type> types = const [
    TranscriptIssuanceRecordResponseDto,
    _$TranscriptIssuanceRecordResponseDto,
  ];

  @override
  final String wireName = r'TranscriptIssuanceRecordResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TranscriptIssuanceRecordResponseDto object, {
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
      specifiedType: const FullType(num),
    );
    yield r'issuer_id';
    yield serializers.serialize(
      object.issuerId,
      specifiedType: const FullType(String),
    );
    yield r'schema_version';
    yield serializers.serialize(
      object.schemaVersion,
      specifiedType: const FullType(num),
    );
    yield r'issued_at';
    yield serializers.serialize(
      object.issuedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'artifact_digest';
    yield serializers.serialize(
      object.artifactDigest,
      specifiedType: const FullType(String),
    );
    yield r'supersedes';
    yield object.supersedes == null
        ? null
        : serializers.serialize(
            object.supersedes,
            specifiedType: const FullType.nullable(String),
          );
    yield r'superseded_by';
    yield object.supersededBy == null
        ? null
        : serializers.serialize(
            object.supersededBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'verification';
    yield serializers.serialize(
      object.verification,
      specifiedType: const FullType(TranscriptIssuanceVerificationResponseDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TranscriptIssuanceRecordResponseDto object, {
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
    required TranscriptIssuanceRecordResponseDtoBuilder result,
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
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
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
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.schemaVersion = valueDes;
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
        case r'artifact_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.artifactDigest = valueDes;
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
        case r'superseded_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.supersededBy = valueDes;
          break;
        case r'verification':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TranscriptIssuanceVerificationResponseDto,
                    ),
                  )
                  as TranscriptIssuanceVerificationResponseDto;
          result.verification.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TranscriptIssuanceRecordResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TranscriptIssuanceRecordResponseDtoBuilder();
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
