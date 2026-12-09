//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/alumni_event_ops_feedback_answer_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_event_ops_feedback_dto.g.dart';

/// AlumniEventOpsFeedbackDto
///
/// Properties:
/// * [intentId] - Logical mutation id (replay returns the committed fact)
/// * [organizationId] - Leaf school (ADR-006)
/// * [participantId] - Participant (registration) submitting
/// * [answers] - Structured answers only (free text is disabled)
@BuiltValue()
abstract class AlumniEventOpsFeedbackDto
    implements
        Built<AlumniEventOpsFeedbackDto, AlumniEventOpsFeedbackDtoBuilder> {
  /// Logical mutation id (replay returns the committed fact)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Leaf school (ADR-006)
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Participant (registration) submitting
  @BuiltValueField(wireName: r'participant_id')
  String get participantId;

  /// Structured answers only (free text is disabled)
  @BuiltValueField(wireName: r'answers')
  BuiltList<AlumniEventOpsFeedbackAnswerDto> get answers;

  AlumniEventOpsFeedbackDto._();

  factory AlumniEventOpsFeedbackDto([
    void updates(AlumniEventOpsFeedbackDtoBuilder b),
  ]) = _$AlumniEventOpsFeedbackDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniEventOpsFeedbackDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniEventOpsFeedbackDto> get serializer =>
      _$AlumniEventOpsFeedbackDtoSerializer();
}

class _$AlumniEventOpsFeedbackDtoSerializer
    implements PrimitiveSerializer<AlumniEventOpsFeedbackDto> {
  @override
  final Iterable<Type> types = const [
    AlumniEventOpsFeedbackDto,
    _$AlumniEventOpsFeedbackDto,
  ];

  @override
  final String wireName = r'AlumniEventOpsFeedbackDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniEventOpsFeedbackDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'participant_id';
    yield serializers.serialize(
      object.participantId,
      specifiedType: const FullType(String),
    );
    yield r'answers';
    yield serializers.serialize(
      object.answers,
      specifiedType: const FullType(BuiltList, [
        FullType(AlumniEventOpsFeedbackAnswerDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniEventOpsFeedbackDto object, {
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
    required AlumniEventOpsFeedbackDtoBuilder result,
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
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'participant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.participantId = valueDes;
          break;
        case r'answers':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AlumniEventOpsFeedbackAnswerDto),
                    ]),
                  )
                  as BuiltList<AlumniEventOpsFeedbackAnswerDto>;
          result.answers.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniEventOpsFeedbackDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniEventOpsFeedbackDtoBuilder();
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
