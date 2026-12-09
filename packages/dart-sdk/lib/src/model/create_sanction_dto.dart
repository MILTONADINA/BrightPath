//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_sanction_dto.g.dart';

/// CreateSanctionDto
///
/// Properties:
/// * [incidentId] - Related incident ID
/// * [studentId] - Student ID
/// * [sanctionType] - Type of sanction
/// * [approvalReference] - FR-016: approval reference of the named human applying this sanction
/// * [approverUserId] - US-60.5: the named human who approves this sanction; must differ from the executor
/// * [startDate] - Start date of sanction
/// * [endDate] - End date of sanction
/// * [durationDays] - Duration in days
/// * [hearingId] - Hearing ID
/// * [notes] - Notes
/// * [conditions] - Conditions of sanction
@BuiltValue()
abstract class CreateSanctionDto
    implements Built<CreateSanctionDto, CreateSanctionDtoBuilder> {
  /// Related incident ID
  @BuiltValueField(wireName: r'incident_id')
  String get incidentId;

  /// Student ID
  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  /// Type of sanction
  @BuiltValueField(wireName: r'sanction_type')
  String get sanctionType;

  /// FR-016: approval reference of the named human applying this sanction
  @BuiltValueField(wireName: r'approval_reference')
  String get approvalReference;

  /// US-60.5: the named human who approves this sanction; must differ from the executor
  @BuiltValueField(wireName: r'approver_user_id')
  String get approverUserId;

  /// Start date of sanction
  @BuiltValueField(wireName: r'start_date')
  String get startDate;

  /// End date of sanction
  @BuiltValueField(wireName: r'end_date')
  String? get endDate;

  /// Duration in days
  @BuiltValueField(wireName: r'duration_days')
  num? get durationDays;

  /// Hearing ID
  @BuiltValueField(wireName: r'hearing_id')
  String? get hearingId;

  /// Notes
  @BuiltValueField(wireName: r'notes')
  String? get notes;

  /// Conditions of sanction
  @BuiltValueField(wireName: r'conditions')
  String? get conditions;

  CreateSanctionDto._();

  factory CreateSanctionDto([void updates(CreateSanctionDtoBuilder b)]) =
      _$CreateSanctionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateSanctionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateSanctionDto> get serializer =>
      _$CreateSanctionDtoSerializer();
}

class _$CreateSanctionDtoSerializer
    implements PrimitiveSerializer<CreateSanctionDto> {
  @override
  final Iterable<Type> types = const [CreateSanctionDto, _$CreateSanctionDto];

  @override
  final String wireName = r'CreateSanctionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateSanctionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'incident_id';
    yield serializers.serialize(
      object.incidentId,
      specifiedType: const FullType(String),
    );
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'sanction_type';
    yield serializers.serialize(
      object.sanctionType,
      specifiedType: const FullType(String),
    );
    yield r'approval_reference';
    yield serializers.serialize(
      object.approvalReference,
      specifiedType: const FullType(String),
    );
    yield r'approver_user_id';
    yield serializers.serialize(
      object.approverUserId,
      specifiedType: const FullType(String),
    );
    yield r'start_date';
    yield serializers.serialize(
      object.startDate,
      specifiedType: const FullType(String),
    );
    if (object.endDate != null) {
      yield r'end_date';
      yield serializers.serialize(
        object.endDate,
        specifiedType: const FullType(String),
      );
    }
    if (object.durationDays != null) {
      yield r'duration_days';
      yield serializers.serialize(
        object.durationDays,
        specifiedType: const FullType(num),
      );
    }
    if (object.hearingId != null) {
      yield r'hearing_id';
      yield serializers.serialize(
        object.hearingId,
        specifiedType: const FullType(String),
      );
    }
    if (object.notes != null) {
      yield r'notes';
      yield serializers.serialize(
        object.notes,
        specifiedType: const FullType(String),
      );
    }
    if (object.conditions != null) {
      yield r'conditions';
      yield serializers.serialize(
        object.conditions,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateSanctionDto object, {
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
    required CreateSanctionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'incident_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.incidentId = valueDes;
          break;
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'sanction_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sanctionType = valueDes;
          break;
        case r'approval_reference':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.approvalReference = valueDes;
          break;
        case r'approver_user_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.approverUserId = valueDes;
          break;
        case r'start_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.startDate = valueDes;
          break;
        case r'end_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.endDate = valueDes;
          break;
        case r'duration_days':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.durationDays = valueDes;
          break;
        case r'hearing_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.hearingId = valueDes;
          break;
        case r'notes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.notes = valueDes;
          break;
        case r'conditions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.conditions = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateSanctionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateSanctionDtoBuilder();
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
