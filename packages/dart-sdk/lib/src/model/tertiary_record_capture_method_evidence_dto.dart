//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_record_capture_method_evidence_dto.g.dart';

/// TertiaryRecordCaptureMethodEvidenceDto
///
/// Properties:
/// * [intentId]
/// * [evidenceKind]
/// * [measured] - False for a claim that was not measured (marketing, device presence)
/// * [measurement] - The measured values as reported
/// * [evidenceRef]
/// * [measuredAt]
/// * [expiresAt]
@BuiltValue()
abstract class TertiaryRecordCaptureMethodEvidenceDto
    implements
        Built<
          TertiaryRecordCaptureMethodEvidenceDto,
          TertiaryRecordCaptureMethodEvidenceDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'evidence_kind')
  TertiaryRecordCaptureMethodEvidenceDtoEvidenceKindEnum get evidenceKind;
  // enum evidenceKindEnum {  cohort_prevalence,  coercion,  false_accept_rate,  false_reject_rate,  demographic_bias,  accessible_fallback,  hardware_lifecycle,  support,  offline_trust,  breach_recovery,  total_cost,  };

  /// False for a claim that was not measured (marketing, device presence)
  @BuiltValueField(wireName: r'measured')
  bool get measured;

  /// The measured values as reported
  @BuiltValueField(wireName: r'measurement')
  BuiltMap<String, JsonObject?> get measurement;

  @BuiltValueField(wireName: r'evidence_ref')
  String get evidenceRef;

  @BuiltValueField(wireName: r'measured_at')
  DateTime get measuredAt;

  @BuiltValueField(wireName: r'expires_at')
  DateTime get expiresAt;

  TertiaryRecordCaptureMethodEvidenceDto._();

  factory TertiaryRecordCaptureMethodEvidenceDto([
    void updates(TertiaryRecordCaptureMethodEvidenceDtoBuilder b),
  ]) = _$TertiaryRecordCaptureMethodEvidenceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryRecordCaptureMethodEvidenceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryRecordCaptureMethodEvidenceDto> get serializer =>
      _$TertiaryRecordCaptureMethodEvidenceDtoSerializer();
}

