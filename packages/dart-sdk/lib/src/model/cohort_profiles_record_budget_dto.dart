//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/cohort_profiles_budget_device_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/cohort_profiles_budget_network_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'cohort_profiles_record_budget_dto.g.dart';

/// CohortProfilesRecordBudgetDto
///
/// Properties:
/// * [intentId] - Stable intent id; a replay with a different body is refused
/// * [profileKey]
/// * [metric]
/// * [device]
/// * [network]
/// * [powerCondition]
/// * [storageCondition]
/// * [percentile]
/// * [sampleSize]
/// * [windowStart]
/// * [windowEnd]
/// * [value] - Measured value as an exact decimal string
/// * [unit]
/// * [owner]
/// * [evidenceRef]
@BuiltValue()
abstract class CohortProfilesRecordBudgetDto
    implements
        Built<
          CohortProfilesRecordBudgetDto,
          CohortProfilesRecordBudgetDtoBuilder
        > {
  /// Stable intent id; a replay with a different body is refused
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'profile_key')
  String get profileKey;

  @BuiltValueField(wireName: r'metric')
  CohortProfilesRecordBudgetDtoMetricEnum get metric;
  // enum metricEnum {  startup,  interaction,  api,  payload,  memory,  battery,  storage,  sync,  };

  @BuiltValueField(wireName: r'device')
  CohortProfilesBudgetDeviceDto? get device;

  @BuiltValueField(wireName: r'network')
  CohortProfilesBudgetNetworkDto? get network;

  @BuiltValueField(wireName: r'power_condition')
  String? get powerCondition;

  @BuiltValueField(wireName: r'storage_condition')
  String? get storageCondition;

  @BuiltValueField(wireName: r'percentile')
  num? get percentile;

  @BuiltValueField(wireName: r'sample_size')
  num? get sampleSize;

  @BuiltValueField(wireName: r'window_start')
  String? get windowStart;

  @BuiltValueField(wireName: r'window_end')
  String? get windowEnd;

  /// Measured value as an exact decimal string
  @BuiltValueField(wireName: r'value')
  String get value;

  @BuiltValueField(wireName: r'unit')
  CohortProfilesRecordBudgetDtoUnitEnum get unit;
  // enum unitEnum {  milliseconds,  bytes,  percent,  milliamp_hours,  };

  @BuiltValueField(wireName: r'owner')
  String get owner;

  @BuiltValueField(wireName: r'evidence_ref')
  String get evidenceRef;

  CohortProfilesRecordBudgetDto._();

  factory CohortProfilesRecordBudgetDto([
    void updates(CohortProfilesRecordBudgetDtoBuilder b),
  ]) = _$CohortProfilesRecordBudgetDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CohortProfilesRecordBudgetDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CohortProfilesRecordBudgetDto> get serializer =>
      _$CohortProfilesRecordBudgetDtoSerializer();
}

class _$CohortProfilesRecordBudgetDtoSerializer
    implements PrimitiveSerializer<CohortProfilesRecordBudgetDto> {
  @override
  final Iterable<Type> types = const [
    CohortProfilesRecordBudgetDto,
    _$CohortProfilesRecordBudgetDto,
  ];

  @override
  final String wireName = r'CohortProfilesRecordBudgetDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CohortProfilesRecordBudgetDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'profile_key';
    yield serializers.serialize(
      object.profileKey,
      specifiedType: const FullType(String),
    );
    yield r'metric';
    yield serializers.serialize(
      object.metric,
      specifiedType: const FullType(CohortProfilesRecordBudgetDtoMetricEnum),
    );
    if (object.device != null) {
      yield r'device';
      yield serializers.serialize(
        object.device,
        specifiedType: const FullType(CohortProfilesBudgetDeviceDto),
      );
    }
    if (object.network != null) {
      yield r'network';
      yield serializers.serialize(
        object.network,
        specifiedType: const FullType(CohortProfilesBudgetNetworkDto),
      );
    }
    if (object.powerCondition != null) {
      yield r'power_condition';
      yield serializers.serialize(
        object.powerCondition,
        specifiedType: const FullType(String),
      );
    }
    if (object.storageCondition != null) {
      yield r'storage_condition';
      yield serializers.serialize(
        object.storageCondition,
        specifiedType: const FullType(String),
      );
    }
    if (object.percentile != null) {
      yield r'percentile';
      yield serializers.serialize(
        object.percentile,
        specifiedType: const FullType(num),
      );
    }
    if (object.sampleSize != null) {
      yield r'sample_size';
      yield serializers.serialize(
        object.sampleSize,
        specifiedType: const FullType(num),
      );
    }
    if (object.windowStart != null) {
      yield r'window_start';
      yield serializers.serialize(
        object.windowStart,
        specifiedType: const FullType(String),
      );
    }
    if (object.windowEnd != null) {
      yield r'window_end';
      yield serializers.serialize(
        object.windowEnd,
        specifiedType: const FullType(String),
      );
    }
    yield r'value';
    yield serializers.serialize(
      object.value,
      specifiedType: const FullType(String),
    );
    yield r'unit';
    yield serializers.serialize(
      object.unit,
      specifiedType: const FullType(CohortProfilesRecordBudgetDtoUnitEnum),
    );
    yield r'owner';
    yield serializers.serialize(
      object.owner,
      specifiedType: const FullType(String),
    );
    yield r'evidence_ref';
    yield serializers.serialize(
      object.evidenceRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CohortProfilesRecordBudgetDto object, {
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
    required CohortProfilesRecordBudgetDtoBuilder result,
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
        case r'profile_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.profileKey = valueDes;
          break;
        case r'metric':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CohortProfilesRecordBudgetDtoMetricEnum,
                    ),
                  )
                  as CohortProfilesRecordBudgetDtoMetricEnum;
          result.metric = valueDes;
          break;
        case r'device':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CohortProfilesBudgetDeviceDto,
                    ),
                  )
                  as CohortProfilesBudgetDeviceDto;
          result.device.replace(valueDes);
          break;
        case r'network':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CohortProfilesBudgetNetworkDto,
                    ),
                  )
                  as CohortProfilesBudgetNetworkDto;
          result.network.replace(valueDes);
          break;
        case r'power_condition':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.powerCondition = valueDes;
          break;
        case r'storage_condition':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.storageCondition = valueDes;
          break;
        case r'percentile':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.percentile = valueDes;
          break;
        case r'sample_size':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.sampleSize = valueDes;
          break;
        case r'window_start':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.windowStart = valueDes;
          break;
        case r'window_end':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.windowEnd = valueDes;
          break;
        case r'value':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.value = valueDes;
          break;
        case r'unit':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CohortProfilesRecordBudgetDtoUnitEnum,
                    ),
                  )
                  as CohortProfilesRecordBudgetDtoUnitEnum;
          result.unit = valueDes;
          break;
        case r'owner':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.owner = valueDes;
          break;
        case r'evidence_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.evidenceRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CohortProfilesRecordBudgetDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CohortProfilesRecordBudgetDtoBuilder();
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

