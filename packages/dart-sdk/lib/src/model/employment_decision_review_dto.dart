//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_decision_review_dto.g.dart';

/// EmploymentDecisionReviewDto
///
/// Properties:
/// * [reviewKind] - Review kind named by the published decision policy
/// * [reviewRef] - Reference to the resolved review record
@BuiltValue()
abstract class EmploymentDecisionReviewDto
    implements
        Built<EmploymentDecisionReviewDto, EmploymentDecisionReviewDtoBuilder> {
  /// Review kind named by the published decision policy
  @BuiltValueField(wireName: r'review_kind')
  String get reviewKind;

  /// Reference to the resolved review record
  @BuiltValueField(wireName: r'review_ref')
  String get reviewRef;

  EmploymentDecisionReviewDto._();

  factory EmploymentDecisionReviewDto([
    void updates(EmploymentDecisionReviewDtoBuilder b),
  ]) = _$EmploymentDecisionReviewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentDecisionReviewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentDecisionReviewDto> get serializer =>
      _$EmploymentDecisionReviewDtoSerializer();
}

class _$EmploymentDecisionReviewDtoSerializer
    implements PrimitiveSerializer<EmploymentDecisionReviewDto> {
  @override
  final Iterable<Type> types = const [
    EmploymentDecisionReviewDto,
    _$EmploymentDecisionReviewDto,
  ];

  @override
  final String wireName = r'EmploymentDecisionReviewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentDecisionReviewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'review_kind';
    yield serializers.serialize(
      object.reviewKind,
      specifiedType: const FullType(String),
    );
    yield r'review_ref';
    yield serializers.serialize(
      object.reviewRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EmploymentDecisionReviewDto object, {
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
    required EmploymentDecisionReviewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'review_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reviewKind = valueDes;
          break;
        case r'review_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reviewRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EmploymentDecisionReviewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentDecisionReviewDtoBuilder();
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
