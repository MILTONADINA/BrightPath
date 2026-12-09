//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'confirm_upload_dto.g.dart';

/// ConfirmUploadDto
///
/// Properties:
/// * [intentId] - Feature 26 FR-012: id of the server-issued upload reservation (the `intentId` returned by POST /files/upload-url). The server resolves the object path from this tenant- and school-scoped reservation.
/// * [path] - Deprecated (FR-012). Do not send: the server selects the object path from the reservation. When present it must equal the reserved path exactly or the confirmation is refused (STORAGE.TRANSFER.CLIENT_PATH_REFUSED).
/// * [category] - File category (must match the original upload request)
/// * [entityType] - Entity type this file is associated with (e.g. student, assignment, course)
/// * [entityId] - UUID of the entity this file is associated with
/// * [fileName] - Original file name (as uploaded by the client)
/// * [mimeType] - MIME type of the uploaded file
/// * [sizeBytes] - Size of the uploaded file in bytes
@BuiltValue()
abstract class ConfirmUploadDto
    implements Built<ConfirmUploadDto, ConfirmUploadDtoBuilder> {
  /// Feature 26 FR-012: id of the server-issued upload reservation (the `intentId` returned by POST /files/upload-url). The server resolves the object path from this tenant- and school-scoped reservation.
  @BuiltValueField(wireName: r'intentId')
  String get intentId;

  /// Deprecated (FR-012). Do not send: the server selects the object path from the reservation. When present it must equal the reserved path exactly or the confirmation is refused (STORAGE.TRANSFER.CLIENT_PATH_REFUSED).
  @Deprecated('path has been deprecated')
  @BuiltValueField(wireName: r'path')
  String? get path;

  /// File category (must match the original upload request)
  @BuiltValueField(wireName: r'category')
  ConfirmUploadDtoCategoryEnum get category;
  // enum categoryEnum {  avatar,  document,  assignment,  chat_attachment,  };

  /// Entity type this file is associated with (e.g. student, assignment, course)
  @BuiltValueField(wireName: r'entityType')
  String? get entityType;

  /// UUID of the entity this file is associated with
  @BuiltValueField(wireName: r'entityId')
  String? get entityId;

  /// Original file name (as uploaded by the client)
  @BuiltValueField(wireName: r'fileName')
  String? get fileName;

  /// MIME type of the uploaded file
  @BuiltValueField(wireName: r'mimeType')
  String? get mimeType;

  /// Size of the uploaded file in bytes
  @BuiltValueField(wireName: r'sizeBytes')
  num? get sizeBytes;

  ConfirmUploadDto._();

  factory ConfirmUploadDto([void updates(ConfirmUploadDtoBuilder b)]) =
      _$ConfirmUploadDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ConfirmUploadDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ConfirmUploadDto> get serializer =>
      _$ConfirmUploadDtoSerializer();
}

class _$ConfirmUploadDtoSerializer
    implements PrimitiveSerializer<ConfirmUploadDto> {
  @override
  final Iterable<Type> types = const [ConfirmUploadDto, _$ConfirmUploadDto];

  @override
  final String wireName = r'ConfirmUploadDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ConfirmUploadDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intentId';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    if (object.path != null) {
      yield r'path';
      yield serializers.serialize(
        object.path,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'category';
    yield serializers.serialize(
      object.category,
      specifiedType: const FullType(ConfirmUploadDtoCategoryEnum),
    );
    if (object.entityType != null) {
      yield r'entityType';
      yield serializers.serialize(
        object.entityType,
        specifiedType: const FullType(String),
      );
    }
    if (object.entityId != null) {
      yield r'entityId';
      yield serializers.serialize(
        object.entityId,
        specifiedType: const FullType(String),
      );
    }
    if (object.fileName != null) {
      yield r'fileName';
      yield serializers.serialize(
        object.fileName,
        specifiedType: const FullType(String),
      );
    }
    if (object.mimeType != null) {
      yield r'mimeType';
      yield serializers.serialize(
        object.mimeType,
        specifiedType: const FullType(String),
      );
    }
    if (object.sizeBytes != null) {
      yield r'sizeBytes';
      yield serializers.serialize(
        object.sizeBytes,
        specifiedType: const FullType(num),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    ConfirmUploadDto object, {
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
    required ConfirmUploadDtoBuilder result,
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
        case r'path':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.path = valueDes;
          break;
        case r'category':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(ConfirmUploadDtoCategoryEnum),
                  )
                  as ConfirmUploadDtoCategoryEnum;
          result.category = valueDes;
          break;
        case r'entityType':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.entityType = valueDes;
          break;
        case r'entityId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.entityId = valueDes;
          break;
        case r'fileName':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.fileName = valueDes;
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
        case r'sizeBytes':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.sizeBytes = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ConfirmUploadDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ConfirmUploadDtoBuilder();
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

class ConfirmUploadDtoCategoryEnum extends EnumClass {
  /// File category (must match the original upload request)
  @BuiltValueEnumConst(wireName: r'avatar')
  static const ConfirmUploadDtoCategoryEnum avatar =
      _$confirmUploadDtoCategoryEnum_avatar;

  /// File category (must match the original upload request)
  @BuiltValueEnumConst(wireName: r'document')
  static const ConfirmUploadDtoCategoryEnum document =
      _$confirmUploadDtoCategoryEnum_document;

  /// File category (must match the original upload request)
  @BuiltValueEnumConst(wireName: r'assignment')
  static const ConfirmUploadDtoCategoryEnum assignment =
      _$confirmUploadDtoCategoryEnum_assignment;

  /// File category (must match the original upload request)
  @BuiltValueEnumConst(wireName: r'chat_attachment')
  static const ConfirmUploadDtoCategoryEnum chatAttachment =
      _$confirmUploadDtoCategoryEnum_chatAttachment;

  static Serializer<ConfirmUploadDtoCategoryEnum> get serializer =>
      _$confirmUploadDtoCategoryEnumSerializer;

  const ConfirmUploadDtoCategoryEnum._(String name) : super(name);

  static BuiltSet<ConfirmUploadDtoCategoryEnum> get values =>
      _$confirmUploadDtoCategoryEnumValues;
  static ConfirmUploadDtoCategoryEnum valueOf(String name) =>
      _$confirmUploadDtoCategoryEnumValueOf(name);
}
