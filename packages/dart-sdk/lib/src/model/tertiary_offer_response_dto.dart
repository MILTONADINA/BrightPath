//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_offer_response_dto.g.dart';

/// TertiaryOfferResponseDto
///
/// Properties:
/// * [organizationId] - School (organization) leaf
/// * [intentId] - Client intent id for idempotent replay
/// * [response]
/// * [offerVersion] - Exact offer (decision base) version being answered
/// * [applicantRef]
/// * [note]
@BuiltValue()
abstract class TertiaryOfferResponseDto
    implements
        Built<TertiaryOfferResponseDto, TertiaryOfferResponseDtoBuilder> {
  /// School (organization) leaf
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Client intent id for idempotent replay
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'response')
  TertiaryOfferResponseDtoResponseEnum get response;
  // enum responseEnum {  ACCEPT,  DECLINE,  REQUEST_CORRECTION,  };

  /// Exact offer (decision base) version being answered
  @BuiltValueField(wireName: r'offer_version')
  num get offerVersion;

  @BuiltValueField(wireName: r'applicant_ref')
  String get applicantRef;

  @BuiltValueField(wireName: r'note')
  String? get note;

  TertiaryOfferResponseDto._();

  factory TertiaryOfferResponseDto([
    void updates(TertiaryOfferResponseDtoBuilder b),
  ]) = _$TertiaryOfferResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryOfferResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryOfferResponseDto> get serializer =>
      _$TertiaryOfferResponseDtoSerializer();
}

class _$TertiaryOfferResponseDtoSerializer
    implements PrimitiveSerializer<TertiaryOfferResponseDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryOfferResponseDto,
    _$TertiaryOfferResponseDto,
  ];

  @override
  final String wireName = r'TertiaryOfferResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryOfferResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'response';
    yield serializers.serialize(
      object.response,
      specifiedType: const FullType(TertiaryOfferResponseDtoResponseEnum),
    );
    yield r'offer_version';
    yield serializers.serialize(
      object.offerVersion,
      specifiedType: const FullType(num),
    );
    yield r'applicant_ref';
    yield serializers.serialize(
      object.applicantRef,
      specifiedType: const FullType(String),
    );
    if (object.note != null) {
      yield r'note';
      yield serializers.serialize(
        object.note,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryOfferResponseDto object, {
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
    required TertiaryOfferResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'response':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryOfferResponseDtoResponseEnum,
                    ),
                  )
                  as TertiaryOfferResponseDtoResponseEnum;
          result.response = valueDes;
          break;
        case r'offer_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.offerVersion = valueDes;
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
        case r'note':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.note = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryOfferResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryOfferResponseDtoBuilder();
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

class TertiaryOfferResponseDtoResponseEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ACCEPT')
  static const TertiaryOfferResponseDtoResponseEnum ACCEPT =
      _$tertiaryOfferResponseDtoResponseEnum_ACCEPT;
  @BuiltValueEnumConst(wireName: r'DECLINE')
  static const TertiaryOfferResponseDtoResponseEnum DECLINE =
      _$tertiaryOfferResponseDtoResponseEnum_DECLINE;
  @BuiltValueEnumConst(wireName: r'REQUEST_CORRECTION')
  static const TertiaryOfferResponseDtoResponseEnum REQUEST_CORRECTION =
      _$tertiaryOfferResponseDtoResponseEnum_REQUEST_CORRECTION;

  static Serializer<TertiaryOfferResponseDtoResponseEnum> get serializer =>
      _$tertiaryOfferResponseDtoResponseEnumSerializer;

  const TertiaryOfferResponseDtoResponseEnum._(String name) : super(name);

  static BuiltSet<TertiaryOfferResponseDtoResponseEnum> get values =>
      _$tertiaryOfferResponseDtoResponseEnumValues;
  static TertiaryOfferResponseDtoResponseEnum valueOf(String name) =>
      _$tertiaryOfferResponseDtoResponseEnumValueOf(name);
}
