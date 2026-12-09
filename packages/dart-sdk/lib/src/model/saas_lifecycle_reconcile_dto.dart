//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'saas_lifecycle_reconcile_dto.g.dart';

/// SaasLifecycleReconcileDto
///
/// Properties:
/// * [effectId] - Provider/manual effect id; a duplicate callback converges
/// * [outcome]
/// * [evidenceRef] - Settlement or failure evidence reference
/// * [settledAmount] - Exact settled amount as a string
/// * [currency] - ISO 4217 currency of the settled amount
/// * [providerRef] - Provider reference
@BuiltValue()
abstract class SaasLifecycleReconcileDto
    implements
        Built<SaasLifecycleReconcileDto, SaasLifecycleReconcileDtoBuilder> {
  /// Provider/manual effect id; a duplicate callback converges
  @BuiltValueField(wireName: r'effect_id')
  String get effectId;

  @BuiltValueField(wireName: r'outcome')
  SaasLifecycleReconcileDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  settled,  failed,  indeterminate,  };

  /// Settlement or failure evidence reference
  @BuiltValueField(wireName: r'evidence_ref')
  String? get evidenceRef;

  /// Exact settled amount as a string
  @BuiltValueField(wireName: r'settled_amount')
  String? get settledAmount;

  /// ISO 4217 currency of the settled amount
  @BuiltValueField(wireName: r'currency')
  String? get currency;

  /// Provider reference
  @BuiltValueField(wireName: r'provider_ref')
  String? get providerRef;

  SaasLifecycleReconcileDto._();

  factory SaasLifecycleReconcileDto([
    void updates(SaasLifecycleReconcileDtoBuilder b),
  ]) = _$SaasLifecycleReconcileDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SaasLifecycleReconcileDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SaasLifecycleReconcileDto> get serializer =>
      _$SaasLifecycleReconcileDtoSerializer();
}

class _$SaasLifecycleReconcileDtoSerializer
    implements PrimitiveSerializer<SaasLifecycleReconcileDto> {
  @override
  final Iterable<Type> types = const [
    SaasLifecycleReconcileDto,
    _$SaasLifecycleReconcileDto,
  ];

  @override
  final String wireName = r'SaasLifecycleReconcileDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SaasLifecycleReconcileDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'effect_id';
    yield serializers.serialize(
      object.effectId,
      specifiedType: const FullType(String),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(SaasLifecycleReconcileDtoOutcomeEnum),
    );
    if (object.evidenceRef != null) {
      yield r'evidence_ref';
      yield serializers.serialize(
        object.evidenceRef,
        specifiedType: const FullType(String),
      );
    }
    if (object.settledAmount != null) {
      yield r'settled_amount';
      yield serializers.serialize(
        object.settledAmount,
        specifiedType: const FullType(String),
      );
    }
    if (object.currency != null) {
      yield r'currency';
      yield serializers.serialize(
        object.currency,
        specifiedType: const FullType(String),
      );
    }
    if (object.providerRef != null) {
      yield r'provider_ref';
      yield serializers.serialize(
        object.providerRef,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    SaasLifecycleReconcileDto object, {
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
    required SaasLifecycleReconcileDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'effect_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.effectId = valueDes;
          break;
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SaasLifecycleReconcileDtoOutcomeEnum,
                    ),
                  )
                  as SaasLifecycleReconcileDtoOutcomeEnum;
          result.outcome = valueDes;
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
        case r'settled_amount':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.settledAmount = valueDes;
          break;
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currency = valueDes;
          break;
        case r'provider_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.providerRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SaasLifecycleReconcileDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SaasLifecycleReconcileDtoBuilder();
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

class SaasLifecycleReconcileDtoOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'settled')
  static const SaasLifecycleReconcileDtoOutcomeEnum settled =
      _$saasLifecycleReconcileDtoOutcomeEnum_settled;
  @BuiltValueEnumConst(wireName: r'failed')
  static const SaasLifecycleReconcileDtoOutcomeEnum failed =
      _$saasLifecycleReconcileDtoOutcomeEnum_failed;
  @BuiltValueEnumConst(wireName: r'indeterminate')
  static const SaasLifecycleReconcileDtoOutcomeEnum indeterminate =
      _$saasLifecycleReconcileDtoOutcomeEnum_indeterminate;

  static Serializer<SaasLifecycleReconcileDtoOutcomeEnum> get serializer =>
      _$saasLifecycleReconcileDtoOutcomeEnumSerializer;

  const SaasLifecycleReconcileDtoOutcomeEnum._(String name) : super(name);

  static BuiltSet<SaasLifecycleReconcileDtoOutcomeEnum> get values =>
      _$saasLifecycleReconcileDtoOutcomeEnumValues;
  static SaasLifecycleReconcileDtoOutcomeEnum valueOf(String name) =>
      _$saasLifecycleReconcileDtoOutcomeEnumValueOf(name);
}
