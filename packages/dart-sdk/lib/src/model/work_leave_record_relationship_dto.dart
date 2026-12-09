//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'work_leave_record_relationship_dto.g.dart';

/// WorkLeaveRecordRelationshipDto
///
/// Properties:
/// * [intentId]
/// * [contractEvidenceKind]
/// * [contractEvidenceRef] - Typed reference; files are disabled (OWNER-FILE-001)
/// * [startsOn]
/// * [endsOn]
@BuiltValue()
abstract class WorkLeaveRecordRelationshipDto
    implements
        Built<
          WorkLeaveRecordRelationshipDto,
          WorkLeaveRecordRelationshipDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'contract_evidence_kind')
  WorkLeaveRecordRelationshipDtoContractEvidenceKindEnum
  get contractEvidenceKind;
  // enum contractEvidenceKindEnum {  CONTRACT_REFERENCE,  PAPER_RECORD,  };

  /// Typed reference; files are disabled (OWNER-FILE-001)
  @BuiltValueField(wireName: r'contract_evidence_ref')
  String get contractEvidenceRef;

  @BuiltValueField(wireName: r'starts_on')
  String get startsOn;

  @BuiltValueField(wireName: r'ends_on')
  String? get endsOn;

  WorkLeaveRecordRelationshipDto._();

  factory WorkLeaveRecordRelationshipDto([
    void updates(WorkLeaveRecordRelationshipDtoBuilder b),
  ]) = _$WorkLeaveRecordRelationshipDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WorkLeaveRecordRelationshipDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WorkLeaveRecordRelationshipDto> get serializer =>
      _$WorkLeaveRecordRelationshipDtoSerializer();
}

class _$WorkLeaveRecordRelationshipDtoSerializer
    implements PrimitiveSerializer<WorkLeaveRecordRelationshipDto> {
  @override
  final Iterable<Type> types = const [
    WorkLeaveRecordRelationshipDto,
    _$WorkLeaveRecordRelationshipDto,
  ];

  @override
  final String wireName = r'WorkLeaveRecordRelationshipDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WorkLeaveRecordRelationshipDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'contract_evidence_kind';
    yield serializers.serialize(
      object.contractEvidenceKind,
      specifiedType: const FullType(
        WorkLeaveRecordRelationshipDtoContractEvidenceKindEnum,
      ),
    );
    yield r'contract_evidence_ref';
    yield serializers.serialize(
      object.contractEvidenceRef,
      specifiedType: const FullType(String),
    );
    yield r'starts_on';
    yield serializers.serialize(
      object.startsOn,
      specifiedType: const FullType(String),
    );
    if (object.endsOn != null) {
      yield r'ends_on';
      yield serializers.serialize(
        object.endsOn,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    WorkLeaveRecordRelationshipDto object, {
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
    required WorkLeaveRecordRelationshipDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'contract_evidence_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      WorkLeaveRecordRelationshipDtoContractEvidenceKindEnum,
                    ),
                  )
                  as WorkLeaveRecordRelationshipDtoContractEvidenceKindEnum;
          result.contractEvidenceKind = valueDes;
          break;
        case r'contract_evidence_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.contractEvidenceRef = valueDes;
          break;
        case r'starts_on':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.startsOn = valueDes;
          break;
        case r'ends_on':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.endsOn = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  WorkLeaveRecordRelationshipDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WorkLeaveRecordRelationshipDtoBuilder();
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

class WorkLeaveRecordRelationshipDtoContractEvidenceKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'CONTRACT_REFERENCE')
  static const WorkLeaveRecordRelationshipDtoContractEvidenceKindEnum
  CONTRACT_REFERENCE =
      _$workLeaveRecordRelationshipDtoContractEvidenceKindEnum_CONTRACT_REFERENCE;
  @BuiltValueEnumConst(wireName: r'PAPER_RECORD')
  static const WorkLeaveRecordRelationshipDtoContractEvidenceKindEnum
  PAPER_RECORD =
      _$workLeaveRecordRelationshipDtoContractEvidenceKindEnum_PAPER_RECORD;

  static Serializer<WorkLeaveRecordRelationshipDtoContractEvidenceKindEnum>
  get serializer =>
      _$workLeaveRecordRelationshipDtoContractEvidenceKindEnumSerializer;

  const WorkLeaveRecordRelationshipDtoContractEvidenceKindEnum._(String name)
    : super(name);

  static BuiltSet<WorkLeaveRecordRelationshipDtoContractEvidenceKindEnum>
  get values => _$workLeaveRecordRelationshipDtoContractEvidenceKindEnumValues;
  static WorkLeaveRecordRelationshipDtoContractEvidenceKindEnum valueOf(
    String name,
  ) => _$workLeaveRecordRelationshipDtoContractEvidenceKindEnumValueOf(name);
}
