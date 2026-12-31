//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/round_assignment_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'round_assignment_page.g.dart';

/// RoundAssignmentPage
///
/// Properties:
/// * [data]
/// * [hasMore]
/// * [nextCursor]
/// * [pagination]
@BuiltValue()
abstract class RoundAssignmentPage
    implements Built<RoundAssignmentPage, RoundAssignmentPageBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<RoundAssignmentView> get data;

  @BuiltValueField(wireName: r'has_more')
  bool get hasMore;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'pagination')
  RoundAssignmentPagePaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  RoundAssignmentPage._();

  factory RoundAssignmentPage([void updates(RoundAssignmentPageBuilder b)]) =
      _$RoundAssignmentPage;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RoundAssignmentPageBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RoundAssignmentPage> get serializer =>
      _$RoundAssignmentPageSerializer();
}

class _$RoundAssignmentPageSerializer
    implements PrimitiveSerializer<RoundAssignmentPage> {
  @override
  final Iterable<Type> types = const [
    RoundAssignmentPage,
    _$RoundAssignmentPage
  ];

  @override
  final String wireName = r'RoundAssignmentPage';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RoundAssignmentPage object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [FullType(RoundAssignmentView)]),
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
      specifiedType: const FullType(RoundAssignmentPagePaginationEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RoundAssignmentPage object, {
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
    required RoundAssignmentPageBuilder result,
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
                const FullType(BuiltList, [FullType(RoundAssignmentView)]),
          ) as BuiltList<RoundAssignmentView>;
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
            specifiedType: const FullType(RoundAssignmentPagePaginationEnum),
          ) as RoundAssignmentPagePaginationEnum;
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
  RoundAssignmentPage deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RoundAssignmentPageBuilder();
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

class RoundAssignmentPagePaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const RoundAssignmentPagePaginationEnum LIVE_KEYSET =
      _$roundAssignmentPagePaginationEnum_LIVE_KEYSET;

  static Serializer<RoundAssignmentPagePaginationEnum> get serializer =>
      _$roundAssignmentPagePaginationEnumSerializer;

  const RoundAssignmentPagePaginationEnum._(String name) : super(name);

  static BuiltSet<RoundAssignmentPagePaginationEnum> get values =>
      _$roundAssignmentPagePaginationEnumValues;
  static RoundAssignmentPagePaginationEnum valueOf(String name) =>
      _$roundAssignmentPagePaginationEnumValueOf(name);
}
