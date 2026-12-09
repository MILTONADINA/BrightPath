//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/security_round_assignment_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'security_round_assignment_page.g.dart';

/// SecurityRoundAssignmentPage
///
/// Properties:
/// * [data]
/// * [hasMore]
/// * [nextCursor]
@BuiltValue()
abstract class SecurityRoundAssignmentPage
    implements
        Built<SecurityRoundAssignmentPage, SecurityRoundAssignmentPageBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<SecurityRoundAssignmentView> get data;

  @BuiltValueField(wireName: r'has_more')
  bool get hasMore;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  SecurityRoundAssignmentPage._();

  factory SecurityRoundAssignmentPage([
    void updates(SecurityRoundAssignmentPageBuilder b),
  ]) = _$SecurityRoundAssignmentPage;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SecurityRoundAssignmentPageBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SecurityRoundAssignmentPage> get serializer =>
      _$SecurityRoundAssignmentPageSerializer();
}

class _$SecurityRoundAssignmentPageSerializer
    implements PrimitiveSerializer<SecurityRoundAssignmentPage> {
  @override
  final Iterable<Type> types = const [
    SecurityRoundAssignmentPage,
    _$SecurityRoundAssignmentPage,
  ];

  @override
  final String wireName = r'SecurityRoundAssignmentPage';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SecurityRoundAssignmentPage object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(SecurityRoundAssignmentView),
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
    SecurityRoundAssignmentPage object, {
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
    required SecurityRoundAssignmentPageBuilder result,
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
                      FullType(SecurityRoundAssignmentView),
                    ]),
                  )
                  as BuiltList<SecurityRoundAssignmentView>;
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
  SecurityRoundAssignmentPage deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SecurityRoundAssignmentPageBuilder();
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