class CohortProfilesRecordBudgetDtoMetricEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'startup')
  static const CohortProfilesRecordBudgetDtoMetricEnum startup =
      _$cohortProfilesRecordBudgetDtoMetricEnum_startup;
  @BuiltValueEnumConst(wireName: r'interaction')
  static const CohortProfilesRecordBudgetDtoMetricEnum interaction =
      _$cohortProfilesRecordBudgetDtoMetricEnum_interaction;
  @BuiltValueEnumConst(wireName: r'api')
  static const CohortProfilesRecordBudgetDtoMetricEnum api =
      _$cohortProfilesRecordBudgetDtoMetricEnum_api;
  @BuiltValueEnumConst(wireName: r'payload')
  static const CohortProfilesRecordBudgetDtoMetricEnum payload =
      _$cohortProfilesRecordBudgetDtoMetricEnum_payload;
  @BuiltValueEnumConst(wireName: r'memory')
  static const CohortProfilesRecordBudgetDtoMetricEnum memory =
      _$cohortProfilesRecordBudgetDtoMetricEnum_memory;
  @BuiltValueEnumConst(wireName: r'battery')
  static const CohortProfilesRecordBudgetDtoMetricEnum battery =
      _$cohortProfilesRecordBudgetDtoMetricEnum_battery;
  @BuiltValueEnumConst(wireName: r'storage')
  static const CohortProfilesRecordBudgetDtoMetricEnum storage =
      _$cohortProfilesRecordBudgetDtoMetricEnum_storage;
  @BuiltValueEnumConst(wireName: r'sync')
  static const CohortProfilesRecordBudgetDtoMetricEnum sync_ =
      _$cohortProfilesRecordBudgetDtoMetricEnum_sync_;

  static Serializer<CohortProfilesRecordBudgetDtoMetricEnum> get serializer =>
      _$cohortProfilesRecordBudgetDtoMetricEnumSerializer;

  const CohortProfilesRecordBudgetDtoMetricEnum._(String name) : super(name);

  static BuiltSet<CohortProfilesRecordBudgetDtoMetricEnum> get values =>
      _$cohortProfilesRecordBudgetDtoMetricEnumValues;
  static CohortProfilesRecordBudgetDtoMetricEnum valueOf(String name) =>
      _$cohortProfilesRecordBudgetDtoMetricEnumValueOf(name);
}

class CohortProfilesRecordBudgetDtoUnitEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'milliseconds')
  static const CohortProfilesRecordBudgetDtoUnitEnum milliseconds =
      _$cohortProfilesRecordBudgetDtoUnitEnum_milliseconds;
  @BuiltValueEnumConst(wireName: r'bytes')
  static const CohortProfilesRecordBudgetDtoUnitEnum bytes =
      _$cohortProfilesRecordBudgetDtoUnitEnum_bytes;
  @BuiltValueEnumConst(wireName: r'percent')
  static const CohortProfilesRecordBudgetDtoUnitEnum percent =
      _$cohortProfilesRecordBudgetDtoUnitEnum_percent;
  @BuiltValueEnumConst(wireName: r'milliamp_hours')
  static const CohortProfilesRecordBudgetDtoUnitEnum milliampHours =
      _$cohortProfilesRecordBudgetDtoUnitEnum_milliampHours;

  static Serializer<CohortProfilesRecordBudgetDtoUnitEnum> get serializer =>
      _$cohortProfilesRecordBudgetDtoUnitEnumSerializer;

  const CohortProfilesRecordBudgetDtoUnitEnum._(String name) : super(name);

  static BuiltSet<CohortProfilesRecordBudgetDtoUnitEnum> get values =>
      _$cohortProfilesRecordBudgetDtoUnitEnumValues;
  static CohortProfilesRecordBudgetDtoUnitEnum valueOf(String name) =>
      _$cohortProfilesRecordBudgetDtoUnitEnumValueOf(name);
}
