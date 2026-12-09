//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/tertiary_deferral_actions_view.dart';
import 'package:brightpath_api/src/model/tertiary_deferral_item_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_deferral_page_view.g.dart';

/// TertiaryDeferralPageView
///
/// Properties:
/// * [data]
/// * [nextCursor]
/// * [actions]
@BuiltValue()
abstract class TertiaryDeferralPageView
    implements
        Built<TertiaryDeferralPageView, TertiaryDeferralPageViewBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<TertiaryDeferralItemView> get data;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'actions')
  TertiaryDeferralActionsView get actions;

  TertiaryDeferralPageView._();

  factory TertiaryDeferralPageView([
    void updates(TertiaryDeferralPageViewBuilder b),
  ]) = _$TertiaryDeferralPageView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryDeferralPageViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryDeferralPageView> get serializer =>
      _$TertiaryDeferralPageViewSerializer();
}

class _$TertiaryDeferralPageViewSerializer
    implements PrimitiveSerializer<TertiaryDeferralPageView> {
  @override
  final Iterable<Type> types = const [
    TertiaryDeferralPageView,
    _$TertiaryDeferralPageView,
  ];

  @override
  final String wireName = r'TertiaryDeferralPageView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryDeferralPageView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(TertiaryDeferralItemView),
      ]),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
    yield r'actions';
    yield serializers.serialize(
      object.actions,
      specifiedType: const FullType(TertiaryDeferralActionsView),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryDeferralPageView object, {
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
    required TertiaryDeferralPageViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(TertiaryDeferralItemView),
                    ]),
                  )
                  as BuiltList<TertiaryDeferralItemView>;
          result.data.replace(valueDes);
          break;
        case r'next_cursor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        case r'actions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(TertiaryDeferralActionsView),
                  )
                  as TertiaryDeferralActionsView;
          result.actions.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryDeferralPageView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryDeferralPageViewBuilder();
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
