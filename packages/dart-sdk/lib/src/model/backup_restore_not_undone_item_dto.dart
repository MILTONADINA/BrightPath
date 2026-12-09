//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'backup_restore_not_undone_item_dto.g.dart';

/// BackupRestoreNotUndoneItemDto
///
/// Properties:
/// * [effectClass]
/// * [description]
/// * [tables] - Table names, only for TABLES_OUTSIDE_RESTORE_ALLOWLIST; never row data
/// * [remedy]
@BuiltValue()
abstract class BackupRestoreNotUndoneItemDto
    implements
        Built<
          BackupRestoreNotUndoneItemDto,
          BackupRestoreNotUndoneItemDtoBuilder
        > {
  @BuiltValueField(wireName: r'effectClass')
  BackupRestoreNotUndoneItemDtoEffectClassEnum get effectClass;
  // enum effectClassEnum {  PROVIDER_EFFECTS,  DELIVERED_MESSAGES,  AUDIT_AND_IDEMPOTENCY_RECORDS,  TABLES_OUTSIDE_RESTORE_ALLOWLIST,  };

  @BuiltValueField(wireName: r'description')
  String get description;

  /// Table names, only for TABLES_OUTSIDE_RESTORE_ALLOWLIST; never row data
  @BuiltValueField(wireName: r'tables')
  BuiltList<String>? get tables;

  @BuiltValueField(wireName: r'remedy')
  BackupRestoreNotUndoneItemDtoRemedyEnum get remedy;
  // enum remedyEnum {  RECONCILE_BY_ORIGINAL_IDENTITY,  MANUAL_REVIEW,  NONE_RETAINED_BY_DESIGN,  };

  BackupRestoreNotUndoneItemDto._();

  factory BackupRestoreNotUndoneItemDto([
    void updates(BackupRestoreNotUndoneItemDtoBuilder b),
  ]) = _$BackupRestoreNotUndoneItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BackupRestoreNotUndoneItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BackupRestoreNotUndoneItemDto> get serializer =>
      _$BackupRestoreNotUndoneItemDtoSerializer();
}

class _$BackupRestoreNotUndoneItemDtoSerializer
    implements PrimitiveSerializer<BackupRestoreNotUndoneItemDto> {
  @override
  final Iterable<Type> types = const [
    BackupRestoreNotUndoneItemDto,
    _$BackupRestoreNotUndoneItemDto,
  ];

  @override
  final String wireName = r'BackupRestoreNotUndoneItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BackupRestoreNotUndoneItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'effectClass';
    yield serializers.serialize(
      object.effectClass,
      specifiedType: const FullType(
        BackupRestoreNotUndoneItemDtoEffectClassEnum,
      ),
    );
    yield r'description';
    yield serializers.serialize(
      object.description,
      specifiedType: const FullType(String),
    );
    if (object.tables != null) {
      yield r'tables';
      yield serializers.serialize(
        object.tables,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    yield r'remedy';
    yield serializers.serialize(
      object.remedy,
      specifiedType: const FullType(BackupRestoreNotUndoneItemDtoRemedyEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    BackupRestoreNotUndoneItemDto object, {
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
    required BackupRestoreNotUndoneItemDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'effectClass':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      BackupRestoreNotUndoneItemDtoEffectClassEnum,
                    ),
                  )
                  as BackupRestoreNotUndoneItemDtoEffectClassEnum;
          result.effectClass = valueDes;
          break;
        case r'description':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.description = valueDes;
          break;
        case r'tables':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.tables.replace(valueDes);
          break;
        case r'remedy':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      BackupRestoreNotUndoneItemDtoRemedyEnum,
                    ),
                  )
                  as BackupRestoreNotUndoneItemDtoRemedyEnum;
          result.remedy = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BackupRestoreNotUndoneItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BackupRestoreNotUndoneItemDtoBuilder();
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

class BackupRestoreNotUndoneItemDtoEffectClassEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PROVIDER_EFFECTS')
  static const BackupRestoreNotUndoneItemDtoEffectClassEnum PROVIDER_EFFECTS =
      _$backupRestoreNotUndoneItemDtoEffectClassEnum_PROVIDER_EFFECTS;
  @BuiltValueEnumConst(wireName: r'DELIVERED_MESSAGES')
  static const BackupRestoreNotUndoneItemDtoEffectClassEnum DELIVERED_MESSAGES =
      _$backupRestoreNotUndoneItemDtoEffectClassEnum_DELIVERED_MESSAGES;
  @BuiltValueEnumConst(wireName: r'AUDIT_AND_IDEMPOTENCY_RECORDS')
  static const BackupRestoreNotUndoneItemDtoEffectClassEnum
  AUDIT_AND_IDEMPOTENCY_RECORDS =
      _$backupRestoreNotUndoneItemDtoEffectClassEnum_AUDIT_AND_IDEMPOTENCY_RECORDS;
  @BuiltValueEnumConst(wireName: r'TABLES_OUTSIDE_RESTORE_ALLOWLIST')
  static const BackupRestoreNotUndoneItemDtoEffectClassEnum
  TABLES_OUTSIDE_RESTORE_ALLOWLIST =
      _$backupRestoreNotUndoneItemDtoEffectClassEnum_TABLES_OUTSIDE_RESTORE_ALLOWLIST;

  static Serializer<BackupRestoreNotUndoneItemDtoEffectClassEnum>
  get serializer => _$backupRestoreNotUndoneItemDtoEffectClassEnumSerializer;

  const BackupRestoreNotUndoneItemDtoEffectClassEnum._(String name)
    : super(name);

  static BuiltSet<BackupRestoreNotUndoneItemDtoEffectClassEnum> get values =>
      _$backupRestoreNotUndoneItemDtoEffectClassEnumValues;
  static BackupRestoreNotUndoneItemDtoEffectClassEnum valueOf(String name) =>
      _$backupRestoreNotUndoneItemDtoEffectClassEnumValueOf(name);
}

class BackupRestoreNotUndoneItemDtoRemedyEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'RECONCILE_BY_ORIGINAL_IDENTITY')
  static const BackupRestoreNotUndoneItemDtoRemedyEnum
  RECONCILE_BY_ORIGINAL_IDENTITY =
      _$backupRestoreNotUndoneItemDtoRemedyEnum_RECONCILE_BY_ORIGINAL_IDENTITY;
  @BuiltValueEnumConst(wireName: r'MANUAL_REVIEW')
  static const BackupRestoreNotUndoneItemDtoRemedyEnum MANUAL_REVIEW =
      _$backupRestoreNotUndoneItemDtoRemedyEnum_MANUAL_REVIEW;
  @BuiltValueEnumConst(wireName: r'NONE_RETAINED_BY_DESIGN')
  static const BackupRestoreNotUndoneItemDtoRemedyEnum NONE_RETAINED_BY_DESIGN =
      _$backupRestoreNotUndoneItemDtoRemedyEnum_NONE_RETAINED_BY_DESIGN;

  static Serializer<BackupRestoreNotUndoneItemDtoRemedyEnum> get serializer =>
      _$backupRestoreNotUndoneItemDtoRemedyEnumSerializer;

  const BackupRestoreNotUndoneItemDtoRemedyEnum._(String name) : super(name);

  static BuiltSet<BackupRestoreNotUndoneItemDtoRemedyEnum> get values =>
      _$backupRestoreNotUndoneItemDtoRemedyEnumValues;
  static BackupRestoreNotUndoneItemDtoRemedyEnum valueOf(String name) =>
      _$backupRestoreNotUndoneItemDtoRemedyEnumValueOf(name);
}
