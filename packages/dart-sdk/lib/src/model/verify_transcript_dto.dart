//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'verify_transcript_dto.g.dart';

/// VerifyTranscriptDto
///
/// Properties:
/// * [issuerId] - Claimed transcript issuer identifier
/// * [keyVersion] - Claimed issuer key version
/// * [algorithm] - Claimed signature algorithm
/// * [documentBase64] - Exact document bytes, base64 (at most 10 MiB decoded). Digest is computed server-side.
/// * [signatureBase64] - Detached Ed25519 signature over the exact bytes, base64
@BuiltValue()
abstract class VerifyTranscriptDto
    implements Built<VerifyTranscriptDto, VerifyTranscriptDtoBuilder> {
  /// Claimed transcript issuer identifier
  @BuiltValueField(wireName: r'issuer_id')
  String get issuerId;

  /// Claimed issuer key version
  @BuiltValueField(wireName: r'key_version')
  num get keyVersion;

  /// Claimed signature algorithm
  @BuiltValueField(wireName: r'algorithm')
  VerifyTranscriptDtoAlgorithmEnum get algorithm;
  // enum algorithmEnum {  ed25519,  };

  /// Exact document bytes, base64 (at most 10 MiB decoded). Digest is computed server-side.
  @BuiltValueField(wireName: r'document_base64')
  String get documentBase64;

  /// Detached Ed25519 signature over the exact bytes, base64
  @BuiltValueField(wireName: r'signature_base64')
  String get signatureBase64;

  VerifyTranscriptDto._();

  factory VerifyTranscriptDto([void updates(VerifyTranscriptDtoBuilder b)]) =
      _$VerifyTranscriptDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(VerifyTranscriptDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<VerifyTranscriptDto> get serializer =>
      _$VerifyTranscriptDtoSerializer();
}

class _$VerifyTranscriptDtoSerializer
    implements PrimitiveSerializer<VerifyTranscriptDto> {
  @override
  final Iterable<Type> types = const [
    VerifyTranscriptDto,
    _$VerifyTranscriptDto,
  ];

  @override
  final String wireName = r'VerifyTranscriptDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    VerifyTranscriptDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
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
      specifiedType: const FullType(VerifyTranscriptDtoAlgorithmEnum),
    );
    yield r'document_base64';
    yield serializers.serialize(
      object.documentBase64,
      specifiedType: const FullType(String),
    );
    yield r'signature_base64';
    yield serializers.serialize(
      object.signatureBase64,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    VerifyTranscriptDto object, {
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
    required VerifyTranscriptDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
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
                    specifiedType: const FullType(
                      VerifyTranscriptDtoAlgorithmEnum,
                    ),
                  )
                  as VerifyTranscriptDtoAlgorithmEnum;
          result.algorithm = valueDes;
          break;
        case r'document_base64':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.documentBase64 = valueDes;
          break;
        case r'signature_base64':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.signatureBase64 = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  VerifyTranscriptDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = VerifyTranscriptDtoBuilder();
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

class VerifyTranscriptDtoAlgorithmEnum extends EnumClass {
  /// Claimed signature algorithm
  @BuiltValueEnumConst(wireName: r'ed25519')
  static const VerifyTranscriptDtoAlgorithmEnum ed25519 =
      _$verifyTranscriptDtoAlgorithmEnum_ed25519;

  static Serializer<VerifyTranscriptDtoAlgorithmEnum> get serializer =>
      _$verifyTranscriptDtoAlgorithmEnumSerializer;

  const VerifyTranscriptDtoAlgorithmEnum._(String name) : super(name);

  static BuiltSet<VerifyTranscriptDtoAlgorithmEnum> get values =>
      _$verifyTranscriptDtoAlgorithmEnumValues;
  static VerifyTranscriptDtoAlgorithmEnum valueOf(String name) =>
      _$verifyTranscriptDtoAlgorithmEnumValueOf(name);
}
