//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'staff_work_leave_assessment_appeal_summary_dto.g.dart';

/// StaffWorkLeaveAssessmentAppealSummaryDto
///
/// Properties:
/// * [version]
/// * [state]
/// * [createdAt]
@BuiltValue()
abstract class StaffWorkLeaveAssessmentAppealSummaryDto
    implements
        Built<
          StaffWorkLeaveAssessmentAppealSummaryDto,
          StaffWorkLeaveAssessmentAppealSummaryDtoBuilder
        > {
  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'state')
  String get state;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  StaffWorkLeaveAssessmentAppealSummaryDto._();

  factory StaffWorkLeaveAssessmentAppealSummaryDto([
    void updates(StaffWorkLeaveAssessmentAppealSummaryDtoBuilder b),
  ]) = _$StaffWorkLeaveAssessmentAppealSummaryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StaffWorkLeaveAssessmentAppealSummaryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StaffWorkLeaveAssessmentAppealSummaryDto> get serializer =>
      _$StaffWorkLeaveAssessmentAppealSummaryDtoSerializer();
}

class _$StaffWorkLeaveAssessmentAppealSummaryDtoSerializer
    implements PrimitiveSerializer<StaffWorkLeaveAssessmentAppealSummaryDto> {
  @override
  final Iterable<Type> types = const [
    StaffWorkLeaveAssessmentAppealSummaryDto,
    _$StaffWorkLeaveAssessmentAppealSummaryDto,
  ];

  @override
  final String wireName = r'StaffWorkLeaveAssessmentAppealSummaryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StaffWorkLeaveAssessmentAppealSummaryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StaffWorkLeaveAssessmentAppealSummaryDto object, {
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
    required StaffWorkLeaveAssessmentAppealSummaryDtoBuilder result,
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
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.state = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StaffWorkLeaveAssessmentAppealSummaryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StaffWorkLeaveAssessmentAppealSummaryDtoBuilder();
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
