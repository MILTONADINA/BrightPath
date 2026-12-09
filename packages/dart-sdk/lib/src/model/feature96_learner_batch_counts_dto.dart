//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'feature96_learner_batch_counts_dto.g.dart';

/// Feature96LearnerBatchCountsDto
///
/// Properties:
/// * [pending]
/// * [committed]
/// * [rejected]
/// * [conflicted]
/// * [indeterminate]
/// * [skippedDuplicate]
@BuiltValue()
abstract class Feature96LearnerBatchCountsDto
    implements
        Built<
          Feature96LearnerBatchCountsDto,
          Feature96LearnerBatchCountsDtoBuilder
        > {
  @BuiltValueField(wireName: r'pending')
  num get pending;

  @BuiltValueField(wireName: r'committed')
  num get committed;

  @BuiltValueField(wireName: r'rejected')
  num get rejected;

  @BuiltValueField(wireName: r'conflicted')
  num get conflicted;

  @BuiltValueField(wireName: r'indeterminate')
  num get indeterminate;

  @BuiltValueField(wireName: r'skipped_duplicate')
  num get skippedDuplicate;

  Feature96LearnerBatchCountsDto._();

  factory Feature96LearnerBatchCountsDto([
    void updates(Feature96LearnerBatchCountsDtoBuilder b),
  ]) = _$Feature96LearnerBatchCountsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(Feature96LearnerBatchCountsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<Feature96LearnerBatchCountsDto> get serializer =>
      _$Feature96LearnerBatchCountsDtoSerializer();
}

class _$Feature96LearnerBatchCountsDtoSerializer
    implements PrimitiveSerializer<Feature96LearnerBatchCountsDto> {
  @override
  final Iterable<Type> types = const [
    Feature96LearnerBatchCountsDto,
    _$Feature96LearnerBatchCountsDto,
  ];

  @override
  final String wireName = r'Feature96LearnerBatchCountsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    Feature96LearnerBatchCountsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pending';
    yield serializers.serialize(
      object.pending,
      specifiedType: const FullType(num),
    );
    yield r'committed';
    yield serializers.serialize(
      object.committed,
      specifiedType: const FullType(num),
    );
    yield r'rejected';
    yield serializers.serialize(
      object.rejected,
      specifiedType: const FullType(num),
    );
    yield r'conflicted';
    yield serializers.serialize(
      object.conflicted,
      specifiedType: const FullType(num),
    );
    yield r'indeterminate';
    yield serializers.serialize(
      object.indeterminate,
      specifiedType: const FullType(num),
    );
    yield r'skipped_duplicate';
    yield serializers.serialize(
      object.skippedDuplicate,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    Feature96LearnerBatchCountsDto object, {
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
    required Feature96LearnerBatchCountsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'pending':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.pending = valueDes;
          break;
        case r'committed':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.committed = valueDes;
          break;
        case r'rejected':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.rejected = valueDes;
          break;
        case r'conflicted':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.conflicted = valueDes;
          break;
        case r'indeterminate':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.indeterminate = valueDes;
          break;
        case r'skipped_duplicate':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.skippedDuplicate = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  Feature96LearnerBatchCountsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = Feature96LearnerBatchCountsDtoBuilder();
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
