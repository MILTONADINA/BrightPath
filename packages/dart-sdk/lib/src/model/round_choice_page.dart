//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/round_choice_view.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'round_choice_page.g.dart';

/// RoundChoicePage
///
/// Properties:
/// * [data]
/// * [hasMore]
/// * [nextCursor]
/// * [pagination]
@BuiltValue()
abstract class RoundChoicePage
    implements Built<RoundChoicePage, RoundChoicePageBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<RoundChoiceView> get data;

  @BuiltValueField(wireName: r'has_more')
  bool get hasMore;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'pagination')
  RoundChoicePagePaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  RoundChoicePage._();

  factory RoundChoicePage([void updates(RoundChoicePageBuilder b)]) =
      _$RoundChoicePage;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RoundChoicePageBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RoundChoicePage> get serializer =>
      _$RoundChoicePageSerializer();
}

class _$RoundChoicePageSerializer
    implements PrimitiveSerializer<RoundChoicePage> {
  @override
  final Iterable<Type> types = const [RoundChoicePage, _$RoundChoicePage];

  @override
  final String wireName = r'RoundChoicePage';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RoundChoicePage object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [FullType(RoundChoiceView)]),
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
      specifiedType: const FullType(RoundChoicePagePaginationEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RoundChoicePage object, {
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
    required RoundChoicePageBuilder result,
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
                const FullType(BuiltList, [FullType(RoundChoiceView)]),
          ) as BuiltList<RoundChoiceView>;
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
            specifiedType: const FullType(RoundChoicePagePaginationEnum),
          ) as RoundChoicePagePaginationEnum;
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
  RoundChoicePage deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RoundChoicePageBuilder();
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

class RoundChoicePagePaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const RoundChoicePagePaginationEnum LIVE_KEYSET =
      _$roundChoicePagePaginationEnum_LIVE_KEYSET;

  static Serializer<RoundChoicePagePaginationEnum> get serializer =>
      _$roundChoicePagePaginationEnumSerializer;

  const RoundChoicePagePaginationEnum._(String name) : super(name);

  static BuiltSet<RoundChoicePagePaginationEnum> get values =>
      _$roundChoicePagePaginationEnumValues;
  static RoundChoicePagePaginationEnum valueOf(String name) =>
      _$roundChoicePagePaginationEnumValueOf(name);
}
