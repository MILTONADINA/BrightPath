//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_exam_eligibility_view_dto.g.dart';

/// TertiaryExamEligibilityViewDto
///
/// Properties:
/// * [examRef]
/// * [examVersion]
/// * [learnerId]
/// * [state]
/// * [source_]
/// * [decisionId]
/// * [exceptionId]
@BuiltValue()
abstract class TertiaryExamEligibilityViewDto
    implements
        Built<
          TertiaryExamEligibilityViewDto,
          TertiaryExamEligibilityViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'exam_ref')
  String get examRef;

  @BuiltValueField(wireName: r'exam_version')
  num get examVersion;

  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  @BuiltValueField(wireName: r'state')
  TertiaryExamEligibilityViewDtoStateEnum get state;
  // enum stateEnum {  ELIGIBLE,  INELIGIBLE,  PENDING,  UNDER_REVIEW,  APPEALED,  OVERRIDDEN,  };

  @BuiltValueField(wireName: r'source')
  TertiaryExamEligibilityViewDtoSource_Enum get source_;
  // enum source_Enum {  decision,  not_required,  policy_missing,  no_decision,  exception,  };

  @BuiltValueField(wireName: r'decision_id')
  String? get decisionId;

  @BuiltValueField(wireName: r'exception_id')
  String? get exceptionId;

  TertiaryExamEligibilityViewDto._();

  factory TertiaryExamEligibilityViewDto([
    void updates(TertiaryExamEligibilityViewDtoBuilder b),
  ]) = _$TertiaryExamEligibilityViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryExamEligibilityViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryExamEligibilityViewDto> get serializer =>
      _$TertiaryExamEligibilityViewDtoSerializer();
}

class _$TertiaryExamEligibilityViewDtoSerializer
    implements PrimitiveSerializer<TertiaryExamEligibilityViewDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryExamEligibilityViewDto,
    _$TertiaryExamEligibilityViewDto,
  ];

  @override
  final String wireName = r'TertiaryExamEligibilityViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryExamEligibilityViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'exam_ref';
    yield serializers.serialize(
      object.examRef,
      specifiedType: const FullType(String),
    );
    yield r'exam_version';
    yield serializers.serialize(
      object.examVersion,
      specifiedType: const FullType(num),
    );
    yield r'learner_id';
    yield serializers.serialize(
      object.learnerId,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(TertiaryExamEligibilityViewDtoStateEnum),
    );
    yield r'source';
    yield serializers.serialize(
      object.source_,
      specifiedType: const FullType(TertiaryExamEligibilityViewDtoSource_Enum),
    );
    yield r'decision_id';
    yield object.decisionId == null
        ? null
        : serializers.serialize(
            object.decisionId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'exception_id';
    yield object.exceptionId == null
        ? null
        : serializers.serialize(
            object.exceptionId,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryExamEligibilityViewDto object, {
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
    required TertiaryExamEligibilityViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'exam_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.examRef = valueDes;
          break;
        case r'exam_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.examVersion = valueDes;
          break;
        case r'learner_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerId = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryExamEligibilityViewDtoStateEnum,
                    ),
                  )
                  as TertiaryExamEligibilityViewDtoStateEnum;
          result.state = valueDes;
          break;
        case r'source':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryExamEligibilityViewDtoSource_Enum,
                    ),
                  )
                  as TertiaryExamEligibilityViewDtoSource_Enum;
          result.source_ = valueDes;
          break;
        case r'decision_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.decisionId = valueDes;
          break;
        case r'exception_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.exceptionId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryExamEligibilityViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryExamEligibilityViewDtoBuilder();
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

class TertiaryExamEligibilityViewDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ELIGIBLE')
  static const TertiaryExamEligibilityViewDtoStateEnum ELIGIBLE =
      _$tertiaryExamEligibilityViewDtoStateEnum_ELIGIBLE;
  @BuiltValueEnumConst(wireName: r'INELIGIBLE')
  static const TertiaryExamEligibilityViewDtoStateEnum INELIGIBLE =
      _$tertiaryExamEligibilityViewDtoStateEnum_INELIGIBLE;
  @BuiltValueEnumConst(wireName: r'PENDING')
  static const TertiaryExamEligibilityViewDtoStateEnum PENDING =
      _$tertiaryExamEligibilityViewDtoStateEnum_PENDING;
  @BuiltValueEnumConst(wireName: r'UNDER_REVIEW')
  static const TertiaryExamEligibilityViewDtoStateEnum UNDER_REVIEW =
      _$tertiaryExamEligibilityViewDtoStateEnum_UNDER_REVIEW;
  @BuiltValueEnumConst(wireName: r'APPEALED')
  static const TertiaryExamEligibilityViewDtoStateEnum APPEALED =
      _$tertiaryExamEligibilityViewDtoStateEnum_APPEALED;
  @BuiltValueEnumConst(wireName: r'OVERRIDDEN')
  static const TertiaryExamEligibilityViewDtoStateEnum OVERRIDDEN =
      _$tertiaryExamEligibilityViewDtoStateEnum_OVERRIDDEN;

  static Serializer<TertiaryExamEligibilityViewDtoStateEnum> get serializer =>
      _$tertiaryExamEligibilityViewDtoStateEnumSerializer;

  const TertiaryExamEligibilityViewDtoStateEnum._(String name) : super(name);

  static BuiltSet<TertiaryExamEligibilityViewDtoStateEnum> get values =>
      _$tertiaryExamEligibilityViewDtoStateEnumValues;
  static TertiaryExamEligibilityViewDtoStateEnum valueOf(String name) =>
      _$tertiaryExamEligibilityViewDtoStateEnumValueOf(name);
}

class TertiaryExamEligibilityViewDtoSource_Enum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'decision')
  static const TertiaryExamEligibilityViewDtoSource_Enum decision =
      _$tertiaryExamEligibilityViewDtoSourceEnum_decision;
  @BuiltValueEnumConst(wireName: r'not_required')
  static const TertiaryExamEligibilityViewDtoSource_Enum notRequired =
      _$tertiaryExamEligibilityViewDtoSourceEnum_notRequired;
  @BuiltValueEnumConst(wireName: r'policy_missing')
  static const TertiaryExamEligibilityViewDtoSource_Enum policyMissing =
      _$tertiaryExamEligibilityViewDtoSourceEnum_policyMissing;
  @BuiltValueEnumConst(wireName: r'no_decision')
  static const TertiaryExamEligibilityViewDtoSource_Enum noDecision =
      _$tertiaryExamEligibilityViewDtoSourceEnum_noDecision;
  @BuiltValueEnumConst(wireName: r'exception')
  static const TertiaryExamEligibilityViewDtoSource_Enum exception =
      _$tertiaryExamEligibilityViewDtoSourceEnum_exception;

  static Serializer<TertiaryExamEligibilityViewDtoSource_Enum> get serializer =>
      _$tertiaryExamEligibilityViewDtoSourceEnumSerializer;

  const TertiaryExamEligibilityViewDtoSource_Enum._(String name) : super(name);

  static BuiltSet<TertiaryExamEligibilityViewDtoSource_Enum> get values =>
      _$tertiaryExamEligibilityViewDtoSourceEnumValues;
  static TertiaryExamEligibilityViewDtoSource_Enum valueOf(String name) =>
      _$tertiaryExamEligibilityViewDtoSourceEnumValueOf(name);
}
