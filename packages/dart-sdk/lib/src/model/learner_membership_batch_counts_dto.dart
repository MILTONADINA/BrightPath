//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'learner_membership_batch_counts_dto.g.dart';

/// LearnerMembershipBatchCountsDto
///
/// Properties:
/// * [succeeded]
/// * [failed]
/// * [skipped] - Already applied through an earlier batch; no second effect
/// * [notApplied] - Items without an outcome; a resume re-runs exactly these
@BuiltValue()
abstract class LearnerMembershipBatchCountsDto
    implements
        Built<
          LearnerMembershipBatchCountsDto,
          LearnerMembershipBatchCountsDtoBuilder
        > {
  @BuiltValueField(wireName: r'succeeded')
  num get succeeded;

  @BuiltValueField(wireName: r'failed')
  num get failed;

  /// Already applied through an earlier batch; no second effect
  @BuiltValueField(wireName: r'skipped')
  num get skipped;

  /// Items without an outcome; a resume re-runs exactly these
  @BuiltValueField(wireName: r'not_applied')
  num get notApplied;

  LearnerMembershipBatchCountsDto._();

  factory LearnerMembershipBatchCountsDto([
    void updates(LearnerMembershipBatchCountsDtoBuilder b),
  ]) = _$LearnerMembershipBatchCountsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LearnerMembershipBatchCountsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LearnerMembershipBatchCountsDto> get serializer =>
      _$LearnerMembershipBatchCountsDtoSerializer();
}

class _$LearnerMembershipBatchCountsDtoSerializer
    implements PrimitiveSerializer<LearnerMembershipBatchCountsDto> {
  @override
  final Iterable<Type> types = const [
    LearnerMembershipBatchCountsDto,
    _$LearnerMembershipBatchCountsDto,
  ];

  @override
  final String wireName = r'LearnerMembershipBatchCountsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LearnerMembershipBatchCountsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'succeeded';
    yield serializers.serialize(
      object.succeeded,
      specifiedType: const FullType(num),
    );
    yield r'failed';
    yield serializers.serialize(
      object.failed,
      specifiedType: const FullType(num),
    );
    yield r'skipped';
    yield serializers.serialize(
      object.skipped,
      specifiedType: const FullType(num),
    );
    yield r'not_applied';
    yield serializers.serialize(
      object.notApplied,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LearnerMembershipBatchCountsDto object, {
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
    required LearnerMembershipBatchCountsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'succeeded':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.succeeded = valueDes;
          break;
        case r'failed':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.failed = valueDes;
          break;
        case r'skipped':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.skipped = valueDes;
          break;
        case r'not_applied':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.notApplied = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LearnerMembershipBatchCountsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LearnerMembershipBatchCountsDtoBuilder();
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
