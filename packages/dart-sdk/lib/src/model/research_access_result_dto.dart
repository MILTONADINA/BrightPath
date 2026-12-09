//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'research_access_result_dto.g.dart';

/// ResearchAccessResultDto
///
/// Properties:
/// * [id]
/// * [proposalVersion]
/// * [purpose]
/// * [relationship] - The live relationship that granted the read
@BuiltValue()
abstract class ResearchAccessResultDto
    implements Built<ResearchAccessResultDto, ResearchAccessResultDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'proposal_version')
  num get proposalVersion;

  @BuiltValueField(wireName: r'purpose')
  ResearchAccessResultDtoPurposeEnum get purpose;
  // enum purposeEnum {  proposal_review,  supervision,  draft_access,  participant_data,  examination,  result,  publication,  };

  /// The live relationship that granted the read
  @BuiltValueField(wireName: r'relationship')
  ResearchAccessResultDtoRelationshipEnum get relationship;
  // enum relationshipEnum {  student_self,  supervisor_assigned,  examiner_appointed,  panel_under_review,  registrar_scope,  board_scope,  appointment_faculty,  appointment_department,  };

  ResearchAccessResultDto._();

  factory ResearchAccessResultDto([
    void updates(ResearchAccessResultDtoBuilder b),
  ]) = _$ResearchAccessResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ResearchAccessResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ResearchAccessResultDto> get serializer =>
      _$ResearchAccessResultDtoSerializer();
}

class _$ResearchAccessResultDtoSerializer
    implements PrimitiveSerializer<ResearchAccessResultDto> {
  @override
  final Iterable<Type> types = const [
    ResearchAccessResultDto,
    _$ResearchAccessResultDto,
  ];

  @override
  final String wireName = r'ResearchAccessResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ResearchAccessResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'proposal_version';
    yield serializers.serialize(
      object.proposalVersion,
      specifiedType: const FullType(num),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(ResearchAccessResultDtoPurposeEnum),
    );
    yield r'relationship';
    yield serializers.serialize(
      object.relationship,
      specifiedType: const FullType(ResearchAccessResultDtoRelationshipEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ResearchAccessResultDto object, {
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
    required ResearchAccessResultDtoBuilder result,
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
        case r'proposal_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.proposalVersion = valueDes;
          break;
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ResearchAccessResultDtoPurposeEnum,
                    ),
                  )
                  as ResearchAccessResultDtoPurposeEnum;
          result.purpose = valueDes;
          break;
        case r'relationship':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ResearchAccessResultDtoRelationshipEnum,
                    ),
                  )
                  as ResearchAccessResultDtoRelationshipEnum;
          result.relationship = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ResearchAccessResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ResearchAccessResultDtoBuilder();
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

class ResearchAccessResultDtoPurposeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'proposal_review')
  static const ResearchAccessResultDtoPurposeEnum proposalReview =
      _$researchAccessResultDtoPurposeEnum_proposalReview;
  @BuiltValueEnumConst(wireName: r'supervision')
  static const ResearchAccessResultDtoPurposeEnum supervision =
      _$researchAccessResultDtoPurposeEnum_supervision;
  @BuiltValueEnumConst(wireName: r'draft_access')
  static const ResearchAccessResultDtoPurposeEnum draftAccess =
      _$researchAccessResultDtoPurposeEnum_draftAccess;
  @BuiltValueEnumConst(wireName: r'participant_data')
  static const ResearchAccessResultDtoPurposeEnum participantData =
      _$researchAccessResultDtoPurposeEnum_participantData;
  @BuiltValueEnumConst(wireName: r'examination')
  static const ResearchAccessResultDtoPurposeEnum examination =
      _$researchAccessResultDtoPurposeEnum_examination;
  @BuiltValueEnumConst(wireName: r'result')
  static const ResearchAccessResultDtoPurposeEnum result =
      _$researchAccessResultDtoPurposeEnum_result;
  @BuiltValueEnumConst(wireName: r'publication')
  static const ResearchAccessResultDtoPurposeEnum publication =
      _$researchAccessResultDtoPurposeEnum_publication;

  static Serializer<ResearchAccessResultDtoPurposeEnum> get serializer =>
      _$researchAccessResultDtoPurposeEnumSerializer;

  const ResearchAccessResultDtoPurposeEnum._(String name) : super(name);

  static BuiltSet<ResearchAccessResultDtoPurposeEnum> get values =>
      _$researchAccessResultDtoPurposeEnumValues;
  static ResearchAccessResultDtoPurposeEnum valueOf(String name) =>
      _$researchAccessResultDtoPurposeEnumValueOf(name);
}

class ResearchAccessResultDtoRelationshipEnum extends EnumClass {
  /// The live relationship that granted the read
  @BuiltValueEnumConst(wireName: r'student_self')
  static const ResearchAccessResultDtoRelationshipEnum studentSelf =
      _$researchAccessResultDtoRelationshipEnum_studentSelf;

  /// The live relationship that granted the read
  @BuiltValueEnumConst(wireName: r'supervisor_assigned')
  static const ResearchAccessResultDtoRelationshipEnum supervisorAssigned =
      _$researchAccessResultDtoRelationshipEnum_supervisorAssigned;

  /// The live relationship that granted the read
  @BuiltValueEnumConst(wireName: r'examiner_appointed')
  static const ResearchAccessResultDtoRelationshipEnum examinerAppointed =
      _$researchAccessResultDtoRelationshipEnum_examinerAppointed;

  /// The live relationship that granted the read
  @BuiltValueEnumConst(wireName: r'panel_under_review')
  static const ResearchAccessResultDtoRelationshipEnum panelUnderReview =
      _$researchAccessResultDtoRelationshipEnum_panelUnderReview;

  /// The live relationship that granted the read
  @BuiltValueEnumConst(wireName: r'registrar_scope')
  static const ResearchAccessResultDtoRelationshipEnum registrarScope =
      _$researchAccessResultDtoRelationshipEnum_registrarScope;

  /// The live relationship that granted the read
  @BuiltValueEnumConst(wireName: r'board_scope')
  static const ResearchAccessResultDtoRelationshipEnum boardScope =
      _$researchAccessResultDtoRelationshipEnum_boardScope;

  /// The live relationship that granted the read
  @BuiltValueEnumConst(wireName: r'appointment_faculty')
  static const ResearchAccessResultDtoRelationshipEnum appointmentFaculty =
      _$researchAccessResultDtoRelationshipEnum_appointmentFaculty;

  /// The live relationship that granted the read
  @BuiltValueEnumConst(wireName: r'appointment_department')
  static const ResearchAccessResultDtoRelationshipEnum appointmentDepartment =
      _$researchAccessResultDtoRelationshipEnum_appointmentDepartment;

  static Serializer<ResearchAccessResultDtoRelationshipEnum> get serializer =>
      _$researchAccessResultDtoRelationshipEnumSerializer;

  const ResearchAccessResultDtoRelationshipEnum._(String name) : super(name);

  static BuiltSet<ResearchAccessResultDtoRelationshipEnum> get values =>
      _$researchAccessResultDtoRelationshipEnumValues;
  static ResearchAccessResultDtoRelationshipEnum valueOf(String name) =>
      _$researchAccessResultDtoRelationshipEnumValueOf(name);
}
