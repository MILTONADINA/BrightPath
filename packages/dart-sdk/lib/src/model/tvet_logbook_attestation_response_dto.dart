//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/tvet_logbook_attestation_response_dto_signer_authority_snapshot.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_logbook_attestation_response_dto.g.dart';

/// TvetLogbookAttestationResponseDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [organizationId]
/// * [intentId]
/// * [kind]
/// * [entryVersion]
/// * [logbookId]
/// * [contentDigest]
/// * [signerId]
/// * [signerAuthoritySnapshot]
/// * [signature]
/// * [serverReceivedAt]
@BuiltValue()
abstract class TvetLogbookAttestationResponseDto
    implements
        Built<
          TvetLogbookAttestationResponseDto,
          TvetLogbookAttestationResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'kind')
  String get kind;

  @BuiltValueField(wireName: r'entry_version')
  num get entryVersion;

  @BuiltValueField(wireName: r'logbook_id')
  String get logbookId;

  @BuiltValueField(wireName: r'content_digest')
  String get contentDigest;

  @BuiltValueField(wireName: r'signer_id')
  String get signerId;

  @BuiltValueField(wireName: r'signer_authority_snapshot')
  TvetLogbookAttestationResponseDtoSignerAuthoritySnapshot?
  get signerAuthoritySnapshot;

  @BuiltValueField(wireName: r'signature')
  String get signature;

  @BuiltValueField(wireName: r'server_received_at')
  DateTime get serverReceivedAt;

  TvetLogbookAttestationResponseDto._();

  factory TvetLogbookAttestationResponseDto([
    void updates(TvetLogbookAttestationResponseDtoBuilder b),
  ]) = _$TvetLogbookAttestationResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TvetLogbookAttestationResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetLogbookAttestationResponseDto> get serializer =>
      _$TvetLogbookAttestationResponseDtoSerializer();
}

class _$TvetLogbookAttestationResponseDtoSerializer
    implements PrimitiveSerializer<TvetLogbookAttestationResponseDto> {
  @override
  final Iterable<Type> types = const [
    TvetLogbookAttestationResponseDto,
    _$TvetLogbookAttestationResponseDto,
  ];

  @override
  final String wireName = r'TvetLogbookAttestationResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetLogbookAttestationResponseDto object, {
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
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(String),
    );
    yield r'entry_version';
    yield serializers.serialize(
      object.entryVersion,
      specifiedType: const FullType(num),
    );
    yield r'logbook_id';
    yield serializers.serialize(
      object.logbookId,
      specifiedType: const FullType(String),
    );
    yield r'content_digest';
    yield serializers.serialize(
      object.contentDigest,
      specifiedType: const FullType(String),
    );
    yield r'signer_id';
    yield serializers.serialize(
      object.signerId,
      specifiedType: const FullType(String),
    );
    yield r'signer_authority_snapshot';
    yield object.signerAuthoritySnapshot == null
        ? null
        : serializers.serialize(
            object.signerAuthoritySnapshot,
            specifiedType: const FullType.nullable(
              TvetLogbookAttestationResponseDtoSignerAuthoritySnapshot,
            ),
          );
    yield r'signature';
    yield serializers.serialize(
      object.signature,
      specifiedType: const FullType(String),
    );
    yield r'server_received_at';
    yield serializers.serialize(
      object.serverReceivedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TvetLogbookAttestationResponseDto object, {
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
    required TvetLogbookAttestationResponseDtoBuilder result,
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
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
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
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.kind = valueDes;
          break;
        case r'entry_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.entryVersion = valueDes;
          break;
        case r'logbook_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.logbookId = valueDes;
          break;
        case r'content_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.contentDigest = valueDes;
          break;
        case r'signer_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.signerId = valueDes;
          break;
        case r'signer_authority_snapshot':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      TvetLogbookAttestationResponseDtoSignerAuthoritySnapshot,
                    ),
                  )
                  as TvetLogbookAttestationResponseDtoSignerAuthoritySnapshot?;
          if (valueDes == null) continue;
          result.signerAuthoritySnapshot.replace(valueDes);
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
        case r'server_received_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.serverReceivedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TvetLogbookAttestationResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TvetLogbookAttestationResponseDtoBuilder();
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
