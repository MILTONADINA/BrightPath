//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_recruitment_policy_draft_dto.g.dart';

/// CreateRecruitmentPolicyDraftDto
///
/// Properties:
/// * [intentId] - Client intent id; a replay returns the same draft.
/// * [organizationId] - The leaf school.
/// * [policyReference] - Reference to the approved job, employment and outreach policy.
/// * [requiredApplicationFields] - The minimum application fields this school requires; empty until the school decides (publication refuses an empty list).
@BuiltValue()
abstract class CreateRecruitmentPolicyDraftDto
    implements
        Built<
          CreateRecruitmentPolicyDraftDto,
          CreateRecruitmentPolicyDraftDtoBuilder
        > {
  /// Client intent id; a replay returns the same draft.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// The leaf school.
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Reference to the approved job, employment and outreach policy.
  @BuiltValueField(wireName: r'policy_reference')
  String get policyReference;

  /// The minimum application fields this school requires; empty until the school decides (publication refuses an empty list).
  @BuiltValueField(wireName: r'required_application_fields')
  BuiltList<CreateRecruitmentPolicyDraftDtoRequiredApplicationFieldsEnum>
  get requiredApplicationFields;
  // enum requiredApplicationFieldsEnum {  full_name,  contact_email,  contact_phone,  employment_history,  qualifications,  availability,  cv_file_ref,  };

  CreateRecruitmentPolicyDraftDto._();

  factory CreateRecruitmentPolicyDraftDto([
    void updates(CreateRecruitmentPolicyDraftDtoBuilder b),
  ]) = _$CreateRecruitmentPolicyDraftDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateRecruitmentPolicyDraftDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateRecruitmentPolicyDraftDto> get serializer =>
      _$CreateRecruitmentPolicyDraftDtoSerializer();
}

class _$CreateRecruitmentPolicyDraftDtoSerializer
    implements PrimitiveSerializer<CreateRecruitmentPolicyDraftDto> {
  @override
  final Iterable<Type> types = const [
    CreateRecruitmentPolicyDraftDto,
    _$CreateRecruitmentPolicyDraftDto,
  ];

  @override
  final String wireName = r'CreateRecruitmentPolicyDraftDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateRecruitmentPolicyDraftDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'policy_reference';
    yield serializers.serialize(
      object.policyReference,
      specifiedType: const FullType(String),
    );
    yield r'required_application_fields';
    yield serializers.serialize(
      object.requiredApplicationFields,
      specifiedType: const FullType(BuiltList, [
        FullType(CreateRecruitmentPolicyDraftDtoRequiredApplicationFieldsEnum),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateRecruitmentPolicyDraftDto object, {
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
    required CreateRecruitmentPolicyDraftDtoBuilder result,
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
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'policy_reference':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.policyReference = valueDes;
          break;
        case r'required_application_fields':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(
                        CreateRecruitmentPolicyDraftDtoRequiredApplicationFieldsEnum,
                      ),
                    ]),
                  )
                  as BuiltList<
                    CreateRecruitmentPolicyDraftDtoRequiredApplicationFieldsEnum
                  >;
          result.requiredApplicationFields.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateRecruitmentPolicyDraftDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateRecruitmentPolicyDraftDtoBuilder();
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

class CreateRecruitmentPolicyDraftDtoRequiredApplicationFieldsEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'full_name')
  static const CreateRecruitmentPolicyDraftDtoRequiredApplicationFieldsEnum
  fullName =
      _$createRecruitmentPolicyDraftDtoRequiredApplicationFieldsEnum_fullName;
  @BuiltValueEnumConst(wireName: r'contact_email')
  static const CreateRecruitmentPolicyDraftDtoRequiredApplicationFieldsEnum
  contactEmail =
      _$createRecruitmentPolicyDraftDtoRequiredApplicationFieldsEnum_contactEmail;
  @BuiltValueEnumConst(wireName: r'contact_phone')
  static const CreateRecruitmentPolicyDraftDtoRequiredApplicationFieldsEnum
  contactPhone =
      _$createRecruitmentPolicyDraftDtoRequiredApplicationFieldsEnum_contactPhone;
  @BuiltValueEnumConst(wireName: r'employment_history')
  static const CreateRecruitmentPolicyDraftDtoRequiredApplicationFieldsEnum
  employmentHistory =
      _$createRecruitmentPolicyDraftDtoRequiredApplicationFieldsEnum_employmentHistory;
  @BuiltValueEnumConst(wireName: r'qualifications')
  static const CreateRecruitmentPolicyDraftDtoRequiredApplicationFieldsEnum
  qualifications =
      _$createRecruitmentPolicyDraftDtoRequiredApplicationFieldsEnum_qualifications;
  @BuiltValueEnumConst(wireName: r'availability')
  static const CreateRecruitmentPolicyDraftDtoRequiredApplicationFieldsEnum
  availability =
      _$createRecruitmentPolicyDraftDtoRequiredApplicationFieldsEnum_availability;
  @BuiltValueEnumConst(wireName: r'cv_file_ref')
  static const CreateRecruitmentPolicyDraftDtoRequiredApplicationFieldsEnum
  cvFileRef =
      _$createRecruitmentPolicyDraftDtoRequiredApplicationFieldsEnum_cvFileRef;

  static Serializer<
    CreateRecruitmentPolicyDraftDtoRequiredApplicationFieldsEnum
  >
  get serializer =>
      _$createRecruitmentPolicyDraftDtoRequiredApplicationFieldsEnumSerializer;

  const CreateRecruitmentPolicyDraftDtoRequiredApplicationFieldsEnum._(
    String name,
  ) : super(name);

  static BuiltSet<CreateRecruitmentPolicyDraftDtoRequiredApplicationFieldsEnum>
  get values =>
      _$createRecruitmentPolicyDraftDtoRequiredApplicationFieldsEnumValues;
  static CreateRecruitmentPolicyDraftDtoRequiredApplicationFieldsEnum valueOf(
    String name,
  ) => _$createRecruitmentPolicyDraftDtoRequiredApplicationFieldsEnumValueOf(
    name,
  );
}
