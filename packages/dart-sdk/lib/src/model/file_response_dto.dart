//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'file_response_dto.g.dart';

/// FileResponseDto
///
/// Properties:
/// * [id] - Unique file record ID
/// * [tenantId] - Tenant that owns this file
/// * [filename] - Original filename as provided by the uploader
/// * [mimeType] - MIME type of the file
/// * [fileSize] - File size in bytes
/// * [category] - Upload category
/// * [url] - Storage URL for the file. Empty for new uploads — the private bucket is not world-readable; use signedUrl from GET /files/:id to download.
/// * [ingestState] - Ingest lifecycle state. Confirmation always returns quarantined; only an inspection of the exact stored object promotes to usable. A file is readable and attachable only when usable; rejected is final.
/// * [signedUrl] - Short-lived signed download URL (≈1h TTL), generated per-request only after the relationship guard passes AND ingestState is usable. Present on the guarded read (GET /files/:id); absent on confirm. Clients must re-fetch when it expires.
/// * [entityType] - Entity type this file is associated with
/// * [entityId] - UUID of the associated entity
/// * [uploadedBy] - User who uploaded the file
/// * [createdAt] - ISO 8601 timestamp of when the file was created
/// * [deletedAt] - ISO 8601 timestamp of soft-deletion (null if not deleted)
@BuiltValue()
abstract class FileResponseDto
    implements Built<FileResponseDto, FileResponseDtoBuilder> {
  /// Unique file record ID
  @BuiltValueField(wireName: r'id')
  String get id;

  /// Tenant that owns this file
  @BuiltValueField(wireName: r'tenantId')
  String get tenantId;

  /// Original filename as provided by the uploader
  @BuiltValueField(wireName: r'filename')
  String get filename;

  /// MIME type of the file
  @BuiltValueField(wireName: r'mimeType')
  String get mimeType;

  /// File size in bytes
  @BuiltValueField(wireName: r'fileSize')
  num get fileSize;

  /// Upload category
  @BuiltValueField(wireName: r'category')
  FileResponseDtoCategoryEnum get category;
  // enum categoryEnum {  avatar,  document,  assignment,  chat_attachment,  };

  /// Storage URL for the file. Empty for new uploads — the private bucket is not world-readable; use signedUrl from GET /files/:id to download.
  @BuiltValueField(wireName: r'url')
  String get url;

  /// Ingest lifecycle state. Confirmation always returns quarantined; only an inspection of the exact stored object promotes to usable. A file is readable and attachable only when usable; rejected is final.
  @BuiltValueField(wireName: r'ingestState')
  FileResponseDtoIngestStateEnum get ingestState;
  // enum ingestStateEnum {  quarantined,  scan_pending,  usable,  rejected,  };

  /// Short-lived signed download URL (≈1h TTL), generated per-request only after the relationship guard passes AND ingestState is usable. Present on the guarded read (GET /files/:id); absent on confirm. Clients must re-fetch when it expires.
  @BuiltValueField(wireName: r'signedUrl')
  String? get signedUrl;

  /// Entity type this file is associated with
  @BuiltValueField(wireName: r'entityType')
  String? get entityType;

  /// UUID of the associated entity
  @BuiltValueField(wireName: r'entityId')
  String? get entityId;

  /// User who uploaded the file
  @BuiltValueField(wireName: r'uploadedBy')
  String get uploadedBy;

  /// ISO 8601 timestamp of when the file was created
  @BuiltValueField(wireName: r'createdAt')
  String get createdAt;

  /// ISO 8601 timestamp of soft-deletion (null if not deleted)
  @BuiltValueField(wireName: r'deletedAt')
  String? get deletedAt;

  FileResponseDto._();

  factory FileResponseDto([void updates(FileResponseDtoBuilder b)]) =
      _$FileResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FileResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FileResponseDto> get serializer =>
      _$FileResponseDtoSerializer();
}