class _$TertiaryRecordCaptureMethodEvidenceDtoSerializer
    implements PrimitiveSerializer<TertiaryRecordCaptureMethodEvidenceDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryRecordCaptureMethodEvidenceDto,
    _$TertiaryRecordCaptureMethodEvidenceDto,
  ];

  @override
  final String wireName = r'TertiaryRecordCaptureMethodEvidenceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryRecordCaptureMethodEvidenceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'evidence_kind';
    yield serializers.serialize(
      object.evidenceKind,
      specifiedType: const FullType(
        TertiaryRecordCaptureMethodEvidenceDtoEvidenceKindEnum,
      ),
    );
    yield r'measured';
    yield serializers.serialize(
      object.measured,
      specifiedType: const FullType(bool),
    );
    yield r'measurement';
    yield serializers.serialize(
      object.measurement,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType.nullable(JsonObject),
      ]),
    );
    yield r'evidence_ref';
    yield serializers.serialize(
      object.evidenceRef,
      specifiedType: const FullType(String),
    );
    yield r'measured_at';
    yield serializers.serialize(
      object.measuredAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'expires_at';
    yield serializers.serialize(
      object.expiresAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryRecordCaptureMethodEvidenceDto object, {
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
    required TertiaryRecordCaptureMethodEvidenceDtoBuilder result,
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
        case r'evidence_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryRecordCaptureMethodEvidenceDtoEvidenceKindEnum,
                    ),
                  )
                  as TertiaryRecordCaptureMethodEvidenceDtoEvidenceKindEnum;
          result.evidenceKind = valueDes;
          break;
        case r'measured':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.measured = valueDes;
          break;
        case r'measurement':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>;
          result.measurement.replace(valueDes);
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
        case r'measured_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.measuredAt = valueDes;
          break;
        case r'expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.expiresAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryRecordCaptureMethodEvidenceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryRecordCaptureMethodEvidenceDtoBuilder();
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

class TertiaryRecordCaptureMethodEvidenceDtoEvidenceKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'cohort_prevalence')
  static const TertiaryRecordCaptureMethodEvidenceDtoEvidenceKindEnum
  cohortPrevalence =
      _$tertiaryRecordCaptureMethodEvidenceDtoEvidenceKindEnum_cohortPrevalence;
  @BuiltValueEnumConst(wireName: r'coercion')
  static const TertiaryRecordCaptureMethodEvidenceDtoEvidenceKindEnum coercion =
      _$tertiaryRecordCaptureMethodEvidenceDtoEvidenceKindEnum_coercion;
  @BuiltValueEnumConst(wireName: r'false_accept_rate')
  static const TertiaryRecordCaptureMethodEvidenceDtoEvidenceKindEnum
  falseAcceptRate =
      _$tertiaryRecordCaptureMethodEvidenceDtoEvidenceKindEnum_falseAcceptRate;
  @BuiltValueEnumConst(wireName: r'false_reject_rate')
  static const TertiaryRecordCaptureMethodEvidenceDtoEvidenceKindEnum
  falseRejectRate =
      _$tertiaryRecordCaptureMethodEvidenceDtoEvidenceKindEnum_falseRejectRate;
  @BuiltValueEnumConst(wireName: r'demographic_bias')
  static const TertiaryRecordCaptureMethodEvidenceDtoEvidenceKindEnum
  demographicBias =
      _$tertiaryRecordCaptureMethodEvidenceDtoEvidenceKindEnum_demographicBias;
  @BuiltValueEnumConst(wireName: r'accessible_fallback')
  static const TertiaryRecordCaptureMethodEvidenceDtoEvidenceKindEnum
  accessibleFallback =
      _$tertiaryRecordCaptureMethodEvidenceDtoEvidenceKindEnum_accessibleFallback;
  @BuiltValueEnumConst(wireName: r'hardware_lifecycle')
  static const TertiaryRecordCaptureMethodEvidenceDtoEvidenceKindEnum
  hardwareLifecycle =
      _$tertiaryRecordCaptureMethodEvidenceDtoEvidenceKindEnum_hardwareLifecycle;
  @BuiltValueEnumConst(wireName: r'support')
  static const TertiaryRecordCaptureMethodEvidenceDtoEvidenceKindEnum support =
      _$tertiaryRecordCaptureMethodEvidenceDtoEvidenceKindEnum_support;
  @BuiltValueEnumConst(wireName: r'offline_trust')
  static const TertiaryRecordCaptureMethodEvidenceDtoEvidenceKindEnum
  offlineTrust =
      _$tertiaryRecordCaptureMethodEvidenceDtoEvidenceKindEnum_offlineTrust;
  @BuiltValueEnumConst(wireName: r'breach_recovery')
  static const TertiaryRecordCaptureMethodEvidenceDtoEvidenceKindEnum
  breachRecovery =
      _$tertiaryRecordCaptureMethodEvidenceDtoEvidenceKindEnum_breachRecovery;
  @BuiltValueEnumConst(wireName: r'total_cost')
  static const TertiaryRecordCaptureMethodEvidenceDtoEvidenceKindEnum
  totalCost =
      _$tertiaryRecordCaptureMethodEvidenceDtoEvidenceKindEnum_totalCost;

  static Serializer<TertiaryRecordCaptureMethodEvidenceDtoEvidenceKindEnum>
  get serializer =>
      _$tertiaryRecordCaptureMethodEvidenceDtoEvidenceKindEnumSerializer;

  const TertiaryRecordCaptureMethodEvidenceDtoEvidenceKindEnum._(String name)
    : super(name);

  static BuiltSet<TertiaryRecordCaptureMethodEvidenceDtoEvidenceKindEnum>
  get values => _$tertiaryRecordCaptureMethodEvidenceDtoEvidenceKindEnumValues;
  static TertiaryRecordCaptureMethodEvidenceDtoEvidenceKindEnum valueOf(
    String name,
  ) => _$tertiaryRecordCaptureMethodEvidenceDtoEvidenceKindEnumValueOf(name);
}
