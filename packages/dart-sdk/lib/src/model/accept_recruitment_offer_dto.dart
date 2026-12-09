//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'accept_recruitment_offer_dto.g.dart';

/// AcceptRecruitmentOfferDto
///
/// Properties:
/// * [intentId] - Client intent id; a replay returns the same outcome.
/// * [termsDigest] - The terms_digest of the exact offer version being accepted.
/// * [acceptanceEvidenceRef] - Reference to the recorded acceptance evidence.
@BuiltValue()
abstract class AcceptRecruitmentOfferDto
    implements
        Built<AcceptRecruitmentOfferDto, AcceptRecruitmentOfferDtoBuilder> {
  /// Client intent id; a replay returns the same outcome.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// The terms_digest of the exact offer version being accepted.
  @BuiltValueField(wireName: r'terms_digest')
  String get termsDigest;

  /// Reference to the recorded acceptance evidence.
  @BuiltValueField(wireName: r'acceptance_evidence_ref')
  String get acceptanceEvidenceRef;

  AcceptRecruitmentOfferDto._();

  factory AcceptRecruitmentOfferDto([
    void updates(AcceptRecruitmentOfferDtoBuilder b),
  ]) = _$AcceptRecruitmentOfferDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcceptRecruitmentOfferDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcceptRecruitmentOfferDto> get serializer =>
      _$AcceptRecruitmentOfferDtoSerializer();
}

class _$AcceptRecruitmentOfferDtoSerializer
    implements PrimitiveSerializer<AcceptRecruitmentOfferDto> {
  @override
  final Iterable<Type> types = const [
    AcceptRecruitmentOfferDto,
    _$AcceptRecruitmentOfferDto,
  ];

  @override
  final String wireName = r'AcceptRecruitmentOfferDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcceptRecruitmentOfferDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'terms_digest';
    yield serializers.serialize(
      object.termsDigest,
      specifiedType: const FullType(String),
    );
    yield r'acceptance_evidence_ref';
    yield serializers.serialize(
      object.acceptanceEvidenceRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AcceptRecruitmentOfferDto object, {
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
    required AcceptRecruitmentOfferDtoBuilder result,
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
        case r'terms_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.termsDigest = valueDes;
          break;
        case r'acceptance_evidence_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.acceptanceEvidenceRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AcceptRecruitmentOfferDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcceptRecruitmentOfferDtoBuilder();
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
