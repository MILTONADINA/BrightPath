//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'dart:core';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';
import 'package:one_of/one_of.dart';

part 'staff_work_leave_assessment_version_dto_source_refs.g.dart';

/// StaffWorkLeaveAssessmentVersionDtoSourceRefs
@BuiltValue()
abstract class StaffWorkLeaveAssessmentVersionDtoSourceRefs
    implements
        Built<StaffWorkLeaveAssessmentVersionDtoSourceRefs,
            StaffWorkLeaveAssessmentVersionDtoSourceRefsBuilder> {
  /// One Of [BuiltList<JsonObject>], [JsonObject], [String], [bool], [num]
  OneOf get oneOf;

  StaffWorkLeaveAssessmentVersionDtoSourceRefs._();

  factory StaffWorkLeaveAssessmentVersionDtoSourceRefs(
          [void updates(
              StaffWorkLeaveAssessmentVersionDtoSourceRefsBuilder b)]) =
      _$StaffWorkLeaveAssessmentVersionDtoSourceRefs;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
          StaffWorkLeaveAssessmentVersionDtoSourceRefsBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StaffWorkLeaveAssessmentVersionDtoSourceRefs>
      get serializer =>
          _$StaffWorkLeaveAssessmentVersionDtoSourceRefsSerializer();
}

class _$StaffWorkLeaveAssessmentVersionDtoSourceRefsSerializer
    implements
        PrimitiveSerializer<StaffWorkLeaveAssessmentVersionDtoSourceRefs> {
  @override
  final Iterable<Type> types = const [
    StaffWorkLeaveAssessmentVersionDtoSourceRefs,
    _$StaffWorkLeaveAssessmentVersionDtoSourceRefs
  ];

  @override
  final String wireName = r'StaffWorkLeaveAssessmentVersionDtoSourceRefs';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StaffWorkLeaveAssessmentVersionDtoSourceRefs object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {}

  @override
  Object serialize(
    Serializers serializers,
    StaffWorkLeaveAssessmentVersionDtoSourceRefs object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final oneOf = object.oneOf;
    return serializers.serialize(oneOf.value,
        specifiedType: FullType(oneOf.valueType))!;
  }

  @override
  StaffWorkLeaveAssessmentVersionDtoSourceRefs deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StaffWorkLeaveAssessmentVersionDtoSourceRefsBuilder();
    Object? oneOfDataSrc;
    final targetType = const FullType(OneOf, [
      FullType(JsonObject),
      FullType(BuiltList, [FullType.nullable(JsonObject)]),
      FullType(String),
      FullType(num),
      FullType(bool),
    ]);
    oneOfDataSrc = serialized;
    result.oneOf = serializers.deserialize(oneOfDataSrc,
        specifiedType: targetType) as OneOf;
    return result.build();
  }
}
