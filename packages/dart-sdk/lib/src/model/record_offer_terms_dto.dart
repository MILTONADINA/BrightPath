//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_offer_terms_dto.g.dart';

/// RecordOfferTermsDto
///
/// Properties:
/// * [termsVersion]
/// * [deadlinePolicyRef]
/// * [intentId]
@BuiltValue()
abstract class RecordOfferTermsDto
    implements Built<RecordOfferTermsDto, RecordOfferTermsDtoBuilder> {
  @BuiltValueField(wireName: r'terms_version')
  String get termsVersion;

  @BuiltValueField(wireName: r'deadline_policy_ref')
  String get deadlinePolicyRef;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  RecordOfferTermsDto._();

  factory RecordOfferTermsDto([void updates(RecordOfferTermsDtoBuilder b)]) =
      _$RecordOfferTermsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordOfferTermsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordOfferTermsDto> get serializer =>
      _$RecordOfferTermsDtoSerializer();
}

class _$RecordOfferTermsDtoSerializer
    implements PrimitiveSerializer<RecordOfferTermsDto> {
  @override
  final Iterable<Type> types = const [
    RecordOfferTermsDto,
    _$RecordOfferTermsDto
  ];

  @override
  final String wireName = r'RecordOfferTermsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordOfferTermsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'terms_version';
    yield serializers.serialize(
      object.termsVersion,
      specifiedType: const FullType(String),
    );
    yield r'deadline_policy_ref';
    yield serializers.serialize(
      object.deadlinePolicyRef,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordOfferTermsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required RecordOfferTermsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'terms_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.termsVersion = valueDes;
          break;
        case r'deadline_policy_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.deadlinePolicyRef = valueDes;
          break;
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordOfferTermsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordOfferTermsDtoBuilder();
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
