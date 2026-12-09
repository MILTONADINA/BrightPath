//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_capture_method_activation_view_dto.g.dart';

/// TertiaryCaptureMethodActivationViewDto
///
/// Properties:
/// * [method]
/// * [activatable]
/// * [missing]
/// * [stale]
/// * [accessiblePathPreserved] - The approved accessible non-biometric path is always kept
@BuiltValue()
abstract class TertiaryCaptureMethodActivationViewDto
    implements
        Built<
          TertiaryCaptureMethodActivationViewDto,
          TertiaryCaptureMethodActivationViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'method')
  String get method;

  @BuiltValueField(wireName: r'activatable')
  bool get activatable;

  @BuiltValueField(wireName: r'missing')
  BuiltList<TertiaryCaptureMethodActivationViewDtoMissingEnum> get missing;
  // enum missingEnum {  cohort_prevalence,  coercion,  false_accept_rate,  false_reject_rate,  demographic_bias,  accessible_fallback,  hardware_lifecycle,  support,  offline_trust,  breach_recovery,  total_cost,  };

  @BuiltValueField(wireName: r'stale')
  BuiltList<TertiaryCaptureMethodActivationViewDtoStaleEnum> get stale;
  // enum staleEnum {  cohort_prevalence,  coercion,  false_accept_rate,  false_reject_rate,  demographic_bias,  accessible_fallback,  hardware_lifecycle,  support,  offline_trust,  breach_recovery,  total_cost,  };

  /// The approved accessible non-biometric path is always kept
  @BuiltValueField(wireName: r'accessible_path_preserved')
  bool get accessiblePathPreserved;

  TertiaryCaptureMethodActivationViewDto._();

  factory TertiaryCaptureMethodActivationViewDto([
    void updates(TertiaryCaptureMethodActivationViewDtoBuilder b),
  ]) = _$TertiaryCaptureMethodActivationViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryCaptureMethodActivationViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryCaptureMethodActivationViewDto> get serializer =>
      _$TertiaryCaptureMethodActivationViewDtoSerializer();
}

class _$TertiaryCaptureMethodActivationViewDtoSerializer
    implements PrimitiveSerializer<TertiaryCaptureMethodActivationViewDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryCaptureMethodActivationViewDto,
    _$TertiaryCaptureMethodActivationViewDto,
  ];

  @override
  final String wireName = r'TertiaryCaptureMethodActivationViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryCaptureMethodActivationViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'method';
    yield serializers.serialize(
      object.method,
      specifiedType: const FullType(String),
    );
    yield r'activatable';
    yield serializers.serialize(
      object.activatable,
      specifiedType: const FullType(bool),
    );
    yield r'missing';
    yield serializers.serialize(
      object.missing,
      specifiedType: const FullType(BuiltList, [
        FullType(TertiaryCaptureMethodActivationViewDtoMissingEnum),
      ]),
    );
    yield r'stale';
    yield serializers.serialize(
      object.stale,
      specifiedType: const FullType(BuiltList, [
        FullType(TertiaryCaptureMethodActivationViewDtoStaleEnum),
      ]),
    );
    yield r'accessible_path_preserved';
    yield serializers.serialize(
      object.accessiblePathPreserved,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryCaptureMethodActivationViewDto object, {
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
    required TertiaryCaptureMethodActivationViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'method':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.method = valueDes;
          break;
        case r'activatable':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.activatable = valueDes;
          break;
        case r'missing':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(
                        TertiaryCaptureMethodActivationViewDtoMissingEnum,
                      ),
                    ]),
                  )
                  as BuiltList<
                    TertiaryCaptureMethodActivationViewDtoMissingEnum
                  >;
          result.missing.replace(valueDes);
          break;
        case r'stale':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(TertiaryCaptureMethodActivationViewDtoStaleEnum),
                    ]),
                  )
                  as BuiltList<TertiaryCaptureMethodActivationViewDtoStaleEnum>;
          result.stale.replace(valueDes);
          break;
        case r'accessible_path_preserved':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.accessiblePathPreserved = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryCaptureMethodActivationViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryCaptureMethodActivationViewDtoBuilder();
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

