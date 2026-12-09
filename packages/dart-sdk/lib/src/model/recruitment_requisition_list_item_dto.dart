//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'recruitment_requisition_list_item_dto.g.dart';

/// RecruitmentRequisitionListItemDto
///
/// Properties:
/// * [id]
/// * [organizationId]
/// * [requisitionKey]
/// * [versionNo]
/// * [revision] - Draft revision; a review of an earlier revision is stale (FR-009).
/// * [status]
/// * [purpose]
/// * [essentialCriteria]
/// * [location]
/// * [termsRef]
/// * [compensationMin] - Exact decimal string, never a JSON number.
/// * [compensationMax] - Exact decimal string, never a JSON number.
/// * [currency] - ISO 4217 currency code of the range.
/// * [reviewerIds]
/// * [conflictDeclarations]
/// * [outreachChannels]
/// * [missing] - Parts still missing for publication; empty when the checklist is complete (FR-007).
/// * [checklistComplete] - True when no part is missing. It does not publish anything.
/// * [publishedAt]
/// * [publishedByUserId]
@BuiltValue()
abstract class RecruitmentRequisitionListItemDto
    implements
        Built<
          RecruitmentRequisitionListItemDto,
          RecruitmentRequisitionListItemDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'requisition_key')
  String get requisitionKey;

  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  /// Draft revision; a review of an earlier revision is stale (FR-009).
  @BuiltValueField(wireName: r'revision')
  num get revision;

  @BuiltValueField(wireName: r'status')
  RecruitmentRequisitionListItemDtoStatusEnum get status;
  // enum statusEnum {  draft,  published,  superseded,  closed,  };

  @BuiltValueField(wireName: r'purpose')
  String? get purpose;

  @BuiltValueField(wireName: r'essential_criteria')
  BuiltList<String> get essentialCriteria;

  @BuiltValueField(wireName: r'location')
  String? get location;

  @BuiltValueField(wireName: r'terms_ref')
  String? get termsRef;

  /// Exact decimal string, never a JSON number.
  @BuiltValueField(wireName: r'compensation_min')
  String? get compensationMin;

  /// Exact decimal string, never a JSON number.
  @BuiltValueField(wireName: r'compensation_max')
  String? get compensationMax;

  /// ISO 4217 currency code of the range.
  @BuiltValueField(wireName: r'currency')
  String? get currency;

  @BuiltValueField(wireName: r'reviewer_ids')
  BuiltList<String> get reviewerIds;

  @BuiltValueField(wireName: r'conflict_declarations')
  BuiltList<String> get conflictDeclarations;

  @BuiltValueField(wireName: r'outreach_channels')
  BuiltList<String> get outreachChannels;

  /// Parts still missing for publication; empty when the checklist is complete (FR-007).
  @BuiltValueField(wireName: r'missing')
  BuiltList<String> get missing;

  /// True when no part is missing. It does not publish anything.
  @BuiltValueField(wireName: r'checklist_complete')
  bool get checklistComplete;

  @BuiltValueField(wireName: r'published_at')
  DateTime? get publishedAt;

  @BuiltValueField(wireName: r'published_by_user_id')
  String? get publishedByUserId;

  RecruitmentRequisitionListItemDto._();

  factory RecruitmentRequisitionListItemDto([
    void updates(RecruitmentRequisitionListItemDtoBuilder b),
  ]) = _$RecruitmentRequisitionListItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecruitmentRequisitionListItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecruitmentRequisitionListItemDto> get serializer =>
      _$RecruitmentRequisitionListItemDtoSerializer();
}

