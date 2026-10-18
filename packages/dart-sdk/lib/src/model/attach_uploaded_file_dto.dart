//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'attach_uploaded_file_dto.g.dart';

/// AttachUploadedFileDto
///
/// Properties:
/// * [fileId] - Opaque id of the caller's own confirmed upload (POST /files/confirm). It must be usable; FILE.NOT_READY (409) is retryable, FILE.REJECTED (422) is final, FILE.ALREADY_ATTACHED (409) means it is bound elsewhere.
@BuiltValue()
abstract class AttachUploadedFileDto
    implements Built<AttachUploadedFileDto, AttachUploadedFileDtoBuilder> {
  /// Opaque id of the caller's own confirmed upload (POST /files/confirm). It must be usable; FILE.NOT_READY (409) is retryable, FILE.REJECTED (422) is final, FILE.ALREADY_ATTACHED (409) means it is bound elsewhere.
  @BuiltValueField(wireName: r'fileId')
  String get fileId;

  AttachUploadedFileDto._();

  factory AttachUploadedFileDto([
    void updates(AttachUploadedFileDtoBuilder b),
  ]) = _$AttachUploadedFileDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AttachUploadedFileDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AttachUploadedFileDto> get serializer =>
      _$AttachUploadedFileDtoSerializer();
}

class _$AttachUploadedFileDtoSerializer
    implements PrimitiveSerializer<AttachUploadedFileDto> {
  @override
  final Iterable<Type> types = const [
    AttachUploadedFileDto,
    _$AttachUploadedFileDto,
  ];

  @override
  final String wireName = r'AttachUploadedFileDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AttachUploadedFileDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'fileId';
    yield serializers.serialize(
      object.fileId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AttachUploadedFileDto object, {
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
    required AttachUploadedFileDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'fileId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.fileId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AttachUploadedFileDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AttachUploadedFileDtoBuilder();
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
