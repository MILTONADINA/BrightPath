//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'feature96_learner_batch_commit_dto.g.dart';

/// Feature96LearnerBatchCommitDto
///
/// Properties:
/// * [intentId] - Intent id of the batch (the id given at validation); a mismatch is refused
@BuiltValue()
abstract class Feature96LearnerBatchCommitDto
    implements
        Built<
          Feature96LearnerBatchCommitDto,
          Feature96LearnerBatchCommitDtoBuilder
        > {
  /// Intent id of the batch (the id given at validation); a mismatch is refused
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  Feature96LearnerBatchCommitDto._();

  factory Feature96LearnerBatchCommitDto([
    void updates(Feature96LearnerBatchCommitDtoBuilder b),
  ]) = _$Feature96LearnerBatchCommitDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(Feature96LearnerBatchCommitDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<Feature96LearnerBatchCommitDto> get serializer =>
      _$Feature96LearnerBatchCommitDtoSerializer();
}

class _$Feature96LearnerBatchCommitDtoSerializer
    implements PrimitiveSerializer<Feature96LearnerBatchCommitDto> {
  @override
  final Iterable<Type> types = const [
    Feature96LearnerBatchCommitDto,
    _$Feature96LearnerBatchCommitDto,
  ];

  @override
  final String wireName = r'Feature96LearnerBatchCommitDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    Feature96LearnerBatchCommitDto object, {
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
    Feature96LearnerBatchCommitDto object, {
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
    required Feature96LearnerBatchCommitDtoBuilder result,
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
  Feature96LearnerBatchCommitDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = Feature96LearnerBatchCommitDtoBuilder();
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
