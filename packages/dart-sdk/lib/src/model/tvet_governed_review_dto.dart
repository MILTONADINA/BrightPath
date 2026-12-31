//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_governed_review_dto.g.dart';

/// TvetGovernedReviewDto
///
/// Properties:
/// * [intentId]
/// * [organizationId]
/// * [reason]
/// * [evidenceRef]
/// * [decision]
@BuiltValue()
abstract class TvetGovernedReviewDto
    implements Built<TvetGovernedReviewDto, TvetGovernedReviewDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'evidence_ref')
  String get evidenceRef;

  @BuiltValueField(wireName: r'decision')
  TvetGovernedReviewDtoDecisionEnum get decision;
  // enum decisionEnum {  approve,  reject,  };

  TvetGovernedReviewDto._();

  factory TvetGovernedReviewDto(
      [void updates(TvetGovernedReviewDtoBuilder b)]) = _$TvetGovernedReviewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TvetGovernedReviewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetGovernedReviewDto> get serializer =>
      _$TvetGovernedReviewDtoSerializer();
}

class _$TvetGovernedReviewDtoSerializer
    implements PrimitiveSerializer<TvetGovernedReviewDto> {
  @override
  final Iterable<Type> types = const [
    TvetGovernedReviewDto,
    _$TvetGovernedReviewDto
  ];

  @override
  final String wireName = r'TvetGovernedReviewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetGovernedReviewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'evidence_ref';
    yield serializers.serialize(
      object.evidenceRef,
      specifiedType: const FullType(String),
    );
    yield r'decision';
    yield serializers.serialize(
      object.decision,
      specifiedType: const FullType(TvetGovernedReviewDtoDecisionEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TvetGovernedReviewDto object, {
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
    required TvetGovernedReviewDtoBuilder result,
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
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'evidence_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.evidenceRef = valueDes;
          break;
        case r'decision':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(TvetGovernedReviewDtoDecisionEnum),
          ) as TvetGovernedReviewDtoDecisionEnum;
          result.decision = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TvetGovernedReviewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TvetGovernedReviewDtoBuilder();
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

class TvetGovernedReviewDtoDecisionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'approve')
  static const TvetGovernedReviewDtoDecisionEnum approve =
      _$tvetGovernedReviewDtoDecisionEnum_approve;
  @BuiltValueEnumConst(wireName: r'reject')
  static const TvetGovernedReviewDtoDecisionEnum reject =
      _$tvetGovernedReviewDtoDecisionEnum_reject;

  static Serializer<TvetGovernedReviewDtoDecisionEnum> get serializer =>
      _$tvetGovernedReviewDtoDecisionEnumSerializer;

  const TvetGovernedReviewDtoDecisionEnum._(String name) : super(name);

  static BuiltSet<TvetGovernedReviewDtoDecisionEnum> get values =>
      _$tvetGovernedReviewDtoDecisionEnumValues;
  static TvetGovernedReviewDtoDecisionEnum valueOf(String name) =>
      _$tvetGovernedReviewDtoDecisionEnumValueOf(name);
}
