//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'transcript_verify_response_dto.g.dart';

/// TranscriptVerifyResponseDto
///
/// Properties:
/// * [verified]
/// * [issuerId]
/// * [keyVersion]
/// * [algorithm]
/// * [keyState]
/// * [digest] - Digest of the exact document bytes
@BuiltValue()
abstract class TranscriptVerifyResponseDto
    implements
        Built<TranscriptVerifyResponseDto, TranscriptVerifyResponseDtoBuilder> {
  @BuiltValueField(wireName: r'verified')
  bool get verified;

  @BuiltValueField(wireName: r'issuer_id')
  String get issuerId;

  @BuiltValueField(wireName: r'key_version')
  num get keyVersion;

  @BuiltValueField(wireName: r'algorithm')
  String get algorithm;

  @BuiltValueField(wireName: r'key_state')
  TranscriptVerifyResponseDtoKeyStateEnum get keyState;
  // enum keyStateEnum {  active,  superseded,  };

  /// Digest of the exact document bytes
  @BuiltValueField(wireName: r'digest')
  String get digest;

  TranscriptVerifyResponseDto._();

  factory TranscriptVerifyResponseDto([
    void updates(TranscriptVerifyResponseDtoBuilder b),
  ]) = _$TranscriptVerifyResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TranscriptVerifyResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TranscriptVerifyResponseDto> get serializer =>
      _$TranscriptVerifyResponseDtoSerializer();
}

class _$TranscriptVerifyResponseDtoSerializer
    implements PrimitiveSerializer<TranscriptVerifyResponseDto> {
  @override
  final Iterable<Type> types = const [
    TranscriptVerifyResponseDto,
    _$TranscriptVerifyResponseDto,
  ];

  @override
  final String wireName = r'TranscriptVerifyResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TranscriptVerifyResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'verified';
    yield serializers.serialize(
      object.verified,
      specifiedType: const FullType(bool),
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
    yield r'key_state';
    yield serializers.serialize(
      object.keyState,
      specifiedType: const FullType(TranscriptVerifyResponseDtoKeyStateEnum),
    );
    yield r'digest';
    yield serializers.serialize(
      object.digest,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TranscriptVerifyResponseDto object, {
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
    required TranscriptVerifyResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'verified':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.verified = valueDes;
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
        case r'key_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TranscriptVerifyResponseDtoKeyStateEnum,
                    ),
                  )
                  as TranscriptVerifyResponseDtoKeyStateEnum;
          result.keyState = valueDes;
          break;
        case r'digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.digest = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TranscriptVerifyResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TranscriptVerifyResponseDtoBuilder();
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

class TranscriptVerifyResponseDtoKeyStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'active')
  static const TranscriptVerifyResponseDtoKeyStateEnum active =
      _$transcriptVerifyResponseDtoKeyStateEnum_active;
  @BuiltValueEnumConst(wireName: r'superseded')
  static const TranscriptVerifyResponseDtoKeyStateEnum superseded =
      _$transcriptVerifyResponseDtoKeyStateEnum_superseded;

  static Serializer<TranscriptVerifyResponseDtoKeyStateEnum> get serializer =>
      _$transcriptVerifyResponseDtoKeyStateEnumSerializer;

  const TranscriptVerifyResponseDtoKeyStateEnum._(String name) : super(name);

  static BuiltSet<TranscriptVerifyResponseDtoKeyStateEnum> get values =>
      _$transcriptVerifyResponseDtoKeyStateEnumValues;
  static TranscriptVerifyResponseDtoKeyStateEnum valueOf(String name) =>
      _$transcriptVerifyResponseDtoKeyStateEnumValueOf(name);
}
