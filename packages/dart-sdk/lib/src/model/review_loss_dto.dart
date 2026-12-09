//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'review_loss_dto.g.dart';

/// ReviewLossDto
///
/// Properties:
/// * [decision] - Review decision
/// * [intentId] - Client intent ID (FR-003); a retry reuses this value
@BuiltValue()
abstract class ReviewLossDto
    implements Built<ReviewLossDto, ReviewLossDtoBuilder> {
  /// Review decision
  @BuiltValueField(wireName: r'decision')
  ReviewLossDtoDecisionEnum get decision;
  // enum decisionEnum {  confirmed,  dismissed,  };

  /// Client intent ID (FR-003); a retry reuses this value
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  ReviewLossDto._();

  factory ReviewLossDto([void updates(ReviewLossDtoBuilder b)]) =
      _$ReviewLossDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ReviewLossDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ReviewLossDto> get serializer =>
      _$ReviewLossDtoSerializer();
}

class _$ReviewLossDtoSerializer implements PrimitiveSerializer<ReviewLossDto> {
  @override
  final Iterable<Type> types = const [ReviewLossDto, _$ReviewLossDto];

  @override
  final String wireName = r'ReviewLossDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ReviewLossDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'decision';
    yield serializers.serialize(
      object.decision,
      specifiedType: const FullType(ReviewLossDtoDecisionEnum),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ReviewLossDto object, {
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
    required ReviewLossDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'decision':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(ReviewLossDtoDecisionEnum),
                  )
                  as ReviewLossDtoDecisionEnum;
          result.decision = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ReviewLossDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ReviewLossDtoBuilder();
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

class ReviewLossDtoDecisionEnum extends EnumClass {
  /// Review decision
  @BuiltValueEnumConst(wireName: r'confirmed')
  static const ReviewLossDtoDecisionEnum confirmed =
      _$reviewLossDtoDecisionEnum_confirmed;

  /// Review decision
  @BuiltValueEnumConst(wireName: r'dismissed')
  static const ReviewLossDtoDecisionEnum dismissed =
      _$reviewLossDtoDecisionEnum_dismissed;

  static Serializer<ReviewLossDtoDecisionEnum> get serializer =>
      _$reviewLossDtoDecisionEnumSerializer;

  const ReviewLossDtoDecisionEnum._(String name) : super(name);

  static BuiltSet<ReviewLossDtoDecisionEnum> get values =>
      _$reviewLossDtoDecisionEnumValues;
  static ReviewLossDtoDecisionEnum valueOf(String name) =>
      _$reviewLossDtoDecisionEnumValueOf(name);
}
