//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/employment_case_workspace_investigation_dto.dart';
import 'package:brightpath_api/src/model/employment_case_workspace_decision_dto.dart';
import 'package:brightpath_api/src/model/employment_case_workspace_finding_dto.dart';
import 'package:brightpath_api/src/model/employment_case_workspace_notices_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_case_workspace_dto.g.dart';

/// EmploymentCaseWorkspaceDto
///
/// Properties:
/// * [id]
/// * [state]
/// * [category]
/// * [receivedOn]
/// * [myRole]
/// * [notices]
/// * [allegationRef]
/// * [complainantStaffId]
/// * [investigation]
/// * [findings]
/// * [decisions]
@BuiltValue()
abstract class EmploymentCaseWorkspaceDto
    implements
        Built<EmploymentCaseWorkspaceDto, EmploymentCaseWorkspaceDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'state')
  EmploymentCaseWorkspaceDtoStateEnum get state;
  // enum stateEnum {  received,  routed,  investigation_opened,  decision_recorded,  appeal_opened,  };

  @BuiltValueField(wireName: r'category')
  String get category;

  @BuiltValueField(wireName: r'received_on')
  Date get receivedOn;

  @BuiltValueField(wireName: r'my_role')
  EmploymentCaseWorkspaceDtoMyRoleEnum get myRole;
  // enum myRoleEnum {  investigator,  finding_officer,  decision_maker,  appeal_reviewer,  };

  @BuiltValueField(wireName: r'notices')
  EmploymentCaseWorkspaceNoticesDto get notices;

  @BuiltValueField(wireName: r'allegation_ref')
  String? get allegationRef;

  @BuiltValueField(wireName: r'complainant_staff_id')
  String? get complainantStaffId;

  @BuiltValueField(wireName: r'investigation')
  EmploymentCaseWorkspaceInvestigationDto? get investigation;

  @BuiltValueField(wireName: r'findings')
  BuiltList<EmploymentCaseWorkspaceFindingDto>? get findings;

  @BuiltValueField(wireName: r'decisions')
  BuiltList<EmploymentCaseWorkspaceDecisionDto>? get decisions;

  EmploymentCaseWorkspaceDto._();

  factory EmploymentCaseWorkspaceDto([
    void updates(EmploymentCaseWorkspaceDtoBuilder b),
  ]) = _$EmploymentCaseWorkspaceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentCaseWorkspaceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentCaseWorkspaceDto> get serializer =>
      _$EmploymentCaseWorkspaceDtoSerializer();
}

class _$EmploymentCaseWorkspaceDtoSerializer
    implements PrimitiveSerializer<EmploymentCaseWorkspaceDto> {
  @override
  final Iterable<Type> types = const [
    EmploymentCaseWorkspaceDto,
    _$EmploymentCaseWorkspaceDto,
  ];

  @override
  final String wireName = r'EmploymentCaseWorkspaceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentCaseWorkspaceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(EmploymentCaseWorkspaceDtoStateEnum),
    );
    yield r'category';
    yield serializers.serialize(
      object.category,
      specifiedType: const FullType(String),
    );
    yield r'received_on';
    yield serializers.serialize(
      object.receivedOn,
      specifiedType: const FullType(Date),
    );
    yield r'my_role';
    yield serializers.serialize(
      object.myRole,
      specifiedType: const FullType(EmploymentCaseWorkspaceDtoMyRoleEnum),
    );
    yield r'notices';
    yield serializers.serialize(
      object.notices,
      specifiedType: const FullType(EmploymentCaseWorkspaceNoticesDto),
    );
    yield r'allegation_ref';
    yield object.allegationRef == null
        ? null
        : serializers.serialize(
            object.allegationRef,
            specifiedType: const FullType.nullable(String),
          );
    yield r'complainant_staff_id';
    yield object.complainantStaffId == null
        ? null
        : serializers.serialize(
            object.complainantStaffId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'investigation';
    yield object.investigation == null
        ? null
        : serializers.serialize(
            object.investigation,
            specifiedType: const FullType.nullable(
              EmploymentCaseWorkspaceInvestigationDto,
            ),
          );
    yield r'findings';
    yield object.findings == null
        ? null
        : serializers.serialize(
            object.findings,
            specifiedType: const FullType.nullable(BuiltList, [
              FullType(EmploymentCaseWorkspaceFindingDto),
            ]),
          );
    yield r'decisions';
    yield object.decisions == null
        ? null
        : serializers.serialize(
            object.decisions,
            specifiedType: const FullType.nullable(BuiltList, [
              FullType(EmploymentCaseWorkspaceDecisionDto),
            ]),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    EmploymentCaseWorkspaceDto object, {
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
    required EmploymentCaseWorkspaceDtoBuilder result,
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
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      EmploymentCaseWorkspaceDtoStateEnum,
                    ),
                  )
                  as EmploymentCaseWorkspaceDtoStateEnum;
          result.state = valueDes;
          break;
        case r'category':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.category = valueDes;
          break;
        case r'received_on':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(Date),
                  )
                  as Date;
          result.receivedOn = valueDes;
          break;
        case r'my_role':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      EmploymentCaseWorkspaceDtoMyRoleEnum,
                    ),
                  )
                  as EmploymentCaseWorkspaceDtoMyRoleEnum;
          result.myRole = valueDes;
          break;
        case r'notices':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      EmploymentCaseWorkspaceNoticesDto,
                    ),
                  )
                  as EmploymentCaseWorkspaceNoticesDto;
          result.notices.replace(valueDes);
          break;
        case r'allegation_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.allegationRef = valueDes;
          break;
        case r'complainant_staff_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.complainantStaffId = valueDes;
          break;
        case r'investigation':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      EmploymentCaseWorkspaceInvestigationDto,
                    ),
                  )
                  as EmploymentCaseWorkspaceInvestigationDto?;
          if (valueDes == null) continue;
          result.investigation.replace(valueDes);
          break;
        case r'findings':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(BuiltList, [
                      FullType(EmploymentCaseWorkspaceFindingDto),
                    ]),
                  )
                  as BuiltList<EmploymentCaseWorkspaceFindingDto>?;
          if (valueDes == null) continue;
          result.findings.replace(valueDes);
          break;
        case r'decisions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(BuiltList, [
                      FullType(EmploymentCaseWorkspaceDecisionDto),
                    ]),
                  )
                  as BuiltList<EmploymentCaseWorkspaceDecisionDto>?;
          if (valueDes == null) continue;
          result.decisions.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EmploymentCaseWorkspaceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentCaseWorkspaceDtoBuilder();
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

class EmploymentCaseWorkspaceDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'received')
  static const EmploymentCaseWorkspaceDtoStateEnum received =
      _$employmentCaseWorkspaceDtoStateEnum_received;
  @BuiltValueEnumConst(wireName: r'routed')
  static const EmploymentCaseWorkspaceDtoStateEnum routed =
      _$employmentCaseWorkspaceDtoStateEnum_routed;
  @BuiltValueEnumConst(wireName: r'investigation_opened')
  static const EmploymentCaseWorkspaceDtoStateEnum investigationOpened =
      _$employmentCaseWorkspaceDtoStateEnum_investigationOpened;
  @BuiltValueEnumConst(wireName: r'decision_recorded')
  static const EmploymentCaseWorkspaceDtoStateEnum decisionRecorded =
      _$employmentCaseWorkspaceDtoStateEnum_decisionRecorded;
  @BuiltValueEnumConst(wireName: r'appeal_opened')
  static const EmploymentCaseWorkspaceDtoStateEnum appealOpened =
      _$employmentCaseWorkspaceDtoStateEnum_appealOpened;

  static Serializer<EmploymentCaseWorkspaceDtoStateEnum> get serializer =>
      _$employmentCaseWorkspaceDtoStateEnumSerializer;

  const EmploymentCaseWorkspaceDtoStateEnum._(String name) : super(name);

  static BuiltSet<EmploymentCaseWorkspaceDtoStateEnum> get values =>
      _$employmentCaseWorkspaceDtoStateEnumValues;
  static EmploymentCaseWorkspaceDtoStateEnum valueOf(String name) =>
      _$employmentCaseWorkspaceDtoStateEnumValueOf(name);
}

class EmploymentCaseWorkspaceDtoMyRoleEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'investigator')
  static const EmploymentCaseWorkspaceDtoMyRoleEnum investigator =
      _$employmentCaseWorkspaceDtoMyRoleEnum_investigator;
  @BuiltValueEnumConst(wireName: r'finding_officer')
  static const EmploymentCaseWorkspaceDtoMyRoleEnum findingOfficer =
      _$employmentCaseWorkspaceDtoMyRoleEnum_findingOfficer;
  @BuiltValueEnumConst(wireName: r'decision_maker')
  static const EmploymentCaseWorkspaceDtoMyRoleEnum decisionMaker =
      _$employmentCaseWorkspaceDtoMyRoleEnum_decisionMaker;
  @BuiltValueEnumConst(wireName: r'appeal_reviewer')
  static const EmploymentCaseWorkspaceDtoMyRoleEnum appealReviewer =
      _$employmentCaseWorkspaceDtoMyRoleEnum_appealReviewer;

  static Serializer<EmploymentCaseWorkspaceDtoMyRoleEnum> get serializer =>
      _$employmentCaseWorkspaceDtoMyRoleEnumSerializer;

  const EmploymentCaseWorkspaceDtoMyRoleEnum._(String name) : super(name);

  static BuiltSet<EmploymentCaseWorkspaceDtoMyRoleEnum> get values =>
      _$employmentCaseWorkspaceDtoMyRoleEnumValues;
  static EmploymentCaseWorkspaceDtoMyRoleEnum valueOf(String name) =>
      _$employmentCaseWorkspaceDtoMyRoleEnumValueOf(name);
}
