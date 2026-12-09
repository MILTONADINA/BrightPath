//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/staff_work_leave_assessment_version_dto_source_refs.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_placement_plan_obligations_response_dto.g.dart';

/// TvetPlacementPlanObligationsResponseDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [createdAt]
/// * [intentId]
/// * [version]
/// * [publishedBy]
/// * [placementId]
/// * [durationDays]
/// * [attendanceMinPercent]
/// * [logFrequencyDays]
/// * [minEvidenceItems]
/// * [evidenceObligations]
@BuiltValue()
abstract class TvetPlacementPlanObligationsResponseDto
    implements
        Built<
          TvetPlacementPlanObligationsResponseDto,
          TvetPlacementPlanObligationsResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'published_by')
  String? get publishedBy;

  @BuiltValueField(wireName: r'placement_id')
  String get placementId;

  @BuiltValueField(wireName: r'duration_days')
  num get durationDays;

  @BuiltValueField(wireName: r'attendance_min_percent')
  num get attendanceMinPercent;

  @BuiltValueField(wireName: r'log_frequency_days')
  num get logFrequencyDays;

  @BuiltValueField(wireName: r'min_evidence_items')
  num get minEvidenceItems;

  @BuiltValueField(wireName: r'evidence_obligations')
  StaffWorkLeaveAssessmentVersionDtoSourceRefs? get evidenceObligations;

  TvetPlacementPlanObligationsResponseDto._();

  factory TvetPlacementPlanObligationsResponseDto([
    void updates(TvetPlacementPlanObligationsResponseDtoBuilder b),
  ]) = _$TvetPlacementPlanObligationsResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TvetPlacementPlanObligationsResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetPlacementPlanObligationsResponseDto> get serializer =>
      _$TvetPlacementPlanObligationsResponseDtoSerializer();
}

class _$TvetPlacementPlanObligationsResponseDtoSerializer
    implements PrimitiveSerializer<TvetPlacementPlanObligationsResponseDto> {
  @override
  final Iterable<Type> types = const [
    TvetPlacementPlanObligationsResponseDto,
    _$TvetPlacementPlanObligationsResponseDto,
  ];

  @override
  final String wireName = r'TvetPlacementPlanObligationsResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetPlacementPlanObligationsResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'published_by';
    yield object.publishedBy == null
        ? null
        : serializers.serialize(
            object.publishedBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'placement_id';
    yield serializers.serialize(
      object.placementId,
      specifiedType: const FullType(String),
    );
    yield r'duration_days';
    yield serializers.serialize(
      object.durationDays,
      specifiedType: const FullType(num),
    );
    yield r'attendance_min_percent';
    yield serializers.serialize(
      object.attendanceMinPercent,
      specifiedType: const FullType(num),
    );
    yield r'log_frequency_days';
    yield serializers.serialize(
      object.logFrequencyDays,
      specifiedType: const FullType(num),
    );
    yield r'min_evidence_items';
    yield serializers.serialize(
      object.minEvidenceItems,
      specifiedType: const FullType(num),
    );
    yield r'evidence_obligations';
    yield object.evidenceObligations == null
        ? null
        : serializers.serialize(
            object.evidenceObligations,
            specifiedType: const FullType.nullable(
              StaffWorkLeaveAssessmentVersionDtoSourceRefs,
            ),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    TvetPlacementPlanObligationsResponseDto object, {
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
    required TvetPlacementPlanObligationsResponseDtoBuilder result,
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
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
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
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'published_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.publishedBy = valueDes;
          break;
        case r'placement_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.placementId = valueDes;
          break;
        case r'duration_days':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.durationDays = valueDes;
          break;
        case r'attendance_min_percent':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.attendanceMinPercent = valueDes;
          break;
        case r'log_frequency_days':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.logFrequencyDays = valueDes;
          break;
        case r'min_evidence_items':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.minEvidenceItems = valueDes;
          break;
        case r'evidence_obligations':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      StaffWorkLeaveAssessmentVersionDtoSourceRefs,
                    ),
                  )
                  as StaffWorkLeaveAssessmentVersionDtoSourceRefs?;
          if (valueDes == null) continue;
          result.evidenceObligations.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TvetPlacementPlanObligationsResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TvetPlacementPlanObligationsResponseDtoBuilder();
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
