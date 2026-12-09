//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'issue_offer_dto.g.dart';

/// IssueOfferDto
///
/// Properties:
/// * [intentId] - Client-generated stable intent identifier for replay
/// * [organizationId] - School leaf organization id
/// * [termsVersion] - Current OFFER_TERMS version
/// * [expiresAt] - Offer expiry (instant)
/// * [localDeadline] - School-local response deadline (YYYY-MM-DD)
/// * [baseOfferVersion] - Offer version the issuer read (0 when none is current)
@BuiltValue()
abstract class IssueOfferDto
    implements Built<IssueOfferDto, IssueOfferDtoBuilder> {
  /// Client-generated stable intent identifier for replay
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// School leaf organization id
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Current OFFER_TERMS version
  @BuiltValueField(wireName: r'terms_version')
  String get termsVersion;

  /// Offer expiry (instant)
  @BuiltValueField(wireName: r'expires_at')
  DateTime get expiresAt;

  /// School-local response deadline (YYYY-MM-DD)
  @BuiltValueField(wireName: r'local_deadline')
  String get localDeadline;

  /// Offer version the issuer read (0 when none is current)
  @BuiltValueField(wireName: r'base_offer_version')
  num get baseOfferVersion;

  IssueOfferDto._();

  factory IssueOfferDto([void updates(IssueOfferDtoBuilder b)]) =
      _$IssueOfferDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IssueOfferDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IssueOfferDto> get serializer =>
      _$IssueOfferDtoSerializer();
}

class _$IssueOfferDtoSerializer implements PrimitiveSerializer<IssueOfferDto> {
  @override
  final Iterable<Type> types = const [IssueOfferDto, _$IssueOfferDto];

  @override
  final String wireName = r'IssueOfferDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IssueOfferDto object, {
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
    yield r'terms_version';
    yield serializers.serialize(
      object.termsVersion,
      specifiedType: const FullType(String),
    );
    yield r'expires_at';
    yield serializers.serialize(
      object.expiresAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'local_deadline';
    yield serializers.serialize(
      object.localDeadline,
      specifiedType: const FullType(String),
    );
    yield r'base_offer_version';
    yield serializers.serialize(
      object.baseOfferVersion,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    IssueOfferDto object, {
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
    required IssueOfferDtoBuilder result,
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
        case r'terms_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.termsVersion = valueDes;
          break;
        case r'expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.expiresAt = valueDes;
          break;
        case r'local_deadline':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.localDeadline = valueDes;
          break;
        case r'base_offer_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseOfferVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  IssueOfferDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IssueOfferDtoBuilder();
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
