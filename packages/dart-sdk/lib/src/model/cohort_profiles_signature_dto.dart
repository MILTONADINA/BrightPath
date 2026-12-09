//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'cohort_profiles_signature_dto.g.dart';

/// CohortProfilesSignatureDto
///
/// Properties:
/// * [keyId]
/// * [algorithm]
/// * [signature] - Base64 signature over the exact payload bytes
@BuiltValue()
abstract class CohortProfilesSignatureDto
    implements
        Built<CohortProfilesSignatureDto, CohortProfilesSignatureDtoBuilder> {
  @BuiltValueField(wireName: r'key_id')
  String get keyId;

  @BuiltValueField(wireName: r'algorithm')
  String get algorithm;

  /// Base64 signature over the exact payload bytes
  @BuiltValueField(wireName: r'signature')
  String get signature;

  CohortProfilesSignatureDto._();

  factory CohortProfilesSignatureDto([
    void updates(CohortProfilesSignatureDtoBuilder b),
  ]) = _$CohortProfilesSignatureDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CohortProfilesSignatureDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CohortProfilesSignatureDto> get serializer =>
      _$CohortProfilesSignatureDtoSerializer();
}

class _$CohortProfilesSignatureDtoSerializer
    implements PrimitiveSerializer<CohortProfilesSignatureDto> {
  @override
  final Iterable<Type> types = const [
    CohortProfilesSignatureDto,
    _$CohortProfilesSignatureDto,
  ];

  @override
  final String wireName = r'CohortProfilesSignatureDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CohortProfilesSignatureDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'key_id';
    yield serializers.serialize(
      object.keyId,
      specifiedType: const FullType(String),
    );
    yield r'algorithm';
    yield serializers.serialize(
      object.algorithm,
      specifiedType: const FullType(String),
    );
    yield r'signature';
    yield serializers.serialize(
      object.signature,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CohortProfilesSignatureDto object, {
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
    required CohortProfilesSignatureDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'key_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.keyId = valueDes;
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
        case r'signature':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.signature = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CohortProfilesSignatureDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CohortProfilesSignatureDtoBuilder();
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
