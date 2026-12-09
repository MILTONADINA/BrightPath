//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/cohort_profiles_signal_field_dto.dart';
import 'package:brightpath_api/src/model/cohort_profiles_signal_label_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'cohort_profiles_approve_signal_inventory_dto.g.dart';

/// CohortProfilesApproveSignalInventoryDto
///
/// Properties:
/// * [intentId] - Stable intent id; a replay with a different body is refused
/// * [inventoryType]
/// * [journey]
/// * [signalName]
/// * [unit]
/// * [outcomeValues] - Outcome values, e.g. requested, accepted, succeeded, failed
/// * [fields]
/// * [labels]
/// * [retentionClass] - Data-class retention schedule id
/// * [retentionDays]
/// * [alertOwner] - Alert owner role (no personal data)
/// * [runbookRef]
/// * [missingSignalAfterSeconds] - State age after which absence alerts
@BuiltValue()
abstract class CohortProfilesApproveSignalInventoryDto
    implements
        Built<
          CohortProfilesApproveSignalInventoryDto,
          CohortProfilesApproveSignalInventoryDtoBuilder
        > {
  /// Stable intent id; a replay with a different body is refused
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'inventory_type')
  CohortProfilesApproveSignalInventoryDtoInventoryTypeEnum get inventoryType;
  // enum inventoryTypeEnum {  OPERATIONS,  ANALYTICS,  CRASH,  REPLAY,  };

  @BuiltValueField(wireName: r'journey')
  String get journey;

  @BuiltValueField(wireName: r'signal_name')
  String get signalName;

  @BuiltValueField(wireName: r'unit')
  CohortProfilesApproveSignalInventoryDtoUnitEnum get unit;
  // enum unitEnum {  count,  milliseconds,  seconds,  bytes,  ratio,  };

  /// Outcome values, e.g. requested, accepted, succeeded, failed
  @BuiltValueField(wireName: r'outcome_values')
  BuiltList<String> get outcomeValues;

  @BuiltValueField(wireName: r'fields')
  BuiltList<CohortProfilesSignalFieldDto> get fields;

  @BuiltValueField(wireName: r'labels')
  BuiltList<CohortProfilesSignalLabelDto> get labels;

  /// Data-class retention schedule id
  @BuiltValueField(wireName: r'retention_class')
  String get retentionClass;

  @BuiltValueField(wireName: r'retention_days')
  num get retentionDays;

  /// Alert owner role (no personal data)
  @BuiltValueField(wireName: r'alert_owner')
  String get alertOwner;

  @BuiltValueField(wireName: r'runbook_ref')
  String get runbookRef;

  /// State age after which absence alerts
  @BuiltValueField(wireName: r'missing_signal_after_seconds')
  num get missingSignalAfterSeconds;

  CohortProfilesApproveSignalInventoryDto._();

  factory CohortProfilesApproveSignalInventoryDto([
    void updates(CohortProfilesApproveSignalInventoryDtoBuilder b),
  ]) = _$CohortProfilesApproveSignalInventoryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CohortProfilesApproveSignalInventoryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CohortProfilesApproveSignalInventoryDto> get serializer =>
      _$CohortProfilesApproveSignalInventoryDtoSerializer();
}

class _$CohortProfilesApproveSignalInventoryDtoSerializer
    implements PrimitiveSerializer<CohortProfilesApproveSignalInventoryDto> {
  @override
  final Iterable<Type> types = const [
    CohortProfilesApproveSignalInventoryDto,
    _$CohortProfilesApproveSignalInventoryDto,
  ];

  @override
  final String wireName = r'CohortProfilesApproveSignalInventoryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CohortProfilesApproveSignalInventoryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'inventory_type';
    yield serializers.serialize(
      object.inventoryType,
      specifiedType: const FullType(
        CohortProfilesApproveSignalInventoryDtoInventoryTypeEnum,
      ),
    );
    yield r'journey';
    yield serializers.serialize(
      object.journey,
      specifiedType: const FullType(String),
    );
    yield r'signal_name';
    yield serializers.serialize(
      object.signalName,
      specifiedType: const FullType(String),
    );
    yield r'unit';
    yield serializers.serialize(
      object.unit,
      specifiedType: const FullType(
        CohortProfilesApproveSignalInventoryDtoUnitEnum,
      ),
    );
    yield r'outcome_values';
    yield serializers.serialize(
      object.outcomeValues,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'fields';
    yield serializers.serialize(
      object.fields,
      specifiedType: const FullType(BuiltList, [
        FullType(CohortProfilesSignalFieldDto),
      ]),
    );
    yield r'labels';
    yield serializers.serialize(
      object.labels,
      specifiedType: const FullType(BuiltList, [
        FullType(CohortProfilesSignalLabelDto),
      ]),
    );
    yield r'retention_class';
    yield serializers.serialize(
      object.retentionClass,
      specifiedType: const FullType(String),
    );
    yield r'retention_days';
    yield serializers.serialize(
      object.retentionDays,
      specifiedType: const FullType(num),
    );
    yield r'alert_owner';
    yield serializers.serialize(
      object.alertOwner,
      specifiedType: const FullType(String),
    );
    yield r'runbook_ref';
    yield serializers.serialize(
      object.runbookRef,
      specifiedType: const FullType(String),
    );
    yield r'missing_signal_after_seconds';
    yield serializers.serialize(
      object.missingSignalAfterSeconds,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CohortProfilesApproveSignalInventoryDto object, {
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
    required CohortProfilesApproveSignalInventoryDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'inventory_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CohortProfilesApproveSignalInventoryDtoInventoryTypeEnum,
                    ),
                  )
                  as CohortProfilesApproveSignalInventoryDtoInventoryTypeEnum;
          result.inventoryType = valueDes;
          break;
        case r'journey':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.journey = valueDes;
          break;
        case r'signal_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.signalName = valueDes;
          break;
        case r'unit':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CohortProfilesApproveSignalInventoryDtoUnitEnum,
                    ),
                  )
                  as CohortProfilesApproveSignalInventoryDtoUnitEnum;
          result.unit = valueDes;
          break;
        case r'outcome_values':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.outcomeValues.replace(valueDes);
          break;
        case r'fields':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(CohortProfilesSignalFieldDto),
                    ]),
                  )
                  as BuiltList<CohortProfilesSignalFieldDto>;
          result.fields.replace(valueDes);
          break;
        case r'labels':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(CohortProfilesSignalLabelDto),
                    ]),
                  )
                  as BuiltList<CohortProfilesSignalLabelDto>;
          result.labels.replace(valueDes);
          break;
        case r'retention_class':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.retentionClass = valueDes;
          break;
        case r'retention_days':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.retentionDays = valueDes;
          break;
        case r'alert_owner':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.alertOwner = valueDes;
          break;
        case r'runbook_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.runbookRef = valueDes;
          break;
        case r'missing_signal_after_seconds':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.missingSignalAfterSeconds = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CohortProfilesApproveSignalInventoryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CohortProfilesApproveSignalInventoryDtoBuilder();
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