class _$RecruitmentRequisitionListItemDtoSerializer
    implements PrimitiveSerializer<RecruitmentRequisitionListItemDto> {
  @override
  final Iterable<Type> types = const [
    RecruitmentRequisitionListItemDto,
    _$RecruitmentRequisitionListItemDto,
  ];

  @override
  final String wireName = r'RecruitmentRequisitionListItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecruitmentRequisitionListItemDto object, {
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
    yield r'requisition_key';
    yield serializers.serialize(
      object.requisitionKey,
      specifiedType: const FullType(String),
    );
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(num),
    );
    yield r'revision';
    yield serializers.serialize(
      object.revision,
      specifiedType: const FullType(num),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(
        RecruitmentRequisitionListItemDtoStatusEnum,
      ),
    );
    if (object.purpose != null) {
      yield r'purpose';
      yield serializers.serialize(
        object.purpose,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'essential_criteria';
    yield serializers.serialize(
      object.essentialCriteria,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    if (object.location != null) {
      yield r'location';
      yield serializers.serialize(
        object.location,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.termsRef != null) {
      yield r'terms_ref';
      yield serializers.serialize(
        object.termsRef,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.compensationMin != null) {
      yield r'compensation_min';
      yield serializers.serialize(
        object.compensationMin,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.compensationMax != null) {
      yield r'compensation_max';
      yield serializers.serialize(
        object.compensationMax,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.currency != null) {
      yield r'currency';
      yield serializers.serialize(
        object.currency,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'reviewer_ids';
    yield serializers.serialize(
      object.reviewerIds,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'conflict_declarations';
    yield serializers.serialize(
      object.conflictDeclarations,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'outreach_channels';
    yield serializers.serialize(
      object.outreachChannels,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'missing';
    yield serializers.serialize(
      object.missing,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'checklist_complete';
    yield serializers.serialize(
      object.checklistComplete,
      specifiedType: const FullType(bool),
    );
    if (object.publishedAt != null) {
      yield r'published_at';
      yield serializers.serialize(
        object.publishedAt,
        specifiedType: const FullType.nullable(DateTime),
      );
    }
    if (object.publishedByUserId != null) {
      yield r'published_by_user_id';
      yield serializers.serialize(
        object.publishedByUserId,
        specifiedType: const FullType.nullable(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    RecruitmentRequisitionListItemDto object, {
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
    required RecruitmentRequisitionListItemDtoBuilder result,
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
        case r'requisition_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.requisitionKey = valueDes;
          break;
        case r'version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.versionNo = valueDes;
          break;
        case r'revision':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.revision = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecruitmentRequisitionListItemDtoStatusEnum,
                    ),
                  )
                  as RecruitmentRequisitionListItemDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.purpose = valueDes;
          break;
        case r'essential_criteria':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.essentialCriteria.replace(valueDes);
          break;
        case r'location':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.location = valueDes;
          break;
        case r'terms_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.termsRef = valueDes;
          break;
        case r'compensation_min':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.compensationMin = valueDes;
          break;
        case r'compensation_max':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.compensationMax = valueDes;
          break;
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.currency = valueDes;
          break;
        case r'reviewer_ids':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.reviewerIds.replace(valueDes);
          break;
        case r'conflict_declarations':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.conflictDeclarations.replace(valueDes);
          break;
        case r'outreach_channels':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.outreachChannels.replace(valueDes);
          break;
        case r'missing':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.missing.replace(valueDes);
          break;
        case r'checklist_complete':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.checklistComplete = valueDes;
          break;
        case r'published_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.publishedAt = valueDes;
          break;
        case r'published_by_user_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.publishedByUserId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecruitmentRequisitionListItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecruitmentRequisitionListItemDtoBuilder();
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

class RecruitmentRequisitionListItemDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'draft')
  static const RecruitmentRequisitionListItemDtoStatusEnum draft =
      _$recruitmentRequisitionListItemDtoStatusEnum_draft;
  @BuiltValueEnumConst(wireName: r'published')
  static const RecruitmentRequisitionListItemDtoStatusEnum published =
      _$recruitmentRequisitionListItemDtoStatusEnum_published;
  @BuiltValueEnumConst(wireName: r'superseded')
  static const RecruitmentRequisitionListItemDtoStatusEnum superseded =
      _$recruitmentRequisitionListItemDtoStatusEnum_superseded;
  @BuiltValueEnumConst(wireName: r'closed')
  static const RecruitmentRequisitionListItemDtoStatusEnum closed =
      _$recruitmentRequisitionListItemDtoStatusEnum_closed;

  static Serializer<RecruitmentRequisitionListItemDtoStatusEnum>
  get serializer => _$recruitmentRequisitionListItemDtoStatusEnumSerializer;

  const RecruitmentRequisitionListItemDtoStatusEnum._(String name)
    : super(name);

  static BuiltSet<RecruitmentRequisitionListItemDtoStatusEnum> get values =>
      _$recruitmentRequisitionListItemDtoStatusEnumValues;
  static RecruitmentRequisitionListItemDtoStatusEnum valueOf(String name) =>
      _$recruitmentRequisitionListItemDtoStatusEnumValueOf(name);
}
