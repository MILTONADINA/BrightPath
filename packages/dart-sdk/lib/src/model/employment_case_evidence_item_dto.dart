//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_case_evidence_item_dto.g.dart';

/// EmploymentCaseEvidenceItemDto
///
/// Properties:
/// * [id]
/// * [itemKind]
/// * [evidenceVersionRef]
/// * [provenanceRef]
/// * [disclosableToSubject]
/// * [recordedBy] - Null in the subject projection
/// * [createdAt]
@BuiltValue()
abstract class EmploymentCaseEvidenceItemDto
    implements
        Built<
          EmploymentCaseEvidenceItemDto,
          EmploymentCaseEvidenceItemDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'item_kind')
  EmploymentCaseEvidenceItemDtoItemKindEnum get itemKind;
  // enum itemKindEnum {  evidence,  employee_response,  accommodation,  };

  @BuiltValueField(wireName: r'evidence_version_ref')
  String get evidenceVersionRef;

  @BuiltValueField(wireName: r'provenance_ref')
  String get provenanceRef;

  @BuiltValueField(wireName: r'disclosable_to_subject')
  bool get disclosableToSubject;

  /// Null in the subject projection
  @BuiltValueField(wireName: r'recorded_by')
  String? get recordedBy;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  EmploymentCaseEvidenceItemDto._();

  factory EmploymentCaseEvidenceItemDto([
    void updates(EmploymentCaseEvidenceItemDtoBuilder b),
  ]) = _$EmploymentCaseEvidenceItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentCaseEvidenceItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentCaseEvidenceItemDto> get serializer =>
      _$EmploymentCaseEvidenceItemDtoSerializer();
}

class _$EmploymentCaseEvidenceItemDtoSerializer
    implements PrimitiveSerializer<EmploymentCaseEvidenceItemDto> {
  @override
  final Iterable<Type> types = const [
    EmploymentCaseEvidenceItemDto,
    _$EmploymentCaseEvidenceItemDto,
  ];

  @override
  final String wireName = r'EmploymentCaseEvidenceItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentCaseEvidenceItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'item_kind';
    yield serializers.serialize(
      object.itemKind,
      specifiedType: const FullType(EmploymentCaseEvidenceItemDtoItemKindEnum),
    );
    yield r'evidence_version_ref';
    yield serializers.serialize(
      object.evidenceVersionRef,
      specifiedType: const FullType(String),
    );
    yield r'provenance_ref';
    yield serializers.serialize(
      object.provenanceRef,
      specifiedType: const FullType(String),
    );
    yield r'disclosable_to_subject';
    yield serializers.serialize(
      object.disclosableToSubject,
      specifiedType: const FullType(bool),
    );
    yield r'recorded_by';
    yield object.recordedBy == null
        ? null
        : serializers.serialize(
            object.recordedBy,
            specifiedType: const FullType.nullable(String),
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
    EmploymentCaseEvidenceItemDto object, {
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
    required EmploymentCaseEvidenceItemDtoBuilder result,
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
        case r'item_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      EmploymentCaseEvidenceItemDtoItemKindEnum,
                    ),
                  )
                  as EmploymentCaseEvidenceItemDtoItemKindEnum;
          result.itemKind = valueDes;
          break;
        case r'evidence_version_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.evidenceVersionRef = valueDes;
          break;
        case r'provenance_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.provenanceRef = valueDes;
          break;
        case r'disclosable_to_subject':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.disclosableToSubject = valueDes;
          break;
        case r'recorded_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.recordedBy = valueDes;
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
  EmploymentCaseEvidenceItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentCaseEvidenceItemDtoBuilder();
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

class EmploymentCaseEvidenceItemDtoItemKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'evidence')
  static const EmploymentCaseEvidenceItemDtoItemKindEnum evidence =
      _$employmentCaseEvidenceItemDtoItemKindEnum_evidence;
  @BuiltValueEnumConst(wireName: r'employee_response')
  static const EmploymentCaseEvidenceItemDtoItemKindEnum employeeResponse =
      _$employmentCaseEvidenceItemDtoItemKindEnum_employeeResponse;
  @BuiltValueEnumConst(wireName: r'accommodation')
  static const EmploymentCaseEvidenceItemDtoItemKindEnum accommodation =
      _$employmentCaseEvidenceItemDtoItemKindEnum_accommodation;

  static Serializer<EmploymentCaseEvidenceItemDtoItemKindEnum> get serializer =>
      _$employmentCaseEvidenceItemDtoItemKindEnumSerializer;

  const EmploymentCaseEvidenceItemDtoItemKindEnum._(String name) : super(name);

  static BuiltSet<EmploymentCaseEvidenceItemDtoItemKindEnum> get values =>
      _$employmentCaseEvidenceItemDtoItemKindEnumValues;
  static EmploymentCaseEvidenceItemDtoItemKindEnum valueOf(String name) =>
      _$employmentCaseEvidenceItemDtoItemKindEnumValueOf(name);
}
