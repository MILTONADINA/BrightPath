//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'publish_assessments_dto.g.dart';

/// PublishAssessmentsDto
///
/// Properties:
/// * [assessmentIds] - Assessment IDs whose grades should be published (max 100)
@BuiltValue()
abstract class PublishAssessmentsDto
    implements Built<PublishAssessmentsDto, PublishAssessmentsDtoBuilder> {
  /// Assessment IDs whose grades should be published (max 100)
  @BuiltValueField(wireName: r'assessmentIds')
  BuiltList<String> get assessmentIds;

  PublishAssessmentsDto._();

  factory PublishAssessmentsDto([
    void updates(PublishAssessmentsDtoBuilder b),
  ]) = _$PublishAssessmentsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PublishAssessmentsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PublishAssessmentsDto> get serializer =>
      _$PublishAssessmentsDtoSerializer();
}

class _$PublishAssessmentsDtoSerializer
    implements PrimitiveSerializer<PublishAssessmentsDto> {
  @override
  final Iterable<Type> types = const [
    PublishAssessmentsDto,
    _$PublishAssessmentsDto,
  ];

  @override
  final String wireName = r'PublishAssessmentsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PublishAssessmentsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'assessmentIds';
    yield serializers.serialize(
      object.assessmentIds,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PublishAssessmentsDto object, {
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
    required PublishAssessmentsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'assessmentIds':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.assessmentIds.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PublishAssessmentsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PublishAssessmentsDtoBuilder();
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
