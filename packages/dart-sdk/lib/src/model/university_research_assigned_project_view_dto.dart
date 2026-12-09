//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_research_assigned_project_view_dto.g.dart';

/// UniversityResearchAssignedProjectViewDto
///
/// Properties:
/// * [id]
/// * [title]
/// * [status]
/// * [proposalVersion]
/// * [programmeId]
/// * [relationshipRole]
/// * [proposalDate]
/// * [submissionDate]
@BuiltValue()
abstract class UniversityResearchAssignedProjectViewDto
    implements
        Built<
          UniversityResearchAssignedProjectViewDto,
          UniversityResearchAssignedProjectViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'title')
  String get title;

  @BuiltValueField(wireName: r'status')
  String? get status;

  @BuiltValueField(wireName: r'proposal_version')
  num get proposalVersion;

  @BuiltValueField(wireName: r'programme_id')
  String get programmeId;

  @BuiltValueField(wireName: r'relationship_role')
  UniversityResearchAssignedProjectViewDtoRelationshipRoleEnum
  get relationshipRole;
  // enum relationshipRoleEnum {  supervisor,  co_supervisor,  };

  @BuiltValueField(wireName: r'proposal_date')
  Date? get proposalDate;

  @BuiltValueField(wireName: r'submission_date')
  Date? get submissionDate;

  UniversityResearchAssignedProjectViewDto._();

  factory UniversityResearchAssignedProjectViewDto([
    void updates(UniversityResearchAssignedProjectViewDtoBuilder b),
  ]) = _$UniversityResearchAssignedProjectViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityResearchAssignedProjectViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityResearchAssignedProjectViewDto> get serializer =>
      _$UniversityResearchAssignedProjectViewDtoSerializer();
}

class _$UniversityResearchAssignedProjectViewDtoSerializer
    implements PrimitiveSerializer<UniversityResearchAssignedProjectViewDto> {
  @override
  final Iterable<Type> types = const [
    UniversityResearchAssignedProjectViewDto,
    _$UniversityResearchAssignedProjectViewDto,
  ];

  @override
  final String wireName = r'UniversityResearchAssignedProjectViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityResearchAssignedProjectViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'title';
    yield serializers.serialize(
      object.title,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield object.status == null
        ? null
        : serializers.serialize(
            object.status,
            specifiedType: const FullType.nullable(String),
          );
    yield r'proposal_version';
    yield serializers.serialize(
      object.proposalVersion,
      specifiedType: const FullType(num),
    );
    yield r'programme_id';
    yield serializers.serialize(
      object.programmeId,
      specifiedType: const FullType(String),
    );
    yield r'relationship_role';
    yield serializers.serialize(
      object.relationshipRole,
      specifiedType: const FullType(
        UniversityResearchAssignedProjectViewDtoRelationshipRoleEnum,
      ),
    );
    yield r'proposal_date';
    yield object.proposalDate == null
        ? null
        : serializers.serialize(
            object.proposalDate,
            specifiedType: const FullType.nullable(Date),
          );
    yield r'submission_date';
    yield object.submissionDate == null
        ? null
        : serializers.serialize(
            object.submissionDate,
            specifiedType: const FullType.nullable(Date),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityResearchAssignedProjectViewDto object, {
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
    required UniversityResearchAssignedProjectViewDtoBuilder result,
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
        case r'title':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.title = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.status = valueDes;
          break;
        case r'proposal_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.proposalVersion = valueDes;
          break;
        case r'programme_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.programmeId = valueDes;
          break;
        case r'relationship_role':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UniversityResearchAssignedProjectViewDtoRelationshipRoleEnum,
                    ),
                  )
                  as UniversityResearchAssignedProjectViewDtoRelationshipRoleEnum;
          result.relationshipRole = valueDes;
          break;
        case r'proposal_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(Date),
                  )
                  as Date?;
          if (valueDes == null) continue;
          result.proposalDate = valueDes;
          break;
        case r'submission_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(Date),
                  )
                  as Date?;
          if (valueDes == null) continue;
          result.submissionDate = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityResearchAssignedProjectViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityResearchAssignedProjectViewDtoBuilder();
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

class UniversityResearchAssignedProjectViewDtoRelationshipRoleEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'supervisor')
  static const UniversityResearchAssignedProjectViewDtoRelationshipRoleEnum
  supervisor =
      _$universityResearchAssignedProjectViewDtoRelationshipRoleEnum_supervisor;
  @BuiltValueEnumConst(wireName: r'co_supervisor')
  static const UniversityResearchAssignedProjectViewDtoRelationshipRoleEnum
  coSupervisor =
      _$universityResearchAssignedProjectViewDtoRelationshipRoleEnum_coSupervisor;

  static Serializer<
    UniversityResearchAssignedProjectViewDtoRelationshipRoleEnum
  >
  get serializer =>
      _$universityResearchAssignedProjectViewDtoRelationshipRoleEnumSerializer;

  const UniversityResearchAssignedProjectViewDtoRelationshipRoleEnum._(
    String name,
  ) : super(name);

  static BuiltSet<UniversityResearchAssignedProjectViewDtoRelationshipRoleEnum>
  get values =>
      _$universityResearchAssignedProjectViewDtoRelationshipRoleEnumValues;
  static UniversityResearchAssignedProjectViewDtoRelationshipRoleEnum valueOf(
    String name,
  ) => _$universityResearchAssignedProjectViewDtoRelationshipRoleEnumValueOf(
    name,
  );
}
