//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'transcript_issuer_schema_row_response_dto.g.dart';

/// TranscriptIssuerSchemaRowResponseDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [issuerId]
/// * [schemaVersion]
/// * [intentId]
/// * [allowedFields]
/// * [approvedBy]
/// * [approvedAt]
@BuiltValue()
abstract class TranscriptIssuerSchemaRowResponseDto
    implements
        Built<
          TranscriptIssuerSchemaRowResponseDto,
          TranscriptIssuerSchemaRowResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'issuer_id')
  String get issuerId;

  @BuiltValueField(wireName: r'schema_version')
  num get schemaVersion;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'allowed_fields')
  BuiltList<TranscriptIssuerSchemaRowResponseDtoAllowedFieldsEnum>
  get allowedFields;
  // enum allowedFieldsEnum {  learner_name,  student_number,  programme_name,  courses,  credits_earned,  cumulative_gpa,  completion_status,  issue_date,  };

  @BuiltValueField(wireName: r'approved_by')
  String get approvedBy;

  @BuiltValueField(wireName: r'approved_at')
  DateTime get approvedAt;

  TranscriptIssuerSchemaRowResponseDto._();

  factory TranscriptIssuerSchemaRowResponseDto([
    void updates(TranscriptIssuerSchemaRowResponseDtoBuilder b),
  ]) = _$TranscriptIssuerSchemaRowResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TranscriptIssuerSchemaRowResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TranscriptIssuerSchemaRowResponseDto> get serializer =>
      _$TranscriptIssuerSchemaRowResponseDtoSerializer();
}

class _$TranscriptIssuerSchemaRowResponseDtoSerializer
    implements PrimitiveSerializer<TranscriptIssuerSchemaRowResponseDto> {
  @override
  final Iterable<Type> types = const [
    TranscriptIssuerSchemaRowResponseDto,
    _$TranscriptIssuerSchemaRowResponseDto,
  ];

  @override
  final String wireName = r'TranscriptIssuerSchemaRowResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TranscriptIssuerSchemaRowResponseDto object, {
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
    yield r'issuer_id';
    yield serializers.serialize(
      object.issuerId,
      specifiedType: const FullType(String),
    );
    yield r'schema_version';
    yield serializers.serialize(
      object.schemaVersion,
      specifiedType: const FullType(num),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'allowed_fields';
    yield serializers.serialize(
      object.allowedFields,
      specifiedType: const FullType(BuiltList, [
        FullType(TranscriptIssuerSchemaRowResponseDtoAllowedFieldsEnum),
      ]),
    );
    yield r'approved_by';
    yield serializers.serialize(
      object.approvedBy,
      specifiedType: const FullType(String),
    );
    yield r'approved_at';
    yield serializers.serialize(
      object.approvedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TranscriptIssuerSchemaRowResponseDto object, {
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
    required TranscriptIssuerSchemaRowResponseDtoBuilder result,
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
        case r'issuer_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.issuerId = valueDes;
          break;
        case r'schema_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.schemaVersion = valueDes;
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
        case r'allowed_fields':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(
                        TranscriptIssuerSchemaRowResponseDtoAllowedFieldsEnum,
                      ),
                    ]),
                  )
                  as BuiltList<
                    TranscriptIssuerSchemaRowResponseDtoAllowedFieldsEnum
                  >;
          result.allowedFields.replace(valueDes);
          break;
        case r'approved_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.approvedBy = valueDes;
          break;
        case r'approved_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.approvedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TranscriptIssuerSchemaRowResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TranscriptIssuerSchemaRowResponseDtoBuilder();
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

class TranscriptIssuerSchemaRowResponseDtoAllowedFieldsEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'learner_name')
  static const TranscriptIssuerSchemaRowResponseDtoAllowedFieldsEnum
  learnerName =
      _$transcriptIssuerSchemaRowResponseDtoAllowedFieldsEnum_learnerName;
  @BuiltValueEnumConst(wireName: r'student_number')
  static const TranscriptIssuerSchemaRowResponseDtoAllowedFieldsEnum
  studentNumber =
      _$transcriptIssuerSchemaRowResponseDtoAllowedFieldsEnum_studentNumber;
  @BuiltValueEnumConst(wireName: r'programme_name')
  static const TranscriptIssuerSchemaRowResponseDtoAllowedFieldsEnum
  programmeName =
      _$transcriptIssuerSchemaRowResponseDtoAllowedFieldsEnum_programmeName;
  @BuiltValueEnumConst(wireName: r'courses')
  static const TranscriptIssuerSchemaRowResponseDtoAllowedFieldsEnum courses =
      _$transcriptIssuerSchemaRowResponseDtoAllowedFieldsEnum_courses;
  @BuiltValueEnumConst(wireName: r'credits_earned')
  static const TranscriptIssuerSchemaRowResponseDtoAllowedFieldsEnum
  creditsEarned =
      _$transcriptIssuerSchemaRowResponseDtoAllowedFieldsEnum_creditsEarned;
  @BuiltValueEnumConst(wireName: r'cumulative_gpa')
  static const TranscriptIssuerSchemaRowResponseDtoAllowedFieldsEnum
  cumulativeGpa =
      _$transcriptIssuerSchemaRowResponseDtoAllowedFieldsEnum_cumulativeGpa;
  @BuiltValueEnumConst(wireName: r'completion_status')
  static const TranscriptIssuerSchemaRowResponseDtoAllowedFieldsEnum
  completionStatus =
      _$transcriptIssuerSchemaRowResponseDtoAllowedFieldsEnum_completionStatus;
  @BuiltValueEnumConst(wireName: r'issue_date')
  static const TranscriptIssuerSchemaRowResponseDtoAllowedFieldsEnum issueDate =
      _$transcriptIssuerSchemaRowResponseDtoAllowedFieldsEnum_issueDate;

  static Serializer<TranscriptIssuerSchemaRowResponseDtoAllowedFieldsEnum>
  get serializer =>
      _$transcriptIssuerSchemaRowResponseDtoAllowedFieldsEnumSerializer;

  const TranscriptIssuerSchemaRowResponseDtoAllowedFieldsEnum._(String name)
    : super(name);

  static BuiltSet<TranscriptIssuerSchemaRowResponseDtoAllowedFieldsEnum>
  get values => _$transcriptIssuerSchemaRowResponseDtoAllowedFieldsEnumValues;
  static TranscriptIssuerSchemaRowResponseDtoAllowedFieldsEnum valueOf(
    String name,
  ) => _$transcriptIssuerSchemaRowResponseDtoAllowedFieldsEnumValueOf(name);
}
