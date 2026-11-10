//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'review_support_cue_dto.g.dart';

/// ReviewSupportCueDto
///
/// Properties:
/// * [outcome]
@BuiltValue()
abstract class ReviewSupportCueDto
    implements Built<ReviewSupportCueDto, ReviewSupportCueDtoBuilder> {
  @BuiltValueField(wireName: r'outcome')
  ReviewSupportCueDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  CONFIRM,  DISMISS,  NEEDS_INFO,  };

  ReviewSupportCueDto._();

  factory ReviewSupportCueDto([void updates(ReviewSupportCueDtoBuilder b)]) =
      _$ReviewSupportCueDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ReviewSupportCueDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ReviewSupportCueDto> get serializer =>
      _$ReviewSupportCueDtoSerializer();
}

class _$ReviewSupportCueDtoSerializer
    implements PrimitiveSerializer<ReviewSupportCueDto> {
  @override
  final Iterable<Type> types = const [
    ReviewSupportCueDto,
    _$ReviewSupportCueDto,
  ];

  @override
  final String wireName = r'ReviewSupportCueDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ReviewSupportCueDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(ReviewSupportCueDtoOutcomeEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ReviewSupportCueDto object, {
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
    required ReviewSupportCueDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'outcome':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(ReviewSupportCueDtoOutcomeEnum),
          ) as ReviewSupportCueDtoOutcomeEnum;
          result.outcome = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ReviewSupportCueDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ReviewSupportCueDtoBuilder();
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

class ReviewSupportCueDtoOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'CONFIRM')
  static const ReviewSupportCueDtoOutcomeEnum CONFIRM =
      _$reviewSupportCueDtoOutcomeEnum_CONFIRM;
  @BuiltValueEnumConst(wireName: r'DISMISS')
  static const ReviewSupportCueDtoOutcomeEnum DISMISS =
      _$reviewSupportCueDtoOutcomeEnum_DISMISS;
  @BuiltValueEnumConst(wireName: r'NEEDS_INFO')
  static const ReviewSupportCueDtoOutcomeEnum NEEDS_INFO =
      _$reviewSupportCueDtoOutcomeEnum_NEEDS_INFO;

  static Serializer<ReviewSupportCueDtoOutcomeEnum> get serializer =>
      _$reviewSupportCueDtoOutcomeEnumSerializer;

  const ReviewSupportCueDtoOutcomeEnum._(String name) : super(name);

  static BuiltSet<ReviewSupportCueDtoOutcomeEnum> get values =>
      _$reviewSupportCueDtoOutcomeEnumValues;
  static ReviewSupportCueDtoOutcomeEnum valueOf(String name) =>
      _$reviewSupportCueDtoOutcomeEnumValueOf(name);
}
