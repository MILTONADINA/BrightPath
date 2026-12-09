//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_analytics_support_cue_review_result_dto.g.dart';

/// LmsAnalyticsSupportCueReviewResultDto
///
/// Properties:
/// * [state]
/// * [reviewedAt]
@BuiltValue()
abstract class LmsAnalyticsSupportCueReviewResultDto
    implements
        Built<
          LmsAnalyticsSupportCueReviewResultDto,
          LmsAnalyticsSupportCueReviewResultDtoBuilder
        > {
  @BuiltValueField(wireName: r'state')
  LmsAnalyticsSupportCueReviewResultDtoStateEnum get state;
  // enum stateEnum {  SUGGESTED,  UNDER_REVIEW,  CONFIRMED_BY_HUMAN,  DISMISSED,  };

  @BuiltValueField(wireName: r'reviewedAt')
  DateTime get reviewedAt;

  LmsAnalyticsSupportCueReviewResultDto._();

  factory LmsAnalyticsSupportCueReviewResultDto([
    void updates(LmsAnalyticsSupportCueReviewResultDtoBuilder b),
  ]) = _$LmsAnalyticsSupportCueReviewResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsAnalyticsSupportCueReviewResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsAnalyticsSupportCueReviewResultDto> get serializer =>
      _$LmsAnalyticsSupportCueReviewResultDtoSerializer();
}

class _$LmsAnalyticsSupportCueReviewResultDtoSerializer
    implements PrimitiveSerializer<LmsAnalyticsSupportCueReviewResultDto> {
  @override
  final Iterable<Type> types = const [
    LmsAnalyticsSupportCueReviewResultDto,
    _$LmsAnalyticsSupportCueReviewResultDto,
  ];

  @override
  final String wireName = r'LmsAnalyticsSupportCueReviewResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsAnalyticsSupportCueReviewResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        LmsAnalyticsSupportCueReviewResultDtoStateEnum,
      ),
    );
    yield r'reviewedAt';
    yield serializers.serialize(
      object.reviewedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsAnalyticsSupportCueReviewResultDto object, {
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
    required LmsAnalyticsSupportCueReviewResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsAnalyticsSupportCueReviewResultDtoStateEnum,
                    ),
                  )
                  as LmsAnalyticsSupportCueReviewResultDtoStateEnum;
          result.state = valueDes;
          break;
        case r'reviewedAt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.reviewedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsAnalyticsSupportCueReviewResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsAnalyticsSupportCueReviewResultDtoBuilder();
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

class LmsAnalyticsSupportCueReviewResultDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'SUGGESTED')
  static const LmsAnalyticsSupportCueReviewResultDtoStateEnum SUGGESTED =
      _$lmsAnalyticsSupportCueReviewResultDtoStateEnum_SUGGESTED;
  @BuiltValueEnumConst(wireName: r'UNDER_REVIEW')
  static const LmsAnalyticsSupportCueReviewResultDtoStateEnum UNDER_REVIEW =
      _$lmsAnalyticsSupportCueReviewResultDtoStateEnum_UNDER_REVIEW;
  @BuiltValueEnumConst(wireName: r'CONFIRMED_BY_HUMAN')
  static const LmsAnalyticsSupportCueReviewResultDtoStateEnum
  CONFIRMED_BY_HUMAN =
      _$lmsAnalyticsSupportCueReviewResultDtoStateEnum_CONFIRMED_BY_HUMAN;
  @BuiltValueEnumConst(wireName: r'DISMISSED')
  static const LmsAnalyticsSupportCueReviewResultDtoStateEnum DISMISSED =
      _$lmsAnalyticsSupportCueReviewResultDtoStateEnum_DISMISSED;

  static Serializer<LmsAnalyticsSupportCueReviewResultDtoStateEnum>
  get serializer => _$lmsAnalyticsSupportCueReviewResultDtoStateEnumSerializer;

  const LmsAnalyticsSupportCueReviewResultDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<LmsAnalyticsSupportCueReviewResultDtoStateEnum> get values =>
      _$lmsAnalyticsSupportCueReviewResultDtoStateEnumValues;
  static LmsAnalyticsSupportCueReviewResultDtoStateEnum valueOf(String name) =>
      _$lmsAnalyticsSupportCueReviewResultDtoStateEnumValueOf(name);
}
