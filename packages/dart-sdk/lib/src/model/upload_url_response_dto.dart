//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'upload_url_response_dto.g.dart';

/// UploadUrlResponseDto
///
/// Properties:
/// * [intentId] - Feature 26 FR-012: id of the server-issued reservation. Send only this to POST /files/confirm; never persist the uploadUrl.
/// * [uploadUrl] - Presigned URL the client should PUT the file to
/// * [path] - Deprecated (FR-012): server-selected storage path, kept only for clients not yet migrated to intentId. Clients must not persist it.
/// * [expiresIn] - Seconds until the presigned URL expires
@BuiltValue()
abstract class UploadUrlResponseDto
    implements Built<UploadUrlResponseDto, UploadUrlResponseDtoBuilder> {
  /// Feature 26 FR-012: id of the server-issued reservation. Send only this to POST /files/confirm; never persist the uploadUrl.
  @BuiltValueField(wireName: r'intentId')
  String get intentId;

  /// Presigned URL the client should PUT the file to
  @BuiltValueField(wireName: r'uploadUrl')
  String get uploadUrl;

  /// Deprecated (FR-012): server-selected storage path, kept only for clients not yet migrated to intentId. Clients must not persist it.
  @Deprecated('path has been deprecated')
  @BuiltValueField(wireName: r'path')
  String get path;

  /// Seconds until the presigned URL expires
  @BuiltValueField(wireName: r'expiresIn')
  num get expiresIn;

  UploadUrlResponseDto._();

  factory UploadUrlResponseDto([void updates(UploadUrlResponseDtoBuilder b)]) =
      _$UploadUrlResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UploadUrlResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UploadUrlResponseDto> get serializer =>
      _$UploadUrlResponseDtoSerializer();
}

class _$UploadUrlResponseDtoSerializer
    implements PrimitiveSerializer<UploadUrlResponseDto> {
  @override
  final Iterable<Type> types = const [
    UploadUrlResponseDto,
    _$UploadUrlResponseDto,
  ];

  @override
  final String wireName = r'UploadUrlResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UploadUrlResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intentId';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'uploadUrl';
    yield serializers.serialize(
      object.uploadUrl,
      specifiedType: const FullType(String),
    );
    yield r'path';
    yield serializers.serialize(
      object.path,
      specifiedType: const FullType(String),
    );
    yield r'expiresIn';
    yield serializers.serialize(
      object.expiresIn,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UploadUrlResponseDto object, {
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
    required UploadUrlResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intentId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'uploadUrl':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.uploadUrl = valueDes;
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
  UploadUrlResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UploadUrlResponseDtoBuilder();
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
