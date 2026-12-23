//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'cancellation_policy_draft_dto.g.dart';

/// CancellationPolicyDraftDto
///
/// Properties:
/// * [intentId]
/// * [reason]
/// * [effectiveFrom]
/// * [validTo]
/// * [noticePeriodDays]
/// * [appealPeriodDays]
/// * [reactivationWindowDays]
/// * [retainedPaths]
/// * [sourceRef]
@BuiltValue()
abstract class CancellationPolicyDraftDto
    implements
        Built<CancellationPolicyDraftDto, CancellationPolicyDraftDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'effective_from')
  DateTime? get effectiveFrom;

  @BuiltValueField(wireName: r'valid_to')
  DateTime? get validTo;

  @BuiltValueField(wireName: r'notice_period_days')
  num get noticePeriodDays;

  @BuiltValueField(wireName: r'appeal_period_days')
  num get appealPeriodDays;

  @BuiltValueField(wireName: r'reactivation_window_days')
  num get reactivationWindowDays;

  @BuiltValueField(wireName: r'retained_paths')
  BuiltList<CancellationPolicyDraftDtoRetainedPathsEnum> get retainedPaths;
  // enum retainedPathsEnum {  security,  rights,  billing_dispute,  export,  reconciliation,  recovery,  safety,  };

  @BuiltValueField(wireName: r'source_ref')
  String get sourceRef;

  CancellationPolicyDraftDto._();

  factory CancellationPolicyDraftDto(
          [void updates(CancellationPolicyDraftDtoBuilder b)]) =
      _$CancellationPolicyDraftDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CancellationPolicyDraftDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CancellationPolicyDraftDto> get serializer =>
      _$CancellationPolicyDraftDtoSerializer();
}

class _$CancellationPolicyDraftDtoSerializer
    implements PrimitiveSerializer<CancellationPolicyDraftDto> {
  @override
  final Iterable<Type> types = const [
    CancellationPolicyDraftDto,
    _$CancellationPolicyDraftDto
  ];

  @override
  final String wireName = r'CancellationPolicyDraftDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CancellationPolicyDraftDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    if (object.effectiveFrom != null) {
      yield r'effective_from';
      yield serializers.serialize(
        object.effectiveFrom,
        specifiedType: const FullType(DateTime),
      );
    }
    if (object.validTo != null) {
      yield r'valid_to';
      yield serializers.serialize(
        object.validTo,
        specifiedType: const FullType(DateTime),
      );
    }
    yield r'notice_period_days';
    yield serializers.serialize(
      object.noticePeriodDays,
      specifiedType: const FullType(num),
    );
    yield r'appeal_period_days';
    yield serializers.serialize(
      object.appealPeriodDays,
      specifiedType: const FullType(num),
    );
    yield r'reactivation_window_days';
    yield serializers.serialize(
      object.reactivationWindowDays,
      specifiedType: const FullType(num),
    );
    yield r'retained_paths';
    yield serializers.serialize(
      object.retainedPaths,
      specifiedType: const FullType(
          BuiltList, [FullType(CancellationPolicyDraftDtoRetainedPathsEnum)]),
    );
    yield r'source_ref';
    yield serializers.serialize(
      object.sourceRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CancellationPolicyDraftDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required CancellationPolicyDraftDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'effective_from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.effectiveFrom = valueDes;
          break;
        case r'valid_to':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.validTo = valueDes;
          break;
        case r'notice_period_days':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.noticePeriodDays = valueDes;
          break;
        case r'appeal_period_days':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.appealPeriodDays = valueDes;
          break;
        case r'reactivation_window_days':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.reactivationWindowDays = valueDes;
          break;
        case r'retained_paths':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList,
                [FullType(CancellationPolicyDraftDtoRetainedPathsEnum)]),
          ) as BuiltList<CancellationPolicyDraftDtoRetainedPathsEnum>;
          result.retainedPaths.replace(valueDes);
          break;
        case r'source_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.sourceRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CancellationPolicyDraftDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CancellationPolicyDraftDtoBuilder();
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

class CancellationPolicyDraftDtoRetainedPathsEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'security')
  static const CancellationPolicyDraftDtoRetainedPathsEnum security =
      _$cancellationPolicyDraftDtoRetainedPathsEnum_security;
  @BuiltValueEnumConst(wireName: r'rights')
  static const CancellationPolicyDraftDtoRetainedPathsEnum rights =
      _$cancellationPolicyDraftDtoRetainedPathsEnum_rights;
  @BuiltValueEnumConst(wireName: r'billing_dispute')
  static const CancellationPolicyDraftDtoRetainedPathsEnum billingDispute =
      _$cancellationPolicyDraftDtoRetainedPathsEnum_billingDispute;
  @BuiltValueEnumConst(wireName: r'export')
  static const CancellationPolicyDraftDtoRetainedPathsEnum export_ =
      _$cancellationPolicyDraftDtoRetainedPathsEnum_export_;
  @BuiltValueEnumConst(wireName: r'reconciliation')
  static const CancellationPolicyDraftDtoRetainedPathsEnum reconciliation =
      _$cancellationPolicyDraftDtoRetainedPathsEnum_reconciliation;
  @BuiltValueEnumConst(wireName: r'recovery')
  static const CancellationPolicyDraftDtoRetainedPathsEnum recovery =
      _$cancellationPolicyDraftDtoRetainedPathsEnum_recovery;
  @BuiltValueEnumConst(wireName: r'safety')
  static const CancellationPolicyDraftDtoRetainedPathsEnum safety =
      _$cancellationPolicyDraftDtoRetainedPathsEnum_safety;

  static Serializer<CancellationPolicyDraftDtoRetainedPathsEnum>
      get serializer => _$cancellationPolicyDraftDtoRetainedPathsEnumSerializer;

  const CancellationPolicyDraftDtoRetainedPathsEnum._(String name)
      : super(name);

  static BuiltSet<CancellationPolicyDraftDtoRetainedPathsEnum> get values =>
      _$cancellationPolicyDraftDtoRetainedPathsEnumValues;
  static CancellationPolicyDraftDtoRetainedPathsEnum valueOf(String name) =>
      _$cancellationPolicyDraftDtoRetainedPathsEnumValueOf(name);
}
