//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'recruitment_policy_view_dto.g.dart';

/// RecruitmentPolicyViewDto
///
/// Properties:
/// * [id]
/// * [organizationId]
/// * [versionNo]
/// * [policyReference]
/// * [status]
/// * [requiredApplicationFields]
/// * [approvedAt]
/// * [approvedByUserId]
@BuiltValue()
abstract class RecruitmentPolicyViewDto
    implements
        Built<RecruitmentPolicyViewDto, RecruitmentPolicyViewDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  @BuiltValueField(wireName: r'policy_reference')
  String get policyReference;

  @BuiltValueField(wireName: r'status')
  RecruitmentPolicyViewDtoStatusEnum get status;
  // enum statusEnum {  draft,  published,  };

  @BuiltValueField(wireName: r'required_application_fields')
  BuiltList<String> get requiredApplicationFields;

  @BuiltValueField(wireName: r'approved_at')
  DateTime? get approvedAt;

  @BuiltValueField(wireName: r'approved_by_user_id')
  String? get approvedByUserId;

  RecruitmentPolicyViewDto._();

  factory RecruitmentPolicyViewDto([
    void updates(RecruitmentPolicyViewDtoBuilder b),
  ]) = _$RecruitmentPolicyViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecruitmentPolicyViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecruitmentPolicyViewDto> get serializer =>
      _$RecruitmentPolicyViewDtoSerializer();
}

class _$RecruitmentPolicyViewDtoSerializer
    implements PrimitiveSerializer<RecruitmentPolicyViewDto> {
  @override
  final Iterable<Type> types = const [
    RecruitmentPolicyViewDto,
    _$RecruitmentPolicyViewDto,
  ];

  @override
  final String wireName = r'RecruitmentPolicyViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecruitmentPolicyViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(num),
    );
    yield r'policy_reference';
    yield serializers.serialize(
      object.policyReference,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(RecruitmentPolicyViewDtoStatusEnum),
    );
    yield r'required_application_fields';
    yield serializers.serialize(
      object.requiredApplicationFields,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'approved_at';
    yield object.approvedAt == null
        ? null
        : serializers.serialize(
            object.approvedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'approved_by_user_id';
    yield object.approvedByUserId == null
        ? null
        : serializers.serialize(
            object.approvedByUserId,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecruitmentPolicyViewDto object, {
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
    required RecruitmentPolicyViewDtoBuilder result,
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
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.versionNo = valueDes;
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
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecruitmentPolicyViewDtoStatusEnum,
                    ),
                  )
                  as RecruitmentPolicyViewDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'required_application_fields':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.requiredApplicationFields.replace(valueDes);
          break;
        case r'approved_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.approvedAt = valueDes;
          break;
        case r'approved_by_user_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.approvedByUserId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecruitmentPolicyViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecruitmentPolicyViewDtoBuilder();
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

class RecruitmentPolicyViewDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'draft')
  static const RecruitmentPolicyViewDtoStatusEnum draft =
      _$recruitmentPolicyViewDtoStatusEnum_draft;
  @BuiltValueEnumConst(wireName: r'published')
  static const RecruitmentPolicyViewDtoStatusEnum published =
      _$recruitmentPolicyViewDtoStatusEnum_published;

  static Serializer<RecruitmentPolicyViewDtoStatusEnum> get serializer =>
      _$recruitmentPolicyViewDtoStatusEnumSerializer;

  const RecruitmentPolicyViewDtoStatusEnum._(String name) : super(name);

  static BuiltSet<RecruitmentPolicyViewDtoStatusEnum> get values =>
      _$recruitmentPolicyViewDtoStatusEnumValues;
  static RecruitmentPolicyViewDtoStatusEnum valueOf(String name) =>
      _$recruitmentPolicyViewDtoStatusEnumValueOf(name);
}
