//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_signed_url_dto.g.dart';

/// CreateSignedUrlDto
///
/// Properties:
/// * [bucket] - Storage bucket name (server-side allowlisted).
/// * [path] - Object path within the bucket to sign.
/// * [expiresIn] - Signed-URL lifetime in seconds (1–3600). Defaults to 3600.
@BuiltValue()
abstract class CreateSignedUrlDto
    implements Built<CreateSignedUrlDto, CreateSignedUrlDtoBuilder> {
  /// Storage bucket name (server-side allowlisted).
  @BuiltValueField(wireName: r'bucket')
  String get bucket;

  /// Object path within the bucket to sign.
  @BuiltValueField(wireName: r'path')
  String get path;

  /// Signed-URL lifetime in seconds (1–3600). Defaults to 3600.
  @BuiltValueField(wireName: r'expiresIn')
  num? get expiresIn;

  CreateSignedUrlDto._();

  factory CreateSignedUrlDto([void updates(CreateSignedUrlDtoBuilder b)]) =
      _$CreateSignedUrlDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateSignedUrlDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateSignedUrlDto> get serializer =>
      _$CreateSignedUrlDtoSerializer();
}

class _$CreateSignedUrlDtoSerializer
    implements PrimitiveSerializer<CreateSignedUrlDto> {
  @override
  final Iterable<Type> types = const [CreateSignedUrlDto, _$CreateSignedUrlDto];

  @override
  final String wireName = r'CreateSignedUrlDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateSignedUrlDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'bucket';
    yield serializers.serialize(
      object.bucket,
      specifiedType: const FullType(String),
    );
    yield r'path';
    yield serializers.serialize(
      object.path,
      specifiedType: const FullType(String),
    );
    if (object.expiresIn != null) {
      yield r'expiresIn';
      yield serializers.serialize(
        object.expiresIn,
        specifiedType: const FullType(num),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateSignedUrlDto object, {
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
    required CreateSignedUrlDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'bucket':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.bucket = valueDes;
          break;
        case r'path':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.path = valueDes;
          break;
        case r'expiresIn':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.expiresIn = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateSignedUrlDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateSignedUrlDtoBuilder();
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
