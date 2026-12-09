//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'grade_revision_response_dto.g.dart';

/// GradeRevisionResponseDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [organizationId]
/// * [gradeId]
/// * [action]
/// * [status]
/// * [priorMarksObtained] - Decimal(6,2) serialized as a JSON string.
/// * [priorMaxMarks]
/// * [priorLetterGrade]
/// * [priorRemarks]
/// * [newMarksObtained] - Decimal(6,2) serialized as a JSON string.
/// * [newMaxMarks]
/// * [newLetterGrade]
/// * [newRemarks]
/// * [reason]
/// * [clientKey]
/// * [requestedBy]
/// * [requestedAt]
/// * [decidedBy]
/// * [decidedAt]
@BuiltValue()
abstract class GradeRevisionResponseDto
    implements
        Built<GradeRevisionResponseDto, GradeRevisionResponseDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'organization_id')
  String? get organizationId;

  @BuiltValueField(wireName: r'grade_id')
  String get gradeId;

  @BuiltValueField(wireName: r'action')
  GradeRevisionResponseDtoActionEnum get action;
  // enum actionEnum {  CORRECT,  WITHDRAW,  };

  @BuiltValueField(wireName: r'status')
  GradeRevisionResponseDtoStatusEnum get status;
  // enum statusEnum {  PENDING,  APPROVED,  REJECTED,  };

  /// Decimal(6,2) serialized as a JSON string.
  @BuiltValueField(wireName: r'prior_marks_obtained')
  String get priorMarksObtained;

  @BuiltValueField(wireName: r'prior_max_marks')
  num get priorMaxMarks;

  @BuiltValueField(wireName: r'prior_letter_grade')
  String? get priorLetterGrade;

  @BuiltValueField(wireName: r'prior_remarks')
  String? get priorRemarks;

  /// Decimal(6,2) serialized as a JSON string.
  @BuiltValueField(wireName: r'new_marks_obtained')
  String? get newMarksObtained;

  @BuiltValueField(wireName: r'new_max_marks')
  num? get newMaxMarks;

  @BuiltValueField(wireName: r'new_letter_grade')
  String? get newLetterGrade;

  @BuiltValueField(wireName: r'new_remarks')
  String? get newRemarks;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'client_key')
  String get clientKey;

  @BuiltValueField(wireName: r'requested_by')
  String get requestedBy;

  @BuiltValueField(wireName: r'requested_at')
  DateTime get requestedAt;

  @BuiltValueField(wireName: r'decided_by')
  String? get decidedBy;

  @BuiltValueField(wireName: r'decided_at')
  DateTime? get decidedAt;

  GradeRevisionResponseDto._();

  factory GradeRevisionResponseDto([
    void updates(GradeRevisionResponseDtoBuilder b),
  ]) = _$GradeRevisionResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GradeRevisionResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GradeRevisionResponseDto> get serializer =>
      _$GradeRevisionResponseDtoSerializer();
}

