//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'feature96_learner_batch_supersession_dto.g.dart';

/// Feature96LearnerBatchSupersessionDto
///
/// Properties:
/// * [supersessionId]
/// * [itemIndex]
/// * [sequence]
/// * [kind]
/// * [reasonClass]
/// * [priorOutcome]
/// * [outcome]
/// * [withdrawnEnrollmentId]
@BuiltValue()
abstract class Feature96LearnerBatchSupersessionDto
    implements
        Built<
          Feature96LearnerBatchSupersessionDto,
          Feature96LearnerBatchSupersessionDtoBuilder
        > {
  @BuiltValueField(wireName: r'supersession_id')
  String get supersessionId;

  @BuiltValueField(wireName: r'item_index')
  num get itemIndex;

  @BuiltValueField(wireName: r'sequence')
  num get sequence;

  @BuiltValueField(wireName: r'kind')
  String get kind;

  @BuiltValueField(wireName: r'reason_class')
  String get reasonClass;

  @BuiltValueField(wireName: r'prior_outcome')
  String get priorOutcome;

  @BuiltValueField(wireName: r'outcome')
  String get outcome;

  @BuiltValueField(wireName: r'withdrawn_enrollment_id')
  String? get withdrawnEnrollmentId;

  Feature96LearnerBatchSupersessionDto._();

  factory Feature96LearnerBatchSupersessionDto([
    void updates(Feature96LearnerBatchSupersessionDtoBuilder b),
  ]) = _$Feature96LearnerBatchSupersessionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(Feature96LearnerBatchSupersessionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<Feature96LearnerBatchSupersessionDto> get serializer =>
      _$Feature96LearnerBatchSupersessionDtoSerializer();
}

class _$Feature96LearnerBatchSupersessionDtoSerializer
    implements PrimitiveSerializer<Feature96LearnerBatchSupersessionDto> {
  @override
  final Iterable<Type> types = const [
    Feature96LearnerBatchSupersessionDto,
    _$Feature96LearnerBatchSupersessionDto,
  ];

  @override
  final String wireName = r'Feature96LearnerBatchSupersessionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    Feature96LearnerBatchSupersessionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'supersession_id';
    yield serializers.serialize(
      object.supersessionId,
      specifiedType: const FullType(String),
    );
    yield r'item_index';
    yield serializers.serialize(
      object.itemIndex,
      specifiedType: const FullType(num),
    );
    yield r'sequence';
    yield serializers.serialize(
      object.sequence,
      specifiedType: const FullType(num),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(String),
    );
    yield r'reason_class';
    yield serializers.serialize(
      object.reasonClass,
      specifiedType: const FullType(String),
    );
    yield r'prior_outcome';
    yield serializers.serialize(
      object.priorOutcome,
      specifiedType: const FullType(String),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(String),
    );
    if (object.withdrawnEnrollmentId != null) {
      yield r'withdrawn_enrollment_id';
      yield serializers.serialize(
        object.withdrawnEnrollmentId,
        specifiedType: const FullType.nullable(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    Feature96LearnerBatchSupersessionDto object, {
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
    required Feature96LearnerBatchSupersessionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'supersession_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.supersessionId = valueDes;
          break;
        case r'item_index':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.itemIndex = valueDes;
          break;
        case r'sequence':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.sequence = valueDes;
          break;
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.kind = valueDes;
          break;
        case r'reason_class':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reasonClass = valueDes;
          break;
        case r'prior_outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.priorOutcome = valueDes;
          break;
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.outcome = valueDes;
          break;
        case r'withdrawn_enrollment_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.withdrawnEnrollmentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  Feature96LearnerBatchSupersessionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = Feature96LearnerBatchSupersessionDtoBuilder();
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
