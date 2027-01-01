//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'cancellation_terms_draft_dto.g.dart';

/// CancellationTermsDraftDto
///
/// Properties:
/// * [intentId]
/// * [noticePeriodDays]
/// * [appealPeriodDays]
/// * [reactivationWindowDays] - PROVISIONAL: the export and reactivation window
/// * [retainedPaths]
/// * [sourceRef]
/// * [effectiveFrom]
@BuiltValue()
abstract class CancellationTermsDraftDto
    implements
        Built<CancellationTermsDraftDto, CancellationTermsDraftDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'notice_period_days')
  num get noticePeriodDays;

  @BuiltValueField(wireName: r'appeal_period_days')
  num get appealPeriodDays;

  /// PROVISIONAL: the export and reactivation window
  @BuiltValueField(wireName: r'reactivation_window_days')
  num get reactivationWindowDays;

  @BuiltValueField(wireName: r'retained_paths')
  BuiltList<CancellationTermsDraftDtoRetainedPathsEnum> get retainedPaths;
  // enum retainedPathsEnum {  security,  rights,  billing_dispute,  export,  reconciliation,  recovery,  safety,  };

  @BuiltValueField(wireName: r'source_ref')
  String get sourceRef;

  @BuiltValueField(wireName: r'effective_from')
  DateTime get effectiveFrom;

  CancellationTermsDraftDto._();

  factory CancellationTermsDraftDto(
          [void updates(CancellationTermsDraftDtoBuilder b)]) =
      _$CancellationTermsDraftDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CancellationTermsDraftDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CancellationTermsDraftDto> get serializer =>
      _$CancellationTermsDraftDtoSerializer();
}

class _$CancellationTermsDraftDtoSerializer
    implements PrimitiveSerializer<CancellationTermsDraftDto> {
  @override
  final Iterable<Type> types = const [
    CancellationTermsDraftDto,
    _$CancellationTermsDraftDto
  ];

  @override
  final String wireName = r'CancellationTermsDraftDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CancellationTermsDraftDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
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
          BuiltList, [FullType(CancellationTermsDraftDtoRetainedPathsEnum)]),
    );
    yield r'source_ref';
    yield serializers.serialize(
      object.sourceRef,
      specifiedType: const FullType(String),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CancellationTermsDraftDto object, {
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
    required CancellationTermsDraftDtoBuilder result,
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
                [FullType(CancellationTermsDraftDtoRetainedPathsEnum)]),
          ) as BuiltList<CancellationTermsDraftDtoRetainedPathsEnum>;
          result.retainedPaths.replace(valueDes);
          break;
        case r'source_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.sourceRef = valueDes;
          break;
        case r'effective_from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.effectiveFrom = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CancellationTermsDraftDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CancellationTermsDraftDtoBuilder();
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

class CancellationTermsDraftDtoRetainedPathsEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'security')
  static const CancellationTermsDraftDtoRetainedPathsEnum security =
      _$cancellationTermsDraftDtoRetainedPathsEnum_security;
  @BuiltValueEnumConst(wireName: r'rights')
  static const CancellationTermsDraftDtoRetainedPathsEnum rights =
      _$cancellationTermsDraftDtoRetainedPathsEnum_rights;
  @BuiltValueEnumConst(wireName: r'billing_dispute')
  static const CancellationTermsDraftDtoRetainedPathsEnum billingDispute =
      _$cancellationTermsDraftDtoRetainedPathsEnum_billingDispute;
  @BuiltValueEnumConst(wireName: r'export')
  static const CancellationTermsDraftDtoRetainedPathsEnum export_ =
      _$cancellationTermsDraftDtoRetainedPathsEnum_export_;
  @BuiltValueEnumConst(wireName: r'reconciliation')
  static const CancellationTermsDraftDtoRetainedPathsEnum reconciliation =
      _$cancellationTermsDraftDtoRetainedPathsEnum_reconciliation;
  @BuiltValueEnumConst(wireName: r'recovery')
  static const CancellationTermsDraftDtoRetainedPathsEnum recovery =
      _$cancellationTermsDraftDtoRetainedPathsEnum_recovery;
  @BuiltValueEnumConst(wireName: r'safety')
  static const CancellationTermsDraftDtoRetainedPathsEnum safety =
      _$cancellationTermsDraftDtoRetainedPathsEnum_safety;

  static Serializer<CancellationTermsDraftDtoRetainedPathsEnum>
      get serializer => _$cancellationTermsDraftDtoRetainedPathsEnumSerializer;

  const CancellationTermsDraftDtoRetainedPathsEnum._(String name) : super(name);

  static BuiltSet<CancellationTermsDraftDtoRetainedPathsEnum> get values =>
      _$cancellationTermsDraftDtoRetainedPathsEnumValues;
  static CancellationTermsDraftDtoRetainedPathsEnum valueOf(String name) =>
      _$cancellationTermsDraftDtoRetainedPathsEnumValueOf(name);
}
