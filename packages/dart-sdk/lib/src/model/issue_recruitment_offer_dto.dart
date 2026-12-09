//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'issue_recruitment_offer_dto.g.dart';

/// IssueRecruitmentOfferDto
///
/// Properties:
/// * [intentId] - Client intent id; a replay returns the same offer.
/// * [requisitionId] - The published requisition this offer is made under.
/// * [applicationId] - The application this offer is made for. A new offer after a withdrawal becomes the next version and supersedes the withdrawn one.
/// * [compensationMin] - Exact decimal string, never a JSON number.
/// * [compensationMax] - Exact decimal string, never a JSON number.
/// * [currency] - ISO 4217 currency code.
/// * [startDate]
/// * [termsRef] - Reference to the employment terms document.
@BuiltValue()
abstract class IssueRecruitmentOfferDto
    implements
        Built<IssueRecruitmentOfferDto, IssueRecruitmentOfferDtoBuilder> {
  /// Client intent id; a replay returns the same offer.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// The published requisition this offer is made under.
  @BuiltValueField(wireName: r'requisition_id')
  String get requisitionId;

  /// The application this offer is made for. A new offer after a withdrawal becomes the next version and supersedes the withdrawn one.
  @BuiltValueField(wireName: r'application_id')
  String get applicationId;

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

  /// Reference to the employment terms document.
  @BuiltValueField(wireName: r'terms_ref')
  String get termsRef;

  IssueRecruitmentOfferDto._();

  factory IssueRecruitmentOfferDto([
    void updates(IssueRecruitmentOfferDtoBuilder b),
  ]) = _$IssueRecruitmentOfferDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IssueRecruitmentOfferDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IssueRecruitmentOfferDto> get serializer =>
      _$IssueRecruitmentOfferDtoSerializer();
}

class _$IssueRecruitmentOfferDtoSerializer
    implements PrimitiveSerializer<IssueRecruitmentOfferDto> {
  @override
  final Iterable<Type> types = const [
    IssueRecruitmentOfferDto,
    _$IssueRecruitmentOfferDto,
  ];

  @override
  final String wireName = r'IssueRecruitmentOfferDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IssueRecruitmentOfferDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'requisition_id';
    yield serializers.serialize(
      object.requisitionId,
      specifiedType: const FullType(String),
    );
    yield r'application_id';
    yield serializers.serialize(
      object.applicationId,
      specifiedType: const FullType(String),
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
  }

  @override
  Object serialize(
    Serializers serializers,
    IssueRecruitmentOfferDto object, {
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
    required IssueRecruitmentOfferDtoBuilder result,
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
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.applicationId = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  IssueRecruitmentOfferDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IssueRecruitmentOfferDtoBuilder();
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