class _$GradeRevisionResponseDtoSerializer
    implements PrimitiveSerializer<GradeRevisionResponseDto> {
  @override
  final Iterable<Type> types = const [
    GradeRevisionResponseDto,
    _$GradeRevisionResponseDto,
  ];

  @override
  final String wireName = r'GradeRevisionResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GradeRevisionResponseDto object, {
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
    if (object.organizationId != null) {
      yield r'organization_id';
      yield serializers.serialize(
        object.organizationId,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'grade_id';
    yield serializers.serialize(
      object.gradeId,
      specifiedType: const FullType(String),
    );
    yield r'action';
    yield serializers.serialize(
      object.action,
      specifiedType: const FullType(GradeRevisionResponseDtoActionEnum),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(GradeRevisionResponseDtoStatusEnum),
    );
    yield r'prior_marks_obtained';
    yield serializers.serialize(
      object.priorMarksObtained,
      specifiedType: const FullType(String),
    );
    yield r'prior_max_marks';
    yield serializers.serialize(
      object.priorMaxMarks,
      specifiedType: const FullType(num),
    );
    if (object.priorLetterGrade != null) {
      yield r'prior_letter_grade';
      yield serializers.serialize(
        object.priorLetterGrade,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.priorRemarks != null) {
      yield r'prior_remarks';
      yield serializers.serialize(
        object.priorRemarks,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.newMarksObtained != null) {
      yield r'new_marks_obtained';
      yield serializers.serialize(
        object.newMarksObtained,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.newMaxMarks != null) {
      yield r'new_max_marks';
      yield serializers.serialize(
        object.newMaxMarks,
        specifiedType: const FullType.nullable(num),
      );
    }
    if (object.newLetterGrade != null) {
      yield r'new_letter_grade';
      yield serializers.serialize(
        object.newLetterGrade,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.newRemarks != null) {
      yield r'new_remarks';
      yield serializers.serialize(
        object.newRemarks,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'client_key';
    yield serializers.serialize(
      object.clientKey,
      specifiedType: const FullType(String),
    );
    yield r'requested_by';
    yield serializers.serialize(
      object.requestedBy,
      specifiedType: const FullType(String),
    );
    yield r'requested_at';
    yield serializers.serialize(
      object.requestedAt,
      specifiedType: const FullType(DateTime),
    );
    if (object.decidedBy != null) {
      yield r'decided_by';
      yield serializers.serialize(
        object.decidedBy,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.decidedAt != null) {
      yield r'decided_at';
      yield serializers.serialize(
        object.decidedAt,
        specifiedType: const FullType.nullable(DateTime),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    GradeRevisionResponseDto object, {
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
    required GradeRevisionResponseDtoBuilder result,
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
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.organizationId = valueDes;
          break;
        case r'grade_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.gradeId = valueDes;
          break;
        case r'action':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      GradeRevisionResponseDtoActionEnum,
                    ),
                  )
                  as GradeRevisionResponseDtoActionEnum;
          result.action = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      GradeRevisionResponseDtoStatusEnum,
                    ),
                  )
                  as GradeRevisionResponseDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'prior_marks_obtained':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.priorMarksObtained = valueDes;
          break;
        case r'prior_max_marks':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.priorMaxMarks = valueDes;
          break;
        case r'prior_letter_grade':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.priorLetterGrade = valueDes;
          break;
        case r'prior_remarks':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.priorRemarks = valueDes;
          break;
        case r'new_marks_obtained':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.newMarksObtained = valueDes;
          break;
        case r'new_max_marks':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.newMaxMarks = valueDes;
          break;
        case r'new_letter_grade':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.newLetterGrade = valueDes;
          break;
        case r'new_remarks':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.newRemarks = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        case r'client_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.clientKey = valueDes;
          break;
        case r'requested_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.requestedBy = valueDes;
          break;
        case r'requested_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.requestedAt = valueDes;
          break;
        case r'decided_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.decidedBy = valueDes;
          break;
        case r'decided_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.decidedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  GradeRevisionResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GradeRevisionResponseDtoBuilder();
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

class GradeRevisionResponseDtoActionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'CORRECT')
  static const GradeRevisionResponseDtoActionEnum CORRECT =
      _$gradeRevisionResponseDtoActionEnum_CORRECT;
  @BuiltValueEnumConst(wireName: r'WITHDRAW')
  static const GradeRevisionResponseDtoActionEnum WITHDRAW =
      _$gradeRevisionResponseDtoActionEnum_WITHDRAW;

  static Serializer<GradeRevisionResponseDtoActionEnum> get serializer =>
      _$gradeRevisionResponseDtoActionEnumSerializer;

  const GradeRevisionResponseDtoActionEnum._(String name) : super(name);

  static BuiltSet<GradeRevisionResponseDtoActionEnum> get values =>
      _$gradeRevisionResponseDtoActionEnumValues;
  static GradeRevisionResponseDtoActionEnum valueOf(String name) =>
      _$gradeRevisionResponseDtoActionEnumValueOf(name);
}

class GradeRevisionResponseDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PENDING')
  static const GradeRevisionResponseDtoStatusEnum PENDING =
      _$gradeRevisionResponseDtoStatusEnum_PENDING;
  @BuiltValueEnumConst(wireName: r'APPROVED')
  static const GradeRevisionResponseDtoStatusEnum APPROVED =
      _$gradeRevisionResponseDtoStatusEnum_APPROVED;
  @BuiltValueEnumConst(wireName: r'REJECTED')
  static const GradeRevisionResponseDtoStatusEnum REJECTED =
      _$gradeRevisionResponseDtoStatusEnum_REJECTED;

  static Serializer<GradeRevisionResponseDtoStatusEnum> get serializer =>
      _$gradeRevisionResponseDtoStatusEnumSerializer;

  const GradeRevisionResponseDtoStatusEnum._(String name) : super(name);

  static BuiltSet<GradeRevisionResponseDtoStatusEnum> get values =>
      _$gradeRevisionResponseDtoStatusEnumValues;
  static GradeRevisionResponseDtoStatusEnum valueOf(String name) =>
      _$gradeRevisionResponseDtoStatusEnumValueOf(name);
}
