//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'transcript_issuer_key_row_response_dto.g.dart';

/// TranscriptIssuerKeyRowResponseDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [issuerId]
/// * [keyVersion]
/// * [algorithm]
/// * [publicKeyPem]
/// * [custodyRef]
/// * [intentId]
/// * [registeredBy]
/// * [createdAt]
@BuiltValue()
abstract class TranscriptIssuerKeyRowResponseDto
    implements
        Built<
          TranscriptIssuerKeyRowResponseDto,
          TranscriptIssuerKeyRowResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'issuer_id')
  String get issuerId;

  @BuiltValueField(wireName: r'key_version')
  num get keyVersion;

  @BuiltValueField(wireName: r'algorithm')
  String get algorithm;

  @BuiltValueField(wireName: r'public_key_pem')
  String get publicKeyPem;

  @BuiltValueField(wireName: r'custody_ref')
  String get custodyRef;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'registered_by')
  String get registeredBy;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  TranscriptIssuerKeyRowResponseDto._();

  factory TranscriptIssuerKeyRowResponseDto([
    void updates(TranscriptIssuerKeyRowResponseDtoBuilder b),
  ]) = _$TranscriptIssuerKeyRowResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TranscriptIssuerKeyRowResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TranscriptIssuerKeyRowResponseDto> get serializer =>
      _$TranscriptIssuerKeyRowResponseDtoSerializer();
}

class _$TranscriptIssuerKeyRowResponseDtoSerializer
    implements PrimitiveSerializer<TranscriptIssuerKeyRowResponseDto> {
  @override
  final Iterable<Type> types = const [
    TranscriptIssuerKeyRowResponseDto,
    _$TranscriptIssuerKeyRowResponseDto,
  ];

  @override
  final String wireName = r'TranscriptIssuerKeyRowResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TranscriptIssuerKeyRowResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'issuer_id';
    yield serializers.serialize(
      object.issuerId,
      specifiedType: const FullType(String),
    );
    yield r'key_version';
    yield serializers.serialize(
      object.keyVersion,
      specifiedType: const FullType(num),
    );
    yield r'algorithm';
    yield serializers.serialize(
      object.algorithm,
      specifiedType: const FullType(String),
    );
    yield r'public_key_pem';
    yield serializers.serialize(
      object.publicKeyPem,
      specifiedType: const FullType(String),
    );
    yield r'custody_ref';
    yield serializers.serialize(
      object.custodyRef,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'registered_by';
    yield serializers.serialize(
      object.registeredBy,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TranscriptIssuerKeyRowResponseDto object, {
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
    required TranscriptIssuerKeyRowResponseDtoBuilder result,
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
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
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
        case r'key_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.keyVersion = valueDes;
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
        case r'public_key_pem':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.publicKeyPem = valueDes;
          break;
        case r'custody_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.custodyRef = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'registered_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.registeredBy = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TranscriptIssuerKeyRowResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TranscriptIssuerKeyRowResponseDtoBuilder();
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
