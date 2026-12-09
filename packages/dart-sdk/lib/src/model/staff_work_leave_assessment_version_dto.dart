//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/staff_work_leave_assessment_version_dto_source_refs.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'staff_work_leave_assessment_version_dto.g.dart';

/// StaffWorkLeaveAssessmentVersionDto
///
/// Properties:
/// * [version]
/// * [criteriaVersionId]
/// * [sourceRefs]
/// * [ratings]
/// * [reasons]
/// * [correctsVersionId]
/// * [recordedAt]
@BuiltValue()
abstract class StaffWorkLeaveAssessmentVersionDto
    implements
        Built<
          StaffWorkLeaveAssessmentVersionDto,
          StaffWorkLeaveAssessmentVersionDtoBuilder
        > {
  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'criteria_version_id')
  String get criteriaVersionId;

  @BuiltValueField(wireName: r'source_refs')
  StaffWorkLeaveAssessmentVersionDtoSourceRefs? get sourceRefs;

  @BuiltValueField(wireName: r'ratings')
  StaffWorkLeaveAssessmentVersionDtoSourceRefs? get ratings;

  @BuiltValueField(wireName: r'reasons')
  String get reasons;

  @BuiltValueField(wireName: r'corrects_version_id')
  String? get correctsVersionId;

  @BuiltValueField(wireName: r'recorded_at')
  DateTime get recordedAt;

  StaffWorkLeaveAssessmentVersionDto._();

  factory StaffWorkLeaveAssessmentVersionDto([
    void updates(StaffWorkLeaveAssessmentVersionDtoBuilder b),
  ]) = _$StaffWorkLeaveAssessmentVersionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StaffWorkLeaveAssessmentVersionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StaffWorkLeaveAssessmentVersionDto> get serializer =>
      _$StaffWorkLeaveAssessmentVersionDtoSerializer();
}

class _$StaffWorkLeaveAssessmentVersionDtoSerializer
    implements PrimitiveSerializer<StaffWorkLeaveAssessmentVersionDto> {
  @override
  final Iterable<Type> types = const [
    StaffWorkLeaveAssessmentVersionDto,
    _$StaffWorkLeaveAssessmentVersionDto,
  ];

  @override
  final String wireName = r'StaffWorkLeaveAssessmentVersionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StaffWorkLeaveAssessmentVersionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'criteria_version_id';
    yield serializers.serialize(
      object.criteriaVersionId,
      specifiedType: const FullType(String),
    );
    yield r'source_refs';
    yield object.sourceRefs == null
        ? null
        : serializers.serialize(
            object.sourceRefs,
            specifiedType: const FullType.nullable(
              StaffWorkLeaveAssessmentVersionDtoSourceRefs,
            ),
          );
    yield r'ratings';
    yield object.ratings == null
        ? null
        : serializers.serialize(
            object.ratings,
            specifiedType: const FullType.nullable(
              StaffWorkLeaveAssessmentVersionDtoSourceRefs,
            ),
          );
    yield r'reasons';
    yield serializers.serialize(
      object.reasons,
      specifiedType: const FullType(String),
    );
    yield r'corrects_version_id';
    yield object.correctsVersionId == null
        ? null
        : serializers.serialize(
            object.correctsVersionId,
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
    StaffWorkLeaveAssessmentVersionDto object, {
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
    required StaffWorkLeaveAssessmentVersionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'criteria_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.criteriaVersionId = valueDes;
          break;
        case r'source_refs':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      StaffWorkLeaveAssessmentVersionDtoSourceRefs,
                    ),
                  )
                  as StaffWorkLeaveAssessmentVersionDtoSourceRefs?;
          if (valueDes == null) continue;
          result.sourceRefs.replace(valueDes);
          break;
        case r'ratings':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      StaffWorkLeaveAssessmentVersionDtoSourceRefs,
                    ),
                  )
                  as StaffWorkLeaveAssessmentVersionDtoSourceRefs?;
          if (valueDes == null) continue;
          result.ratings.replace(valueDes);
          break;
        case r'reasons':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reasons = valueDes;
          break;
        case r'corrects_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.correctsVersionId = valueDes;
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
  StaffWorkLeaveAssessmentVersionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StaffWorkLeaveAssessmentVersionDtoBuilder();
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
