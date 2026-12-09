//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/finance_adjustments_currency_group_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/finance_adjustments_report_row_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_adjustments_export_snapshot_dto.g.dart';

/// FinanceAdjustmentsExportSnapshotDto
///
/// Properties:
/// * [id]
/// * [state]
/// * [asOf]
/// * [cohortDigest]
/// * [rowCount]
/// * [downloadExpiresAt]
/// * [disclosure]
/// * [replayed]
/// * [currencyGroups]
/// * [rows]
@BuiltValue()
abstract class FinanceAdjustmentsExportSnapshotDto
    implements
        Built<
          FinanceAdjustmentsExportSnapshotDto,
          FinanceAdjustmentsExportSnapshotDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'state')
  FinanceAdjustmentsExportSnapshotDtoStateEnum get state;
  // enum stateEnum {  ready,  expired,  revoked,  };

  @BuiltValueField(wireName: r'as_of')
  String get asOf;

  @BuiltValueField(wireName: r'cohort_digest')
  String get cohortDigest;

  @BuiltValueField(wireName: r'row_count')
  num get rowCount;

  @BuiltValueField(wireName: r'download_expires_at')
  String get downloadExpiresAt;

  @BuiltValueField(wireName: r'disclosure')
  String get disclosure;

  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  @BuiltValueField(wireName: r'currency_groups')
  BuiltList<FinanceAdjustmentsCurrencyGroupDto> get currencyGroups;

  @BuiltValueField(wireName: r'rows')
  BuiltList<FinanceAdjustmentsReportRowDto> get rows;

  FinanceAdjustmentsExportSnapshotDto._();

  factory FinanceAdjustmentsExportSnapshotDto([
    void updates(FinanceAdjustmentsExportSnapshotDtoBuilder b),
  ]) = _$FinanceAdjustmentsExportSnapshotDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceAdjustmentsExportSnapshotDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceAdjustmentsExportSnapshotDto> get serializer =>
      _$FinanceAdjustmentsExportSnapshotDtoSerializer();
}

class _$FinanceAdjustmentsExportSnapshotDtoSerializer
    implements PrimitiveSerializer<FinanceAdjustmentsExportSnapshotDto> {
  @override
  final Iterable<Type> types = const [
    FinanceAdjustmentsExportSnapshotDto,
    _$FinanceAdjustmentsExportSnapshotDto,
  ];

  @override
  final String wireName = r'FinanceAdjustmentsExportSnapshotDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceAdjustmentsExportSnapshotDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        FinanceAdjustmentsExportSnapshotDtoStateEnum,
      ),
    );
    yield r'as_of';
    yield serializers.serialize(
      object.asOf,
      specifiedType: const FullType(String),
    );
    yield r'cohort_digest';
    yield serializers.serialize(
      object.cohortDigest,
      specifiedType: const FullType(String),
    );
    yield r'row_count';
    yield serializers.serialize(
      object.rowCount,
      specifiedType: const FullType(num),
    );
    yield r'download_expires_at';
    yield serializers.serialize(
      object.downloadExpiresAt,
      specifiedType: const FullType(String),
    );
    yield r'disclosure';
    yield serializers.serialize(
      object.disclosure,
      specifiedType: const FullType(String),
    );
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
    );
    yield r'currency_groups';
    yield serializers.serialize(
      object.currencyGroups,
      specifiedType: const FullType(BuiltList, [
        FullType(FinanceAdjustmentsCurrencyGroupDto),
      ]),
    );
    yield r'rows';
    yield serializers.serialize(
      object.rows,
      specifiedType: const FullType(BuiltList, [
        FullType(FinanceAdjustmentsReportRowDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceAdjustmentsExportSnapshotDto object, {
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
    required FinanceAdjustmentsExportSnapshotDtoBuilder result,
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
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      FinanceAdjustmentsExportSnapshotDtoStateEnum,
                    ),
                  )
                  as FinanceAdjustmentsExportSnapshotDtoStateEnum;
          result.state = valueDes;
          break;
        case r'as_of':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.asOf = valueDes;
          break;
        case r'cohort_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.cohortDigest = valueDes;
          break;
        case r'row_count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.rowCount = valueDes;
          break;
        case r'download_expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.downloadExpiresAt = valueDes;
          break;
        case r'disclosure':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.disclosure = valueDes;
          break;
        case r'replayed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.replayed = valueDes;
          break;
        case r'currency_groups':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(FinanceAdjustmentsCurrencyGroupDto),
                    ]),
                  )
                  as BuiltList<FinanceAdjustmentsCurrencyGroupDto>;
          result.currencyGroups.replace(valueDes);
          break;
        case r'rows':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(FinanceAdjustmentsReportRowDto),
                    ]),
                  )
                  as BuiltList<FinanceAdjustmentsReportRowDto>;
          result.rows.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceAdjustmentsExportSnapshotDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceAdjustmentsExportSnapshotDtoBuilder();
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

class FinanceAdjustmentsExportSnapshotDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ready')
  static const FinanceAdjustmentsExportSnapshotDtoStateEnum ready =
      _$financeAdjustmentsExportSnapshotDtoStateEnum_ready;
  @BuiltValueEnumConst(wireName: r'expired')
  static const FinanceAdjustmentsExportSnapshotDtoStateEnum expired =
      _$financeAdjustmentsExportSnapshotDtoStateEnum_expired;
  @BuiltValueEnumConst(wireName: r'revoked')
  static const FinanceAdjustmentsExportSnapshotDtoStateEnum revoked =
      _$financeAdjustmentsExportSnapshotDtoStateEnum_revoked;

  static Serializer<FinanceAdjustmentsExportSnapshotDtoStateEnum>
  get serializer => _$financeAdjustmentsExportSnapshotDtoStateEnumSerializer;

  const FinanceAdjustmentsExportSnapshotDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<FinanceAdjustmentsExportSnapshotDtoStateEnum> get values =>
      _$financeAdjustmentsExportSnapshotDtoStateEnumValues;
  static FinanceAdjustmentsExportSnapshotDtoStateEnum valueOf(String name) =>
      _$financeAdjustmentsExportSnapshotDtoStateEnumValueOf(name);
}
