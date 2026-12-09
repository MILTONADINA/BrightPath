//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_admission_case_item_view.g.dart';

/// TertiaryAdmissionCaseItemView
///
/// Properties:
/// * [id]
/// * [offeringId]
/// * [programmeRef]
/// * [programmeTitle]
/// * [applicantRef] - Opaque applicant reference (never a principal id)
/// * [status]
/// * [version]
/// * [evidenceStatus]
/// * [reviewerConflicted] - The caller is the applicant or a declared conflict on this case (badge only)
/// * [enrolmentId] - Committed enrolment of this case, when one exists
/// * [submittedAt]
@BuiltValue()
abstract class TertiaryAdmissionCaseItemView
    implements
        Built<
          TertiaryAdmissionCaseItemView,
          TertiaryAdmissionCaseItemViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'offering_id')
  String get offeringId;

  @BuiltValueField(wireName: r'programme_ref')
  String? get programmeRef;

  @BuiltValueField(wireName: r'programme_title')
  String? get programmeTitle;

  /// Opaque applicant reference (never a principal id)
  @BuiltValueField(wireName: r'applicant_ref')
  String get applicantRef;

  @BuiltValueField(wireName: r'status')
  TertiaryAdmissionCaseItemViewStatusEnum get status;
  // enum statusEnum {  SUBMITTED,  UNDER_REVIEW,  EVIDENCE_REQUESTED,  OFFERED,  WAITLISTED,  REFUSED,  OFFER_ACCEPTED,  OFFER_DECLINED,  EXPIRED,  };

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'evidence_status')
  String get evidenceStatus;

  /// The caller is the applicant or a declared conflict on this case (badge only)
  @BuiltValueField(wireName: r'reviewer_conflicted')
  bool get reviewerConflicted;

  /// Committed enrolment of this case, when one exists
  @BuiltValueField(wireName: r'enrolment_id')
  String? get enrolmentId;

  @BuiltValueField(wireName: r'submitted_at')
  DateTime get submittedAt;

  TertiaryAdmissionCaseItemView._();

  factory TertiaryAdmissionCaseItemView([
    void updates(TertiaryAdmissionCaseItemViewBuilder b),
  ]) = _$TertiaryAdmissionCaseItemView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryAdmissionCaseItemViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryAdmissionCaseItemView> get serializer =>
      _$TertiaryAdmissionCaseItemViewSerializer();
}

