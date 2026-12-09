//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tenancy_lifecycle_activate_dto.g.dart';

/// TenancyLifecycleActivateDto
///
/// Properties:
/// * [offerId]
/// * [offerVersion]
/// * [termsDigest] - sha256 terms digest returned with the offer
/// * [intentId]
/// * [evidenceRef] - Collection evidence reference for a charged offer
@BuiltValue()
abstract class TenancyLifecycleActivateDto
    implements
        Built<TenancyLifecycleActivateDto, TenancyLifecycleActivateDtoBuilder> {
  @BuiltValueField(wireName: r'offer_id')
  String get offerId;

  @BuiltValueField(wireName: r'offer_version')
  num get offerVersion;

  /// sha256 terms digest returned with the offer
  @BuiltValueField(wireName: r'terms_digest')
  String get termsDigest;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Collection evidence reference for a charged offer
  @BuiltValueField(wireName: r'evidence_ref')
  String? get evidenceRef;

  TenancyLifecycleActivateDto._();

  factory TenancyLifecycleActivateDto([
    void updates(TenancyLifecycleActivateDtoBuilder b),
  ]) = _$TenancyLifecycleActivateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TenancyLifecycleActivateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TenancyLifecycleActivateDto> get serializer =>
      _$TenancyLifecycleActivateDtoSerializer();
}

class _$TenancyLifecycleActivateDtoSerializer
    implements PrimitiveSerializer<TenancyLifecycleActivateDto> {
  @override
  final Iterable<Type> types = const [
    TenancyLifecycleActivateDto,
    _$TenancyLifecycleActivateDto,
  ];

  @override
  final String wireName = r'TenancyLifecycleActivateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TenancyLifecycleActivateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'offer_id';
    yield serializers.serialize(
      object.offerId,
      specifiedType: const FullType(String),
    );
    yield r'offer_version';
    yield serializers.serialize(
      object.offerVersion,
      specifiedType: const FullType(num),
    );
    yield r'terms_digest';
    yield serializers.serialize(
      object.termsDigest,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    if (object.evidenceRef != null) {
      yield r'evidence_ref';
      yield serializers.serialize(
        object.evidenceRef,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    TenancyLifecycleActivateDto object, {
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
    required TenancyLifecycleActivateDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'offer_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.offerId = valueDes;
          break;
        case r'offer_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.offerVersion = valueDes;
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
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'evidence_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.evidenceRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TenancyLifecycleActivateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TenancyLifecycleActivateDtoBuilder();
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
