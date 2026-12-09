//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/commercial_offer_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tenant_offer_entry_view.g.dart';

/// TenantOfferEntryView
///
/// Properties:
/// * [offer]
/// * [termsDigest]
@BuiltValue()
abstract class TenantOfferEntryView
    implements Built<TenantOfferEntryView, TenantOfferEntryViewBuilder> {
  @BuiltValueField(wireName: r'offer')
  CommercialOfferView get offer;

  @BuiltValueField(wireName: r'terms_digest')
  String get termsDigest;

  TenantOfferEntryView._();

  factory TenantOfferEntryView([void updates(TenantOfferEntryViewBuilder b)]) =
      _$TenantOfferEntryView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TenantOfferEntryViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TenantOfferEntryView> get serializer =>
      _$TenantOfferEntryViewSerializer();
}

class _$TenantOfferEntryViewSerializer
    implements PrimitiveSerializer<TenantOfferEntryView> {
  @override
  final Iterable<Type> types = const [
    TenantOfferEntryView,
    _$TenantOfferEntryView,
  ];

  @override
  final String wireName = r'TenantOfferEntryView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TenantOfferEntryView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'offer';
    yield serializers.serialize(
      object.offer,
      specifiedType: const FullType(CommercialOfferView),
    );
    yield r'terms_digest';
    yield serializers.serialize(
      object.termsDigest,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TenantOfferEntryView object, {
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
    required TenantOfferEntryViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'offer':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(CommercialOfferView),
                  )
                  as CommercialOfferView;
          result.offer.replace(valueDes);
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TenantOfferEntryView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TenantOfferEntryViewBuilder();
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
