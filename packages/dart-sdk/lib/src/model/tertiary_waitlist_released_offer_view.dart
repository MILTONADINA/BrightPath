//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_waitlist_released_offer_view.g.dart';

/// TertiaryWaitlistReleasedOfferView
///
/// Properties:
/// * [id]
/// * [releaseRef]
/// * [state]
/// * [expiresAt]
@BuiltValue()
abstract class TertiaryWaitlistReleasedOfferView
    implements
        Built<
          TertiaryWaitlistReleasedOfferView,
          TertiaryWaitlistReleasedOfferViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'release_ref')
  String get releaseRef;

  @BuiltValueField(wireName: r'state')
  String get state;

  @BuiltValueField(wireName: r'expires_at')
  DateTime get expiresAt;

  TertiaryWaitlistReleasedOfferView._();

  factory TertiaryWaitlistReleasedOfferView([
    void updates(TertiaryWaitlistReleasedOfferViewBuilder b),
  ]) = _$TertiaryWaitlistReleasedOfferView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryWaitlistReleasedOfferViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryWaitlistReleasedOfferView> get serializer =>
      _$TertiaryWaitlistReleasedOfferViewSerializer();
}

class _$TertiaryWaitlistReleasedOfferViewSerializer
    implements PrimitiveSerializer<TertiaryWaitlistReleasedOfferView> {
  @override
  final Iterable<Type> types = const [
    TertiaryWaitlistReleasedOfferView,
    _$TertiaryWaitlistReleasedOfferView,
  ];

  @override
  final String wireName = r'TertiaryWaitlistReleasedOfferView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryWaitlistReleasedOfferView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'release_ref';
    yield serializers.serialize(
      object.releaseRef,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(String),
    );
    yield r'expires_at';
    yield serializers.serialize(
      object.expiresAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryWaitlistReleasedOfferView object, {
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
    required TertiaryWaitlistReleasedOfferViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'release_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.releaseRef = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.state = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryWaitlistReleasedOfferView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryWaitlistReleasedOfferViewBuilder();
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
