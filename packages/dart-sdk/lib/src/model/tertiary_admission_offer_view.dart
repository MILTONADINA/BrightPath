//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/tertiary_offer_response_history_item_view.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/tertiary_offer_version_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_admission_offer_view.g.dart';

/// TertiaryAdmissionOfferView
///
/// Properties:
/// * [caseId]
/// * [caseStatus]
/// * [current] - Latest offer
/// * [expired] - Server clock says the latest offer is past its expiry
/// * [schoolTimezone] - IANA timezone of the school, for the local-time countdown
/// * [serverNow]
/// * [versions] - Every offer version of the case, oldest first (bounded)
/// * [responses]
@BuiltValue()
abstract class TertiaryAdmissionOfferView
    implements
        Built<TertiaryAdmissionOfferView, TertiaryAdmissionOfferViewBuilder> {
  @BuiltValueField(wireName: r'case_id')
  String get caseId;

  @BuiltValueField(wireName: r'case_status')
  TertiaryAdmissionOfferViewCaseStatusEnum get caseStatus;
  // enum caseStatusEnum {  SUBMITTED,  UNDER_REVIEW,  EVIDENCE_REQUESTED,  OFFERED,  WAITLISTED,  REFUSED,  OFFER_ACCEPTED,  OFFER_DECLINED,  EXPIRED,  };

  /// Latest offer
  @BuiltValueField(wireName: r'current')
  TertiaryOfferVersionView get current;

  /// Server clock says the latest offer is past its expiry
  @BuiltValueField(wireName: r'expired')
  bool get expired;

  /// IANA timezone of the school, for the local-time countdown
  @BuiltValueField(wireName: r'school_timezone')
  String get schoolTimezone;

  @BuiltValueField(wireName: r'server_now')
  DateTime get serverNow;

  /// Every offer version of the case, oldest first (bounded)
  @BuiltValueField(wireName: r'versions')
  BuiltList<TertiaryOfferVersionView> get versions;

  @BuiltValueField(wireName: r'responses')
  BuiltList<TertiaryOfferResponseHistoryItemView> get responses;

  TertiaryAdmissionOfferView._();

  factory TertiaryAdmissionOfferView([
    void updates(TertiaryAdmissionOfferViewBuilder b),
  ]) = _$TertiaryAdmissionOfferView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryAdmissionOfferViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryAdmissionOfferView> get serializer =>
      _$TertiaryAdmissionOfferViewSerializer();
}

class _$TertiaryAdmissionOfferViewSerializer
    implements PrimitiveSerializer<TertiaryAdmissionOfferView> {
  @override
  final Iterable<Type> types = const [
    TertiaryAdmissionOfferView,
    _$TertiaryAdmissionOfferView,
  ];

  @override
  final String wireName = r'TertiaryAdmissionOfferView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryAdmissionOfferView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'case_id';
    yield serializers.serialize(
      object.caseId,
      specifiedType: const FullType(String),
    );
    yield r'case_status';
    yield serializers.serialize(
      object.caseStatus,
      specifiedType: const FullType(TertiaryAdmissionOfferViewCaseStatusEnum),
    );
    yield r'current';
    yield serializers.serialize(
      object.current,
      specifiedType: const FullType(TertiaryOfferVersionView),
    );
    yield r'expired';
    yield serializers.serialize(
      object.expired,
      specifiedType: const FullType(bool),
    );
    yield r'school_timezone';
    yield serializers.serialize(
      object.schoolTimezone,
      specifiedType: const FullType(String),
    );
    yield r'server_now';
    yield serializers.serialize(
      object.serverNow,
      specifiedType: const FullType(DateTime),
    );
    yield r'versions';
    yield serializers.serialize(
      object.versions,
      specifiedType: const FullType(BuiltList, [
        FullType(TertiaryOfferVersionView),
      ]),
    );
    yield r'responses';
    yield serializers.serialize(
      object.responses,
      specifiedType: const FullType(BuiltList, [
        FullType(TertiaryOfferResponseHistoryItemView),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryAdmissionOfferView object, {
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
    required TertiaryAdmissionOfferViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'case_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.caseId = valueDes;
          break;
        case r'case_status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryAdmissionOfferViewCaseStatusEnum,
                    ),
                  )
                  as TertiaryAdmissionOfferViewCaseStatusEnum;
          result.caseStatus = valueDes;
          break;
        case r'current':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(TertiaryOfferVersionView),
                  )
                  as TertiaryOfferVersionView;
          result.current.replace(valueDes);
          break;
        case r'expired':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.expired = valueDes;
          break;
        case r'school_timezone':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.schoolTimezone = valueDes;
          break;
        case r'server_now':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.serverNow = valueDes;
          break;
        case r'versions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(TertiaryOfferVersionView),
                    ]),
                  )
                  as BuiltList<TertiaryOfferVersionView>;
          result.versions.replace(valueDes);
          break;
        case r'responses':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(TertiaryOfferResponseHistoryItemView),
                    ]),
                  )
                  as BuiltList<TertiaryOfferResponseHistoryItemView>;
          result.responses.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryAdmissionOfferView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryAdmissionOfferViewBuilder();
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

class TertiaryAdmissionOfferViewCaseStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'SUBMITTED')
  static const TertiaryAdmissionOfferViewCaseStatusEnum SUBMITTED =
      _$tertiaryAdmissionOfferViewCaseStatusEnum_SUBMITTED;
  @BuiltValueEnumConst(wireName: r'UNDER_REVIEW')
  static const TertiaryAdmissionOfferViewCaseStatusEnum UNDER_REVIEW =
      _$tertiaryAdmissionOfferViewCaseStatusEnum_UNDER_REVIEW;
  @BuiltValueEnumConst(wireName: r'EVIDENCE_REQUESTED')
  static const TertiaryAdmissionOfferViewCaseStatusEnum EVIDENCE_REQUESTED =
      _$tertiaryAdmissionOfferViewCaseStatusEnum_EVIDENCE_REQUESTED;
  @BuiltValueEnumConst(wireName: r'OFFERED')
  static const TertiaryAdmissionOfferViewCaseStatusEnum OFFERED =
      _$tertiaryAdmissionOfferViewCaseStatusEnum_OFFERED;
  @BuiltValueEnumConst(wireName: r'WAITLISTED')
  static const TertiaryAdmissionOfferViewCaseStatusEnum WAITLISTED =
      _$tertiaryAdmissionOfferViewCaseStatusEnum_WAITLISTED;
  @BuiltValueEnumConst(wireName: r'REFUSED')
  static const TertiaryAdmissionOfferViewCaseStatusEnum REFUSED =
      _$tertiaryAdmissionOfferViewCaseStatusEnum_REFUSED;
  @BuiltValueEnumConst(wireName: r'OFFER_ACCEPTED')
  static const TertiaryAdmissionOfferViewCaseStatusEnum OFFER_ACCEPTED =
      _$tertiaryAdmissionOfferViewCaseStatusEnum_OFFER_ACCEPTED;
  @BuiltValueEnumConst(wireName: r'OFFER_DECLINED')
  static const TertiaryAdmissionOfferViewCaseStatusEnum OFFER_DECLINED =
      _$tertiaryAdmissionOfferViewCaseStatusEnum_OFFER_DECLINED;
  @BuiltValueEnumConst(wireName: r'EXPIRED')
  static const TertiaryAdmissionOfferViewCaseStatusEnum EXPIRED =
      _$tertiaryAdmissionOfferViewCaseStatusEnum_EXPIRED;

  static Serializer<TertiaryAdmissionOfferViewCaseStatusEnum> get serializer =>
      _$tertiaryAdmissionOfferViewCaseStatusEnumSerializer;

  const TertiaryAdmissionOfferViewCaseStatusEnum._(String name) : super(name);

  static BuiltSet<TertiaryAdmissionOfferViewCaseStatusEnum> get values =>
      _$tertiaryAdmissionOfferViewCaseStatusEnumValues;
  static TertiaryAdmissionOfferViewCaseStatusEnum valueOf(String name) =>
      _$tertiaryAdmissionOfferViewCaseStatusEnumValueOf(name);
}
