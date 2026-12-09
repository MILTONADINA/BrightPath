//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/principal_grant_row_view.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'principal_grant_page_view.g.dart';

/// PrincipalGrantPageView
///
/// Properties:
/// * [items]
/// * [nextCursor]
@BuiltValue()
abstract class PrincipalGrantPageView
    implements Built<PrincipalGrantPageView, PrincipalGrantPageViewBuilder> {
  @BuiltValueField(wireName: r'items')
  BuiltList<PrincipalGrantRowView> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  PrincipalGrantPageView._();

  factory PrincipalGrantPageView([
    void updates(PrincipalGrantPageViewBuilder b),
  ]) = _$PrincipalGrantPageView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrincipalGrantPageViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrincipalGrantPageView> get serializer =>
      _$PrincipalGrantPageViewSerializer();
}

class _$PrincipalGrantPageViewSerializer
    implements PrimitiveSerializer<PrincipalGrantPageView> {
  @override
  final Iterable<Type> types = const [
    PrincipalGrantPageView,
    _$PrincipalGrantPageView,
  ];

  @override
  final String wireName = r'PrincipalGrantPageView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrincipalGrantPageView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(PrincipalGrantRowView),
      ]),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    PrincipalGrantPageView object, {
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
    required PrincipalGrantPageViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(PrincipalGrantRowView),
                    ]),
                  )
                  as BuiltList<PrincipalGrantRowView>;
          result.items.replace(valueDes);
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PrincipalGrantPageView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrincipalGrantPageViewBuilder();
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
