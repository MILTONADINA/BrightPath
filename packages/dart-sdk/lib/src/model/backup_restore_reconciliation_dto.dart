//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/backup_restore_effect_bucket_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'backup_restore_reconciliation_dto.g.dart';

/// BackupRestoreReconciliationDto
///
/// Properties:
/// * [snapshotAt] - Snapshot instant (the backup exportedAt); null when unparseable
/// * [complete] - False when the effect ledger was unreadable, truncated, older than its retention, or the provider lookup failed
/// * [incompleteReasons]
/// * [committedAfterSnapshot] - Keyed effects committed after the snapshot instant
/// * [internalOnly] - Of those, declared internal-only and rewound by the restore
/// * [reconciled] - Matched at the provider by the original identity
/// * [indeterminate] - Provider outcome unknown; awaiting the provider or manual repair, never re-sent
/// * [reissued] - Always 0: reconciliation never re-issues an effect
@BuiltValue()
abstract class BackupRestoreReconciliationDto
    implements
        Built<
          BackupRestoreReconciliationDto,
          BackupRestoreReconciliationDtoBuilder
        > {
  /// Snapshot instant (the backup exportedAt); null when unparseable
  @BuiltValueField(wireName: r'snapshotAt')
  DateTime? get snapshotAt;

  /// False when the effect ledger was unreadable, truncated, older than its retention, or the provider lookup failed
  @BuiltValueField(wireName: r'complete')
  bool get complete;

  @BuiltValueField(wireName: r'incompleteReasons')
  BuiltList<BackupRestoreReconciliationDtoIncompleteReasonsEnum>
  get incompleteReasons;
  // enum incompleteReasonsEnum {  invalid_snapshot_instant,  ledger_unavailable,  ledger_truncated,  snapshot_before_ledger_retention,  provider_lookup_failed,  };

  /// Keyed effects committed after the snapshot instant
  @BuiltValueField(wireName: r'committedAfterSnapshot')
  num get committedAfterSnapshot;

  /// Of those, declared internal-only and rewound by the restore
  @BuiltValueField(wireName: r'internalOnly')
  num get internalOnly;

  /// Matched at the provider by the original identity
  @BuiltValueField(wireName: r'reconciled')
  BackupRestoreEffectBucketDto get reconciled;

  /// Provider outcome unknown; awaiting the provider or manual repair, never re-sent
  @BuiltValueField(wireName: r'indeterminate')
  BackupRestoreEffectBucketDto get indeterminate;

  /// Always 0: reconciliation never re-issues an effect
  @BuiltValueField(wireName: r'reissued')
  BackupRestoreReconciliationDtoReissuedEnum get reissued;
  // enum reissuedEnum {  0,  };

  BackupRestoreReconciliationDto._();

  factory BackupRestoreReconciliationDto([
    void updates(BackupRestoreReconciliationDtoBuilder b),
  ]) = _$BackupRestoreReconciliationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BackupRestoreReconciliationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BackupRestoreReconciliationDto> get serializer =>
      _$BackupRestoreReconciliationDtoSerializer();
}

class _$BackupRestoreReconciliationDtoSerializer
    implements PrimitiveSerializer<BackupRestoreReconciliationDto> {
  @override
  final Iterable<Type> types = const [
    BackupRestoreReconciliationDto,
    _$BackupRestoreReconciliationDto,
  ];

  @override
  final String wireName = r'BackupRestoreReconciliationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BackupRestoreReconciliationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'snapshotAt';
    yield object.snapshotAt == null
        ? null
        : serializers.serialize(
            object.snapshotAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'complete';
    yield serializers.serialize(
      object.complete,
      specifiedType: const FullType(bool),
    );
    yield r'incompleteReasons';
    yield serializers.serialize(
      object.incompleteReasons,
      specifiedType: const FullType(BuiltList, [
        FullType(BackupRestoreReconciliationDtoIncompleteReasonsEnum),
      ]),
    );
    yield r'committedAfterSnapshot';
    yield serializers.serialize(
      object.committedAfterSnapshot,
      specifiedType: const FullType(num),
    );
    yield r'internalOnly';
    yield serializers.serialize(
      object.internalOnly,
      specifiedType: const FullType(num),
    );
    yield r'reconciled';
    yield serializers.serialize(
      object.reconciled,
      specifiedType: const FullType(BackupRestoreEffectBucketDto),
    );
    yield r'indeterminate';
    yield serializers.serialize(
      object.indeterminate,
      specifiedType: const FullType(BackupRestoreEffectBucketDto),
    );
    yield r'reissued';
    yield serializers.serialize(
      object.reissued,
      specifiedType: const FullType(BackupRestoreReconciliationDtoReissuedEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    BackupRestoreReconciliationDto object, {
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
    required BackupRestoreReconciliationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'snapshotAt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.snapshotAt = valueDes;
          break;
        case r'complete':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.complete = valueDes;
          break;
        case r'incompleteReasons':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(
                        BackupRestoreReconciliationDtoIncompleteReasonsEnum,
                      ),
                    ]),
                  )
                  as BuiltList<
                    BackupRestoreReconciliationDtoIncompleteReasonsEnum
                  >;
          result.incompleteReasons.replace(valueDes);
          break;
        case r'committedAfterSnapshot':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.committedAfterSnapshot = valueDes;
          break;
        case r'internalOnly':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.internalOnly = valueDes;
          break;
        case r'reconciled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BackupRestoreEffectBucketDto),
                  )
                  as BackupRestoreEffectBucketDto;
          result.reconciled.replace(valueDes);
          break;
        case r'indeterminate':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BackupRestoreEffectBucketDto),
                  )
                  as BackupRestoreEffectBucketDto;
          result.indeterminate.replace(valueDes);
          break;
        case r'reissued':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      BackupRestoreReconciliationDtoReissuedEnum,
                    ),
                  )
                  as BackupRestoreReconciliationDtoReissuedEnum;
          result.reissued = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BackupRestoreReconciliationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BackupRestoreReconciliationDtoBuilder();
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

