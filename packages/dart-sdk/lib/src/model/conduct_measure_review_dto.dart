//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'conduct_measure_review_dto.g.dart';

/// ConductMeasureReviewDto
///
/// Properties:
/// * [intentId] - Client-generated intent id; a replay with it yields one review
/// * [decision] - Independent review decision
/// * [reasonCode] - Closed reason code (lowercase, underscores)
/// * [newReviewBy] - Extend only: next independent review-by instant (future, before new_expires_at)
/// * [newExpiresAt] - Extend only: new expiry instant of the measure
@BuiltValue()
abstract class ConductMeasureReviewDto
    implements Built<ConductMeasureReviewDto, ConductMeasureReviewDtoBuilder> {
  /// Client-generated intent id; a replay with it yields one review
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Independent review decision
  @BuiltValueField(wireName: r'decision')
  ConductMeasureReviewDtoDecisionEnum get decision;
  // enum decisionEnum {  continue,  extend,  end,  };

  /// Closed reason code (lowercase, underscores)
  @BuiltValueField(wireName: r'reason_code')
  String get reasonCode;

  /// Extend only: next independent review-by instant (future, before new_expires_at)
  @BuiltValueField(wireName: r'new_review_by')
  DateTime? get newReviewBy;

  /// Extend only: new expiry instant of the measure
  @BuiltValueField(wireName: r'new_expires_at')
  DateTime? get newExpiresAt;

  ConductMeasureReviewDto._();

  factory ConductMeasureReviewDto([
    void updates(ConductMeasureReviewDtoBuilder b),
  ]) = _$ConductMeasureReviewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ConductMeasureReviewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ConductMeasureReviewDto> get serializer =>
      _$ConductMeasureReviewDtoSerializer();
}

class _$ConductMeasureReviewDtoSerializer
    implements PrimitiveSerializer<ConductMeasureReviewDto> {
  @override
  final Iterable<Type> types = const [
    ConductMeasureReviewDto,
    _$ConductMeasureReviewDto,
  ];

  @override
  final String wireName = r'ConductMeasureReviewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ConductMeasureReviewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'decision';
    yield serializers.serialize(
      object.decision,
      specifiedType: const FullType(ConductMeasureReviewDtoDecisionEnum),
    );
    yield r'reason_code';
    yield serializers.serialize(
      object.reasonCode,
      specifiedType: const FullType(String),
    );
    if (object.newReviewBy != null) {
      yield r'new_review_by';
      yield serializers.serialize(
        object.newReviewBy,
        specifiedType: const FullType.nullable(DateTime),
      );
    }
    if (object.newExpiresAt != null) {
      yield r'new_expires_at';
      yield serializers.serialize(
        object.newExpiresAt,
        specifiedType: const FullType.nullable(DateTime),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    ConductMeasureReviewDto object, {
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
    required ConductMeasureReviewDtoBuilder result,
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
        case r'decision':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ConductMeasureReviewDtoDecisionEnum,
                    ),
                  )
                  as ConductMeasureReviewDtoDecisionEnum;
          result.decision = valueDes;
          break;
        case r'reason_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reasonCode = valueDes;
          break;
        case r'new_review_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.newReviewBy = valueDes;
          break;
        case r'new_expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.newExpiresAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ConductMeasureReviewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ConductMeasureReviewDtoBuilder();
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

class ConductMeasureReviewDtoDecisionEnum extends EnumClass {
  /// Independent review decision
  @BuiltValueEnumConst(wireName: r'continue')
  static const ConductMeasureReviewDtoDecisionEnum continue_ =
      _$conductMeasureReviewDtoDecisionEnum_continue_;

  /// Independent review decision
  @BuiltValueEnumConst(wireName: r'extend')
  static const ConductMeasureReviewDtoDecisionEnum extend =
      _$conductMeasureReviewDtoDecisionEnum_extend;

  /// Independent review decision
  @BuiltValueEnumConst(wireName: r'end')
  static const ConductMeasureReviewDtoDecisionEnum end =
      _$conductMeasureReviewDtoDecisionEnum_end;

  static Serializer<ConductMeasureReviewDtoDecisionEnum> get serializer =>
      _$conductMeasureReviewDtoDecisionEnumSerializer;

  const ConductMeasureReviewDtoDecisionEnum._(String name) : super(name);

  static BuiltSet<ConductMeasureReviewDtoDecisionEnum> get values =>
      _$conductMeasureReviewDtoDecisionEnumValues;
  static ConductMeasureReviewDtoDecisionEnum valueOf(String name) =>
      _$conductMeasureReviewDtoDecisionEnumValueOf(name);
}