class TertiaryCaptureMethodActivationViewDtoMissingEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'cohort_prevalence')
  static const TertiaryCaptureMethodActivationViewDtoMissingEnum
  cohortPrevalence =
      _$tertiaryCaptureMethodActivationViewDtoMissingEnum_cohortPrevalence;
  @BuiltValueEnumConst(wireName: r'coercion')
  static const TertiaryCaptureMethodActivationViewDtoMissingEnum coercion =
      _$tertiaryCaptureMethodActivationViewDtoMissingEnum_coercion;
  @BuiltValueEnumConst(wireName: r'false_accept_rate')
  static const TertiaryCaptureMethodActivationViewDtoMissingEnum
  falseAcceptRate =
      _$tertiaryCaptureMethodActivationViewDtoMissingEnum_falseAcceptRate;
  @BuiltValueEnumConst(wireName: r'false_reject_rate')
  static const TertiaryCaptureMethodActivationViewDtoMissingEnum
  falseRejectRate =
      _$tertiaryCaptureMethodActivationViewDtoMissingEnum_falseRejectRate;
  @BuiltValueEnumConst(wireName: r'demographic_bias')
  static const TertiaryCaptureMethodActivationViewDtoMissingEnum
  demographicBias =
      _$tertiaryCaptureMethodActivationViewDtoMissingEnum_demographicBias;
  @BuiltValueEnumConst(wireName: r'accessible_fallback')
  static const TertiaryCaptureMethodActivationViewDtoMissingEnum
  accessibleFallback =
      _$tertiaryCaptureMethodActivationViewDtoMissingEnum_accessibleFallback;
  @BuiltValueEnumConst(wireName: r'hardware_lifecycle')
  static const TertiaryCaptureMethodActivationViewDtoMissingEnum
  hardwareLifecycle =
      _$tertiaryCaptureMethodActivationViewDtoMissingEnum_hardwareLifecycle;
  @BuiltValueEnumConst(wireName: r'support')
  static const TertiaryCaptureMethodActivationViewDtoMissingEnum support =
      _$tertiaryCaptureMethodActivationViewDtoMissingEnum_support;
  @BuiltValueEnumConst(wireName: r'offline_trust')
  static const TertiaryCaptureMethodActivationViewDtoMissingEnum offlineTrust =
      _$tertiaryCaptureMethodActivationViewDtoMissingEnum_offlineTrust;
  @BuiltValueEnumConst(wireName: r'breach_recovery')
  static const TertiaryCaptureMethodActivationViewDtoMissingEnum
  breachRecovery =
      _$tertiaryCaptureMethodActivationViewDtoMissingEnum_breachRecovery;
  @BuiltValueEnumConst(wireName: r'total_cost')
  static const TertiaryCaptureMethodActivationViewDtoMissingEnum totalCost =
      _$tertiaryCaptureMethodActivationViewDtoMissingEnum_totalCost;

  static Serializer<TertiaryCaptureMethodActivationViewDtoMissingEnum>
  get serializer =>
      _$tertiaryCaptureMethodActivationViewDtoMissingEnumSerializer;

  const TertiaryCaptureMethodActivationViewDtoMissingEnum._(String name)
    : super(name);

  static BuiltSet<TertiaryCaptureMethodActivationViewDtoMissingEnum>
  get values => _$tertiaryCaptureMethodActivationViewDtoMissingEnumValues;
  static TertiaryCaptureMethodActivationViewDtoMissingEnum valueOf(
    String name,
  ) => _$tertiaryCaptureMethodActivationViewDtoMissingEnumValueOf(name);
}

class TertiaryCaptureMethodActivationViewDtoStaleEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'cohort_prevalence')
  static const TertiaryCaptureMethodActivationViewDtoStaleEnum
  cohortPrevalence =
      _$tertiaryCaptureMethodActivationViewDtoStaleEnum_cohortPrevalence;
  @BuiltValueEnumConst(wireName: r'coercion')
  static const TertiaryCaptureMethodActivationViewDtoStaleEnum coercion =
      _$tertiaryCaptureMethodActivationViewDtoStaleEnum_coercion;
  @BuiltValueEnumConst(wireName: r'false_accept_rate')
  static const TertiaryCaptureMethodActivationViewDtoStaleEnum falseAcceptRate =
      _$tertiaryCaptureMethodActivationViewDtoStaleEnum_falseAcceptRate;
  @BuiltValueEnumConst(wireName: r'false_reject_rate')
  static const TertiaryCaptureMethodActivationViewDtoStaleEnum falseRejectRate =
      _$tertiaryCaptureMethodActivationViewDtoStaleEnum_falseRejectRate;
  @BuiltValueEnumConst(wireName: r'demographic_bias')
  static const TertiaryCaptureMethodActivationViewDtoStaleEnum demographicBias =
      _$tertiaryCaptureMethodActivationViewDtoStaleEnum_demographicBias;
  @BuiltValueEnumConst(wireName: r'accessible_fallback')
  static const TertiaryCaptureMethodActivationViewDtoStaleEnum
  accessibleFallback =
      _$tertiaryCaptureMethodActivationViewDtoStaleEnum_accessibleFallback;
  @BuiltValueEnumConst(wireName: r'hardware_lifecycle')
  static const TertiaryCaptureMethodActivationViewDtoStaleEnum
  hardwareLifecycle =
      _$tertiaryCaptureMethodActivationViewDtoStaleEnum_hardwareLifecycle;
  @BuiltValueEnumConst(wireName: r'support')
  static const TertiaryCaptureMethodActivationViewDtoStaleEnum support =
      _$tertiaryCaptureMethodActivationViewDtoStaleEnum_support;
  @BuiltValueEnumConst(wireName: r'offline_trust')
  static const TertiaryCaptureMethodActivationViewDtoStaleEnum offlineTrust =
      _$tertiaryCaptureMethodActivationViewDtoStaleEnum_offlineTrust;
  @BuiltValueEnumConst(wireName: r'breach_recovery')
  static const TertiaryCaptureMethodActivationViewDtoStaleEnum breachRecovery =
      _$tertiaryCaptureMethodActivationViewDtoStaleEnum_breachRecovery;
  @BuiltValueEnumConst(wireName: r'total_cost')
  static const TertiaryCaptureMethodActivationViewDtoStaleEnum totalCost =
      _$tertiaryCaptureMethodActivationViewDtoStaleEnum_totalCost;

  static Serializer<TertiaryCaptureMethodActivationViewDtoStaleEnum>
  get serializer => _$tertiaryCaptureMethodActivationViewDtoStaleEnumSerializer;

  const TertiaryCaptureMethodActivationViewDtoStaleEnum._(String name)
    : super(name);

  static BuiltSet<TertiaryCaptureMethodActivationViewDtoStaleEnum> get values =>
      _$tertiaryCaptureMethodActivationViewDtoStaleEnumValues;
  static TertiaryCaptureMethodActivationViewDtoStaleEnum valueOf(String name) =>
      _$tertiaryCaptureMethodActivationViewDtoStaleEnumValueOf(name);
}
