//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/tertiary_waitlist_released_offer_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_waitlist_release_view.g.dart';

/// TertiaryWaitlistReleaseView
///
/// Properties:
/// * [issued] - False when the place already had a current offer
/// * [replayed]
/// * [offer]
@BuiltValue()
abstract class TertiaryWaitlistReleaseView
    implements
        Built<TertiaryWaitlistReleaseView, TertiaryWaitlistReleaseViewBuilder> {
  /// False when the place already had a current offer
  @BuiltValueField(wireName: r'issued')
  bool get issued;

  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  @BuiltValueField(wireName: r'offer')
  TertiaryWaitlistReleasedOfferView get offer;

  TertiaryWaitlistReleaseView._();

  factory TertiaryWaitlistReleaseView([
    void updates(TertiaryWaitlistReleaseViewBuilder b),
  ]) = _$TertiaryWaitlistReleaseView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryWaitlistReleaseViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryWaitlistReleaseView> get serializer =>
      _$TertiaryWaitlistReleaseViewSerializer();
}

class _$TertiaryWaitlistReleaseViewSerializer
    implements PrimitiveSerializer<TertiaryWaitlistReleaseView> {
  @override
  final Iterable<Type> types = const [
    TertiaryWaitlistReleaseView,
    _$TertiaryWaitlistReleaseView,
  ];

  @override
  final String wireName = r'TertiaryWaitlistReleaseView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryWaitlistReleaseView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'issued';
    yield serializers.serialize(
      object.issued,
      specifiedType: const FullType(bool),
    );
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
    );
    yield r'offer';
    yield serializers.serialize(
      object.offer,
      specifiedType: const FullType(TertiaryWaitlistReleasedOfferView),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryWaitlistReleaseView object, {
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
    required TertiaryWaitlistReleaseViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'issued':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.issued = valueDes;
          break;
        case r'replayed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.replayed = valueDes;
          break;
        case r'offer':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryWaitlistReleasedOfferView,
                    ),
                  )
                  as TertiaryWaitlistReleasedOfferView;
          result.offer.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryWaitlistReleaseView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryWaitlistReleaseViewBuilder();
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
