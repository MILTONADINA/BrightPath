//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'transcript_issuance_verification_response_dto.g.dart';

/// TranscriptIssuanceVerificationResponseDto
///
/// Properties:
/// * [algorithm]
/// * [keyVersion]
/// * [keyFound]
/// * [keyState]
/// * [digestMatches]
/// * [signatureValid]
@BuiltValue()
abstract class TranscriptIssuanceVerificationResponseDto
    implements
        Built<
          TranscriptIssuanceVerificationResponseDto,
          TranscriptIssuanceVerificationResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'algorithm')
  String get algorithm;

  @BuiltValueField(wireName: r'key_version')
  num get keyVersion;

  @BuiltValueField(wireName: r'key_found')
  bool get keyFound;

  @BuiltValueField(wireName: r'key_state')
  TranscriptIssuanceVerificationResponseDtoKeyStateEnum? get keyState;
  // enum keyStateEnum {  active,  superseded,  revoked,  };

  @BuiltValueField(wireName: r'digest_matches')
  bool get digestMatches;

  @BuiltValueField(wireName: r'signature_valid')
  bool get signatureValid;

  TranscriptIssuanceVerificationResponseDto._();

  factory TranscriptIssuanceVerificationResponseDto([
    void updates(TranscriptIssuanceVerificationResponseDtoBuilder b),
  ]) = _$TranscriptIssuanceVerificationResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TranscriptIssuanceVerificationResponseDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TranscriptIssuanceVerificationResponseDto> get serializer =>
      _$TranscriptIssuanceVerificationResponseDtoSerializer();
}

class _$TranscriptIssuanceVerificationResponseDtoSerializer
    implements PrimitiveSerializer<TranscriptIssuanceVerificationResponseDto> {
  @override
  final Iterable<Type> types = const [
    TranscriptIssuanceVerificationResponseDto,
    _$TranscriptIssuanceVerificationResponseDto,
  ];

  @override
  final String wireName = r'TranscriptIssuanceVerificationResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TranscriptIssuanceVerificationResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'algorithm';
    yield serializers.serialize(
      object.algorithm,
      specifiedType: const FullType(String),
    );
    yield r'key_version';
    yield serializers.serialize(
      object.keyVersion,
      specifiedType: const FullType(num),
    );
    yield r'key_found';
    yield serializers.serialize(
      object.keyFound,
      specifiedType: const FullType(bool),
    );
    yield r'key_state';
    yield object.keyState == null
        ? null
        : serializers.serialize(
            object.keyState,
            specifiedType: const FullType.nullable(
              TranscriptIssuanceVerificationResponseDtoKeyStateEnum,
            ),
          );
    yield r'digest_matches';
    yield serializers.serialize(
      object.digestMatches,
      specifiedType: const FullType(bool),
    );
    yield r'signature_valid';
    yield serializers.serialize(
      object.signatureValid,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TranscriptIssuanceVerificationResponseDto object, {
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
    required TranscriptIssuanceVerificationResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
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
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.keyVersion = valueDes;
          break;
        case r'key_found':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.keyFound = valueDes;
          break;
        case r'key_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      TranscriptIssuanceVerificationResponseDtoKeyStateEnum,
                    ),
                  )
                  as TranscriptIssuanceVerificationResponseDtoKeyStateEnum?;
          if (valueDes == null) continue;
          result.keyState = valueDes;
          break;
        case r'digest_matches':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.digestMatches = valueDes;
          break;
        case r'signature_valid':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.signatureValid = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TranscriptIssuanceVerificationResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TranscriptIssuanceVerificationResponseDtoBuilder();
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

class TranscriptIssuanceVerificationResponseDtoKeyStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'active')
  static const TranscriptIssuanceVerificationResponseDtoKeyStateEnum active =
      _$transcriptIssuanceVerificationResponseDtoKeyStateEnum_active;
  @BuiltValueEnumConst(wireName: r'superseded')
  static const TranscriptIssuanceVerificationResponseDtoKeyStateEnum
  superseded =
      _$transcriptIssuanceVerificationResponseDtoKeyStateEnum_superseded;
  @BuiltValueEnumConst(wireName: r'revoked')
  static const TranscriptIssuanceVerificationResponseDtoKeyStateEnum revoked =
      _$transcriptIssuanceVerificationResponseDtoKeyStateEnum_revoked;

  static Serializer<TranscriptIssuanceVerificationResponseDtoKeyStateEnum>
  get serializer =>
      _$transcriptIssuanceVerificationResponseDtoKeyStateEnumSerializer;

  const TranscriptIssuanceVerificationResponseDtoKeyStateEnum._(String name)
    : super(name);

  static BuiltSet<TranscriptIssuanceVerificationResponseDtoKeyStateEnum>
  get values => _$transcriptIssuanceVerificationResponseDtoKeyStateEnumValues;
  static TranscriptIssuanceVerificationResponseDtoKeyStateEnum valueOf(
    String name,
  ) => _$transcriptIssuanceVerificationResponseDtoKeyStateEnumValueOf(name);
}
