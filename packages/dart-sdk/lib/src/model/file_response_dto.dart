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
/// * [path] - Storage path within Supabase Storage
/// * [filename] - Original filename as provided by the uploader
/// * [mimeType] - MIME type of the file
/// * [fileSize] - File size in bytes
/// * [category] - Upload category
/// * [url] - Storage URL for the file. Empty for new uploads — the private bucket is not world-readable; use signedUrl from GET /files/:id to download.
/// * [signedUrl] - Short-lived signed download URL (≈1h TTL), generated per-request only after the tenant/ownership guard passes. Present on the guarded read (GET /files/:id); absent on confirm. Clients must re-fetch when it expires.
/// * [residualLifetimeSeconds] - Feature 73 FR-010: explicit residual lifetime (seconds) of the issued signedUrl. An issued read capability cannot be recalled; it stays valid for at most this long after issue. Null when no URL was issued.
/// * [expiresAt] - Feature 73 FR-010: ISO 8601 instant at which the issued signedUrl expires. Null when no URL was issued.
/// * [lifecycleState] - Feature 73 FR-008: quarantine-first lifecycle state. A confirmation returns QUARANTINED, never USABLE. Null for a legacy pre-lifecycle row.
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

  /// Storage path within Supabase Storage
  @BuiltValueField(wireName: r'path')
  String get path;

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

  /// Short-lived signed download URL (≈1h TTL), generated per-request only after the tenant/ownership guard passes. Present on the guarded read (GET /files/:id); absent on confirm. Clients must re-fetch when it expires.
  @BuiltValueField(wireName: r'signedUrl')
  String? get signedUrl;

  /// Feature 73 FR-010: explicit residual lifetime (seconds) of the issued signedUrl. An issued read capability cannot be recalled; it stays valid for at most this long after issue. Null when no URL was issued.
  @BuiltValueField(wireName: r'residualLifetimeSeconds')
  num? get residualLifetimeSeconds;

  /// Feature 73 FR-010: ISO 8601 instant at which the issued signedUrl expires. Null when no URL was issued.
  @BuiltValueField(wireName: r'expiresAt')
  String? get expiresAt;

  /// Feature 73 FR-008: quarantine-first lifecycle state. A confirmation returns QUARANTINED, never USABLE. Null for a legacy pre-lifecycle row.
  @BuiltValueField(wireName: r'lifecycleState')
  FileResponseDtoLifecycleStateEnum? get lifecycleState;
  // enum lifecycleStateEnum {  RESERVED,  QUARANTINED,  USABLE,  REJECTED,  };

  /// Entity type this file is associated with
  @BuiltValueField(wireName: r'entityType')
  String? get entityType;

  /// UUID of the associated entity
  @BuiltValueField(wireName: r'entityId')
  String? get entityId;

  /// User who uploaded the file
  @BuiltValueField(wireName: r'uploadedBy')
  String? get uploadedBy;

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
    yield r'path';
    yield serializers.serialize(
      object.path,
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
    if (object.signedUrl != null) {
      yield r'signedUrl';
      yield serializers.serialize(
        object.signedUrl,
        specifiedType: const FullType(String),
      );
    }
    if (object.residualLifetimeSeconds != null) {
      yield r'residualLifetimeSeconds';
      yield serializers.serialize(
        object.residualLifetimeSeconds,
        specifiedType: const FullType.nullable(num),
      );
    }
    if (object.expiresAt != null) {
      yield r'expiresAt';
      yield serializers.serialize(
        object.expiresAt,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.lifecycleState != null) {
      yield r'lifecycleState';
      yield serializers.serialize(
        object.lifecycleState,
        specifiedType: const FullType.nullable(
          FileResponseDtoLifecycleStateEnum,
        ),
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
    yield object.uploadedBy == null
        ? null
        : serializers.serialize(
            object.uploadedBy,
            specifiedType: const FullType.nullable(String),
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
        case r'path':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.path = valueDes;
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
        case r'signedUrl':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.signedUrl = valueDes;
          break;
        case r'residualLifetimeSeconds':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.residualLifetimeSeconds = valueDes;
          break;
        case r'expiresAt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.expiresAt = valueDes;
          break;
        case r'lifecycleState':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      FileResponseDtoLifecycleStateEnum,
                    ),
                  )
                  as FileResponseDtoLifecycleStateEnum?;
          if (valueDes == null) continue;
          result.lifecycleState = valueDes;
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
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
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

class FileResponseDtoLifecycleStateEnum extends EnumClass {
  /// Feature 73 FR-008: quarantine-first lifecycle state. A confirmation returns QUARANTINED, never USABLE. Null for a legacy pre-lifecycle row.
  @BuiltValueEnumConst(wireName: r'RESERVED')
  static const FileResponseDtoLifecycleStateEnum RESERVED =
      _$fileResponseDtoLifecycleStateEnum_RESERVED;

  /// Feature 73 FR-008: quarantine-first lifecycle state. A confirmation returns QUARANTINED, never USABLE. Null for a legacy pre-lifecycle row.
  @BuiltValueEnumConst(wireName: r'QUARANTINED')
  static const FileResponseDtoLifecycleStateEnum QUARANTINED =
      _$fileResponseDtoLifecycleStateEnum_QUARANTINED;

  /// Feature 73 FR-008: quarantine-first lifecycle state. A confirmation returns QUARANTINED, never USABLE. Null for a legacy pre-lifecycle row.
  @BuiltValueEnumConst(wireName: r'USABLE')
  static const FileResponseDtoLifecycleStateEnum USABLE =
      _$fileResponseDtoLifecycleStateEnum_USABLE;

  /// Feature 73 FR-008: quarantine-first lifecycle state. A confirmation returns QUARANTINED, never USABLE. Null for a legacy pre-lifecycle row.
  @BuiltValueEnumConst(wireName: r'REJECTED')
  static const FileResponseDtoLifecycleStateEnum REJECTED =
      _$fileResponseDtoLifecycleStateEnum_REJECTED;

  static Serializer<FileResponseDtoLifecycleStateEnum> get serializer =>
      _$fileResponseDtoLifecycleStateEnumSerializer;

  const FileResponseDtoLifecycleStateEnum._(String name) : super(name);

  static BuiltSet<FileResponseDtoLifecycleStateEnum> get values =>
      _$fileResponseDtoLifecycleStateEnumValues;
  static FileResponseDtoLifecycleStateEnum valueOf(String name) =>
      _$fileResponseDtoLifecycleStateEnumValueOf(name);
}
