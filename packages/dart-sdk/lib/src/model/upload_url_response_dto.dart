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
/// * [reservationId] - Opaque reservation id. Persist this (never the URL or path) and send it as reservationId to POST /files/confirm.
/// * [uploadUrl] - Presigned URL the client should PUT the file to
/// * [path] - Storage path of the file (use this when confirming the upload)
/// * [expiresIn] - Seconds until the presigned URL expires
@BuiltValue()
abstract class UploadUrlResponseDto
    implements Built<UploadUrlResponseDto, UploadUrlResponseDtoBuilder> {
  /// Opaque reservation id. Persist this (never the URL or path) and send it as reservationId to POST /files/confirm.
  @BuiltValueField(wireName: r'reservationId')
  String get reservationId;

  /// Presigned URL the client should PUT the file to
  @BuiltValueField(wireName: r'uploadUrl')
  String get uploadUrl;

  /// Storage path of the file (use this when confirming the upload)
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
    yield r'reservationId';
    yield serializers.serialize(
      object.reservationId,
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
        case r'reservationId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reservationId = valueDes;
          break;
        case r'uploadUrl':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.uploadUrl = valueDes;
          break;
        case r'path':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.path = valueDes;
          break;
        case r'expiresIn':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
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
