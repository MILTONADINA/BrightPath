//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/safety_decision_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'safety_decision_page.g.dart';

/// SafetyDecisionPage
///
/// Properties:
/// * [data]
/// * [hasMore]
/// * [nextCursor]
/// * [pagination]
@BuiltValue()
abstract class SafetyDecisionPage
    implements Built<SafetyDecisionPage, SafetyDecisionPageBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<SafetyDecisionView> get data;

  @BuiltValueField(wireName: r'has_more')
  bool get hasMore;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'pagination')
  SafetyDecisionPagePaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  SafetyDecisionPage._();

  factory SafetyDecisionPage([void updates(SafetyDecisionPageBuilder b)]) =
      _$SafetyDecisionPage;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SafetyDecisionPageBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SafetyDecisionPage> get serializer =>
      _$SafetyDecisionPageSerializer();
}

class _$SafetyDecisionPageSerializer
    implements PrimitiveSerializer<SafetyDecisionPage> {
  @override
  final Iterable<Type> types = const [SafetyDecisionPage, _$SafetyDecisionPage];

  @override
  final String wireName = r'SafetyDecisionPage';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SafetyDecisionPage object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [FullType(SafetyDecisionView)]),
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
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(SafetyDecisionPagePaginationEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SafetyDecisionPage object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required SafetyDecisionPageBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(SafetyDecisionView)]),
          ) as BuiltList<SafetyDecisionView>;
          result.data.replace(valueDes);
          break;
        case r'has_more':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.hasMore = valueDes;
          break;
        case r'next_cursor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(SafetyDecisionPagePaginationEnum),
          ) as SafetyDecisionPagePaginationEnum;
          result.pagination = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SafetyDecisionPage deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SafetyDecisionPageBuilder();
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

class SafetyDecisionPagePaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const SafetyDecisionPagePaginationEnum LIVE_KEYSET =
      _$safetyDecisionPagePaginationEnum_LIVE_KEYSET;

  static Serializer<SafetyDecisionPagePaginationEnum> get serializer =>
      _$safetyDecisionPagePaginationEnumSerializer;

  const SafetyDecisionPagePaginationEnum._(String name) : super(name);

  static BuiltSet<SafetyDecisionPagePaginationEnum> get values =>
      _$safetyDecisionPagePaginationEnumValues;
  static SafetyDecisionPagePaginationEnum valueOf(String name) =>
      _$safetyDecisionPagePaginationEnumValueOf(name);
}
