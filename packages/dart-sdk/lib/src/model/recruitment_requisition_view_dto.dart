//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'recruitment_requisition_view_dto.g.dart';

/// RecruitmentRequisitionViewDto
///
/// Properties:
/// * [id]
/// * [requisitionKey]
/// * [versionNo]
/// * [revision] - Draft revision (FR-009).
/// * [status]
/// * [purpose] - Omitted when not set.
/// * [essentialCriteria] - Omitted when not set.
/// * [location] - Omitted when not set.
/// * [termsRef] - Omitted when not set.
/// * [currency] - ISO 4217 currency code of the range; omitted when not set.
/// * [reviewerIds] - Omitted when not set.
/// * [conflictDeclarations] - Omitted when not set.
/// * [outreachChannels] - Omitted when not set.
/// * [compensationMin] - Exact decimal string, never a JSON number.
/// * [compensationMax] - Exact decimal string, never a JSON number.
/// * [publishedAt]
/// * [publishedByUserId]
@BuiltValue()
abstract class RecruitmentRequisitionViewDto
    implements
        Built<
          RecruitmentRequisitionViewDto,
          RecruitmentRequisitionViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'requisition_key')
  String get requisitionKey;

  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  /// Draft revision (FR-009).
  @BuiltValueField(wireName: r'revision')
  num get revision;

  @BuiltValueField(wireName: r'status')
  RecruitmentRequisitionViewDtoStatusEnum get status;
  // enum statusEnum {  draft,  published,  superseded,  closed,  };

  /// Omitted when not set.
  @BuiltValueField(wireName: r'purpose')
  String? get purpose;

  /// Omitted when not set.
  @BuiltValueField(wireName: r'essential_criteria')
  BuiltList<String>? get essentialCriteria;

  /// Omitted when not set.
  @BuiltValueField(wireName: r'location')
  String? get location;

  /// Omitted when not set.
  @BuiltValueField(wireName: r'terms_ref')
  String? get termsRef;

  /// ISO 4217 currency code of the range; omitted when not set.
  @BuiltValueField(wireName: r'currency')
  String? get currency;

  /// Omitted when not set.
  @BuiltValueField(wireName: r'reviewer_ids')
  BuiltList<String>? get reviewerIds;

  /// Omitted when not set.
  @BuiltValueField(wireName: r'conflict_declarations')
  BuiltList<String>? get conflictDeclarations;

  /// Omitted when not set.
  @BuiltValueField(wireName: r'outreach_channels')
  BuiltList<String>? get outreachChannels;

  /// Exact decimal string, never a JSON number.
  @BuiltValueField(wireName: r'compensation_min')
  String? get compensationMin;

  /// Exact decimal string, never a JSON number.
  @BuiltValueField(wireName: r'compensation_max')
  String? get compensationMax;

  @BuiltValueField(wireName: r'published_at')
  DateTime? get publishedAt;

  @BuiltValueField(wireName: r'published_by_user_id')
  String? get publishedByUserId;

  RecruitmentRequisitionViewDto._();

  factory RecruitmentRequisitionViewDto([
    void updates(RecruitmentRequisitionViewDtoBuilder b),
  ]) = _$RecruitmentRequisitionViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecruitmentRequisitionViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecruitmentRequisitionViewDto> get serializer =>
      _$RecruitmentRequisitionViewDtoSerializer();
}

class _$RecruitmentRequisitionViewDtoSerializer
    implements PrimitiveSerializer<RecruitmentRequisitionViewDto> {
  @override
  final Iterable<Type> types = const [
    RecruitmentRequisitionViewDto,
    _$RecruitmentRequisitionViewDto,
  ];

  @override
  final String wireName = r'RecruitmentRequisitionViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecruitmentRequisitionViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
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
      specifiedType: const FullType(RecruitmentRequisitionViewDtoStatusEnum),
    );
    if (object.purpose != null) {
      yield r'purpose';
      yield serializers.serialize(
        object.purpose,
        specifiedType: const FullType(String),
      );
    }
    if (object.essentialCriteria != null) {
      yield r'essential_criteria';
      yield serializers.serialize(
        object.essentialCriteria,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    if (object.location != null) {
      yield r'location';
      yield serializers.serialize(
        object.location,
        specifiedType: const FullType(String),
      );
    }
    if (object.termsRef != null) {
      yield r'terms_ref';
      yield serializers.serialize(
        object.termsRef,
        specifiedType: const FullType(String),
      );
    }
    if (object.currency != null) {
      yield r'currency';
      yield serializers.serialize(
        object.currency,
        specifiedType: const FullType(String),
      );
    }
    if (object.reviewerIds != null) {
      yield r'reviewer_ids';
      yield serializers.serialize(
        object.reviewerIds,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    if (object.conflictDeclarations != null) {
      yield r'conflict_declarations';
      yield serializers.serialize(
        object.conflictDeclarations,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    if (object.outreachChannels != null) {
      yield r'outreach_channels';
      yield serializers.serialize(
        object.outreachChannels,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    yield r'compensation_min';
    yield object.compensationMin == null
        ? null
        : serializers.serialize(
            object.compensationMin,
            specifiedType: const FullType.nullable(String),
          );
    yield r'compensation_max';
    yield object.compensationMax == null
        ? null
        : serializers.serialize(
            object.compensationMax,
            specifiedType: const FullType.nullable(String),
          );
    yield r'published_at';
    yield object.publishedAt == null
        ? null
        : serializers.serialize(
            object.publishedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'published_by_user_id';
    yield object.publishedByUserId == null
        ? null
        : serializers.serialize(
            object.publishedByUserId,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecruitmentRequisitionViewDto object, {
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
    required RecruitmentRequisitionViewDtoBuilder result,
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
                      RecruitmentRequisitionViewDtoStatusEnum,
                    ),
                  )
                  as RecruitmentRequisitionViewDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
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
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.location = valueDes;
          break;
        case r'terms_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.termsRef = valueDes;
          break;
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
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
  RecruitmentRequisitionViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecruitmentRequisitionViewDtoBuilder();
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

class RecruitmentRequisitionViewDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'draft')
  static const RecruitmentRequisitionViewDtoStatusEnum draft =
      _$recruitmentRequisitionViewDtoStatusEnum_draft;
  @BuiltValueEnumConst(wireName: r'published')
  static const RecruitmentRequisitionViewDtoStatusEnum published =
      _$recruitmentRequisitionViewDtoStatusEnum_published;
  @BuiltValueEnumConst(wireName: r'superseded')
  static const RecruitmentRequisitionViewDtoStatusEnum superseded =
      _$recruitmentRequisitionViewDtoStatusEnum_superseded;
  @BuiltValueEnumConst(wireName: r'closed')
  static const RecruitmentRequisitionViewDtoStatusEnum closed =
      _$recruitmentRequisitionViewDtoStatusEnum_closed;

  static Serializer<RecruitmentRequisitionViewDtoStatusEnum> get serializer =>
      _$recruitmentRequisitionViewDtoStatusEnumSerializer;

  const RecruitmentRequisitionViewDtoStatusEnum._(String name) : super(name);

  static BuiltSet<RecruitmentRequisitionViewDtoStatusEnum> get values =>
      _$recruitmentRequisitionViewDtoStatusEnumValues;
  static RecruitmentRequisitionViewDtoStatusEnum valueOf(String name) =>
      _$recruitmentRequisitionViewDtoStatusEnumValueOf(name);
}