class BackupRestoreReconciliationDtoIncompleteReasonsEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'invalid_snapshot_instant')
  static const BackupRestoreReconciliationDtoIncompleteReasonsEnum
  invalidSnapshotInstant =
      _$backupRestoreReconciliationDtoIncompleteReasonsEnum_invalidSnapshotInstant;
  @BuiltValueEnumConst(wireName: r'ledger_unavailable')
  static const BackupRestoreReconciliationDtoIncompleteReasonsEnum
  ledgerUnavailable =
      _$backupRestoreReconciliationDtoIncompleteReasonsEnum_ledgerUnavailable;
  @BuiltValueEnumConst(wireName: r'ledger_truncated')
  static const BackupRestoreReconciliationDtoIncompleteReasonsEnum
  ledgerTruncated =
      _$backupRestoreReconciliationDtoIncompleteReasonsEnum_ledgerTruncated;
  @BuiltValueEnumConst(wireName: r'snapshot_before_ledger_retention')
  static const BackupRestoreReconciliationDtoIncompleteReasonsEnum
  snapshotBeforeLedgerRetention =
      _$backupRestoreReconciliationDtoIncompleteReasonsEnum_snapshotBeforeLedgerRetention;
  @BuiltValueEnumConst(wireName: r'provider_lookup_failed')
  static const BackupRestoreReconciliationDtoIncompleteReasonsEnum
  providerLookupFailed =
      _$backupRestoreReconciliationDtoIncompleteReasonsEnum_providerLookupFailed;

  static Serializer<BackupRestoreReconciliationDtoIncompleteReasonsEnum>
  get serializer =>
      _$backupRestoreReconciliationDtoIncompleteReasonsEnumSerializer;

  const BackupRestoreReconciliationDtoIncompleteReasonsEnum._(String name)
    : super(name);

  static BuiltSet<BackupRestoreReconciliationDtoIncompleteReasonsEnum>
  get values => _$backupRestoreReconciliationDtoIncompleteReasonsEnumValues;
  static BackupRestoreReconciliationDtoIncompleteReasonsEnum valueOf(
    String name,
  ) => _$backupRestoreReconciliationDtoIncompleteReasonsEnumValueOf(name);
}

class BackupRestoreReconciliationDtoReissuedEnum extends EnumClass {
  /// Always 0: reconciliation never re-issues an effect
  @BuiltValueEnumConst(wireName: r'0')
  static const BackupRestoreReconciliationDtoReissuedEnum n0 =
      _$backupRestoreReconciliationDtoReissuedEnum_n0;

  static Serializer<BackupRestoreReconciliationDtoReissuedEnum>
  get serializer => _$backupRestoreReconciliationDtoReissuedEnumSerializer;

  const BackupRestoreReconciliationDtoReissuedEnum._(String name) : super(name);

  static BuiltSet<BackupRestoreReconciliationDtoReissuedEnum> get values =>
      _$backupRestoreReconciliationDtoReissuedEnumValues;
  static BackupRestoreReconciliationDtoReissuedEnum valueOf(String name) =>
      _$backupRestoreReconciliationDtoReissuedEnumValueOf(name);
}
