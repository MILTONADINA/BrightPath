//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'learner_membership_resume_dto.g.dart';

/// LearnerMembershipResumeDto
///
/// Properties:
/// * [intentId] - Intent of this resume call
@BuiltValue()
abstract class LearnerMembershipResumeDto
    implements
        Built<LearnerMembershipResumeDto, LearnerMembershipResumeDtoBuilder> {
  /// Intent of this resume call
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  LearnerMembershipResumeDto._();

  factory LearnerMembershipResumeDto([
    void updates(LearnerMembershipResumeDtoBuilder b),
  ]) = _$LearnerMembershipResumeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LearnerMembershipResumeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LearnerMembershipResumeDto> get serializer =>
      _$LearnerMembershipResumeDtoSerializer();
}

class _$LearnerMembershipResumeDtoSerializer
    implements PrimitiveSerializer<LearnerMembershipResumeDto> {
  @override
  final Iterable<Type> types = const [
    LearnerMembershipResumeDto,
    _$LearnerMembershipResumeDto,
  ];

  @override
  final String wireName = r'LearnerMembershipResumeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LearnerMembershipResumeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LearnerMembershipResumeDto object, {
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
    required LearnerMembershipResumeDtoBuilder result,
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LearnerMembershipResumeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LearnerMembershipResumeDtoBuilder();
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