class _$TertiaryAdmissionCaseItemViewSerializer
    implements PrimitiveSerializer<TertiaryAdmissionCaseItemView> {
  @override
  final Iterable<Type> types = const [
    TertiaryAdmissionCaseItemView,
    _$TertiaryAdmissionCaseItemView,
  ];

  @override
  final String wireName = r'TertiaryAdmissionCaseItemView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryAdmissionCaseItemView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'offering_id';
    yield serializers.serialize(
      object.offeringId,
      specifiedType: const FullType(String),
    );
    yield r'programme_ref';
    yield object.programmeRef == null
        ? null
        : serializers.serialize(
            object.programmeRef,
            specifiedType: const FullType.nullable(String),
          );
    yield r'programme_title';
    yield object.programmeTitle == null
        ? null
        : serializers.serialize(
            object.programmeTitle,
            specifiedType: const FullType.nullable(String),
          );
    yield r'applicant_ref';
    yield serializers.serialize(
      object.applicantRef,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(TertiaryAdmissionCaseItemViewStatusEnum),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'evidence_status';
    yield serializers.serialize(
      object.evidenceStatus,
      specifiedType: const FullType(String),
    );
    yield r'reviewer_conflicted';
    yield serializers.serialize(
      object.reviewerConflicted,
      specifiedType: const FullType(bool),
    );
    yield r'enrolment_id';
    yield object.enrolmentId == null
        ? null
        : serializers.serialize(
            object.enrolmentId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'submitted_at';
    yield serializers.serialize(
      object.submittedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryAdmissionCaseItemView object, {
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
    required TertiaryAdmissionCaseItemViewBuilder result,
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
        case r'offering_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.offeringId = valueDes;
          break;
        case r'programme_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.programmeRef = valueDes;
          break;
        case r'programme_title':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.programmeTitle = valueDes;
          break;
        case r'applicant_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.applicantRef = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryAdmissionCaseItemViewStatusEnum,
                    ),
                  )
                  as TertiaryAdmissionCaseItemViewStatusEnum;
          result.status = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'evidence_status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.evidenceStatus = valueDes;
          break;
        case r'reviewer_conflicted':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.reviewerConflicted = valueDes;
          break;
        case r'enrolment_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.enrolmentId = valueDes;
          break;
        case r'submitted_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.submittedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryAdmissionCaseItemView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryAdmissionCaseItemViewBuilder();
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

class TertiaryAdmissionCaseItemViewStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'SUBMITTED')
  static const TertiaryAdmissionCaseItemViewStatusEnum SUBMITTED =
      _$tertiaryAdmissionCaseItemViewStatusEnum_SUBMITTED;
  @BuiltValueEnumConst(wireName: r'UNDER_REVIEW')
  static const TertiaryAdmissionCaseItemViewStatusEnum UNDER_REVIEW =
      _$tertiaryAdmissionCaseItemViewStatusEnum_UNDER_REVIEW;
  @BuiltValueEnumConst(wireName: r'EVIDENCE_REQUESTED')
  static const TertiaryAdmissionCaseItemViewStatusEnum EVIDENCE_REQUESTED =
      _$tertiaryAdmissionCaseItemViewStatusEnum_EVIDENCE_REQUESTED;
  @BuiltValueEnumConst(wireName: r'OFFERED')
  static const TertiaryAdmissionCaseItemViewStatusEnum OFFERED =
      _$tertiaryAdmissionCaseItemViewStatusEnum_OFFERED;
  @BuiltValueEnumConst(wireName: r'WAITLISTED')
  static const TertiaryAdmissionCaseItemViewStatusEnum WAITLISTED =
      _$tertiaryAdmissionCaseItemViewStatusEnum_WAITLISTED;
  @BuiltValueEnumConst(wireName: r'REFUSED')
  static const TertiaryAdmissionCaseItemViewStatusEnum REFUSED =
      _$tertiaryAdmissionCaseItemViewStatusEnum_REFUSED;
  @BuiltValueEnumConst(wireName: r'OFFER_ACCEPTED')
  static const TertiaryAdmissionCaseItemViewStatusEnum OFFER_ACCEPTED =
      _$tertiaryAdmissionCaseItemViewStatusEnum_OFFER_ACCEPTED;
  @BuiltValueEnumConst(wireName: r'OFFER_DECLINED')
  static const TertiaryAdmissionCaseItemViewStatusEnum OFFER_DECLINED =
      _$tertiaryAdmissionCaseItemViewStatusEnum_OFFER_DECLINED;
  @BuiltValueEnumConst(wireName: r'EXPIRED')
  static const TertiaryAdmissionCaseItemViewStatusEnum EXPIRED =
      _$tertiaryAdmissionCaseItemViewStatusEnum_EXPIRED;

  static Serializer<TertiaryAdmissionCaseItemViewStatusEnum> get serializer =>
      _$tertiaryAdmissionCaseItemViewStatusEnumSerializer;

  const TertiaryAdmissionCaseItemViewStatusEnum._(String name) : super(name);

  static BuiltSet<TertiaryAdmissionCaseItemViewStatusEnum> get values =>
      _$tertiaryAdmissionCaseItemViewStatusEnumValues;
  static TertiaryAdmissionCaseItemViewStatusEnum valueOf(String name) =>
      _$tertiaryAdmissionCaseItemViewStatusEnumValueOf(name);
}