class _$FileResponseDtoSerializer
    implements PrimitiveSerializer<FileResponseDto> {
  @override
  final Iterable<Type> types = const [FileResponseDto, _$FileResponseDto];

  @override
  final String wireName = r'FileResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FileResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenantId';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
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
      specifiedType: const FullType(FileResponseDtoCategoryEnum),
    );
    yield r'url';
    yield serializers.serialize(
      object.url,
      specifiedType: const FullType(String),
    );
    yield r'ingestState';
    yield serializers.serialize(
      object.ingestState,
      specifiedType: const FullType(FileResponseDtoIngestStateEnum),
    );
    if (object.signedUrl != null) {
      yield r'signedUrl';
      yield serializers.serialize(
        object.signedUrl,
        specifiedType: const FullType(String),
      );
    }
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
    yield r'uploadedBy';
    yield serializers.serialize(
      object.uploadedBy,
      specifiedType: const FullType(String),
    );
    yield r'createdAt';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(String),
    );
    if (object.deletedAt != null) {
      yield r'deletedAt';
      yield serializers.serialize(
        object.deletedAt,
        specifiedType: const FullType.nullable(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    FileResponseDto object, {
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
    required FileResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'tenantId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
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
                    specifiedType: const FullType(FileResponseDtoCategoryEnum),
                  )
                  as FileResponseDtoCategoryEnum;
          result.category = valueDes;
          break;
        case r'url':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.url = valueDes;
          break;
        case r'ingestState':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      FileResponseDtoIngestStateEnum,
                    ),
                  )
                  as FileResponseDtoIngestStateEnum;
          result.ingestState = valueDes;
          break;
        case r'signedUrl':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.signedUrl = valueDes;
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
        case r'uploadedBy':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.uploadedBy = valueDes;
          break;
        case r'createdAt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.createdAt = valueDes;
          break;
        case r'deletedAt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.deletedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FileResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FileResponseDtoBuilder();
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

class FileResponseDtoCategoryEnum extends EnumClass {
  /// Upload category
  @BuiltValueEnumConst(wireName: r'avatar')
  static const FileResponseDtoCategoryEnum avatar =
      _$fileResponseDtoCategoryEnum_avatar;

  /// Upload category
  @BuiltValueEnumConst(wireName: r'document')
  static const FileResponseDtoCategoryEnum document =
      _$fileResponseDtoCategoryEnum_document;

  /// Upload category
  @BuiltValueEnumConst(wireName: r'assignment')
  static const FileResponseDtoCategoryEnum assignment =
      _$fileResponseDtoCategoryEnum_assignment;

  /// Upload category
  @BuiltValueEnumConst(wireName: r'chat_attachment')
  static const FileResponseDtoCategoryEnum chatAttachment =
      _$fileResponseDtoCategoryEnum_chatAttachment;

  static Serializer<FileResponseDtoCategoryEnum> get serializer =>
      _$fileResponseDtoCategoryEnumSerializer;

  const FileResponseDtoCategoryEnum._(String name) : super(name);

  static BuiltSet<FileResponseDtoCategoryEnum> get values =>
      _$fileResponseDtoCategoryEnumValues;
  static FileResponseDtoCategoryEnum valueOf(String name) =>
      _$fileResponseDtoCategoryEnumValueOf(name);
}

class FileResponseDtoIngestStateEnum extends EnumClass {
  /// Ingest lifecycle state. Confirmation always returns quarantined; only an inspection of the exact stored object promotes to usable. A file is readable and attachable only when usable; rejected is final.
  @BuiltValueEnumConst(wireName: r'quarantined')
  static const FileResponseDtoIngestStateEnum quarantined =
      _$fileResponseDtoIngestStateEnum_quarantined;

  /// Ingest lifecycle state. Confirmation always returns quarantined; only an inspection of the exact stored object promotes to usable. A file is readable and attachable only when usable; rejected is final.
  @BuiltValueEnumConst(wireName: r'scan_pending')
  static const FileResponseDtoIngestStateEnum scanPending =
      _$fileResponseDtoIngestStateEnum_scanPending;

  /// Ingest lifecycle state. Confirmation always returns quarantined; only an inspection of the exact stored object promotes to usable. A file is readable and attachable only when usable; rejected is final.
  @BuiltValueEnumConst(wireName: r'usable')
  static const FileResponseDtoIngestStateEnum usable =
      _$fileResponseDtoIngestStateEnum_usable;

  /// Ingest lifecycle state. Confirmation always returns quarantined; only an inspection of the exact stored object promotes to usable. A file is readable and attachable only when usable; rejected is final.
  @BuiltValueEnumConst(wireName: r'rejected')
  static const FileResponseDtoIngestStateEnum rejected =
      _$fileResponseDtoIngestStateEnum_rejected;

  static Serializer<FileResponseDtoIngestStateEnum> get serializer =>
      _$fileResponseDtoIngestStateEnumSerializer;

  const FileResponseDtoIngestStateEnum._(String name) : super(name);

  static BuiltSet<FileResponseDtoIngestStateEnum> get values =>
      _$fileResponseDtoIngestStateEnumValues;
  static FileResponseDtoIngestStateEnum valueOf(String name) =>
      _$fileResponseDtoIngestStateEnumValueOf(name);
}
