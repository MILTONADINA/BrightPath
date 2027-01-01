//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'guardian_review_result_dto.g.dart';

/// GuardianReviewResultDto
///
/// Properties:
/// * [outcome]
@BuiltValue()
abstract class GuardianReviewResultDto
    implements Built<GuardianReviewResultDto, GuardianReviewResultDtoBuilder> {
  @BuiltValueField(wireName: r'outcome')
  String get outcome;

  GuardianReviewResultDto._();

  factory GuardianReviewResultDto(
          [void updates(GuardianReviewResultDtoBuilder b)]) =
      _$GuardianReviewResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GuardianReviewResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GuardianReviewResultDto> get serializer =>
      _$GuardianReviewResultDtoSerializer();
}

class _$GuardianReviewResultDtoSerializer
    implements PrimitiveSerializer<GuardianReviewResultDto> {
  @override
  final Iterable<Type> types = const [
    GuardianReviewResultDto,
    _$GuardianReviewResultDto
  ];

  @override
  final String wireName = r'GuardianReviewResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GuardianReviewResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    GuardianReviewResultDto object, {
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
    required GuardianReviewResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'outcome':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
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
  GuardianReviewResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GuardianReviewResultDtoBuilder();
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
