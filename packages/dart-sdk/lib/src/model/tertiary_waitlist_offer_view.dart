//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/tertiary_waitlist_history_event_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_waitlist_offer_view.g.dart';

/// TertiaryWaitlistOfferView
///
/// Properties:
/// * [id]
/// * [state]
/// * [expiresAt]
/// * [responseHistory]
@BuiltValue()
abstract class TertiaryWaitlistOfferView
    implements
        Built<TertiaryWaitlistOfferView, TertiaryWaitlistOfferViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'state')
  String get state;

  @BuiltValueField(wireName: r'expires_at')
  DateTime get expiresAt;

  @BuiltValueField(wireName: r'response_history')
  BuiltList<TertiaryWaitlistHistoryEventView> get responseHistory;

  TertiaryWaitlistOfferView._();

  factory TertiaryWaitlistOfferView([
    void updates(TertiaryWaitlistOfferViewBuilder b),
  ]) = _$TertiaryWaitlistOfferView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryWaitlistOfferViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryWaitlistOfferView> get serializer =>
      _$TertiaryWaitlistOfferViewSerializer();
}

class _$TertiaryWaitlistOfferViewSerializer
    implements PrimitiveSerializer<TertiaryWaitlistOfferView> {
  @override
  final Iterable<Type> types = const [
    TertiaryWaitlistOfferView,
    _$TertiaryWaitlistOfferView,
  ];

  @override
  final String wireName = r'TertiaryWaitlistOfferView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryWaitlistOfferView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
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
    yield r'response_history';
    yield serializers.serialize(
      object.responseHistory,
      specifiedType: const FullType(BuiltList, [
        FullType(TertiaryWaitlistHistoryEventView),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryWaitlistOfferView object, {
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
    required TertiaryWaitlistOfferViewBuilder result,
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
        case r'response_history':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(TertiaryWaitlistHistoryEventView),
                    ]),
                  )
                  as BuiltList<TertiaryWaitlistHistoryEventView>;
          result.responseHistory.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryWaitlistOfferView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryWaitlistOfferViewBuilder();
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
