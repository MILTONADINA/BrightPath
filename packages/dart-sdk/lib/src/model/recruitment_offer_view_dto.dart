//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'recruitment_offer_view_dto.g.dart';

/// RecruitmentOfferViewDto
///
/// Properties:
/// * [id]
/// * [requisitionId]
/// * [applicationId] - Null only on legacy rows written before offers referenced an application.
/// * [versionNo]
/// * [supersedesOfferId]
/// * [compensationMin] - Exact decimal string, never a JSON number.
/// * [compensationMax] - Exact decimal string, never a JSON number.
/// * [currency] - ISO 4217 currency code.
/// * [startDate]
/// * [termsRef]
/// * [termsDigest] - SHA-256 of the canonical terms: the exact version accepted.
/// * [state]
/// * [decisionEvidenceRef]
/// * [decidedAt]
/// * [issuedAt]
@BuiltValue()
abstract class RecruitmentOfferViewDto
    implements Built<RecruitmentOfferViewDto, RecruitmentOfferViewDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'requisition_id')
  String get requisitionId;

  /// Null only on legacy rows written before offers referenced an application.
  @BuiltValueField(wireName: r'application_id')
  String? get applicationId;

  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  @BuiltValueField(wireName: r'supersedes_offer_id')
  String? get supersedesOfferId;

  /// Exact decimal string, never a JSON number.
  @BuiltValueField(wireName: r'compensation_min')
  String get compensationMin;

  /// Exact decimal string, never a JSON number.
  @BuiltValueField(wireName: r'compensation_max')
  String get compensationMax;

  /// ISO 4217 currency code.
  @BuiltValueField(wireName: r'currency')
  String get currency;

  @BuiltValueField(wireName: r'start_date')
  Date get startDate;

  @BuiltValueField(wireName: r'terms_ref')
  String get termsRef;

  /// SHA-256 of the canonical terms: the exact version accepted.
  @BuiltValueField(wireName: r'terms_digest')
  String get termsDigest;

  @BuiltValueField(wireName: r'state')
  RecruitmentOfferViewDtoStateEnum get state;
  // enum stateEnum {  issued,  accepted,  rejected,  withdrawn,  };

  @BuiltValueField(wireName: r'decision_evidence_ref')
  String? get decisionEvidenceRef;

  @BuiltValueField(wireName: r'decided_at')
  DateTime? get decidedAt;

  @BuiltValueField(wireName: r'issued_at')
  DateTime get issuedAt;

  RecruitmentOfferViewDto._();

  factory RecruitmentOfferViewDto([
    void updates(RecruitmentOfferViewDtoBuilder b),
  ]) = _$RecruitmentOfferViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecruitmentOfferViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecruitmentOfferViewDto> get serializer =>
      _$RecruitmentOfferViewDtoSerializer();
}

class _$RecruitmentOfferViewDtoSerializer
    implements PrimitiveSerializer<RecruitmentOfferViewDto> {
  @override
  final Iterable<Type> types = const [
    RecruitmentOfferViewDto,
    _$RecruitmentOfferViewDto,
  ];

  @override
  final String wireName = r'RecruitmentOfferViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecruitmentOfferViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'requisition_id';
    yield serializers.serialize(
      object.requisitionId,
      specifiedType: const FullType(String),
    );
    yield r'application_id';
    yield object.applicationId == null
        ? null
        : serializers.serialize(
            object.applicationId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(num),
    );
    yield r'supersedes_offer_id';
    yield object.supersedesOfferId == null
        ? null
        : serializers.serialize(
            object.supersedesOfferId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'compensation_min';
    yield serializers.serialize(
      object.compensationMin,
      specifiedType: const FullType(String),
    );
    yield r'compensation_max';
    yield serializers.serialize(
      object.compensationMax,
      specifiedType: const FullType(String),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'start_date';
    yield serializers.serialize(
      object.startDate,
      specifiedType: const FullType(Date),
    );
    yield r'terms_ref';
    yield serializers.serialize(
      object.termsRef,
      specifiedType: const FullType(String),
    );
    yield r'terms_digest';
    yield serializers.serialize(
      object.termsDigest,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(RecruitmentOfferViewDtoStateEnum),
    );
    yield r'decision_evidence_ref';
    yield object.decisionEvidenceRef == null
        ? null
        : serializers.serialize(
            object.decisionEvidenceRef,
            specifiedType: const FullType.nullable(String),
          );
    yield r'decided_at';
    yield object.decidedAt == null
        ? null
        : serializers.serialize(
            object.decidedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'issued_at';
    yield serializers.serialize(
      object.issuedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecruitmentOfferViewDto object, {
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
    required RecruitmentOfferViewDtoBuilder result,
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
        case r'requisition_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.requisitionId = valueDes;
          break;
        case r'application_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.applicationId = valueDes;
          break;
        case r'version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.versionNo = valueDes;
          break;
        case r'supersedes_offer_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.supersedesOfferId = valueDes;
          break;
        case r'compensation_min':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.compensationMin = valueDes;
          break;
        case r'compensation_max':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.compensationMax = valueDes;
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
        case r'start_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(Date),
                  )
                  as Date;
          result.startDate = valueDes;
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
        case r'terms_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.termsDigest = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecruitmentOfferViewDtoStateEnum,
                    ),
                  )
                  as RecruitmentOfferViewDtoStateEnum;
          result.state = valueDes;
          break;
        case r'decision_evidence_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.decisionEvidenceRef = valueDes;
          break;
        case r'decided_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.decidedAt = valueDes;
          break;
        case r'issued_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.issuedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecruitmentOfferViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecruitmentOfferViewDtoBuilder();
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

class RecruitmentOfferViewDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'issued')
  static const RecruitmentOfferViewDtoStateEnum issued =
      _$recruitmentOfferViewDtoStateEnum_issued;
  @BuiltValueEnumConst(wireName: r'accepted')
  static const RecruitmentOfferViewDtoStateEnum accepted =
      _$recruitmentOfferViewDtoStateEnum_accepted;
  @BuiltValueEnumConst(wireName: r'rejected')
  static const RecruitmentOfferViewDtoStateEnum rejected =
      _$recruitmentOfferViewDtoStateEnum_rejected;
  @BuiltValueEnumConst(wireName: r'withdrawn')
  static const RecruitmentOfferViewDtoStateEnum withdrawn =
      _$recruitmentOfferViewDtoStateEnum_withdrawn;

  static Serializer<RecruitmentOfferViewDtoStateEnum> get serializer =>
      _$recruitmentOfferViewDtoStateEnumSerializer;

  const RecruitmentOfferViewDtoStateEnum._(String name) : super(name);

  static BuiltSet<RecruitmentOfferViewDtoStateEnum> get values =>
      _$recruitmentOfferViewDtoStateEnumValues;
  static RecruitmentOfferViewDtoStateEnum valueOf(String name) =>
      _$recruitmentOfferViewDtoStateEnumValueOf(name);
}
