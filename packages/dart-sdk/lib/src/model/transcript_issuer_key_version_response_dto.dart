//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'transcript_issuer_key_version_response_dto.g.dart';

/// TranscriptIssuerKeyVersionResponseDto
///
/// Properties:
/// * [issuerId]
/// * [keyVersion]
/// * [algorithm]
/// * [publicKeyPem]
/// * [state]
@BuiltValue()
abstract class TranscriptIssuerKeyVersionResponseDto
    implements
        Built<
          TranscriptIssuerKeyVersionResponseDto,
          TranscriptIssuerKeyVersionResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'issuer_id')
  String get issuerId;

  @BuiltValueField(wireName: r'key_version')
  num get keyVersion;

  @BuiltValueField(wireName: r'algorithm')
  String get algorithm;

  @BuiltValueField(wireName: r'public_key_pem')
  String get publicKeyPem;

  @BuiltValueField(wireName: r'state')
  TranscriptIssuerKeyVersionResponseDtoStateEnum get state;
  // enum stateEnum {  active,  superseded,  revoked,  };

  TranscriptIssuerKeyVersionResponseDto._();

  factory TranscriptIssuerKeyVersionResponseDto([
    void updates(TranscriptIssuerKeyVersionResponseDtoBuilder b),
  ]) = _$TranscriptIssuerKeyVersionResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TranscriptIssuerKeyVersionResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TranscriptIssuerKeyVersionResponseDto> get serializer =>
      _$TranscriptIssuerKeyVersionResponseDtoSerializer();
}

class _$TranscriptIssuerKeyVersionResponseDtoSerializer
    implements PrimitiveSerializer<TranscriptIssuerKeyVersionResponseDto> {
  @override
  final Iterable<Type> types = const [
    TranscriptIssuerKeyVersionResponseDto,
    _$TranscriptIssuerKeyVersionResponseDto,
  ];

  @override
  final String wireName = r'TranscriptIssuerKeyVersionResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TranscriptIssuerKeyVersionResponseDto object, {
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
      specifiedType: const FullType(String),
    );
    yield r'public_key_pem';
    yield serializers.serialize(
      object.publicKeyPem,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        TranscriptIssuerKeyVersionResponseDtoStateEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TranscriptIssuerKeyVersionResponseDto object, {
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
    required TranscriptIssuerKeyVersionResponseDtoBuilder result,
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
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TranscriptIssuerKeyVersionResponseDtoStateEnum,
                    ),
                  )
                  as TranscriptIssuerKeyVersionResponseDtoStateEnum;
          result.state = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TranscriptIssuerKeyVersionResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TranscriptIssuerKeyVersionResponseDtoBuilder();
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

class TranscriptIssuerKeyVersionResponseDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'active')
  static const TranscriptIssuerKeyVersionResponseDtoStateEnum active =
      _$transcriptIssuerKeyVersionResponseDtoStateEnum_active;
  @BuiltValueEnumConst(wireName: r'superseded')
  static const TranscriptIssuerKeyVersionResponseDtoStateEnum superseded =
      _$transcriptIssuerKeyVersionResponseDtoStateEnum_superseded;
  @BuiltValueEnumConst(wireName: r'revoked')
  static const TranscriptIssuerKeyVersionResponseDtoStateEnum revoked =
      _$transcriptIssuerKeyVersionResponseDtoStateEnum_revoked;

  static Serializer<TranscriptIssuerKeyVersionResponseDtoStateEnum>
  get serializer => _$transcriptIssuerKeyVersionResponseDtoStateEnumSerializer;

  const TranscriptIssuerKeyVersionResponseDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<TranscriptIssuerKeyVersionResponseDtoStateEnum> get values =>
      _$transcriptIssuerKeyVersionResponseDtoStateEnumValues;
  static TranscriptIssuerKeyVersionResponseDtoStateEnum valueOf(String name) =>
      _$transcriptIssuerKeyVersionResponseDtoStateEnumValueOf(name);
}