class CohortProfilesApproveSignalInventoryDtoInventoryTypeEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'OPERATIONS')
  static const CohortProfilesApproveSignalInventoryDtoInventoryTypeEnum
  OPERATIONS =
      _$cohortProfilesApproveSignalInventoryDtoInventoryTypeEnum_OPERATIONS;
  @BuiltValueEnumConst(wireName: r'ANALYTICS')
  static const CohortProfilesApproveSignalInventoryDtoInventoryTypeEnum
  ANALYTICS =
      _$cohortProfilesApproveSignalInventoryDtoInventoryTypeEnum_ANALYTICS;
  @BuiltValueEnumConst(wireName: r'CRASH')
  static const CohortProfilesApproveSignalInventoryDtoInventoryTypeEnum CRASH =
      _$cohortProfilesApproveSignalInventoryDtoInventoryTypeEnum_CRASH;
  @BuiltValueEnumConst(wireName: r'REPLAY')
  static const CohortProfilesApproveSignalInventoryDtoInventoryTypeEnum REPLAY =
      _$cohortProfilesApproveSignalInventoryDtoInventoryTypeEnum_REPLAY;

  static Serializer<CohortProfilesApproveSignalInventoryDtoInventoryTypeEnum>
  get serializer =>
      _$cohortProfilesApproveSignalInventoryDtoInventoryTypeEnumSerializer;

  const CohortProfilesApproveSignalInventoryDtoInventoryTypeEnum._(String name)
    : super(name);

  static BuiltSet<CohortProfilesApproveSignalInventoryDtoInventoryTypeEnum>
  get values =>
      _$cohortProfilesApproveSignalInventoryDtoInventoryTypeEnumValues;
  static CohortProfilesApproveSignalInventoryDtoInventoryTypeEnum valueOf(
    String name,
  ) => _$cohortProfilesApproveSignalInventoryDtoInventoryTypeEnumValueOf(name);
}

class CohortProfilesApproveSignalInventoryDtoUnitEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'count')
  static const CohortProfilesApproveSignalInventoryDtoUnitEnum count =
      _$cohortProfilesApproveSignalInventoryDtoUnitEnum_count;
  @BuiltValueEnumConst(wireName: r'milliseconds')
  static const CohortProfilesApproveSignalInventoryDtoUnitEnum milliseconds =
      _$cohortProfilesApproveSignalInventoryDtoUnitEnum_milliseconds;
  @BuiltValueEnumConst(wireName: r'seconds')
  static const CohortProfilesApproveSignalInventoryDtoUnitEnum seconds =
      _$cohortProfilesApproveSignalInventoryDtoUnitEnum_seconds;
  @BuiltValueEnumConst(wireName: r'bytes')
  static const CohortProfilesApproveSignalInventoryDtoUnitEnum bytes =
      _$cohortProfilesApproveSignalInventoryDtoUnitEnum_bytes;
  @BuiltValueEnumConst(wireName: r'ratio')
  static const CohortProfilesApproveSignalInventoryDtoUnitEnum ratio =
      _$cohortProfilesApproveSignalInventoryDtoUnitEnum_ratio;

  static Serializer<CohortProfilesApproveSignalInventoryDtoUnitEnum>
  get serializer => _$cohortProfilesApproveSignalInventoryDtoUnitEnumSerializer;

  const CohortProfilesApproveSignalInventoryDtoUnitEnum._(String name)
    : super(name);

  static BuiltSet<CohortProfilesApproveSignalInventoryDtoUnitEnum> get values =>
      _$cohortProfilesApproveSignalInventoryDtoUnitEnumValues;
  static CohortProfilesApproveSignalInventoryDtoUnitEnum valueOf(String name) =>
      _$cohortProfilesApproveSignalInventoryDtoUnitEnumValueOf(name);
}
