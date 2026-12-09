//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'upload_body_dto.g.dart';

/// UploadBodyDto
///
/// Properties:
/// * [bucket]
/// * [path]
@BuiltValue()
abstract class UploadBodyDto
    implements Built<UploadBodyDto, UploadBodyDtoBuilder> {
  @BuiltValueField(wireName: r'bucket')
  String get bucket;

  @BuiltValueField(wireName: r'path')
  String get path;

  UploadBodyDto._();

  factory UploadBodyDto([void updates(UploadBodyDtoBuilder b)]) =
      _$UploadBodyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UploadBodyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UploadBodyDto> get serializer =>
      _$UploadBodyDtoSerializer();
}

class _$UploadBodyDtoSerializer implements PrimitiveSerializer<UploadBodyDto> {
  @override
  final Iterable<Type> types = const [UploadBodyDto, _$UploadBodyDto];

  @override
  final String wireName = r'UploadBodyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UploadBodyDto object, {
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
  }

  @override
  Object serialize(
    Serializers serializers,
    UploadBodyDto object, {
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
    required UploadBodyDtoBuilder result,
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UploadBodyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UploadBodyDtoBuilder();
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
