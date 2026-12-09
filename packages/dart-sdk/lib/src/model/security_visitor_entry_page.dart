//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/security_visitor_entry_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'security_visitor_entry_page.g.dart';

/// SecurityVisitorEntryPage
///
/// Properties:
/// * [data]
/// * [hasMore]
/// * [nextCursor]
@BuiltValue()
abstract class SecurityVisitorEntryPage
    implements
        Built<SecurityVisitorEntryPage, SecurityVisitorEntryPageBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<SecurityVisitorEntryView> get data;

  @BuiltValueField(wireName: r'has_more')
  bool get hasMore;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  SecurityVisitorEntryPage._();

  factory SecurityVisitorEntryPage([
    void updates(SecurityVisitorEntryPageBuilder b),
  ]) = _$SecurityVisitorEntryPage;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SecurityVisitorEntryPageBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SecurityVisitorEntryPage> get serializer =>
      _$SecurityVisitorEntryPageSerializer();
}

class _$SecurityVisitorEntryPageSerializer
    implements PrimitiveSerializer<SecurityVisitorEntryPage> {
  @override
  final Iterable<Type> types = const [
    SecurityVisitorEntryPage,
    _$SecurityVisitorEntryPage,
  ];

  @override
  final String wireName = r'SecurityVisitorEntryPage';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SecurityVisitorEntryPage object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(SecurityVisitorEntryView),
      ]),
    );
    yield r'has_more';
    yield serializers.serialize(
      object.hasMore,
      specifiedType: const FullType(bool),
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
    SecurityVisitorEntryPage object, {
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
    required SecurityVisitorEntryPageBuilder result,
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
                      FullType(SecurityVisitorEntryView),
                    ]),
                  )
                  as BuiltList<SecurityVisitorEntryView>;
          result.data.replace(valueDes);
          break;
        case r'has_more':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.hasMore = valueDes;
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
  SecurityVisitorEntryPage deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SecurityVisitorEntryPageBuilder();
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
