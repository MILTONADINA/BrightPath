//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'recruitment_assessment_view_dto.g.dart';

/// RecruitmentAssessmentViewDto
///
/// Properties:
/// * [id]
/// * [applicationId]
/// * [criterionVersion]
/// * [scores] - Score per essential criterion, as stored (JSON).
/// * [notes]
/// * [recordedAt]
@BuiltValue()
abstract class RecruitmentAssessmentViewDto
    implements
        Built<
          RecruitmentAssessmentViewDto,
          RecruitmentAssessmentViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'application_id')
  String get applicationId;

  @BuiltValueField(wireName: r'criterion_version')
  num get criterionVersion;

  /// Score per essential criterion, as stored (JSON).
  @BuiltValueField(wireName: r'scores')
  BuiltMap<String, num> get scores;

  @BuiltValueField(wireName: r'notes')
  String? get notes;

  @BuiltValueField(wireName: r'recorded_at')
  DateTime get recordedAt;

  RecruitmentAssessmentViewDto._();

  factory RecruitmentAssessmentViewDto([
    void updates(RecruitmentAssessmentViewDtoBuilder b),
  ]) = _$RecruitmentAssessmentViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecruitmentAssessmentViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecruitmentAssessmentViewDto> get serializer =>
      _$RecruitmentAssessmentViewDtoSerializer();
}

class _$RecruitmentAssessmentViewDtoSerializer
    implements PrimitiveSerializer<RecruitmentAssessmentViewDto> {
  @override
  final Iterable<Type> types = const [
    RecruitmentAssessmentViewDto,
    _$RecruitmentAssessmentViewDto,
  ];

  @override
  final String wireName = r'RecruitmentAssessmentViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecruitmentAssessmentViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'application_id';
    yield serializers.serialize(
      object.applicationId,
      specifiedType: const FullType(String),
    );
    yield r'criterion_version';
    yield serializers.serialize(
      object.criterionVersion,
      specifiedType: const FullType(num),
    );
    yield r'scores';
    yield serializers.serialize(
      object.scores,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType(num),
      ]),
    );
    yield r'notes';
    yield object.notes == null
        ? null
        : serializers.serialize(
            object.notes,
            specifiedType: const FullType.nullable(String),
          );
    yield r'recorded_at';
    yield serializers.serialize(
      object.recordedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecruitmentAssessmentViewDto object, {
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
    required RecruitmentAssessmentViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'application_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.applicationId = valueDes;
          break;
        case r'criterion_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.criterionVersion = valueDes;
          break;
        case r'scores':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType(num),
                    ]),
                  )
                  as BuiltMap<String, num>;
          result.scores.replace(valueDes);
          break;
        case r'notes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.notes = valueDes;
          break;
        case r'recorded_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.recordedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecruitmentAssessmentViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecruitmentAssessmentViewDtoBuilder();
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
