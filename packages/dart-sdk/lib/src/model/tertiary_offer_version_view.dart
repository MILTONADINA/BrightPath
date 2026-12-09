//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_offer_version_view.g.dart';

/// TertiaryOfferVersionView
///
/// Properties:
/// * [decisionId]
/// * [offerVersion] - Offer version (decision base version)
/// * [noticeRef]
/// * [appealUntil]
/// * [offerExpiresAt]
/// * [decidedAt]
@BuiltValue()
abstract class TertiaryOfferVersionView
    implements
        Built<TertiaryOfferVersionView, TertiaryOfferVersionViewBuilder> {
  @BuiltValueField(wireName: r'decision_id')
  String get decisionId;

  /// Offer version (decision base version)
  @BuiltValueField(wireName: r'offer_version')
  num get offerVersion;

  @BuiltValueField(wireName: r'notice_ref')
  String get noticeRef;

  @BuiltValueField(wireName: r'appeal_until')
  DateTime get appealUntil;

  @BuiltValueField(wireName: r'offer_expires_at')
  DateTime? get offerExpiresAt;

  @BuiltValueField(wireName: r'decided_at')
  DateTime get decidedAt;

  TertiaryOfferVersionView._();

  factory TertiaryOfferVersionView([
    void updates(TertiaryOfferVersionViewBuilder b),
  ]) = _$TertiaryOfferVersionView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryOfferVersionViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryOfferVersionView> get serializer =>
      _$TertiaryOfferVersionViewSerializer();
}

class _$TertiaryOfferVersionViewSerializer
    implements PrimitiveSerializer<TertiaryOfferVersionView> {
  @override
  final Iterable<Type> types = const [
    TertiaryOfferVersionView,
    _$TertiaryOfferVersionView,
  ];

  @override
  final String wireName = r'TertiaryOfferVersionView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryOfferVersionView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'decision_id';
    yield serializers.serialize(
      object.decisionId,
      specifiedType: const FullType(String),
    );
    yield r'offer_version';
    yield serializers.serialize(
      object.offerVersion,
      specifiedType: const FullType(num),
    );
    yield r'notice_ref';
    yield serializers.serialize(
      object.noticeRef,
      specifiedType: const FullType(String),
    );
    yield r'appeal_until';
    yield serializers.serialize(
      object.appealUntil,
      specifiedType: const FullType(DateTime),
    );
    yield r'offer_expires_at';
    yield object.offerExpiresAt == null
        ? null
        : serializers.serialize(
            object.offerExpiresAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'decided_at';
    yield serializers.serialize(
      object.decidedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryOfferVersionView object, {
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
    required TertiaryOfferVersionViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'decision_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.decisionId = valueDes;
          break;
        case r'offer_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.offerVersion = valueDes;
          break;
        case r'notice_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.noticeRef = valueDes;
          break;
        case r'appeal_until':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.appealUntil = valueDes;
          break;
        case r'offer_expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.offerExpiresAt = valueDes;
          break;
        case r'decided_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.decidedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryOfferVersionView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryOfferVersionViewBuilder();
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
