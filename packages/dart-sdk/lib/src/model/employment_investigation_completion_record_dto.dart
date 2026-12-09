//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_investigation_completion_record_dto.g.dart';

/// EmploymentInvestigationCompletionRecordDto
///
/// Properties:
/// * [id]
/// * [investigationId]
/// * [status]
/// * [investigatorStaffId]
/// * [completedBy]
/// * [evidenceItemCount]
/// * [employeeResponseCount] - Employee's permitted responses attributable to this investigation
/// * [accommodationCount] - Accommodation records attributable to this investigation
/// * [completedAt]
@BuiltValue()
abstract class EmploymentInvestigationCompletionRecordDto
    implements
        Built<
          EmploymentInvestigationCompletionRecordDto,
          EmploymentInvestigationCompletionRecordDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'investigation_id')
  String get investigationId;

  @BuiltValueField(wireName: r'status')
  EmploymentInvestigationCompletionRecordDtoStatusEnum get status;
  // enum statusEnum {  completed,  };

  @BuiltValueField(wireName: r'investigator_staff_id')
  String get investigatorStaffId;

  @BuiltValueField(wireName: r'completed_by')
  String get completedBy;

  @BuiltValueField(wireName: r'evidence_item_count')
  num get evidenceItemCount;

  /// Employee's permitted responses attributable to this investigation
  @BuiltValueField(wireName: r'employee_response_count')
  num get employeeResponseCount;

  /// Accommodation records attributable to this investigation
  @BuiltValueField(wireName: r'accommodation_count')
  num get accommodationCount;

  @BuiltValueField(wireName: r'completed_at')
  DateTime get completedAt;

  EmploymentInvestigationCompletionRecordDto._();

  factory EmploymentInvestigationCompletionRecordDto([
    void updates(EmploymentInvestigationCompletionRecordDtoBuilder b),
  ]) = _$EmploymentInvestigationCompletionRecordDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentInvestigationCompletionRecordDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentInvestigationCompletionRecordDto>
  get serializer => _$EmploymentInvestigationCompletionRecordDtoSerializer();
}

class _$EmploymentInvestigationCompletionRecordDtoSerializer
    implements PrimitiveSerializer<EmploymentInvestigationCompletionRecordDto> {
  @override
  final Iterable<Type> types = const [
    EmploymentInvestigationCompletionRecordDto,
    _$EmploymentInvestigationCompletionRecordDto,
  ];

  @override
  final String wireName = r'EmploymentInvestigationCompletionRecordDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentInvestigationCompletionRecordDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'investigation_id';
    yield serializers.serialize(
      object.investigationId,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(
        EmploymentInvestigationCompletionRecordDtoStatusEnum,
      ),
    );
    yield r'investigator_staff_id';
    yield serializers.serialize(
      object.investigatorStaffId,
      specifiedType: const FullType(String),
    );
    yield r'completed_by';
    yield serializers.serialize(
      object.completedBy,
      specifiedType: const FullType(String),
    );
    yield r'evidence_item_count';
    yield serializers.serialize(
      object.evidenceItemCount,
      specifiedType: const FullType(num),
    );
    yield r'employee_response_count';
    yield serializers.serialize(
      object.employeeResponseCount,
      specifiedType: const FullType(num),
    );
    yield r'accommodation_count';
    yield serializers.serialize(
      object.accommodationCount,
      specifiedType: const FullType(num),
    );
    yield r'completed_at';
    yield serializers.serialize(
      object.completedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EmploymentInvestigationCompletionRecordDto object, {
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
    required EmploymentInvestigationCompletionRecordDtoBuilder result,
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
        case r'investigation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.investigationId = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      EmploymentInvestigationCompletionRecordDtoStatusEnum,
                    ),
                  )
                  as EmploymentInvestigationCompletionRecordDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'investigator_staff_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.investigatorStaffId = valueDes;
          break;
        case r'completed_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.completedBy = valueDes;
          break;
        case r'evidence_item_count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.evidenceItemCount = valueDes;
          break;
        case r'employee_response_count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.employeeResponseCount = valueDes;
          break;
        case r'accommodation_count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.accommodationCount = valueDes;
          break;
        case r'completed_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.completedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EmploymentInvestigationCompletionRecordDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentInvestigationCompletionRecordDtoBuilder();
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

class EmploymentInvestigationCompletionRecordDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'completed')
  static const EmploymentInvestigationCompletionRecordDtoStatusEnum completed =
      _$employmentInvestigationCompletionRecordDtoStatusEnum_completed;

  static Serializer<EmploymentInvestigationCompletionRecordDtoStatusEnum>
  get serializer =>
      _$employmentInvestigationCompletionRecordDtoStatusEnumSerializer;

  const EmploymentInvestigationCompletionRecordDtoStatusEnum._(String name)
    : super(name);

  static BuiltSet<EmploymentInvestigationCompletionRecordDtoStatusEnum>
  get values => _$employmentInvestigationCompletionRecordDtoStatusEnumValues;
  static EmploymentInvestigationCompletionRecordDtoStatusEnum valueOf(
    String name,
  ) => _$employmentInvestigationCompletionRecordDtoStatusEnumValueOf(name);
}
