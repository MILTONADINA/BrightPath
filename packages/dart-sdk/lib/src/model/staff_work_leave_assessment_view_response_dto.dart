//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/staff_work_leave_assessment_appeal_summary_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/staff_work_leave_assessment_version_dto.dart';
import 'package:brightpath_api/src/model/staff_work_leave_assessment_reply_summary_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'staff_work_leave_assessment_view_response_dto.g.dart';

/// StaffWorkLeaveAssessmentViewResponseDto
///
/// Properties:
/// * [id]
/// * [staffId]
/// * [purpose]
/// * [currentVersion]
/// * [versions]
/// * [responses]
/// * [appeals]
@BuiltValue()
abstract class StaffWorkLeaveAssessmentViewResponseDto
    implements
        Built<
          StaffWorkLeaveAssessmentViewResponseDto,
          StaffWorkLeaveAssessmentViewResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'staff_id')
  String get staffId;

  @BuiltValueField(wireName: r'purpose')
  String get purpose;

  @BuiltValueField(wireName: r'current_version')
  num get currentVersion;

  @BuiltValueField(wireName: r'versions')
  BuiltList<StaffWorkLeaveAssessmentVersionDto> get versions;

  @BuiltValueField(wireName: r'responses')
  BuiltList<StaffWorkLeaveAssessmentReplySummaryDto> get responses;

  @BuiltValueField(wireName: r'appeals')
  BuiltList<StaffWorkLeaveAssessmentAppealSummaryDto> get appeals;

  StaffWorkLeaveAssessmentViewResponseDto._();

  factory StaffWorkLeaveAssessmentViewResponseDto([
    void updates(StaffWorkLeaveAssessmentViewResponseDtoBuilder b),
  ]) = _$StaffWorkLeaveAssessmentViewResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StaffWorkLeaveAssessmentViewResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StaffWorkLeaveAssessmentViewResponseDto> get serializer =>
      _$StaffWorkLeaveAssessmentViewResponseDtoSerializer();
}

class _$StaffWorkLeaveAssessmentViewResponseDtoSerializer
    implements PrimitiveSerializer<StaffWorkLeaveAssessmentViewResponseDto> {
  @override
  final Iterable<Type> types = const [
    StaffWorkLeaveAssessmentViewResponseDto,
    _$StaffWorkLeaveAssessmentViewResponseDto,
  ];

  @override
  final String wireName = r'StaffWorkLeaveAssessmentViewResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StaffWorkLeaveAssessmentViewResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'staff_id';
    yield serializers.serialize(
      object.staffId,
      specifiedType: const FullType(String),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(String),
    );
    yield r'current_version';
    yield serializers.serialize(
      object.currentVersion,
      specifiedType: const FullType(num),
    );
    yield r'versions';
    yield serializers.serialize(
      object.versions,
      specifiedType: const FullType(BuiltList, [
        FullType(StaffWorkLeaveAssessmentVersionDto),
      ]),
    );
    yield r'responses';
    yield serializers.serialize(
      object.responses,
      specifiedType: const FullType(BuiltList, [
        FullType(StaffWorkLeaveAssessmentReplySummaryDto),
      ]),
    );
    yield r'appeals';
    yield serializers.serialize(
      object.appeals,
      specifiedType: const FullType(BuiltList, [
        FullType(StaffWorkLeaveAssessmentAppealSummaryDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StaffWorkLeaveAssessmentViewResponseDto object, {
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
    required StaffWorkLeaveAssessmentViewResponseDtoBuilder result,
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
        case r'staff_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.staffId = valueDes;
          break;
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.purpose = valueDes;
          break;
        case r'current_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.currentVersion = valueDes;
          break;
        case r'versions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(StaffWorkLeaveAssessmentVersionDto),
                    ]),
                  )
                  as BuiltList<StaffWorkLeaveAssessmentVersionDto>;
          result.versions.replace(valueDes);
          break;
        case r'responses':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(StaffWorkLeaveAssessmentReplySummaryDto),
                    ]),
                  )
                  as BuiltList<StaffWorkLeaveAssessmentReplySummaryDto>;
          result.responses.replace(valueDes);
          break;
        case r'appeals':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(StaffWorkLeaveAssessmentAppealSummaryDto),
                    ]),
                  )
                  as BuiltList<StaffWorkLeaveAssessmentAppealSummaryDto>;
          result.appeals.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StaffWorkLeaveAssessmentViewResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StaffWorkLeaveAssessmentViewResponseDtoBuilder();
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
