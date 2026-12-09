//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'request_upload_url_dto.g.dart';

/// RequestUploadUrlDto
///
/// Properties:
/// * [filename] - Original filename including extension
/// * [mimeType] - MIME type of the file
/// * [fileSize] - File size in bytes
/// * [category] - Upload category determining size/type constraints
/// * [organizationId] - Feature 26: ADR-006 leaf school the file belongs to. Omit for tenant-wide content. The caller must hold a role scoped to this school.
@BuiltValue()
abstract class RequestUploadUrlDto
    implements Built<RequestUploadUrlDto, RequestUploadUrlDtoBuilder> {
  /// Original filename including extension
  @BuiltValueField(wireName: r'filename')
  String get filename;

  /// MIME type of the file
  @BuiltValueField(wireName: r'mimeType')
  String get mimeType;

  /// File size in bytes
  @BuiltValueField(wireName: r'fileSize')
  num get fileSize;

  /// Upload category determining size/type constraints
  @BuiltValueField(wireName: r'category')
  RequestUploadUrlDtoCategoryEnum get category;
  // enum categoryEnum {  avatar,  document,  assignment,  chat_attachment,  };

  /// Feature 26: ADR-006 leaf school the file belongs to. Omit for tenant-wide content. The caller must hold a role scoped to this school.
  @BuiltValueField(wireName: r'organizationId')
  String? get organizationId;

  RequestUploadUrlDto._();

  factory RequestUploadUrlDto([void updates(RequestUploadUrlDtoBuilder b)]) =
      _$RequestUploadUrlDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RequestUploadUrlDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RequestUploadUrlDto> get serializer =>
      _$RequestUploadUrlDtoSerializer();
}

class _$RequestUploadUrlDtoSerializer
    implements PrimitiveSerializer<RequestUploadUrlDto> {
  @override
  final Iterable<Type> types = const [
    RequestUploadUrlDto,
    _$RequestUploadUrlDto,
  ];

  @override
  final String wireName = r'RequestUploadUrlDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RequestUploadUrlDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'filename';
    yield serializers.serialize(
      object.filename,
      specifiedType: const FullType(String),
    );
    yield r'mimeType';
    yield serializers.serialize(
      object.mimeType,
      specifiedType: const FullType(String),
    );
    yield r'fileSize';
    yield serializers.serialize(
      object.fileSize,
      specifiedType: const FullType(num),
    );
    yield r'category';
    yield serializers.serialize(
      object.category,
      specifiedType: const FullType(RequestUploadUrlDtoCategoryEnum),
    );
    if (object.organizationId != null) {
      yield r'organizationId';
      yield serializers.serialize(
        object.organizationId,
        specifiedType: const FullType.nullable(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    RequestUploadUrlDto object, {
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
    required RequestUploadUrlDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'filename':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.filename = valueDes;
          break;
        case r'mimeType':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.mimeType = valueDes;
          break;
        case r'fileSize':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.fileSize = valueDes;
          break;
        case r'category':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RequestUploadUrlDtoCategoryEnum,
                    ),
                  )
                  as RequestUploadUrlDtoCategoryEnum;
          result.category = valueDes;
          break;
        case r'organizationId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.organizationId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RequestUploadUrlDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RequestUploadUrlDtoBuilder();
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

class RequestUploadUrlDtoCategoryEnum extends EnumClass {
  /// Upload category determining size/type constraints
  @BuiltValueEnumConst(wireName: r'avatar')
  static const RequestUploadUrlDtoCategoryEnum avatar =
      _$requestUploadUrlDtoCategoryEnum_avatar;

  /// Upload category determining size/type constraints
  @BuiltValueEnumConst(wireName: r'document')
  static const RequestUploadUrlDtoCategoryEnum document =
      _$requestUploadUrlDtoCategoryEnum_document;

  /// Upload category determining size/type constraints
  @BuiltValueEnumConst(wireName: r'assignment')
  static const RequestUploadUrlDtoCategoryEnum assignment =
      _$requestUploadUrlDtoCategoryEnum_assignment;

  /// Upload category determining size/type constraints
  @BuiltValueEnumConst(wireName: r'chat_attachment')
  static const RequestUploadUrlDtoCategoryEnum chatAttachment =
      _$requestUploadUrlDtoCategoryEnum_chatAttachment;

  static Serializer<RequestUploadUrlDtoCategoryEnum> get serializer =>
      _$requestUploadUrlDtoCategoryEnumSerializer;

  const RequestUploadUrlDtoCategoryEnum._(String name) : super(name);

  static BuiltSet<RequestUploadUrlDtoCategoryEnum> get values =>
      _$requestUploadUrlDtoCategoryEnumValues;
  static RequestUploadUrlDtoCategoryEnum valueOf(String name) =>
      _$requestUploadUrlDtoCategoryEnumValueOf(name);
}
