//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'feature96_learner_batch_cancel_dto.g.dart';

/// Feature96LearnerBatchCancelDto
///
/// Properties:
/// * [intentId] - Intent id of the batch
@BuiltValue()
abstract class Feature96LearnerBatchCancelDto
    implements
        Built<
          Feature96LearnerBatchCancelDto,
          Feature96LearnerBatchCancelDtoBuilder
        > {
  /// Intent id of the batch
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  Feature96LearnerBatchCancelDto._();

  factory Feature96LearnerBatchCancelDto([
    void updates(Feature96LearnerBatchCancelDtoBuilder b),
  ]) = _$Feature96LearnerBatchCancelDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(Feature96LearnerBatchCancelDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<Feature96LearnerBatchCancelDto> get serializer =>
      _$Feature96LearnerBatchCancelDtoSerializer();
}

class _$Feature96LearnerBatchCancelDtoSerializer
    implements PrimitiveSerializer<Feature96LearnerBatchCancelDto> {
  @override
  final Iterable<Type> types = const [
    Feature96LearnerBatchCancelDto,
    _$Feature96LearnerBatchCancelDto,
  ];

  @override
  final String wireName = r'Feature96LearnerBatchCancelDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    Feature96LearnerBatchCancelDto object, {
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
    Feature96LearnerBatchCancelDto object, {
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
    required Feature96LearnerBatchCancelDtoBuilder result,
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
  Feature96LearnerBatchCancelDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = Feature96LearnerBatchCancelDtoBuilder();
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
