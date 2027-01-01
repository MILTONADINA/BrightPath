//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/school_choice_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'school_choice_page_view.g.dart';

/// SchoolChoicePageView
///
/// Properties:
/// * [items]
/// * [nextCursor]
/// * [pagination]
@BuiltValue()
abstract class SchoolChoicePageView
    implements Built<SchoolChoicePageView, SchoolChoicePageViewBuilder> {
  @BuiltValueField(wireName: r'items')
  BuiltList<SchoolChoiceView> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'pagination')
  SchoolChoicePageViewPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  SchoolChoicePageView._();

  factory SchoolChoicePageView([void updates(SchoolChoicePageViewBuilder b)]) =
      _$SchoolChoicePageView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SchoolChoicePageViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SchoolChoicePageView> get serializer =>
      _$SchoolChoicePageViewSerializer();
}

class _$SchoolChoicePageViewSerializer
    implements PrimitiveSerializer<SchoolChoicePageView> {
  @override
  final Iterable<Type> types = const [
    SchoolChoicePageView,
    _$SchoolChoicePageView
  ];

  @override
  final String wireName = r'SchoolChoicePageView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SchoolChoicePageView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [FullType(SchoolChoiceView)]),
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
      specifiedType: const FullType(SchoolChoicePageViewPaginationEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SchoolChoicePageView object, {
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
    required SchoolChoicePageViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(SchoolChoiceView)]),
          ) as BuiltList<SchoolChoiceView>;
          result.items.replace(valueDes);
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
            specifiedType: const FullType(SchoolChoicePageViewPaginationEnum),
          ) as SchoolChoicePageViewPaginationEnum;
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
  SchoolChoicePageView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SchoolChoicePageViewBuilder();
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

class SchoolChoicePageViewPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const SchoolChoicePageViewPaginationEnum LIVE_KEYSET =
      _$schoolChoicePageViewPaginationEnum_LIVE_KEYSET;

  static Serializer<SchoolChoicePageViewPaginationEnum> get serializer =>
      _$schoolChoicePageViewPaginationEnumSerializer;

  const SchoolChoicePageViewPaginationEnum._(String name) : super(name);

  static BuiltSet<SchoolChoicePageViewPaginationEnum> get values =>
      _$schoolChoicePageViewPaginationEnumValues;
  static SchoolChoicePageViewPaginationEnum valueOf(String name) =>
      _$schoolChoicePageViewPaginationEnumValueOf(name);
}
