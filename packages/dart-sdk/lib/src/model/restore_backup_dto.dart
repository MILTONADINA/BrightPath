//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/backup_metadata_dto.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'restore_backup_dto.g.dart';

/// RestoreBackupDto
///
/// Properties:
/// * [exportedAt] - Timestamp when the export was created
/// * [tenantId] - Tenant ID from the backup
/// * [tables] - Table data keyed by table name
/// * [metadata] - Backup metadata
/// * [confirmation] - Exact literal confirming the destructive restore
@BuiltValue()
abstract class RestoreBackupDto
    implements Built<RestoreBackupDto, RestoreBackupDtoBuilder> {
  /// Timestamp when the export was created
  @BuiltValueField(wireName: r'exportedAt')
  String get exportedAt;

  /// Tenant ID from the backup
  @BuiltValueField(wireName: r'tenantId')
  String get tenantId;

  /// Table data keyed by table name
  @BuiltValueField(wireName: r'tables')
  JsonObject get tables;

  /// Backup metadata
  @BuiltValueField(wireName: r'metadata')
  BackupMetadataDto get metadata;

  /// Exact literal confirming the destructive restore
  @BuiltValueField(wireName: r'confirmation')
  RestoreBackupDtoConfirmationEnum get confirmation;
  // enum confirmationEnum {  RESTORE_TENANT_DATA,  };

  RestoreBackupDto._();

  factory RestoreBackupDto([void updates(RestoreBackupDtoBuilder b)]) =
      _$RestoreBackupDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RestoreBackupDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RestoreBackupDto> get serializer =>
      _$RestoreBackupDtoSerializer();
}

class _$RestoreBackupDtoSerializer
    implements PrimitiveSerializer<RestoreBackupDto> {
  @override
  final Iterable<Type> types = const [RestoreBackupDto, _$RestoreBackupDto];

  @override
  final String wireName = r'RestoreBackupDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RestoreBackupDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'exportedAt';
    yield serializers.serialize(
      object.exportedAt,
      specifiedType: const FullType(String),
    );
    yield r'tenantId';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'tables';
    yield serializers.serialize(
      object.tables,
      specifiedType: const FullType(JsonObject),
    );
    yield r'metadata';
    yield serializers.serialize(
      object.metadata,
      specifiedType: const FullType(BackupMetadataDto),
    );
    yield r'confirmation';
    yield serializers.serialize(
      object.confirmation,
      specifiedType: const FullType(RestoreBackupDtoConfirmationEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RestoreBackupDto object, {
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
    required RestoreBackupDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'exportedAt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.exportedAt = valueDes;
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
        case r'tables':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(JsonObject),
                  )
                  as JsonObject;
          result.tables = valueDes;
          break;
        case r'metadata':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BackupMetadataDto),
                  )
                  as BackupMetadataDto;
          result.metadata.replace(valueDes);
          break;
        case r'confirmation':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RestoreBackupDtoConfirmationEnum,
                    ),
                  )
                  as RestoreBackupDtoConfirmationEnum;
          result.confirmation = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RestoreBackupDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RestoreBackupDtoBuilder();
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

class RestoreBackupDtoConfirmationEnum extends EnumClass {
  /// Exact literal confirming the destructive restore
  @BuiltValueEnumConst(wireName: r'RESTORE_TENANT_DATA')
  static const RestoreBackupDtoConfirmationEnum RESTORE_TENANT_DATA =
      _$restoreBackupDtoConfirmationEnum_RESTORE_TENANT_DATA;

  static Serializer<RestoreBackupDtoConfirmationEnum> get serializer =>
      _$restoreBackupDtoConfirmationEnumSerializer;

  const RestoreBackupDtoConfirmationEnum._(String name) : super(name);

  static BuiltSet<RestoreBackupDtoConfirmationEnum> get values =>
      _$restoreBackupDtoConfirmationEnumValues;
  static RestoreBackupDtoConfirmationEnum valueOf(String name) =>
      _$restoreBackupDtoConfirmationEnumValueOf(name);
}
