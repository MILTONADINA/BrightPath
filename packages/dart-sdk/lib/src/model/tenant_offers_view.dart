//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/tenant_offer_entry_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tenant_offers_view.g.dart';

/// TenantOffersView
///
/// Properties:
/// * [status]
/// * [offers] - Present only when status is available
@BuiltValue()
abstract class TenantOffersView
    implements Built<TenantOffersView, TenantOffersViewBuilder> {
  @BuiltValueField(wireName: r'status')
  TenantOffersViewStatusEnum get status;
  // enum statusEnum {  unavailable,  available,  };

  /// Present only when status is available
  @BuiltValueField(wireName: r'offers')
  BuiltList<TenantOfferEntryView>? get offers;

  TenantOffersView._();

  factory TenantOffersView([void updates(TenantOffersViewBuilder b)]) =
      _$TenantOffersView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TenantOffersViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TenantOffersView> get serializer =>
      _$TenantOffersViewSerializer();
}

class _$TenantOffersViewSerializer
    implements PrimitiveSerializer<TenantOffersView> {
  @override
  final Iterable<Type> types = const [TenantOffersView, _$TenantOffersView];

  @override
  final String wireName = r'TenantOffersView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TenantOffersView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(TenantOffersViewStatusEnum),
    );
    if (object.offers != null) {
      yield r'offers';
      yield serializers.serialize(
        object.offers,
        specifiedType: const FullType(BuiltList, [
          FullType(TenantOfferEntryView),
        ]),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    TenantOffersView object, {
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
    required TenantOffersViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(TenantOffersViewStatusEnum),
                  )
                  as TenantOffersViewStatusEnum;
          result.status = valueDes;
          break;
        case r'offers':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(TenantOfferEntryView),
                    ]),
                  )
                  as BuiltList<TenantOfferEntryView>;
          result.offers.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TenantOffersView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TenantOffersViewBuilder();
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

class TenantOffersViewStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'unavailable')
  static const TenantOffersViewStatusEnum unavailable =
      _$tenantOffersViewStatusEnum_unavailable;
  @BuiltValueEnumConst(wireName: r'available')
  static const TenantOffersViewStatusEnum available =
      _$tenantOffersViewStatusEnum_available;

  static Serializer<TenantOffersViewStatusEnum> get serializer =>
      _$tenantOffersViewStatusEnumSerializer;

  const TenantOffersViewStatusEnum._(String name) : super(name);

  static BuiltSet<TenantOffersViewStatusEnum> get values =>
      _$tenantOffersViewStatusEnumValues;
  static TenantOffersViewStatusEnum valueOf(String name) =>
      _$tenantOffersViewStatusEnumValueOf(name);
}
